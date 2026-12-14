// Atumaa card table: a Cloudflare Worker that seats friends at one table and runs the game.
// One Durable Object per table holds the deck and every hand, checks each move against the
// rules in cards/engine.js, and sends each player only what they are allowed to see.
//
// Bindings: a Durable Object namespace TABLE (class Table), the secret BOT_TOKEN.
// Optional variables: ALLOW_ORIGIN (default https://atumaa.com), BOT_NAME (atumaa_ai_bot),
// APP_NAME (play), DEV ("1" accepts unsigned test players; never set it on the live server).
//
//   POST /table  { auth, game, seats }   -> { id }
//   GET  /ws?table=ID  (WebSocket)       first message { t:'hello', auth }
//
// The player sends: hello, start, act { a }, again, leave, chat { text }, invite { lang }.
// The server sends: table (the whole picture for that player), chat, invite { prepared }, err { code }.

import * as E from '../../cards/engine.js';

E.tune({ nodes: 350 });        // the board-game bots think briefly here: the server's time is short
const TURN_MS = 40000;          // time for one move
const BOT_MS = 1200;            // how long a bot "thinks"
const SHOW_MS = 4500;           // how long a finished round of 21 stays on the table
const LOBBY_MS = 30 * 60000;    // an invitation nobody took up
const OVER_MS = 15 * 60000;     // a finished game waiting for a rematch
const AUTH_MS = 24 * 3600000;   // how old a Telegram sign-in may be
const PASS_MS = 7 * 24 * 3600000; // how long a guest pass lasts
const GATE_MAX = 20;             // tables opened and passes taken per minute from one address
const MISSES = 3;               // moves missed in a row before a player is counted out (2 if offline)

const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const clean = (s, n = 24) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const enc = new TextEncoder();

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}

// Who is this? Telegram signs the mini app's launch data with the bot's token; only a player
// whose data carries a valid signature is let in.
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return !d; };

// A guest pass: for someone playing in a browser, outside Telegram. The server makes up a
// seat number for them and signs it, so the pass cannot be forged or turned into someone
// else's. It proves nothing about who the person is, only that it is the same browser.
const passKey = (env) => (env.BOT_TOKEN ? hmac(env.BOT_TOKEN, 'guest-pass') : env.DEV === '1' ? hmac('dev', 'guest-pass') : null);
async function passFor(uid, env) {
  const key = await passKey(env);
  if (!key) return null;
  const exp = Date.now() + PASS_MS;
  return { pass: `guest:${uid}:${exp}:${hex(await hmac(key, uid + ':' + exp))}`, exp };
}
async function guestOf(auth, env) {
  const m = /^guest:(g[a-z0-9]{16}):(\d{13}):([0-9a-f]{64})$/.exec(auth), key = m && await passKey(env);
  if (!key || Number(m[2]) < Date.now() || !same(hex(await hmac(key, m[1] + ':' + m[2])), m[3])) return null;
  return m[1];
}

async function identify(auth, env, name) {
  if (typeof auth !== 'string' || !auth || auth.length > 4096) return null;
  if (auth.startsWith('guest:')) {
    const uid = await guestOf(auth, env);
    return uid ? { uid, name: clean(name) || 'Guest', photo: '' } : null;
  }
  if (env.DEV === '1' && auth.startsWith('dev:')) {
    const [, id, name] = auth.split(':');
    return /^[a-z0-9]{1,16}$/i.test(id || '') ? { uid: 'd' + id, name: clean(name) || 'Guest', photo: '' } : null;
  }
  if (!env.BOT_TOKEN) return null;
  try {
    const p = new URLSearchParams(auth), hash = p.get('hash') || '';
    p.delete('hash');
    const check = [...p.entries()].map(([k, v]) => k + '=' + v).sort().join('\n');
    const sig = await hmac(await hmac('WebAppData', env.BOT_TOKEN), check);
    if (!same(hex(sig), hash)) return null;
    if (Math.abs(Date.now() - Number(p.get('auth_date')) * 1000) > AUTH_MS) return null;
    const u = JSON.parse(p.get('user'));
    if (!Number.isSafeInteger(u.id)) return null;
    const photo = typeof u.photo_url === 'string' && u.photo_url.startsWith('https://t.me/') ? u.photo_url : '';
    return { uid: 't' + u.id, tg: u.id, name: clean(u.first_name) || 'Player', photo };
  } catch (e) { return null; }
}

