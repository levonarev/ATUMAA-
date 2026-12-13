// Poker (Texas hold'em) and Seka: the two games at the table that are played for chips.
// They share everything about the betting; they differ in the deal and in what beats what.
// Chips are points. Nothing is staked and nothing can be bought.
//
// Same shape as the other games (see engine.js): create, legal, apply, view, botMove, autoMove, forfeit.

const SUITS = ['s', 'h', 'd', 'c'];
const R52 = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const R36 = R52.slice(4);
const STACK = 1000;      // chips everyone starts with
const STEP = 4;          // hands between rises of the blinds (poker) or the ante (seka)
const BLIND = 10;        // the first small blind, and the first ante
export const JOKER = '7c'; // Seka's wild card

const fail = (code) => { throw new Error(code); };
const deck = (ranks) => SUITS.flatMap((s) => ranks.map((r) => r + s));
function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const say = (st, ev) => { st.seq++; st.ev = { ...ev, seq: st.seq }; };
const alive = (st) => st.players.map((p, i) => (p.out ? -1 : i)).filter((i) => i >= 0);
function nextAlive(st, seat) {
  for (let k = 1; k <= st.n; k++) { const i = (seat + k) % st.n; if (!st.players[i].out) return i; }
  return -1;
}
const inHand = (st) => st.players.map((p, i) => (p.out || p.folded ? -1 : i)).filter((i) => i >= 0);
const canAct = (st) => inHand(st).filter((i) => !st.players[i].allin);

/* ---------- what beats what ---------- */

// Poker: the best five of up to seven cards, as [category, tie-breakers…]; a bigger array wins.
// Categories: 0 high card, 1 pair, 2 two pair, 3 three of a kind, 4 straight, 5 flush,
// 6 full house, 7 four of a kind, 8 straight flush.
export function pokerRank(cards) {
  const rv = (c) => R52.indexOf(c[0]) + 2;
  const straightTop = (vals) => { // vals: distinct, high to low
    const v = vals.includes(14) ? [...vals, 1] : vals;
    for (let i = 0; i + 4 < v.length; i++) if (v[i] - v[i + 4] === 4) return v[i];
    return 0;
  };
  const bySuit = {};
  for (const c of cards) (bySuit[c[1]] = bySuit[c[1]] || []).push(rv(c));
  const flush = Object.values(bySuit).find((v) => v.length >= 5);
  if (flush) {
    flush.sort((a, b) => b - a);
    const top = straightTop([...new Set(flush)]);
    if (top) return [8, top];
  }
  const count = {};
  for (const c of cards) count[rv(c)] = (count[rv(c)] || 0) + 1;
  const groups = Object.keys(count).map(Number).sort((a, b) => count[b] - count[a] || b - a);
  const rest = (skip, n) => groups.filter((v) => !skip.includes(v)).sort((a, b) => b - a).slice(0, n);
  const [g0, g1] = groups;
  if (count[g0] === 4) return [7, g0, ...rest([g0], 1)];
  if (count[g0] === 3 && g1 !== undefined && count[g1] >= 2) return [6, g0, g1];
  if (flush) return [5, ...flush.slice(0, 5)];
  const top = straightTop(Object.keys(count).map(Number).sort((a, b) => b - a));
  if (top) return [4, top];
  if (count[g0] === 3) return [3, g0, ...rest([g0], 2)];
  if (count[g0] === 2 && g1 !== undefined && count[g1] === 2) return [2, g0, g1, ...rest([g0, g1], 1)];
  if (count[g0] === 2) return [1, g0, ...rest([g0], 3)];
  return [0, ...rest([], 5)];
}
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };

