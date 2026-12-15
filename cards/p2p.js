// Trial tables with no server of our own. The initiator's page runs the game (the same rules
// in engine.js) and the other players' pages talk to it through a free public MQTT relay.
//
// What keeps it honest enough for friends:
//  - The table's id, which travels only in the invitation link, is the secret: the relay topic
//    and a table key are both derived from it, so the relay and strangers see only noise.
//  - Each guest makes a key pair and agrees a private key with the host (ECDH). A player's cards
//    are sent under that key, so the others at the table cannot read them off the relay.
//  - The host's page does hold every hand. That is the price of having no server.
//
// The relay may drop messages, so nothing depends on any single one arriving: the host sends
// whole pictures of the table, guests repeat what was not answered, and a guest who was away
// asks again and is sent the latest picture.
import * as E from './engine.js';

// public relays; a table's id says which one it lives on
export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const TURN_MS = 40000, SHOW_MS = 4500, MISSES = 3;
const AWAY_MS = 16000;     // no word from a player for this long: shown as offline
const PING_MS = 5000;
const KEEP_MS = 2 * 3600000; // how long a host's saved table may be picked up again

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rid = (n, abc = 'abcdefghijkmnpqrstuvwxyz23456789') => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length]).join('');
const clean = (s, n = 24) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};

export const available = () => !!(window.crypto && crypto.subtle && window.WebSocket);
// a trial table's id: 'x', the relay's number, fourteen random characters
export const isTrialId = (id) => /^x[0-9][a-z2-9]{14}$/.test(id || '');
export const newTrialId = (relay) => 'x' + relay + rid(14);
export const savedHost = () => { const s = store.get('cards.host'); return s && Date.now() - s.at < KEEP_MS ? s.T.id : null; };

/* ---------- keys ---------- */

const sha = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const aes = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
async function tableSecrets(id) {
  const t = await sha('atumaa-cards-topic:' + id);
  return { key: await aes(await sha('atumaa-cards-key:' + id)), topic: 'atumaa/' + [...t.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('') };
}
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
async function newPair() {
  const k = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  return { priv: await crypto.subtle.exportKey('jwk', k.privateKey), pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) };
}
async function agree(privJwk, pubB64) {
  const priv = await crypto.subtle.importKey('jwk', privJwk, ECDH, false, ['deriveBits']);
  const pub = await crypto.subtle.importKey('raw', unb64(pubB64), ECDH, false, []);
  return b64(await crypto.subtle.digest('SHA-256', await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256)));
}
// a packet on the relay: [0 = table key | 1 = the player's own key][player id, 8][iv, 12][sealed JSON]
async function seal(kind, pid, key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
  const out = new Uint8Array(21 + ct.length);
  out[0] = kind; out.set(enc.encode(pid), 1); out.set(iv, 9); out.set(ct, 21);
  return out;
}
const head = (buf) => (buf.length > 21 ? { kind: buf[0], pid: dec.decode(buf.slice(1, 9)) } : null);
async function unseal(buf, key) {
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(9, 21) }, key, buf.slice(21)))); } catch (e) { return null; }
}

/* ---------- the relay: just enough MQTT 3.1.1 over a WebSocket ---------- */

const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body) {
  const len = []; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
  return out;
}

