// The card table's rules: Durak, 21 and Bust here; Seka and Poker in betting.js, Bridge in bridge.js. No page and no network in here, so the same file
// runs in the browser (practice against bots) and in the table server (friends online).
//
//   create(game, n, rnd)          -> state for n players
//   legal(state, seat)            -> what that seat may do now
//   apply(state, seat, action, rnd)  throws Error(code) on anything not allowed
//   view(state, seat)             -> what that seat is allowed to see
//   botMove(state, seat, rnd)     -> an action for a bot
//   autoMove(state)               -> { seat, action } played for someone who ran out of time
//   forfeit(state, seat, rnd)     -> the seat leaves for good
//
// A card is two characters, rank then suit: '6s', 'Th', 'Ac'.

import * as Betting from './betting.js';
import * as Bridge from './bridge.js';
import * as Boards from './boards.js';
import * as Poison from './poison.js';

export const GAMES = ['durak', '21', 'bust', 'seka', 'poker', 'bridge', 'chess', 'checkers', 'backgammon', 'poison'];
export const BOARD = ['chess', 'checkers', 'backgammon'];
export const ORIGINALS = ['bust', 'poison']; // the games that exist only here
export const tune = Boards.tune;
// the games kept in files of their own
const MODS = { seka: Betting, poker: Betting, bridge: Bridge, chess: Boards, checkers: Boards, backgammon: Boards, poison: Poison };
// how many may sit down to each game
export const seatsFor = (game) => (game === 'bridge' ? [4] : BOARD.includes(game) ? [2] : [2, 3, 4]);
export const SUITS = ['s', 'h', 'd', 'c'];
const R36 = ['6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const R52 = ['2', '3', '4', '5', ...R36];
const HAND = 6;        // cards held in Durak and Bust while the stock lasts
const TARGET = 5;      // rounds that win a match of 21
const BUST_MAX = 3;    // cards in one Bust attack

export const rank = (c) => c[0];
export const suit = (c) => c[1];
const ord = (c) => R52.indexOf(c[0]);
// Bust counts the way the old 36-card twenty-one does: pictures are small, the ace is 11
const PTS = { 6: 6, 7: 7, 8: 8, 9: 9, T: 10, J: 2, Q: 3, K: 4, A: 11 };
export const pts = (c) => PTS[c[0]];
export const sum = (cards) => cards.reduce((n, c) => n + pts(c), 0);
// 21 counts the blackjack way: pictures are 10, an ace is 11 until that would go over
export function value(hand) {
  let v = 0, aces = 0;
  for (const c of hand) {
    if (c[0] === 'A') { v += 11; aces++; } else v += 'TJQK'.includes(c[0]) ? 10 : +c[0];
  }
  while (v > 21 && aces) { v -= 10; aces--; }
  return v;
}
const soft = (hand) => hand.some((c) => c[0] === 'A') && value(hand) !== hand.reduce((n, c) => n + (c[0] === 'A' ? 1 : 'TJQK'.includes(c[0]) ? 10 : +c[0]), 0);

const fail = (code) => { throw new Error(code); };
const deck = (ranks) => SUITS.flatMap((s) => ranks.map((r) => r + s));
function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const alive = (st) => st.players.map((p, i) => (p.out ? -1 : i)).filter((i) => i >= 0);
function nextAlive(st, seat) {
  for (let k = 1; k <= st.n; k++) { const i = (seat + k) % st.n; if (!st.players[i].out) return i; }
  return -1;
}
function pull(hand, c) {
  const i = hand.indexOf(c);
  if (i < 0) fail('card');
  hand.splice(i, 1);
}
const say = (st, ev) => { st.seq++; st.ev = { ...ev, seq: st.seq }; };

/* ---------- starting ---------- */

export function create(game, n, rnd = Math.random) {
  if (!GAMES.includes(game) || !seatsFor(game).includes(n)) fail('setup');
  if (MODS[game]) return MODS[game].create(game, n, rnd);
  if (game === '21') {
    const st = { game, n, seq: 0, phase: 'play', turn: -1, round: 0, starter: -1, target: TARGET, final: null, winners: [], result: null, ev: null,
      players: Array.from({ length: n }, () => ({ hand: [], done: false, bust: false, nat: false, out: false, score: 0 })) };
    deal21(st, rnd);
    return st;
  }
  const st = { game, n, seq: 0, phase: 'play', turn: -1, stock: shuffle(deck(R36), rnd), discard: 0, order: [], result: null, ev: null,
    players: Array.from({ length: n }, () => ({ hand: [], out: false })) };
  for (let k = 0; k < HAND; k++) for (const p of st.players) p.hand.push(st.stock.pop());
  st.trumpCard = st.stock[0];
  st.trump = suit(st.trumpCard);
  // whoever holds the lowest trump goes first
  let first = 0, low = 99;
  st.players.forEach((p, i) => p.hand.forEach((c) => { if (suit(c) === st.trump && ord(c) < low) { low = ord(c); first = i; } }));
  startBout(st, first);
  return st;
}

/* ---------- Durak and Bust: what they share ---------- */

function startBout(st, attacker) {
  st.attacker = attacker;
  st.defender = nextAlive(st, attacker);
  st.turn = attacker;
  if (st.game === 'durak') {
    st.table = [];
    st.passed = [];
    st.limit = Math.min(HAND, st.players[st.defender].hand.length);
  } else {
    st.stage = 'attack';
    st.attack = [];
    st.defence = [];
  }
}

const boutCards = (st) => (st.game === 'durak' ? st.table.flatMap((x) => (x.d ? [x.a, x.d] : [x.a])) : [...st.attack, ...st.defence.map((x) => x.c)]);

// how a bout ends: 'beaten' (cards leave the game), 'taken' (the defender picks them up),
// or 'void' (someone in it left the table)
function endBout(st, how) {
  const cards = boutCards(st), att = st.attacker, def = st.defender;
  if (how === 'taken') st.players[def].hand.push(...cards); else st.discard += cards.length;
  // bouts in a row that took no card out of the game once the stock is gone: the bots use it to break a circle
  st.stall = how === 'taken' && !st.stock.length ? (st.stall || 0) + 1 : 0;
  // draw back up: the attacker first, the defender last
  const order = [];
  for (let k = 0; k < st.n; k++) { const i = (att + k) % st.n; if (i !== def) order.push(i); }
  order.push(def);
  for (const i of order) {
    const p = st.players[i];
    if (p.out) continue;
    while (p.hand.length < HAND && st.stock.length) p.hand.push(st.stock.pop());
  }
  for (const i of order) {
    const p = st.players[i];
    if (!p.out && !p.hand.length) { p.out = true; st.order.push(i); }
  }
  const left = alive(st);
  if (left.length <= 1) {
    st.phase = 'over';
    st.turn = -1;
    st.result = { loser: left.length ? left[0] : null, order: st.order.slice() };
    return;
  }
  // a defender who beat the attack leads next; one who took is skipped
  const lead = how === 'beaten' && !st.players[def].out ? def : nextAlive(st, def);
  startBout(st, lead);
}

/* ---------- Durak ---------- */

const beats = (c, a, trump) => (suit(c) === suit(a) ? ord(c) > ord(a) : suit(c) === trump);
const openAttack = (st) => st.table.find((x) => !x.d);

// after a defence or a pass: who may add a card now, or is the bout over
function durakNext(st) {
  const def = st.players[st.defender];
  if (st.table.length >= st.limit || !def.hand.length) return endBout(st, 'beaten');
  for (let k = 0; k < st.n; k++) {
    const i = (st.attacker + k) % st.n, p = st.players[i];
    if (i === st.defender || p.out || !p.hand.length || st.passed.includes(i)) continue;
    st.turn = i;
    return;
  }
  endBout(st, 'beaten');
}

function durakLegal(st, seat) {
  if (seat !== st.turn) return [];
  const hand = st.players[seat].hand, open = openAttack(st);
  if (seat === st.defender) {
    if (!open) return [];
    return [...hand.filter((c) => beats(c, open.a, st.trump)).map((c) => ({ t: 'defend', c })), { t: 'take' }];
  }
  if (!st.table.length) return hand.map((c) => ({ t: 'attack', c }));
  const ranks = new Set(boutCards(st).map(rank));
  const more = st.table.length < st.limit ? hand.filter((c) => ranks.has(rank(c))).map((c) => ({ t: 'attack', c })) : [];
  return [...more, { t: 'pass' }];
}

function durakApply(st, seat, a) {
  const ok = durakLegal(st, seat).some((x) => x.t === a.t && x.c === a.c);
  if (!ok) fail(seat !== st.turn ? 'turn' : 'move');
  const p = st.players[seat];
  if (a.t === 'attack') {
    pull(p.hand, a.c);
    st.table.push({ a: a.c, d: null });
    st.turn = st.defender;
    say(st, { t: 'attack', seat, c: a.c });
  } else if (a.t === 'defend') {
    pull(p.hand, a.c);
    openAttack(st).d = a.c;
    st.passed = []; // a new rank on the table reopens it for everyone
    say(st, { t: 'defend', seat, c: a.c });
    durakNext(st);
  } else if (a.t === 'take') {
    say(st, { t: 'take', seat, n: boutCards(st).length });
    endBout(st, 'taken');
  } else {
    st.passed.push(seat);
    const before = st.attacker, def = st.defender;
    durakNext(st);
    if (st.phase === 'over' || st.attacker !== before || st.defender !== def || !st.table.length) say(st, { t: 'beaten', seat: def });
    else say(st, { t: 'pass', seat });
  }
}

/* ---------- Bust ---------- */

const defCards = (st) => st.defence.map((x) => x.c);
// the defender answers card for card: no more cards from the hand than the attack has; past that, only the stock
const handRoom = (st) => st.attack.length - st.defence.filter((x) => !x.h).length;
const hasTrump = (cards, trump) => cards.some((c) => suit(c) === trump);
// does the defence on the table beat the attack
function bustBeats(st, extra = []) {
  const d = [...defCards(st), ...extra], ds = sum(d), as = sum(st.attack), t = hasTrump(d, st.trump);
  if (!d.length || ds > 21) return false;
  if (hasTrump(st.attack, st.trump) && !t) return false;   // a trump is answered only with a trump
  return ds > as || (ds === as && t);                      // a trump wins a tie
}

function bustLegal(st, seat) {
  if (seat !== st.turn) return [];
  if (st.stage === 'attack') return [{ t: 'attack' }]; // any 1–3 cards that add up to 21 or less
  const room = 21 - sum(defCards(st));
  const out = handRoom(st) > 0 ? st.players[seat].hand.filter((c) => pts(c) <= room).map((c) => ({ t: 'play', c })) : [];
  if (st.stock.length) out.push({ t: 'hit' });
  out.push({ t: 'take' });
  return out;
}

function bustApply(st, seat, a) {
  if (seat !== st.turn) fail('turn');
  const p = st.players[seat];
  if (st.stage === 'attack') {
    const cs = Array.isArray(a.cs) ? a.cs : [];
    if (a.t !== 'attack' || cs.length < 1 || cs.length > BUST_MAX || new Set(cs).size !== cs.length) fail('move');
    if (cs.some((c) => !p.hand.includes(c)) || sum(cs) > 21) fail('move');
    for (const c of cs) pull(p.hand, c);
    st.attack = cs.slice();
    st.stage = 'defend';
    st.turn = st.defender;
    return say(st, { t: 'attack', seat, cs: cs.slice() });
  }
  if (!bustLegal(st, seat).some((x) => x.t === a.t && x.c === a.c)) fail('move');
  if (a.t === 'play') {
    pull(p.hand, a.c);
    st.defence.push({ c: a.c, h: false });
    if (bustBeats(st)) { say(st, { t: 'beaten', seat, c: a.c }); endBout(st, 'beaten'); } else say(st, { t: 'play', seat, c: a.c });
  } else if (a.t === 'hit') {
    const c = st.stock.pop();
    st.defence.push({ c, h: true });
    if (sum(defCards(st)) > 21) {
      say(st, { t: 'bust', seat, c, n: boutCards(st).length });
      endBout(st, 'taken');
    } else if (bustBeats(st)) { say(st, { t: 'beaten', seat, c, hit: true }); endBout(st, 'beaten'); } else say(st, { t: 'hit', seat, c });
  } else {
    say(st, { t: 'take', seat, n: boutCards(st).length });
    endBout(st, 'taken');
  }
}

/* ---------- 21 ---------- */

function deal21(st, rnd) {
  st.round++;
  st.phase = 'play';
  st.winners = [];
  st.deck = shuffle(deck(R52), rnd);
  st.starter = nextAlive(st, st.starter < 0 ? st.n - 1 : st.starter);
  for (const p of st.players) {
    p.hand = []; p.done = p.out; p.bust = false; p.nat = false;
    if (p.out) continue;
    p.hand.push(st.deck.pop(), st.deck.pop());
    if (value(p.hand) === 21) { p.nat = true; p.done = true; }
  }
  st.turn = st.starter;
  say(st, { t: 'deal', round: st.round });
  if (st.players[st.turn].done) next21(st);
}

function next21(st) {
  const inPlay = st.players.filter((p) => !p.out && !p.bust);
  const waiting = st.players.filter((p) => !p.out && !p.done);
  // nobody left to act, or one player left standing while everyone else is over
  if (!waiting.length || (inPlay.length === 1 && waiting.length === 1 && waiting[0] === inPlay[0] && st.players.some((p) => !p.out && p.bust))) return show21(st);
  for (let k = 1; k <= st.n; k++) {
    const i = (st.turn + k) % st.n;
    if (!st.players[i].out && !st.players[i].done) { st.turn = i; return; }
  }
}

function show21(st) {
  st.phase = 'show';
  st.turn = -1;
  const key = (p) => (p.nat ? 100 : value(p.hand)); // 21 in two cards beats 21 in three
  const inPlay = st.players.map((p, i) => i).filter((i) => !st.players[i].out && !st.players[i].bust);
  const best = Math.max(0, ...inPlay.map((i) => key(st.players[i])));
  st.winners = inPlay.filter((i) => key(st.players[i]) === best);
  for (const i of st.winners) st.players[i].score++;
  const top = Math.max(...st.players.filter((p) => !p.out).map((p) => p.score));
  const lead = alive(st).filter((i) => st.players[i].score === top);
  st.final = top >= st.target && lead.length === 1 ? lead[0] : null; // level at the target: play on
  say(st, { t: 'show', winners: st.winners.slice() });
}

function apply21(st, seat, a, rnd) {
  if (a.t === 'next') {
    if (st.phase !== 'show') fail('move');
    if (st.final !== null) { st.phase = 'over'; st.result = { winner: st.final }; return say(st, { t: 'over' }); }
    return deal21(st, rnd);
  }
  if (st.phase !== 'play' || seat !== st.turn) fail('turn');
  const p = st.players[seat];
  if (a.t === 'hit') {
    const c = st.deck.pop();
    p.hand.push(c);
    const v = value(p.hand);
    if (v > 21) { p.bust = p.done = true; say(st, { t: 'bust', seat, c }); } else {
      if (v === 21) p.done = true;
      say(st, { t: 'hit', seat });
    }
    if (p.done) next21(st);
  } else if (a.t === 'stand') {
    p.done = true;
    say(st, { t: 'stand', seat });
    next21(st);
  } else fail('move');
}

/* ---------- one door for all three ---------- */

export function legal(st, seat) {
  if (MODS[st.game]) return MODS[st.game].legal(st, seat);
  if (st.phase !== 'play') return [];
  if (st.game === 'durak') return durakLegal(st, seat);
  if (st.game === 'bust') return bustLegal(st, seat);
  return seat === st.turn ? [{ t: 'hit' }, { t: 'stand' }] : [];
}

export function apply(st, seat, a, rnd = Math.random) {
  if (!a || typeof a.t !== 'string') fail('move');
  if (MODS[st.game]) return MODS[st.game].apply(st, seat, a, rnd);
  if (st.game === '21') return apply21(st, seat, a, rnd);
  if (st.phase !== 'play') fail('over');
  return st.game === 'durak' ? durakApply(st, seat, a) : bustApply(st, seat, a);
}

export function forfeit(st, seat, rnd = Math.random) {
  const p = st.players[seat];
  if (!p || p.out || st.phase === 'over') return;
  if (MODS[st.game]) return MODS[st.game].forfeit(st, seat, rnd);
  p.out = true;
  p.left = true;
  say(st, { t: 'left', seat });
  const left = alive(st);
  if (st.game === '21') {
    p.done = true; p.bust = true;
    if (left.length <= 1) { st.phase = 'over'; st.turn = -1; st.result = { winner: left.length ? left[0] : null, left: true }; return; }
    if (st.phase === 'show') { if (st.final === seat) st.final = null; return; }
    if (st.turn === seat || !st.players.some((q) => !q.out && !q.done)) next21(st);
    return;
  }
  st.discard += p.hand.length;
  p.hand = [];
  if (left.length <= 1) {
    st.phase = 'over'; st.turn = -1;
    st.result = { loser: null, winner: left.length ? left[0] : null, left: true, order: st.order.slice() };
    return;
  }
  if (seat === st.attacker || seat === st.defender) return endBout(st, 'void');
  if (st.turn === seat) durakNext(st);
}

export function view(st, seat) {
  if (MODS[st.game]) return MODS[st.game].view(st, seat);
  const me = st.players[seat];
  const v = { game: st.game, n: st.n, seq: st.seq, phase: st.phase, turn: st.turn, ev: st.ev, result: st.result, legal: me ? legal(st, seat) : [] };
  if (st.game === '21') {
    const open = st.phase !== 'play';
    return { ...v, round: st.round, target: st.target, winners: st.winners,
      players: st.players.map((p, i) => {
        const seen = open || i === seat || p.bust;
        return { n: p.hand.length, done: p.done, bust: p.bust, out: p.out, score: p.score, nat: seen && p.nat, hand: seen ? p.hand.slice() : null, value: seen ? value(p.hand) : null };
      }) };
  }
  Object.assign(v, { trump: st.trump, trumpCard: st.stock.length ? st.trumpCard : null, stock: st.stock.length, discard: st.discard,
    attacker: st.attacker, defender: st.defender, order: st.order,
    players: st.players.map((p) => ({ n: p.hand.length, out: p.out, left: !!p.left })), hand: me ? me.hand.slice() : [] });
  if (st.game === 'durak') return { ...v, table: st.table.map((x) => ({ ...x })), limit: st.limit };
  return { ...v, stage: st.stage, attack: st.attack.slice(), defence: st.defence.map((x) => ({ ...x })),
    asum: sum(st.attack), dsum: sum(defCards(st)), room: st.stage === 'defend' ? handRoom(st) : 0 };
}

/* ---------- moves made for a player ---------- */

const cost = (c, trump) => ord(c) + (suit(c) === trump ? 20 : 0);
const cheapest = (cards, trump) => cards.slice().sort((a, b) => cost(a, trump) - cost(b, trump))[0];

// the harmless move for someone whose time ran out
export function autoMove(st) {
  if (MODS[st.game]) return MODS[st.game].autoMove(st);
  if (st.game === '21') return st.phase === 'show' ? { seat: -1, action: { t: 'next' } } : { seat: st.turn, action: { t: 'stand' } };
  const seat = st.turn, hand = st.players[seat].hand;
  if (st.game === 'durak') {
    if (seat === st.defender) return { seat, action: { t: 'take' } };
    return { seat, action: st.table.length ? { t: 'pass' } : { t: 'attack', c: cheapest(hand, st.trump) } };
  }
  if (st.stage === 'attack') return { seat, action: { t: 'attack', cs: [cheapest(hand, st.trump)] } };
  return { seat, action: { t: 'take' } };
}

function subsets(cards, max, room, visit) {
  const pick = [];
  (function go(from, left) {
    for (let i = from; i < cards.length; i++) {
      const p = pts(cards[i]);
      if (p > left) continue;
      pick.push(cards[i]);
      visit(pick);
      if (pick.length < max) go(i + 1, left - p);
      pick.pop();
    }
  })(0, room);
}

function bustBot(st, seat, rnd) {
  const hand = st.players[seat].hand, trump = st.trump, end = !st.stock.length, dear = end ? 1 : 4;
  const trumps = (cs) => cs.filter((c) => suit(c) === trump).length;
  // With the stock gone, cards leave the game only when an attack is beaten. Three or four players who each
  // attack with something unbeatable just hand the same cards round the table, so: after a few bouts with
  // nothing discarded the bots start leading attacks that can be answered, and more so the longer it lasts.
  const stall = st.stall || 0, circle = end && st.n > 2 && stall >= st.n;
  if (st.stage === 'attack') {
    let best = null, top = -1e9;
    subsets(hand, BUST_MAX, 21, (cs) => {
      const out = cs.length === hand.length ? 50 : 0;   // going out beats everything
      const s = circle
        ? out + cs.length * 2 - sum(cs) * 0.6 - trumps(cs) * 3 + rnd() * Math.min(12, stall)
        : out + cs.length * 3 + sum(cs) * (end ? 0.5 : 0.25) - trumps(cs) * dear + rnd() * 0.5;
      if (s > top) { top = s; best = cs.slice(); }
    });
    return { t: 'attack', cs: best };
  }
  const ds = sum(defCards(st)), as = sum(st.attack);
  let best = null, top = -1e9;
  const can = handRoom(st);
  if (can > 0) subsets(hand, can, 21 - ds, (cs) => {
    if (!bustBeats(st, cs)) return;
    const s = cs.length * 3 - trumps(cs) * dear;
    if (s > top) { top = s; best = cs.slice(); }
  });
  if (best) return { t: 'play', c: best[0] };
  if (st.stock.length) {
    // nothing in hand wins: is a card off the stock worth the risk
    const need = hasTrump(st.attack, trump);
    let lay = [], odds = 0;
    const chance = (cs) => {
      const d = [...defCards(st), ...cs], t = hasTrump(d, trump), s = sum(d);
      if (need && !t) return 0;
      return Object.values(PTS).filter((x) => s + x <= 21 && (s + x > as || (t && s + x === as))).length / 9;
    };
    odds = chance([]);
    if (can > 0) subsets(hand, Math.min(2, can), 21 - ds, (cs) => { const o = chance(cs); if (o > odds + 0.01) { odds = o; lay = cs.slice(); } });
    if (odds >= 0.2) return lay.length ? { t: 'play', c: lay[0] } : { t: 'hit' };
  }
  return { t: 'take' };
}

// who may act now: one seat in most games, several where everyone chooses at once
export const waiting = (st) => (MODS[st.game] && MODS[st.game].waiting ? MODS[st.game].waiting(st) : st.phase === 'play' && st.turn >= 0 ? [st.turn] : []);
// the bot that should move now, or -1 (isBot: seat -> is that seat a bot)
export const botSeat = (st, isBot) => { const s = waiting(st).find((i) => isBot(i)); return s === undefined ? -1 : s; };
export function botMove(st, seat, rnd = Math.random, who = '') {
  if (MODS[st.game]) return MODS[st.game].botMove(st, seat, rnd, who);
  if (st.game === '21') {
    const h = st.players[seat].hand, v = value(h);
    return { t: v < 17 || (v === 17 && soft(h)) ? 'hit' : 'stand' };
  }
  if (st.game === 'bust') return bustBot(st, seat, rnd);
  const moves = durakLegal(st, seat), trump = st.trump;
  const cards = moves.filter((m) => m.c).map((m) => m.c);
  if (seat === st.defender) return cards.length ? { t: 'defend', c: cheapest(cards, trump) } : { t: 'take' };
  if (!st.table.length) return { t: 'attack', c: cheapest(cards, trump) };
  const c = cards.length ? cheapest(cards, trump) : null;
  // keep trumps and high cards back while there is still a stock to draw from
  if (!c || (st.stock.length && (suit(c) === trump || ord(c) >= ord('Q')))) return { t: 'pass' };
  return { t: 'attack', c };
}