// Seka: cards of one suit add up (ace 11, pictures and the ten 10, the rest as written) and the
// hand is worth its best suit. Two aces make 22. Three of a kind beat any suit: 33, and three
// sixes, the best hand of all, 34. The joker stands in for whatever card helps most.
export function sekaScore(cards) {
  const p = (c) => (c[0] === 'A' ? 11 : 'TJQK'.includes(c[0]) ? 10 : +c[0]);
  const plain = cards.filter((c) => c !== JOKER), wild = cards.length - plain.length;
  if (cards.length === 3 && new Set(plain.map((c) => c[0])).size === 1) return plain[0][0] === '6' ? 34 : 33 + R36.indexOf(plain[0][0]) / 100;
  let best = 0;
  for (const s of SUITS) best = Math.max(best, plain.filter((c) => c[1] === s).reduce((n, c) => n + p(c), 0) + wild * 11);
  if (plain.filter((c) => c[0] === 'A').length + wild >= 2) best = Math.max(best, 22);
  return best;
}
const strength = (st, seat) => (st.game === 'poker' ? pokerRank([...st.players[seat].hand, ...st.board]) : [sekaScore(st.players[seat].hand)]);

/* ---------- a hand, from the deal to the pot ---------- */

export function create(game, n, rnd) {
  const st = { game, n, seq: 0, phase: 'play', turn: -1, wait: 5000, handNo: 0, dealer: -1, board: [], shown: null, final: null, result: null, ev: null,
    players: Array.from({ length: n }, () => ({ hand: [], chips: STACK, bet: 0, total: 0, folded: false, allin: false, out: false })) };
  deal(st, rnd);
  return st;
}

const level = (st) => BLIND * 2 ** Math.floor((st.handNo - 1) / STEP);
function pay(st, seat, amount) {
  const p = st.players[seat], a = Math.min(amount, p.chips);
  p.chips -= a; p.bet += a; p.total += a; st.pot += a;
  if (!p.chips) p.allin = true;
  return a;
}

function deal(st, rnd) {
  st.handNo++;
  st.phase = 'play'; st.shown = null; st.board = []; st.pot = 0; st.street = 0;
  st.dealer = nextAlive(st, st.dealer < 0 ? st.n - 1 : st.dealer);
  st.deck = shuffle(deck(st.game === 'poker' ? R52 : R36), rnd);
  const seats = alive(st), unit = level(st);
  for (const p of st.players) { p.hand = []; p.bet = 0; p.total = 0; p.folded = p.out; p.allin = false; }
  for (let k = 0; k < (st.game === 'poker' ? 2 : 3); k++) for (const i of seats) st.players[i].hand.push(st.deck.pop());
  st.acted = [];
  if (st.game === 'poker') {
    // two players: the dealer posts the small blind and speaks first
    const sb = seats.length === 2 ? st.dealer : nextAlive(st, st.dealer), bb = nextAlive(st, sb);
    pay(st, sb, unit); pay(st, bb, unit * 2);
    st.blinds = [unit, unit * 2]; st.toCall = unit * 2; st.minRaise = unit * 2;
    st.turn = bb;
  } else {
    for (const i of seats) pay(st, i, unit);
    for (const i of seats) st.players[i].bet = 0; // the ante is not a bet to be matched
    st.blinds = [unit]; st.toCall = 0; st.minRaise = unit * 2;
    st.turn = st.dealer;
  }
  say(st, { t: 'deal', hand: st.handNo });
  advance(st);
}

// after any action: who speaks next, or is the street, or the hand, finished
function advance(st) {
  const live = inHand(st);
  if (live.length === 1) return finish(st, false);
  const able = canAct(st);
  // someone still has to speak, unless they are the only one with chips left and owe nothing
  const open = able.filter((i) => st.players[i].bet < st.toCall || (!st.acted.includes(i) && able.length > 1));
  if (open.length) {
    for (let k = 1; k <= st.n; k++) { const i = (st.turn + k) % st.n; if (open.includes(i)) { st.turn = i; return; } }
  }
  // everyone has spoken and the bets are level
  if (st.game === 'seka' || st.street === 3) return finish(st, true);
  st.street++;
  for (const p of st.players) p.bet = 0;
  st.toCall = 0; st.minRaise = st.blinds[1]; st.acted = [];
  st.board.push(...(st.street === 1 ? [st.deck.pop(), st.deck.pop(), st.deck.pop()] : [st.deck.pop()]));
  st.turn = st.dealer;
  advance(st); // with everyone all-in the rest of the board is simply dealt
}