class Relay {
  // onMsg(topic, bytes) for every message; onState(true|false) as the line comes and goes
  constructor(url, topics, onMsg, onState) {
    Object.assign(this, { url, topics, onMsg, onState, closed: false, tries: 0, up: false });
    this.open();
  }
  open() {
    let ws;
    try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.again(); }
    ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0);
    const giveUp = setTimeout(() => { if (!this.up) try { ws.close(); } catch (e) { /* ignore */ } }, 8000);
    ws.onopen = () => ws.send(packet(0x10, Uint8Array.from([...str('MQTT'), 4, 2, 0, 30, ...str('atm' + rid(12))])));
    ws.onmessage = (e) => {
      const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length);
      all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) { // a frame may hold several packets, or part of one
        if (buf.length < 2) return;
        let len = 0, mul = 1, i = 1, d;
        do { if (i >= buf.length) return; d = buf[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + len);
        buf = buf.slice(i + len);
        if (type === 2) { // connected
          if (body[1] !== 0) return ws.close();
          clearTimeout(giveUp);
          this.topics.forEach((t, k) => ws.send(packet(0x82, Uint8Array.from([0, k + 1, ...str(t), 0]))));
          this.up = true; this.tries = 0;
          this.beat = setInterval(() => { if (ws.readyState === 1) ws.send(Uint8Array.from([0xc0, 0])); }, 20000);
          this.onState(true);
        } else if (type === 3) { // a message
          const tl = (body[0] << 8) | body[1];
          this.onMsg(dec.decode(body.slice(2, 2 + tl)), body.slice(2 + tl));
        }
      }
    };
    ws.onclose = () => { clearTimeout(giveUp); clearInterval(this.beat); if (this.up) { this.up = false; this.onState(false); } this.again(); };
    ws.onerror = () => { /* onclose follows */ };
  }
  again() { if (!this.closed) this.timer = setTimeout(() => this.open(), Math.min(8000, 700 * 2 ** this.tries++)); }
  send(topic, bytes) {
    if (!this.up || this.ws.readyState !== 1) return false;
    this.ws.send(packet(0x30, Uint8Array.from([...str(topic), ...bytes])));
    return true;
  }
  close() { this.closed = true; clearTimeout(this.timer); clearInterval(this.beat); try { this.ws.close(); } catch (e) { /* ignore */ } }
}
const relayOf = (id, override) => override || RELAYS[+id[1]] || RELAYS[0];

// which relay answers right now (the host picks; the table's id remembers)
export function pickRelay(override) {
  if (override) return Promise.resolve(0);
  return new Promise((done) => {
    let left = RELAYS.length, won = false;
    RELAYS.forEach((url, i) => {
      const r = new Relay(url, [], () => {}, (up) => { if (up && !won) { won = true; done(i); } r.close(); });
      setTimeout(() => { r.close(); if (!--left && !won) done(-1); }, 7000 + i * 400);
    });
  });
}

/* ---------- the host: this page is the table ---------- */

export class HostTable {
  // me: { name, photo }; on(message) gets the same messages a table server would send
  constructor(id, me, game, seats, on, relayUrl) {
    this.on = on; this.rev = 0; this.closed = false; this.lastOn = '';
    const saved = store.get('cards.host');
    this.ready = (async () => {
      this.sec = await tableSecrets(id);
      if (saved && saved.T.id === id) { this.T = saved.T; this.pair = saved.pair; this.rev = saved.rev || 0; } else { // the count goes on, or guests would take new pictures for old ones
        this.pair = await newPair();
        this.T = { id, game, seats, phase: 'lobby', players: [{ pid: 'host' + rid(4), name: me.name, photo: me.photo, miss: 0 }], g: null, deadline: 0, again: [] };
      }
      this.me = this.T.players[0].pid; // the host always holds the first seat
      this.keys = {};
      for (const p of this.T.players) { if (p.k) this.keys[p.pid] = await aes(unb64(p.k)); p.seen = Date.now(); }
      this.relay = new Relay(relayOf(id, relayUrl), [this.sec.topic + '/h'], (t, b) => this.hear(b), (up) => { if (up) this.cast(); else this.on({ t: 'lost' }); });
      this.tick = setInterval(() => this.beat(), 1000);
      this.cast();
    })();
  }
  seat(pid) { return this.T.players.findIndex((p) => p.pid === pid); }
  isOn(p) { return p.bot || p.pid === this.me || Date.now() - (p.seen || 0) < AWAY_MS; }
  save() { store.set('cards.host', { at: Date.now(), T: this.T, pair: this.pair, rev: this.rev }); }

