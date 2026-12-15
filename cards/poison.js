// Poison, an Atumaa original. Everyone holds four Diamonds and four Poisons and plays six
// rounds; two cards are never used. Each round every player slides one card, face down, to
// another player, who accepts it or returns it without seeing it. Whoever reads the other
// right takes the points: the recipient for accepting a Diamond or returning a Poison, the
// sender for a Diamond that came back or a Poison that was accepted. Once in a match a player
// may put the Golden Seal on a card: that one counts double, and the recipient sees the seal.
//
// Nothing is shown until everyone has decided, so the choices are made one after another here
// (the table has one turn at a time) without anyone learning anything early.
//
// Same shape as the other games: create, legal, apply, forfeit, view, autoMove, botMove.

export const ROUNDS = 6, EACH = 4, POINTS = 2;
// who scores: [sender, recipient] for a Diamond or Poison that was accepted or returned
const PAY = { da: [0, 1], dr: [1, 0], pa: [1, 0], pr: [0, 1] };
export function rules(o) { if (o && o.pay) Object.assign(PAY, o.pay); } // for the test bench only

const fail = (code) => { throw new Error(code); };
const say = (st, ev) => { st.seq++; st.ev = { ...ev, seq: st.seq }; };
// round by round each player sends to the next one along, then the one after: everyone sends one and receives one
export const target = (st, i) => (i + 1 + (st.round % (st.n - 1))) % st.n;
const sender = (st, j) => st.players.findIndex((p, i) => target(st, i) === j);
const order = (st) => Array.from({ length: st.n }, (_, k) => (st.starter + k) % st.n);

export function create(game, n, rnd) {
  const st = { game, n, seq: 0, phase: 'play', stage: 'offer', round: 0, rounds: ROUNDS, starter: Math.floor(rnd() * n), turn: -1, last: null, log: [], ev: null, result: null, think: 45000,
    players: Array.from({ length: n }, () => ({ d: EACH, p: EACH, seal: true, score: 0, offer: null, dec: null, out: false })) };
  st.turn = st.starter;
  return st;
}

export function legal(st, seat) {
  if (st.phase !== 'play' || seat !== st.turn) return [];
  const me = st.players[seat];
  if (st.stage === 'decide') return [{ t: 'accept' }, { t: 'return' }];
  const out = [];
  for (const c of ['d', 'p']) if (me[c] > 0) { out.push({ t: 'offer', c, seal: false }); if (me.seal) out.push({ t: 'offer', c, seal: true }); }
  return out;
}

function finish(st, left) {
  const best = Math.max(...st.players.filter((p) => !p.out).map((p) => p.score));
  const top = st.players.map((p, i) => (!p.out && p.score === best ? i : -1)).filter((i) => i >= 0);
  st.phase = 'over'; st.turn = -1;
  st.result = { winner: top.length === 1 ? top[0] : null, tie: top.length > 1 ? top : null, scores: st.players.map((p) => p.score), ...(left ? { left: true } : {}) };
}

function reveal(st) {
  const shown = [];
  for (let i = 0; i < st.n; i++) {
    const j = target(st, i), o = st.players[i].offer, took = st.players[j].dec === 'a';
    const pay = PAY[o.c + (took ? 'a' : 'r')], pts = POINTS * (o.seal ? 2 : 1);
    st.players[i].score += pay[0] * pts; st.players[j].score += pay[1] * pts;
    shown.push({ from: i, to: j, c: o.c, seal: o.seal, took, pts, win: pay[1] ? j : i });
  }
  st.last = shown;
  st.log.push(shown.map((x) => [x.from, x.to, x.c, x.took ? 1 : 0, x.seal ? 1 : 0]));
  for (const p of st.players) { p.offer = null; p.dec = null; }
  st.round++;
  say(st, { t: 'reveal', round: st.round });
  if (st.round >= st.rounds) return finish(st);
  st.stage = 'offer'; st.starter = (st.starter + 1) % st.n; st.turn = st.starter;
}

