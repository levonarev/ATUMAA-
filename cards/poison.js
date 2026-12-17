// Poison, an Atumaa original. Everyone holds four Diamonds and four Poisons and plays six
// rounds; two cards are never used. Each round every player slides one card, face down, to
// another player, who accepts it or returns it without seeing it. Whoever reads the other
// right takes the points: the recipient for accepting a Diamond or returning a Poison, the
// sender for a Diamond that came back or a Poison that was accepted. Once in a match a player
// may put the Golden Seal on a card: that one counts double, and the recipient sees the seal.
//
// Everyone chooses at the same time and nothing is shown until all have chosen. A match that
// ends level is settled by one last envelope between two of the leaders (sudden death).
//
// Same shape as the other games: create, legal, apply, forfeit, view, autoMove, botMove.

export const ROUNDS = 6, EACH = 4, POINTS = 2;
// who scores: [sender, recipient] for a Diamond or Poison that was accepted or returned
const PAY = { da: [0, 1], dr: [1, 0], pa: [1, 0], pr: [0, 1] };
export function rules(o) { if (o && o.pay) Object.assign(PAY, o.pay); } // for the test bench only
// the Whisper: a line a sender may put on a card, one tap, no typing
export const WHISPERS = {
  en: ['Trust me.', 'This one is safe.', 'I promise.', 'You know what to do.', 'This is for last time.', 'Would I lie to you?', '😇', '😈'],
  ru: ['Доверься мне.', 'Эта безопасная.', 'Обещаю.', 'Ты знаешь, что делать.', 'Это за прошлый раз.', 'Разве я совру?', '😇', '😈'],
};
const NW = WHISPERS.en.length;

const fail = (code) => { throw new Error(code); };
const say = (st, ev) => { st.seq++; st.ev = { ...ev, seq: st.seq }; };
// Round by round each player sends to the next one along, then the one after: everyone sends one
// and receives one. Sudden death is among those level at the top: two of them share one envelope,
// three or four send round a ring.
export function target(st, i) {
  if (!st.sudden) return (i + 1 + (st.round % (st.n - 1))) % st.n;
  const q = st.sudden.seats, k = q.indexOf(i);
  if (k < 0) return -1;
  return q.length === 2 ? (k === 0 ? q[1] : -1) : q[(k + 1) % q.length]; // two: one envelope; more: a ring, everyone sends and receives
}
const sender = (st, j) => st.players.findIndex((p, i) => target(st, i) === j);
const order = (st) => Array.from({ length: st.n }, (_, k) => (st.starter + k) % st.n);
// Everyone chooses at the same time: these are the seats still to choose in this step.
// Nothing is shown until the step is complete, so the order they answer in tells nobody anything.
export function waiting(st) {
  if (st.phase !== 'play') return [];
  if (st.sudden) return st.sudden.seats.filter((i) => (st.stage === 'offer' ? target(st, i) >= 0 && !st.players[i].offer : sender(st, i) >= 0 && !st.players[i].dec));
  return order(st).filter((i) => (st.stage === 'offer' ? !st.players[i].offer : !st.players[i].dec));
}

export function create(game, n, rnd) {
  const st = { game, n, seq: 0, phase: 'play', stage: 'offer', round: 0, rounds: ROUNDS, starter: Math.floor(rnd() * n), turn: -1, last: null, log: [], ev: null, result: null, think: 45000, sudden: null,
    players: Array.from({ length: n }, () => ({ d: EACH, p: EACH, seal: true, score: 0, offer: null, dec: null, out: false })) };
  st.turn = st.starter;
  return st;
}

export function legal(st, seat) {
  if (!waiting(st).includes(seat)) return [];
  const me = st.players[seat];
  if (st.stage === 'decide') return [{ t: 'accept' }, { t: 'return' }];
  if (st.sudden) return [{ t: 'offer', c: 'd', seal: false }, { t: 'offer', c: 'p', seal: false }]; // a fresh choice, whatever is left in hand
  const out = [];
  for (const c of ['d', 'p']) if (me[c] > 0) { out.push({ t: 'offer', c, seal: false }); if (me.seal) out.push({ t: 'offer', c, seal: true }); }
  return out;
}