  async tell(p, m, withTableKey) {
    if (p.pid === this.me) return this.on(m);
    const key = withTableKey ? this.sec.key : this.keys[p.pid];
    if (key) this.relay.send(this.sec.topic + '/g/' + p.pid, await seal(withTableKey ? 0 : 1, p.pid, key, m));
  }
  picture(p) {
    const T = this.T, you = this.seat(p.pid);
    return { t: 'table', trial: true, rev: this.rev, id: T.id, game: T.game, seats: T.seats, phase: T.phase, host: 0, you,
      players: T.players.map((q) => ({ name: q.name, photo: q.photo, on: this.isOn(q), gone: !!q.gone, bot: !!q.bot })),
      again: T.again.map((pid) => this.seat(pid)).filter((i) => i >= 0),
      view: T.g ? E.view(T.g, you) : null, deadline: T.phase === 'play' ? T.deadline : 0, turnMs: (T.g && T.g.think) || TURN_MS, now: Date.now() };
  }
  cast() {
    if (this.closed) return;
    this.rev++;
    this.lastOn = this.T.players.map((p) => +this.isOn(p)).join('');
    this.save();
    for (const p of this.T.players) if (!p.gone) this.tell(p, this.picture(p));
  }
  begin() {
    const T = this.T;
    T.players = T.players.filter((p) => !p.gone);
    for (const p of T.players) p.miss = 0;
    T.seats = T.players.length;
    T.g = E.create(T.game, T.players.length);
    T.phase = 'play'; T.again = [];
    this.moved();
  }
  moved() {
    const T = this.T;
    if (T.g.phase === 'over') { T.phase = 'over'; T.again = []; } else T.deadline = Date.now() + (T.g.phase === 'show' ? T.g.wait || SHOW_MS : T.g.think || TURN_MS);
  }
  // once a second: has someone's time run out, has someone come or gone
  // bridge needs all four: whoever leaves is replaced by a bot rather than dropped
  retire(p, seat) {
    const T = this.T;
    delete this.keys[p.pid];
    T.again = T.again.filter((x) => x !== p.pid);
    if (E.seatsFor(T.game).length === 1) { p.bot = true; p.photo = ''; return; }
    if (T.phase === 'play') E.forfeit(T.g, seat);
    p.gone = true;
  }
  beat() {
    const T = this.T;
    const bot = T.phase === 'play' && T.g.phase === 'play' ? E.botSeat(T.g, (i) => !!(T.players[i] && T.players[i].bot)) : -1;
    if (bot >= 0) {
      if (this.botSeq !== T.g.seq) { this.botSeq = T.g.seq; return; } // a second to "think"
      const s = bot;
      try { E.apply(T.g, s, E.botMove(T.g, s, Math.random, T.players[s].name)); } catch (e) { const auto = E.autoMove(T.g); E.apply(T.g, auto.seat, auto.action); }
      this.botSeq = -1;
      this.moved();
      return this.cast();
    }
    if (T.phase === 'play' && Date.now() >= T.deadline) {
      const auto = E.autoMove(T.g);
      if (auto.seat >= 0) {
        const p = T.players[auto.seat];
        p.miss = (p.miss || 0) + 1;
        if (p.miss >= (this.isOn(p) ? MISSES : MISSES - 1) && p.pid !== this.me) { this.retire(p, auto.seat); if (p.bot) return this.cast(); } else E.apply(T.g, auto.seat, auto.action);
      } else E.apply(T.g, auto.seat, auto.action);
      this.moved();
      return this.cast();
    }
    if (this.lastOn !== T.players.map((p) => +this.isOn(p)).join('')) this.cast();
  }