// the pot goes to the winner; if several players went all-in for different amounts it is
// shared out layer by layer, each layer among those who paid into it
function finish(st, showdown) {
  const live = inHand(st), wins = {}, ranks = {};
  for (const i of live) if (showdown) ranks[i] = strength(st, i);
  const levels = [...new Set(live.map((i) => st.players[i].total))].sort((a, b) => a - b);
  const top = levels[levels.length - 1];
  let prev = 0;
  for (const L of [...levels, Infinity]) {
    let pot = 0;
    for (const p of st.players) pot += Math.min(p.total, L) - Math.min(p.total, prev);
    if (!pot) { prev = L; continue; }
    // money above what anyone still in has paid can only be a folded player's; it goes to the top layer's winners
    const among = live.filter((i) => st.players[i].total >= Math.min(L, top));
    let best = among;
    if (showdown) { const m = among.reduce((a, i) => (cmp(ranks[i], ranks[a]) > 0 ? i : a), among[0]); best = among.filter((i) => cmp(ranks[i], ranks[m]) === 0); }
    const share = Math.floor(pot / best.length);
    best.forEach((i, k) => { wins[i] = (wins[i] || 0) + share + (k === 0 ? pot - share * best.length : 0); });
    prev = L;
  }
  for (const i in wins) st.players[i].chips += wins[i];
  // chips returned because nobody matched them are not winnings
  const gain = {};
  for (const i in wins) gain[i] = wins[i] - st.players[i].total;
  const winners = Object.keys(wins).map(Number).filter((i) => gain[i] > 0);
  st.phase = 'show'; st.turn = -1;
  st.shown = { reveal: showdown ? live : [], winners, gain, ranks: showdown ? Object.fromEntries(live.map((i) => [i, ranks[i][0]])) : {} };
  const left = st.players.map((p, i) => i).filter((i) => !st.players[i].out && st.players[i].chips > 0);
  st.final = left.length === 1 ? left[0] : null;
  say(st, { t: 'show', winners });
}

export function legal(st, seat) {
  if (st.phase !== 'play' || seat !== st.turn) return [];
  const p = st.players[seat], owe = st.toCall - p.bet, out = [{ t: 'fold' }];
  out.push(owe > 0 ? { t: 'call', amount: Math.min(owe, p.chips) } : { t: 'check' });
  // a raise is named by the total bet it raises to
  if (p.chips > owe && canAct(st).length > 1) out.push({ t: 'raise', min: Math.min(st.toCall + st.minRaise, p.bet + p.chips), max: p.bet + p.chips });
  return out;
}

export function apply(st, seat, a, rnd) {
  if (a.t === 'next') {
    if (st.phase !== 'show') fail('move');
    for (const p of st.players) if (!p.out && !p.chips) p.out = true;
    if (st.final !== null) { st.phase = 'over'; st.result = { winner: st.final }; return say(st, { t: 'over' }); }
    return deal(st, rnd);
  }
  if (st.phase !== 'play' || seat !== st.turn) fail('turn');
  const p = st.players[seat], moves = legal(st, seat), can = (t) => moves.find((m) => m.t === t);
  if (a.t === 'fold') {
    p.folded = true;
    say(st, { t: 'fold', seat });
  } else if (a.t === 'check' && can('check')) {
    say(st, { t: 'check', seat });
  } else if (a.t === 'call' && can('call')) {
    say(st, { t: 'call', seat, amount: pay(st, seat, st.toCall - p.bet) });
  } else if (a.t === 'raise' && can('raise')) {
    const r = can('raise'), to = Math.floor(Number(a.to));
    if (!(to >= r.min && to <= r.max)) fail('move');
    st.minRaise = Math.max(st.minRaise, to - st.toCall);
    pay(st, seat, to - p.bet);
    st.toCall = Math.max(st.toCall, p.bet);
    st.acted = [];
    say(st, { t: 'raise', seat, to, allin: p.allin });
  } else fail('move');
  st.acted.push(seat);
  advance(st);
}