export function apply(st, seat, a) {
  if (st.phase !== 'play') fail('over');
  if (seat !== st.turn) fail('turn');
  const me = st.players[seat];
  if (st.stage === 'offer') {
    if (a.t !== 'offer' || (a.c !== 'd' && a.c !== 'p') || me[a.c] < 1 || (a.seal && !me.seal)) fail('move');
    me[a.c]--; me.offer = { c: a.c, seal: !!a.seal }; if (a.seal) me.seal = false;
    say(st, { t: 'offer', seat, to: target(st, seat), seal: !!a.seal });
    const next = order(st).find((i) => !st.players[i].offer);
    if (next !== undefined) st.turn = next; else { st.stage = 'decide'; st.turn = st.starter; }
    return;
  }
  if (a.t !== 'accept' && a.t !== 'return') fail('move');
  me.dec = a.t === 'accept' ? 'a' : 'r';
  say(st, { t: 'decided', seat });
  const next = order(st).find((i) => !st.players[i].dec);
  if (next !== undefined) st.turn = next; else reveal(st);
}

// someone leaves for good: the match stops there and the best score among those who stayed wins
export function forfeit(st, seat) {
  const p = st.players[seat];
  if (!p || p.out || st.phase === 'over') return;
  p.out = true; p.left = true;
  say(st, { t: 'left', seat });
  finish(st, true);
}

export function view(st, seat) {
  const me = st.players[seat], mine = st.phase === 'play' && seat === st.turn;
  const v = { game: st.game, n: st.n, seq: st.seq, phase: st.phase, stage: st.stage, turn: st.turn, round: Math.min(st.round + 1, st.rounds), rounds: st.rounds, ev: st.ev, result: st.result, last: st.last,
    legal: me ? legal(st, seat) : [],
    players: st.players.map((p, i) => ({ n: p.d + p.p, score: p.score, seal: p.seal, offered: !!p.offer, decided: !!p.dec, out: p.out, sealed: !!(p.offer && p.offer.seal), ...(i === seat ? { d: p.d, p: p.p } : {}) })) };
  if (me && st.phase === 'play') {
    v.to = target(st, seat);                                   // who my card goes to this round
    v.from = sender(st, seat);                                 // whose card comes to me
    v.sent = me.offer ? { c: me.offer.c, seal: me.offer.seal } : null;
    v.incoming = st.stage === 'decide' ? { from: v.from, seal: st.players[v.from].offer.seal } : null;
    v.mine = mine;
  }
  return v;
}

/* ---------- bots ---------- */
// A bot keeps both kinds in hand as long as it can (a hand of one kind is an open book), leans a
// little towards whichever it has more of, and when deciding counts what the sender has left.
export function botMove(st, seat, rnd) {
  const me = st.players[seat];
  if (st.stage === 'offer') {
    const left = st.rounds - st.round;                          // rounds still to play, this one included
    let pd = me.d / (me.d + me.p);
    if (me.d <= 1 && left > 1 && me.p > 1) pd = 0.12;           // do not run out of Diamonds early
    if (me.p <= 1 && left > 1 && me.d > 1) pd = 0.88;
    const c = me.d === 0 ? 'p' : me.p === 0 ? 'd' : rnd() < pd ? 'd' : 'p';
    return { t: 'offer', c, seal: me.seal && rnd() < 1 / left };
  }
  const s = st.players[sender(st, seat)], o = s.offer;           // the bot may not look at o.c: only at what is public
  const d = s.d + (o.c === 'd' ? 1 : 0), p = s.p + (o.c === 'p' ? 1 : 0); // what the sender held before this card (everyone can count it)
  const pPoison = Math.min(0.85, Math.max(0.15, p / (d + p)));
  return { t: rnd() < pPoison ? 'return' : 'accept' };
}

export function autoMove(st) { return { seat: st.turn, action: botMove(st, st.turn, Math.random) }; }

/* ---------- the sealed gift: one card, one decision, sent as an invitation ---------- */
// the lines a sender may write on the envelope (the page shows them, the server sends them)
export const NOTES = {
  en: ['From the bottom of my heart ❤️', 'You deserve this.', 'Trust me.', 'For my favourite person.', 'I remember what you did last time.', 'Friends forever 😇', 'Revenge is sweet.'],
  ru: ['От всего сердца ❤️', 'Ты это заслужил.', 'Доверься мне.', 'Самому любимому человеку.', 'Я помню, что было в прошлый раз.', 'Друзья навсегда 😇', 'Месть сладка.'],
};
// did the one who opened it read the sender right
export const giftRead = (card, took) => (card === 'd') === !!took;