  // something arrived from a guest
  async hear(bytes) {
    const h = head(bytes), T = this.T;
    if (!h) return;
    if (h.kind === 0) { // a knock at the door, under the table key
      const m = await unseal(bytes, this.sec.key);
      if (!m || m.t !== 'hello' || m.pid !== h.pid || !/^[a-z0-9]{8}$/.test(m.pid) || typeof m.pub !== 'string') return;
      let p = T.players[this.seat(m.pid)];
      if (p && (p.gone || p.bot || p.pub !== m.pub)) return this.tell({ pid: m.pid }, { t: 'err', code: 'full' }, true); // a seat is never handed to a different key
      if (!p) {
        if (T.phase !== 'lobby' || T.players.length >= T.seats) return this.tell({ pid: m.pid }, { t: 'err', code: 'full' }, true);
        let k;
        try { k = await agree(this.pair.priv, m.pub); } catch (e) { return; }
        if (this.seat(m.pid) >= 0 || T.players.length >= T.seats) return; // someone else sat down meanwhile
        p = { pid: m.pid, pub: m.pub, k, miss: 0 };
        this.keys[p.pid] = await aes(unb64(k));
        T.players.push(p);
      }
      p.name = clean(m.name) || 'Player';
      p.photo = typeof m.photo === 'string' && m.photo.startsWith('https://t.me/') ? m.photo.slice(0, 300) : '';
      p.seen = Date.now();
      await this.tell(p, { t: 'welcome', pub: this.pair.pub }, true);
      if (T.phase === 'lobby' && T.players.length >= T.seats) this.begin();
      return this.cast();
    }
    const p = T.players[this.seat(h.pid)], key = this.keys[h.pid];
    if (!p || p.gone || p.bot || !key) return;
    const m = await unseal(bytes, key);
    if (!m) return;
    p.seen = Date.now();
    this.handle(p, m);
  }

  // one handler for the guests' messages and the host's own taps
  handle(p, m) {
    const T = this.T, you = this.seat(p.pid);
    if (m.t === 'ping') { if (m.rev !== this.rev) this.tell(p, this.picture(p)); return; }
    if (m.t === 'act' && T.phase === 'play') {
      if (m.n && m.n === p.lastN) return; // the same move, sent twice
      try { E.apply(T.g, you, m.a); } catch (e) { return this.tell(p, this.picture(p)); }
      p.lastN = m.n; p.miss = 0;
      this.moved();
    } else if (m.t === 'start' && T.phase === 'lobby' && p.pid === this.me && E.seatsFor(T.game).includes(T.players.length)) {
      this.begin();
    } else if (m.t === 'bot' && T.phase === 'lobby' && p.pid === this.me && T.players.length < T.seats) {
      T.players.push({ pid: 'bot' + rid(4), name: clean(m.name) || 'Bot', photo: '', bot: true, miss: 0 });
      if (T.players.length >= T.seats) this.begin();
    } else if (m.t === 'unbot' && T.phase === 'lobby' && p.pid === this.me && T.players[m.seat] && T.players[m.seat].bot) {
      T.players.splice(m.seat, 1);
    } else if (m.t === 'again' && T.phase === 'over') {
      if (!T.again.includes(p.pid)) T.again.push(p.pid);
      const here = T.players.filter((q) => !q.gone && this.isOn(q));
      if (here.length >= 2 && here.every((q) => q.bot || T.again.includes(q.pid))) {
        T.players.forEach((q, i) => { if (!q.gone && !this.isOn(q)) this.retire(q, i); });
        this.begin();
      }
    } else if (m.t === 'leave') {
      if (T.phase === 'lobby') { T.players.splice(you, 1); delete this.keys[p.pid]; } else {
        this.retire(p, you);
        if (T.phase === 'play') this.moved();
      }
    } else if (m.t === 'chat') {
      const text = clean(m.text, 200);
      if (!text || Date.now() - (p.said || 0) < 700) return;
      p.said = Date.now();
      for (const q of T.players) if (!q.gone) this.tell(q, { t: 'chat', from: you, text });
      return;
    } else return;
    this.cast();
  }

  // the same calls the page makes on a server table
  send(m) { this.ready.then(() => { if (!this.closed) this.handle(this.T.players[0], m); }); }
  act(a) { this.send({ t: 'act', a }); }
  again() { this.send({ t: 'again' }); }
  async leave() {
    await this.ready;
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.tick);
    store.del('cards.host');
    // the table goes with the host: everyone is told it has closed
    for (let i = 0; i < 3; i++) { // said three times: the relay may lose one
      await Promise.all(this.T.players.filter((p) => !p.gone && p.pid !== this.me).map((p) => this.tell(p, { t: 'err', code: 'gone' })));
      await new Promise((r) => setTimeout(r, 250));
    }
    this.relay.close();
  }
}