function end(st, winner, tie, extra) {
  st.phase = 'over'; st.turn = -1;
  st.result = { winner, tie, scores: st.players.map((p) => p.score), ...extra };
}
// Level at the top after the last round: sudden death among everyone who is level. It runs
// until one of them is ahead; after SUDDEN_MAX rounds still level, they share the victory.
export const SUDDEN_MAX = 3;
function shuffled(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startSudden(st, seats, n, rnd = Math.random) {
  st.sudden = { seats: shuffled(seats, rnd), n }; st.stage = 'offer'; st.turn = waiting(st)[0];
  say(st, { t: 'sudden', seats: st.sudden.seats, n });
}
function finish(st, left, rnd = Math.random) {
  const best = Math.max(...st.players.filter((p) => !p.out).map((p) => p.score));
  const top = st.players.map((p, i) => (!p.out && p.score === best ? i : -1)).filter((i) => i >= 0);
  if (top.length === 1 || left) return end(st, top.length === 1 ? top[0] : null, top.length > 1 ? top : null, left ? { left: true } : {});
  startSudden(st, top, 1, rnd);
}

function reveal(st, rnd) {
  const shown = [];
  for (let i = 0; i < st.n; i++) {
    const j = target(st, i); if (j < 0) continue;
    const o = st.players[i].offer, took = st.players[j].dec === 'a';
    const pay = PAY[o.c + (took ? 'a' : 'r')], pts = st.sudden ? 0 : POINTS * (o.seal ? 2 : 1);
    st.players[i].score += pay[0] * pts; st.players[j].score += pay[1] * pts;
    shown.push({ from: i, to: j, c: o.c, seal: o.seal, took, pts, win: pay[1] ? j : i, w: o.w });
  }
  st.last = shown;
  st.log.push(shown.map((x) => [x.from, x.to, x.c, x.took ? 1 : 0, x.seal ? 1 : 0, x.w]));
  for (const p of st.players) { p.offer = null; p.dec = null; }
  say(st, { t: 'reveal', round: st.round + 1 });
  if (st.sudden) {
    // whoever took the most envelopes of this round is ahead; level again: once more among those, up to the limit
    const won = {}; for (const i of st.sudden.seats) won[i] = 0;
    for (const x of shown) won[x.win]++;
    const most = Math.max(...Object.values(won)), ahead = st.sudden.seats.filter((i) => won[i] === most), n = st.sudden.n;
    if (ahead.length === 1) return end(st, ahead[0], null, { sudden: n });
    if (n >= SUDDEN_MAX) return end(st, null, ahead.slice().sort((a, b) => a - b), { sudden: n, shared: true });
    return startSudden(st, ahead, n + 1, rnd);
  }
  st.round++;
  if (st.round >= st.rounds) return finish(st, false, rnd);
  st.stage = 'offer'; st.starter = (st.starter + 1) % st.n; st.turn = st.starter;
}

export function apply(st, seat, a, rnd) {
  if (st.phase !== 'play') fail('over');
  if (!waiting(st).includes(seat)) fail('turn');
  const me = st.players[seat];
  if (st.stage === 'offer') {
    if (a.t !== 'offer' || (a.c !== 'd' && a.c !== 'p')) fail('move');
    if (!st.sudden && (me[a.c] < 1 || (a.seal && !me.seal))) fail('move');
    const w = Number.isInteger(a.w) && a.w >= 0 && a.w < NW ? a.w : -1;
    if (!st.sudden) { me[a.c]--; if (a.seal) me.seal = false; }
    me.offer = { c: a.c, seal: !st.sudden && !!a.seal, w };
    say(st, { t: 'offer', seat });
    const next = waiting(st)[0];
    if (next !== undefined) st.turn = next; else { st.stage = 'decide'; st.turn = waiting(st)[0]; }
    return;
  }
  if (a.t !== 'accept' && a.t !== 'return') fail('move');
  me.dec = a.t === 'accept' ? 'a' : 'r';
  say(st, { t: 'decided', seat });
  const next = waiting(st)[0];
  if (next !== undefined) st.turn = next; else reveal(st, rnd);
}

// someone leaves for good: the match stops there and the best score among those who stayed wins
export function forfeit(st, seat) {
  const p = st.players[seat];
  if (!p || p.out || st.phase === 'over') return;
  p.out = true; p.left = true;
  say(st, { t: 'left', seat });
  finish(st, true);
}

// what happened to each player over the match: for the result screen
function tally(st) {
  const t = st.players.map(() => ({ reads: 0, caught: 0, fooled: 0, bluffs: 0 }));
  for (const round of st.log) for (const [from, to, c, took] of round) {
    const right = (c === 'd') === !!took;
    if (right) { t[to].reads++; if (c === 'p') t[to].caught++; } else { t[to].fooled++; t[from].bluffs++; }
  }
  return t;
}

export function view(st, seat) {
  const me = st.players[seat], wait = waiting(st), mine = wait.includes(seat);
  // whoever still has to choose sees their own turn; the others see the first one everyone is waiting for
  const v = { game: st.game, n: st.n, seq: st.seq, phase: st.phase, stage: st.stage, turn: mine ? seat : st.turn, round: Math.min(st.round + 1, st.rounds), rounds: st.rounds, ev: st.ev, result: st.result, last: st.last,
    sudden: st.sudden, wait, legal: me ? legal(st, seat) : [],
    players: st.players.map((p, i) => ({ n: p.d + p.p, score: p.score, seal: p.seal, offered: !!p.offer, decided: !!p.dec, out: p.out, ...(i === seat ? { d: p.d, p: p.p } : {}) })) };
  if (st.phase === 'over') v.stats = tally(st);
  if (me && st.phase === 'play') {
    v.to = target(st, seat);                                   // who my card goes to this round (-1: nobody)
    v.from = sender(st, seat);                                 // whose card comes to me (-1: nobody)
    v.sent = me.offer ? { c: me.offer.c, seal: me.offer.seal, w: me.offer.w } : null;
    v.incoming = st.stage === 'decide' && v.from >= 0 ? { from: v.from, seal: st.players[v.from].offer.seal, w: st.players[v.from].offer.w } : null;
    v.mine = mine;
  }
  return v;
}

/* ---------- bots ---------- */
// Every bot keeps both kinds in hand as long as it can (a hand of one kind is an open book) and
// counts what a sender has left. On top of that each has a character a player can learn:
//   Mila   cautious and trusting: accepts a little too often, and her whispers are mostly honest
//   Oscar  a deceiver: his sweet words usually ride on Poison, and he saves the Golden Seal for a sting
//   Vera   a student: she watches what you sent before and what your whispers were worth
const STYLE = { mila: 'trust', 'мила': 'trust', oscar: 'sting', 'оскар': 'sting', vera: 'study', 'вера': 'study' };
const styleOf = (who) => STYLE[String(who || '').toLowerCase()] || '';
const KIND = [0, 1, 2, 5, 6]; // whispers that sound friendly

export function botMove(st, seat, rnd, who) {
  const me = st.players[seat], style = styleOf(who);
  if (st.stage === 'offer') {
    if (st.sudden) { const c = rnd() < (style === 'trust' ? 0.6 : style === 'sting' ? 0.4 : 0.5) ? 'd' : 'p'; return { t: 'offer', c, seal: false, w: rnd() < 0.5 ? KIND[Math.floor(rnd() * KIND.length)] : -1 }; }
    const left = st.rounds - st.round;                          // rounds still to play, this one included
    let pd = me.d / (me.d + me.p);
    if (me.d <= 1 && left > 1 && me.p > 1) pd = 0.12;           // do not run out of Diamonds early
    if (me.p <= 1 && left > 1 && me.d > 1) pd = 0.88;
    const c = me.d === 0 ? 'p' : me.p === 0 ? 'd' : rnd() < pd ? 'd' : 'p';
    let seal = me.seal && rnd() < 1 / left, w = rnd() < 0.35 ? Math.floor(rnd() * NW) : -1;
    if (style === 'trust') w = rnd() < (c === 'd' ? 0.7 : 0.15) ? KIND[Math.floor(rnd() * 3)] : -1;
    if (style === 'sting') {
      w = rnd() < (c === 'p' ? 0.7 : 0.25) ? [0, 5, 6][Math.floor(rnd() * 3)] : -1;
      const prev = st.log.length ? st.log[st.log.length - 1].find((x) => x[1] === target(st, seat)) : null; // did my target accept last time?
      seal = me.seal && (left === 1 || (c === 'p' && !!prev && prev[3] === 1 && rnd() < 0.7) || rnd() < 0.08);
    }
    if (style === 'study') w = rnd() < 0.5 ? Math.floor(rnd() * NW) : -1;
    return { t: 'offer', c, seal, w };
  }
  const from = sender(st, seat), s = st.players[from], o = s.offer;  // the bot may not look at o.c: only at what is public
  if (st.sudden) return { t: rnd() < (style === 'trust' ? 0.62 : 0.5) ? 'accept' : 'return' };
  const d = s.d + (o.c === 'd' ? 1 : 0), p = s.p + (o.c === 'p' ? 1 : 0); // what the sender held before this card (everyone can count it)
  let pPoison = p / (d + p);
  if (style === 'trust') pPoison -= o.w >= 0 ? 0.22 : 0.12;
  if (style === 'study') {
    // what this sender's whispers (or silences) have been worth so far
    let n = 0, bad = 0;
    for (const round of st.log) for (const x of round) if (x[0] === from && (x[5] >= 0) === (o.w >= 0)) { n++; if (x[2] === 'p') bad++; }
    if (n) pPoison = (pPoison * 2 + (bad / n) * n) / (2 + n);
  }
  if (o.seal && style !== 'trust') pPoison += 0.08;              // a sealed card is more often a sting
  pPoison = Math.min(0.88, Math.max(0.12, pPoison));
  return { t: rnd() < pPoison ? 'return' : 'accept' };
}

export function autoMove(st) { const seat = waiting(st)[0]; return { seat, action: botMove(st, seat, Math.random) }; }

/* ---------- the sealed gift: one card, one decision, sent as an invitation ---------- */
// the lines a sender may write on the envelope (the page shows them, the server sends them)
export const NOTES = {
  // New lines go at the end: an envelope remembers its line by its place in this list.
  en: ['From the bottom of my heart ❤️', 'You deserve this.', 'Trust me.', 'For my favourite person.', 'I remember what you did last time.', 'Friends forever 😇', 'Revenge is sweet.',
    'I would never lie to you.', 'What could possibly go wrong?', 'Especially for you.', 'A little surprise.', 'No hard feelings.', "Don't overthink it.", 'Are you feeling lucky?', 'I dare you.', 'Choose wisely.', 'Last chance.', 'You know me.', 'This is so us.', 'You owe me one.', 'Because I love you.'],
  ru: ['От всего сердца ❤️', 'Ты это заслужил.', 'Доверься мне.', 'Самому любимому человеку.', 'Я помню, что было в прошлый раз.', 'Друзья навсегда 😇', 'Месть сладка.',
    'Я бы никогда тебе не соврал.', 'Ну что может пойти не так?', 'Специально для тебя.', 'Маленький сюрприз.', 'Без обид.', 'Не думай слишком долго.', 'Чувствуешь удачу?', 'А слабо?', 'Выбирай с умом.', 'Последний шанс.', 'Ты же меня знаешь.', 'Это так на нас похоже.', 'За тобой должок.', 'Потому что я тебя люблю.'],
};
// did the one who opened it read the sender right
export const giftRead = (card, took) => (card === 'd') === !!took;