function cors(request, env) {
  const allow = env.ALLOW_ORIGIN || 'https://atumaa.com', origin = request.headers.get('origin') || '';
  return { ok: env.DEV === '1' || origin === allow, headers: { 'access-control-allow-origin': env.DEV === '1' ? origin || '*' : allow, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' } };
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url), c = cors(request, env);
    if (request.method === 'OPTIONS') return json({}, 200, c.headers);
    if (!c.ok) return json({ error: 'origin' }, 403, c.headers);

    // opening tables and taking passes is rationed per address, so nobody can flood the server
    // (one small counter object per address; see Table.fetch)
    const rationed = async () => {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      try { return (await env.TABLE.get(env.TABLE.idFromName('gate:' + ip)).fetch('https://table/gate')).status === 429; } catch (e) { return false; }
    };

    if (url.pathname === '/guest' && request.method === 'POST') {
      if (await rationed()) return json({ error: 'slow down' }, 429, c.headers);
      let body = {};
      try { body = await request.json(); } catch (e) { /* no old pass */ }
      // an old pass that still holds keeps its seat number, so a reload returns to the same seat
      const uid = (typeof body.pass === 'string' && await guestOf(body.pass, env)) || 'g' + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      const made = await passFor(uid, env);
      return made ? json(made, 200, c.headers) : json({ error: 'failed' }, 500, c.headers);
    }

    if (url.pathname === '/table' && request.method === 'POST') {
      if (await rationed()) return json({ error: 'slow down' }, 429, c.headers);
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, c.headers); }
      const user = await identify(body.auth, env, body.name);
      if (!user) return json({ error: 'auth' }, 401, c.headers);
      const seats = Number(body.seats);
      if (!E.GAMES.includes(body.game) || !E.seatsFor(body.game).includes(seats)) return json({ error: 'setup' }, 400, c.headers);
      const id = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
      const made = await env.TABLE.get(env.TABLE.idFromName(id)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ id, game: body.game, seats, user }) });
      return made.ok ? json({ id }, 200, c.headers) : json({ error: 'failed' }, 500, c.headers);
    }

    if (url.pathname === '/ws' && request.headers.get('upgrade') === 'websocket') {
      const id = url.searchParams.get('table') || '';
      if (!/^[a-z0-9]{6,16}$/.test(id)) return json({ error: 'table' }, 400, c.headers);
      return env.TABLE.get(env.TABLE.idFromName(id)).fetch(request);
    }
    return json({ error: 'not found' }, 404, c.headers);
  },
};