/* ---------- a guest: this page sits at someone else's table ---------- */

export class GuestTable {
  constructor(id, me, on, relayUrl) {
    this.id = id; this.me = me; this.on = on; this.closed = false; this.rev = -1; this.key = null; this.heard = Date.now(); this.away = false; this.n = 0; this.pending = null;
    this.ready = (async () => {
      this.sec = await tableSecrets(id);
      this.self = store.get('cards.seat.' + id);
      if (!this.self) { this.self = { pid: rid(8, 'abcdefghijklmnopqrstuvwxyz0123456789'), ...(await newPair()), at: Date.now() }; store.set('cards.seat.' + id, this.self); }
      this.relay = new Relay(relayOf(id, relayUrl), [this.sec.topic + '/g/' + this.self.pid], (t, b) => this.hear(b), (up) => { if (up) this.hello(); else this.on({ t: 'lost' }); });
      this.tick = setInterval(() => this.beat(), 1000);
    })();
  }
  async hello() {
    const m = { t: 'hello', pid: this.self.pid, pub: this.self.pub, name: this.me.name, photo: this.me.photo };
    this.relay.send(this.sec.topic + '/h', await seal(0, this.self.pid, this.sec.key, m));
  }
  async say(m) {
    if (this.key) this.relay.send(this.sec.topic + '/h', await seal(1, this.self.pid, this.key, m));
  }
  beat() {
    if (this.closed) return;
    const now = Date.now();
    this.clock = (this.clock || 0) + 1;
    if (this.rev < 0) { if (this.clock % 2 === 1) this.hello(); } // keep knocking until the table answers
    else if (this.clock % (PING_MS / 1000) === 0) this.say({ t: 'ping', rev: this.rev });
    if (this.pending && now - this.pending.at > 2000 && this.pending.tries < 6) { this.pending.at = now; this.pending.tries++; this.say(this.pending.m); }
    // a wish to play again is repeated until the table shows it
    const T = this.last;
    if (this.wantAgain && T && T.phase === 'over' && !T.again.includes(T.you)) { if (this.clock % 2 === 0) this.say({ t: 'again' }); } else if (T && T.phase !== 'over') this.wantAgain = false;
    const away = now - this.heard > AWAY_MS;
    if (away !== this.away) { this.away = away; this.on({ t: away ? 'away' : 'back' }); }
  }
  async hear(bytes) {
    const h = head(bytes);
    if (!h || h.pid !== this.self.pid || this.closed) return;
    const m = await unseal(bytes, h.kind === 0 ? this.sec.key : this.key);
    if (!m) { if (h.kind === 1) this.hello(); return; } // a picture we cannot open: ask for the key again
    this.heard = Date.now();
    if (m.t === 'welcome') {
      try { this.key = await aes(unb64(await agree(this.self.priv, m.pub))); } catch (e) { /* a bad key: keep knocking */ }
      return;
    }
    if (m.t === 'err') { if (['full', 'gone'].includes(m.code)) this.stop(); return this.on(m); }
    if (m.t === 'table') {
      if (m.rev <= this.rev && m.rev > this.rev - 1000) return; // an older picture arriving late
      if (m.rev !== this.rev) this.pending = null;
      this.rev = m.rev;
      this.last = m;
    }
    this.on(m);
  }
  send(m) { if (m.t !== 'invite') this.ready.then(() => this.say(m)); }
  act(a) { const m = { t: 'act', a, n: ++this.n + ':' + this.rev }; this.pending = { m, at: Date.now(), tries: 0 }; this.send(m); }
  again() { this.wantAgain = true; this.send({ t: 'again' }); }
  stop() { this.closed = true; clearInterval(this.tick); store.del('cards.seat.' + this.id); setTimeout(() => this.relay && this.relay.close(), 300); }
  async leave() {
    await this.ready;
    if (this.closed) return;
    this.closed = true; clearInterval(this.tick);
    for (let i = 0; i < 3; i++) { await this.say({ t: 'leave' }); await new Promise((r) => setTimeout(r, 250)); } // said three times: the relay may lose one
    this.stop();
  }
}