export function forfeit(st, seat) {
  const p = st.players[seat];
  p.out = true; p.left = true; p.folded = true; p.chips = 0;
  say(st, { t: 'left', seat });
  const left = alive(st);
  if (left.length <= 1) { st.phase = 'over'; st.turn = -1; st.result = { winner: left.length ? left[0] : null, left: true }; return; }
  if (st.phase === 'show') { const rich = left.filter((i) => st.players[i].chips > 0); st.final = rich.length === 1 ? rich[0] : null; return; }
  if (inHand(st).length === 1) return finish(st, false);
  if (st.turn === seat) advance(st);
}

export function view(st, seat) {
  const open = st.shown ? st.shown.reveal : [];
  const me = st.players[seat];
  return { game: st.game, n: st.n, seq: st.seq, phase: st.phase, turn: st.turn, ev: st.ev, result: st.result, legal: legal(st, seat),
    handNo: st.handNo, dealer: st.dealer, blinds: st.blinds, street: st.street, board: st.board.slice(), pot: st.pot, toCall: st.toCall, shown: st.shown,
    mine: me && me.hand.length && !me.folded ? (st.game === 'poker' ? pokerRank([...me.hand, ...st.board])[0] : sekaScore(me.hand)) : null,
    players: st.players.map((p, i) => {
      const seen = i === seat || open.includes(i);
      return { n: p.hand.length, chips: p.chips, bet: p.bet, folded: p.folded, allin: p.allin, out: p.out, left: !!p.left, hand: seen ? p.hand.slice() : null };
    }) };
}

/* ---------- moves made for a player ---------- */

export function autoMove(st) {
  if (st.phase === 'show') return { seat: -1, action: { t: 'next' } };
  return { seat: st.turn, action: { t: legal(st, st.turn).some((m) => m.t === 'check') ? 'check' : 'fold' } };
}

// how often this hand wins against that many unseen hands, by dealing the unknown cards many times
function equity(st, seat, rnd) {
  const me = st.players[seat].hand, known = new Set([...me, ...st.board]);
  const rest = deck(R52).filter((c) => !known.has(c)), others = inHand(st).length - 1;
  let won = 0;
  const N = 140;
  for (let k = 0; k < N; k++) {
    for (let i = 0; i < others * 2 + 5; i++) { const j = i + Math.floor(rnd() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const board = [...st.board, ...rest.slice(others * 2, others * 2 + 5 - st.board.length)], mine = pokerRank([...me, ...board]);
    let res = 1;
    for (let o = 0; o < others && res; o++) { const d = cmp(mine, pokerRank([rest[o * 2], rest[o * 2 + 1], ...board])); if (d < 0) res = 0; else if (d === 0) res = Math.min(res, 0.5); }
    won += res;
  }
  return won / N;
}

export function botMove(st, seat, rnd) {
  const p = st.players[seat], moves = legal(st, seat), raise = moves.find((m) => m.t === 'raise');
  const owe = Math.min(st.toCall - p.bet, p.chips), others = inHand(st).length - 1;
  // Seka has no cards to come: the hand is what it is, and the question is how often it is best
  const e = st.game === 'poker' ? equity(st, seat, rnd) : Math.min(0.97, Math.max(0.03, (sekaScore(p.hand) - 9) / 23)) ** others;
  const odds = owe / (st.pot + owe || 1), bluff = rnd() < 0.06;
  const quiet = st.toCall > st.blinds[st.blinds.length - 1] * 6 && e < 0.8; // someone has already raised a lot
  if (raise && !quiet && (e > 0.72 || (bluff && owe === 0))) {
    if (e > 0.93 && rnd() < 0.35) return { t: 'raise', to: raise.max };
    const to = Math.round((st.toCall + Math.max(st.minRaise, st.pot * (0.45 + rnd() * 0.35))) / 10) * 10;
    return { t: 'raise', to: Math.max(raise.min, Math.min(raise.max, to)) };
  }
  if (owe === 0) return { t: 'check' };
  // calling is right when the hand wins more often than the call costs; a big call needs more
  if (e > odds * (owe > p.chips * 0.4 ? 1.35 : 1.05)) return { t: 'call' };
  return { t: 'fold' };
}