export class Table {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.T = undefined; }

  async load() {
    if (this.T === undefined) this.T = (await this.ctx.storage.get('T')) || null;
    return this.T;
  }
  async save() {
    const T = this.T;
    await this.ctx.storage.put('T', T);
    const wake = T.phase === 'lobby' ? T.made + LOBBY_MS : T.phase === 'play' ? T.deadline : T.overAt + OVER_MS;
    await this.ctx.storage.setAlarm(wake);
  }
  async drop() {
    for (const ws of this.ctx.getWebSockets()) { this.tell(ws, { t: 'err', code: 'gone' }); try { ws.close(1000, 'gone'); } catch (e) { /* already closed */ } }
    this.T = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  tell(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { /* gone */ } }
  who(ws) { const a = ws.deserializeAttachment(); return a ? a.uid : null; }
  online() { return new Set(this.ctx.getWebSockets().map((ws) => this.who(ws)).filter(Boolean)); }
  seat(uid) { return this.T.players.findIndex((p) => p.uid === uid); }

  // everyone gets the same table, each with their own hand
  cast() {
    const T = this.T, on = this.online();
    const players = T.players.map((p) => ({ name: p.name, photo: p.photo, on: !!p.bot || on.has(p.uid), gone: !!p.gone, bot: !!p.bot }));
    const again = T.again.map((uid) => this.seat(uid)).filter((i) => i >= 0);
    for (const ws of this.ctx.getWebSockets()) {
      const uid = this.who(ws);
      if (!uid) continue;
      const you = this.seat(uid);
      this.tell(ws, { t: 'table', id: T.id, game: T.game, seats: T.seats, phase: T.phase, host: this.seat(T.host), you, players, again,
        view: T.g ? E.view(T.g, you) : null, deadline: T.phase === 'play' ? T.deadline : 0, turnMs: (T.g && T.g.think) || TURN_MS, now: Date.now() });
    }
  }

  begin() {
    const T = this.T;
    T.players = T.players.filter((p) => !p.gone);
    for (const p of T.players) p.miss = 0;
    T.seats = T.players.length;
    T.g = E.create(T.game, T.players.length, rnd);
    T.phase = 'play';
    T.again = [];
    this.moved();
  }
  // after anything changes in the game: is it over, and when does the clock next run out
  moved() {
    const T = this.T;
    if (T.g.phase === 'over') { T.phase = 'over'; T.overAt = Date.now(); T.again = []; } else T.deadline = Date.now() + (T.g.phase === 'show' ? T.g.wait || SHOW_MS : this.botTurn() ? BOT_MS : T.g.think || TURN_MS);
  }
  botTurn() { const T = this.T, p = T.g && T.g.phase === 'play' ? T.players[T.g.turn] : null; return !!(p && p.bot); }
  // bridge needs all four: whoever leaves is replaced by a bot rather than dropped
  retire(p, seat) {
    const T = this.T;
    T.again = T.again.filter((x) => x !== p.uid);
    if (E.seatsFor(T.game).length === 1) { p.bot = true; p.photo = ''; p.uid = 'bot' + Math.random().toString(36).slice(2, 8); return; }
    if (T.phase === 'play') E.forfeit(T.g, seat, rnd);
    p.gone = true;
  }
  nobody() { return this.T.players.every((p) => p.gone || p.bot); }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/gate') { // not a table: this object only counts one address's requests, minute by minute
      const minute = Math.floor(Date.now() / 60000);
      if (this.minute !== minute) { this.minute = minute; this.hits = 0; }
      return new Response('', { status: ++this.hits > GATE_MAX ? 429 : 200 });
    }
    if (url.pathname === '/init') {
      if (await this.load()) return new Response('taken', { status: 409 });
      const b = await request.json();
      this.T = { id: b.id, game: b.game, seats: b.seats, host: b.user.uid, phase: 'lobby', made: Date.now(), players: [], g: null, deadline: 0, overAt: 0, again: [] };
      await this.save();
      return new Response('ok');
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (typeof raw !== 'string' || raw.length > 6000 || !m || typeof m.t !== 'string') return;
    const T = await this.load();
    const refuse = (code) => { this.tell(ws, { t: 'err', code }); try { ws.close(1000, code); } catch (e) { /* closed */ } };
    if (!T) return refuse('gone');

    if (m.t === 'hello') {
      const user = await identify(m.auth, this.env, m.name);
      if (!user) return refuse('auth');
      let i = this.seat(user.uid);
      if (i < 0 || T.players[i].gone) {
        if (T.phase !== 'lobby' || T.players.length >= T.seats) return refuse('full');
        T.players.push({ uid: user.uid, tg: user.tg || 0, name: user.name, photo: user.photo, miss: 0 });
      } else Object.assign(T.players[i], { name: user.name, photo: user.photo });
      // one seat, one connection: a second window takes over from the first
      for (const other of this.ctx.getWebSockets()) if (other !== ws && this.who(other) === user.uid) { try { other.close(1000, 'moved'); } catch (e) { /* closed */ } }
      ws.serializeAttachment({ uid: user.uid });
      if (T.phase === 'lobby' && T.players.length >= T.seats) this.begin();
      await this.save();
      return this.cast();
    }

    const uid = this.who(ws), you = uid ? this.seat(uid) : -1;
    if (you < 0) return;
    const me = T.players[you];

    if (m.t === 'act' && T.phase === 'play') {
      try { E.apply(T.g, you, m.a, rnd); } catch (e) { return this.tell(ws, { t: 'err', code: 'move' }); }
      me.miss = 0;
      this.moved();
    } else if (m.t === 'start' && T.phase === 'lobby' && uid === T.host && E.seatsFor(T.game).includes(T.players.length)) {
      this.begin();
    } else if (m.t === 'bot' && T.phase === 'lobby' && uid === T.host && T.players.length < T.seats) {
      T.players.push({ uid: 'bot' + Math.random().toString(36).slice(2, 8), tg: 0, name: clean(m.name, 24) || 'Bot', photo: '', bot: true, miss: 0 });
      if (T.players.length >= T.seats) this.begin();
    } else if (m.t === 'again' && T.phase === 'over') {
      if (!T.again.includes(uid)) T.again.push(uid);
      // everyone still here has to agree; people who closed the game are not waited for
      const on = this.online(), here = T.players.filter((p) => !p.gone && (p.bot || on.has(p.uid)));
      if (here.length >= 2 && here.every((p) => p.bot || T.again.includes(p.uid))) {
        T.players.forEach((p, i) => { if (!p.gone && !p.bot && !on.has(p.uid)) this.retire(p, i); });
        this.begin();
      }
    } else if (m.t === 'leave') {
      ws.serializeAttachment(null);
      try { ws.close(1000, 'left'); } catch (e) { /* closed */ }
      if (T.phase === 'lobby') {
        T.players.splice(you, 1);
        if (this.nobody()) return this.drop();
        if (T.host === uid) T.host = T.players.find((p) => !p.bot).uid;
      } else {
        this.retire(me, you);
        if (this.nobody()) return this.drop();
        if (T.phase === 'play') this.moved();
      }
    } else if (m.t === 'chat') {
      const text = clean(m.text, 200), now = Date.now();
      if (!text || now - (me.said || 0) < 700) return;
      me.said = now;
      for (const other of this.ctx.getWebSockets()) if (this.who(other)) this.tell(other, { t: 'chat', from: you, text });
      return;
    } else if (m.t === 'invite') {
      return this.tell(ws, { t: 'invite', prepared: await this.invitation(me, m.lang === 'ru' ? 'ru' : 'en') });
    } else return;

    await this.save();
    this.cast();
  }

  async webSocketClose() { if (await this.load()) this.cast(); }
  async webSocketError() { if (await this.load()) this.cast(); }

  // the clock: a move nobody made, a round of 21 to clear away, a table nobody came back to
  async alarm() {
    const T = await this.load(), now = Date.now();
    if (!T) return;
    if (T.phase === 'lobby') { if (now >= T.made + LOBBY_MS) return this.drop(); return this.save(); }
    if (T.phase === 'over') { if (now >= T.overAt + OVER_MS) return this.drop(); return this.save(); }
    if (now < T.deadline - 50) return this.save();
    if (this.botTurn()) {
      const s = T.g.turn;
      try { E.apply(T.g, s, E.botMove(T.g, s, rnd), rnd); } catch (e) { const a = E.autoMove(T.g); E.apply(T.g, a.seat, a.action, rnd); }
      this.moved();
      await this.save();
      return this.cast();
    }
    const auto = E.autoMove(T.g);
    if (auto.seat >= 0) {
      const p = T.players[auto.seat];
      p.miss = (p.miss || 0) + 1;
      if (p.miss >= (this.online().has(p.uid) ? MISSES : MISSES - 1)) { this.retire(p, auto.seat); if (this.nobody()) return this.drop(); } else E.apply(T.g, auto.seat, auto.action, rnd);
    } else E.apply(T.g, auto.seat, auto.action, rnd);
    this.moved();
    await this.save();
    this.cast();
  }

  // The invitation card: Telegram keeps a message the bot prepared, and the mini app lets the
  // player choose the chat it goes to. The button brings whoever taps it to this table.
  async invitation(player, lang) {
    const T = this.T, env = this.env;
    if (!env.BOT_TOKEN || !player.tg) return null;
    const names = { en: { durak: 'Durak', 21: 'Blackjack (21)', bust: 'Bust', seka: 'Seka', poker: 'Poker', bridge: 'Bridge', chess: 'Chess', checkers: 'Checkers', backgammon: 'Backgammon' }, ru: { durak: 'Дурак', 21: 'Очко (21)', bust: 'Перебор', seka: 'Сека', poker: 'Покер', bridge: 'Бридж', chess: 'Шахматы', checkers: 'Шашки', backgammon: 'Нарды' } };
    const board = E.BOARD.includes(T.game);
    const caption = lang === 'ru'
      ? (board ? `♟ ${player.name} зовёт сыграть: «${names.ru[T.game]}», один на один. Место ждёт.` : `🃏 ${player.name} зовёт за стол: «${names.ru[T.game]}», мест: ${T.seats}. Садитесь, пока стол свободен.`)
      : (board ? `♟ ${player.name} invites you to a game of ${names.en[T.game]}, one on one. Your seat is waiting.` : `🃏 ${player.name} invites you to the table: ${names.en[T.game]}, ${T.seats} seats. Sit down while there is room.`);
    const link = `https://t.me/${env.BOT_NAME || 'atumaa_ai_bot'}/${env.APP_NAME || 'play'}?startapp=t-${T.id}`;
    const picture = (env.ALLOW_ORIGIN || 'https://atumaa.com') + '/cards/invite.jpg';
    const result = { type: 'photo', id: T.id + Date.now().toString(36), photo_url: picture, thumbnail_url: picture, photo_width: 1200, photo_height: 800, caption,
      reply_markup: { inline_keyboard: [[{ text: lang === 'ru' ? 'Сесть за стол' : 'Join the table', url: link }]] } };
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/savePreparedInlineMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ user_id: player.tg, result, allow_user_chats: true, allow_group_chats: true, allow_bot_chats: false, allow_channel_chats: false }) });
      const j = await r.json();
      return j.ok ? j.result.id : null;
    } catch (e) { return null; }
  }
}
