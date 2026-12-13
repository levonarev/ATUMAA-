// Bridge: four players, two partnerships (seats 0 and 2 against 1 and 3), an auction and
// thirteen tricks. A match is a fixed number of deals, scored the duplicate way with nobody
// vulnerable; the side with more points at the end wins.
//
// Same shape as the other games (see engine.js): create, legal, apply, view, botMove, autoMove, forfeit.
// A call in the auction is 'P' (pass), 'X' (double), 'XX' (redouble) or a bid such as '1c', '3n':
// level then strain (c d h s, n for no trumps). The declarer plays the dummy's cards.

const SUITS = ['s', 'h', 'd', 'c'];
const R52 = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const STRAINS = ['c', 'd', 'h', 's', 'n'];
export const DEALS = 4;

const fail = (code) => { throw new Error(code); };
const ord = (c) => R52.indexOf(c[0]);
function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const say = (st, ev) => { st.seq++; st.ev = { ...ev, seq: st.seq }; };
const isBid = (b) => /^[1-7][cdhsn]$/.test(b);
const bidValue = (b) => (+b[0] - 1) * 5 + STRAINS.indexOf(b[1]);
const team = (seat) => seat % 2;

export function create(game, n, rnd) {
  if (n !== 4) fail('setup');
  const st = { game: 'bridge', n: 4, seq: 0, phase: 'play', turn: -1, wait: 7000, deal: 0, deals: DEALS, dealer: -1, score: [0, 0], last: null, result: null, ev: null,
    players: Array.from({ length: 4 }, () => ({ hand: [], out: false })) };
  deal(st, rnd);
  return st;
}

function deal(st, rnd) {
  st.deal++;
  st.phase = 'play'; st.stage = 'bid'; st.last = null;
  st.dealer = (st.dealer + 1) % 4;
  const d = shuffle(SUITS.flatMap((s) => R52.map((r) => r + s)), rnd);
  st.players.forEach((p, i) => { p.hand = d.slice(i * 13, i * 13 + 13); });
  Object.assign(st, { auction: [], contract: null, dummy: -1, trick: [], prev: null, toPlay: -1, tricks: [0, 0], played: [], turn: st.dealer });
  say(st, { t: 'deal', deal: st.deal });
}

/* ---------- the auction ---------- */

// where the auction stands: the last bid, who made it, and whether it is doubled
function standing(st) {
  let bid = null, by = -1, dbl = 0;
  for (const a of st.auction) {
    if (isBid(a.b)) { bid = a.b; by = a.seat; dbl = 0; } else if (a.b === 'X') dbl = 1; else if (a.b === 'XX') dbl = 2;
  }
  return { bid, by, dbl };
}
function calls(st, seat) {
  const { bid, by, dbl } = standing(st), out = ['P'];
  if (bid && team(by) !== team(seat) && dbl === 0) out.push('X');
  if (bid && team(by) === team(seat) && dbl === 1) out.push('XX');
  for (let v = bid ? bidValue(bid) + 1 : 0; v < 35; v++) out.push((Math.floor(v / 5) + 1) + STRAINS[v % 5]);
  return out;
}
function call(st, seat, b) {
  if (!calls(st, seat).includes(b)) fail('move');
  st.auction.push({ seat, b });
  say(st, { t: 'call', seat, b });
  const n = st.auction.length, passes = (k) => st.auction.slice(-k).every((a) => a.b === 'P');
  const { bid, by, dbl } = standing(st);
  if (!bid && n === 4) return score(st, null); // passed out
  if (bid && n >= 4 && passes(3)) {
    // the declarer is whoever on the winning side named the strain first
    const first = st.auction.find((a) => isBid(a.b) && a.b[1] === bid[1] && team(a.seat) === team(by));
    st.contract = { level: +bid[0], strain: bid[1], by: first.seat, dbl };
    st.dummy = (first.seat + 2) % 4;
    st.stage = 'card';
    st.toPlay = (first.seat + 1) % 4;
    st.turn = st.toPlay;
    return;
  }
  st.turn = (seat + 1) % 4;
}

/* ---------- the play ---------- */

const trump = (st) => (st.contract.strain === 'n' ? null : st.contract.strain);
function winner(trick, tr) {
  let best = trick[0];
  for (const x of trick.slice(1)) {
    const same = x.c[1] === best.c[1];
    if ((same && ord(x.c) > ord(best.c)) || (!same && x.c[1] === tr)) best = x;
  }
  return best;
}
function playable(st) {
  const hand = st.players[st.toPlay].hand;
  if (!st.trick.length) return hand.slice();
  const led = hand.filter((c) => c[1] === st.trick[0].c[1]);
  return led.length ? led : hand.slice();
}
function playCard(st, c) {
  if (!playable(st).includes(c)) fail('move');
  const seat = st.toPlay, hand = st.players[seat].hand;
  hand.splice(hand.indexOf(c), 1);
  if (!st.trick.length) st.prev = null;
  st.trick.push({ seat, c });
  st.played.push(c);
  say(st, { t: 'card', seat, c });
  if (st.trick.length < 4) st.toPlay = (seat + 1) % 4;
  else {
    const w = winner(st.trick, trump(st)).seat;
    st.tricks[team(w)]++;
    st.prev = { cards: st.trick, won: w }; // stays on the table until the next lead
    st.trick = [];
    st.toPlay = w;
    if (st.tricks[0] + st.tricks[1] === 13) return score(st, st.contract);
  }
  st.turn = st.toPlay === st.dummy ? st.contract.by : st.toPlay; // the declarer plays the dummy's cards
}

// duplicate scoring, nobody vulnerable
export function points(contract, made) {
  const { level, strain, dbl } = contract, need = level + 6, mult = [1, 2, 4][dbl];
  if (made < need) {
    const down = need - made;
    if (!dbl) return -50 * down;
    const base = down === 1 ? 100 : down === 2 ? 300 : down === 3 ? 500 : 500 + 300 * (down - 3);
    return -base * (dbl === 2 ? 2 : 1);
  }
  const per = 'cd'.includes(strain) ? 20 : 30;
  const tricks = (per * level + (strain === 'n' ? 10 : 0)) * mult;
  const over = made - need;
  let total = tricks + (tricks >= 100 ? 300 : 50) + (level === 6 ? 500 : level === 7 ? 1000 : 0) + (dbl ? 25 * mult : 0);
  total += over * (dbl ? 50 * mult : per);
  return total;
}

function score(st, contract) {
  st.phase = 'show'; st.turn = -1; st.stage = 'done';
  if (!contract) st.last = { passed: true, pts: 0, side: -1 };
  else {
    const side = team(contract.by), made = st.tricks[side], pts = points(contract, made);
    st.score[pts >= 0 ? side : 1 - side] += Math.abs(pts);
    st.last = { contract, made, need: contract.level + 6, pts: Math.abs(pts), side: pts >= 0 ? side : 1 - side };
  }
  say(st, { t: 'show' });
}

/* ---------- one door ---------- */

export function legal(st, seat) {
  if (st.phase !== 'play' || seat !== st.turn) return [];
  if (st.stage === 'bid') return calls(st, seat).map((b) => ({ t: 'bid', b }));
  return playable(st).map((c) => ({ t: 'card', c }));
}

export function apply(st, seat, a, rnd) {
  if (a.t === 'next') {
    if (st.phase !== 'show') fail('move');
    if (st.deal >= st.deals) {
      const [a0, b0] = st.score;
      st.phase = 'over';
      st.result = { team: a0 === b0 ? null : a0 > b0 ? 0 : 1, score: st.score.slice() };
      return say(st, { t: 'over' });
    }
    return deal(st, rnd);
  }
  if (st.phase !== 'play' || seat !== st.turn) fail('turn');
  if (st.stage === 'bid' && a.t === 'bid') return call(st, seat, String(a.b));
  if (st.stage === 'card' && a.t === 'card') return playCard(st, String(a.c));
  fail('move');
}

// bridge cannot go on with an empty chair: the table that hosts it seats a bot instead, and
// only if nobody can do that does the match end here
export function forfeit(st, seat) {
  st.players[seat].out = true; st.players[seat].left = true;
  st.phase = 'over'; st.turn = -1;
  st.result = { team: null, score: st.score.slice(), left: true };
  say(st, { t: 'left', seat });
}

export function view(st, seat) {
  const showDummy = st.stage === 'card' && st.played.length > 0;
  return { game: 'bridge', n: 4, seq: st.seq, phase: st.phase, turn: st.turn, ev: st.ev, result: st.result, legal: legal(st, seat),
    stage: st.stage, deal: st.deal, deals: st.deals, dealer: st.dealer, score: st.score.slice(), last: st.last,
    auction: st.auction.map((a) => ({ ...a })), contract: st.contract, dummy: st.dummy, toPlay: st.toPlay,
    trick: st.trick.map((x) => ({ ...x })), prev: st.prev, tricks: st.tricks.slice(),
    hand: st.players[seat] ? st.players[seat].hand.slice() : [], dummyHand: showDummy ? st.players[st.dummy].hand.slice() : null,
    players: st.players.map((p) => ({ n: p.hand.length, out: p.out, left: !!p.left })) };
}

/* ---------- moves made for a player ---------- */

const HCP = { A: 4, K: 3, Q: 2, J: 1 };
const lowest = (cards) => cards.slice().sort((a, b) => ord(a) - ord(b))[0];
const highest = (cards) => cards.slice().sort((a, b) => ord(b) - ord(a))[0];
const ofSuit = (cards, s) => cards.filter((c) => c[1] === s);

export function autoMove(st) {
  if (st.phase === 'show') return { seat: -1, action: { t: 'next' } };
  if (st.stage === 'bid') return { seat: st.turn, action: { t: 'bid', b: 'P' } };
  return { seat: st.turn, action: { t: 'card', c: lowest(playable(st)) } };
}

// A plain, natural bidder: count points, open the longest suit, support partner, stop at game.
function botBid(st, seat) {
  const hand = st.players[seat].hand, can = calls(st, seat), partner = (seat + 2) % 4;
  const len = Object.fromEntries(SUITS.map((s) => [s, ofSuit(hand, s).length]));
  const hcp = hand.reduce((n, c) => n + (HCP[c[0]] || 0), 0);
  const pts = hcp + SUITS.reduce((n, s) => n + Math.max(0, len[s] - 4), 0);
  const shape = SUITS.map((s) => len[s]).sort((a, b) => a - b), balanced = shape[0] >= 2 && shape[1] >= 3;
  // the longest suit; with two of a length, the higher of five-card suits, the lower of four-card ones
  const longest = SUITS.slice().sort((a, b) => len[b] - len[a] || (len[a] >= 5 ? STRAINS.indexOf(b) - STRAINS.indexOf(a) : STRAINS.indexOf(a) - STRAINS.indexOf(b)))[0];
  const cheapest = (strain, min = 1) => can.find((b) => isBid(b) && b[1] === strain && +b[0] >= min);
  const at = (b) => (b && can.includes(b) ? b : 'P');
  const mine = st.auction.filter((a) => a.seat === seat && isBid(a.b)), theirs = st.auction.filter((a) => a.seat === partner && isBid(a.b));
  const opp = st.auction.filter((a) => team(a.seat) !== team(seat) && isBid(a.b));
  const { bid, by } = standing(st);
  const game = (strain) => (strain === 'n' ? '3n' : 'hs'.includes(strain) ? '4' + strain : '5' + strain);
  const ourTop = [...mine, ...theirs].sort((a, b) => bidValue(b.b) - bidValue(a.b))[0];
  const atGame = ourTop && (bidValue(ourTop.b) >= bidValue(game(ourTop.b[1])));

  if (!mine.length && !theirs.length) {
    if (!opp.length) { // opening
      if (balanced && hcp >= 15 && hcp <= 17) return at('1n');
      return pts >= 12 ? at('1' + longest) : 'P';
    }
    // they opened: come in with a good five-card suit
    const suit = SUITS.filter((s) => len[s] >= 5).sort((a, b) => len[b] - len[a])[0];
    const b = suit && cheapest(suit);
    if (b && hcp >= 9 && (+b[0] === 1 || (hcp >= 11 && +b[0] === 2))) return b;
    return 'P';
  }
  if (atGame) return 'P';
  if (theirs.length && !mine.length) { // answering partner
    const p = theirs[theirs.length - 1].b, ps = p[1];
    if (ps === 'n') {
      const major = ['s', 'h'].find((s) => len[s] >= 6);
      if (hcp >= 10) return at(major ? '4' + major : '3n');
      return hcp >= 8 ? at('2n') : 'P';
    }
    if (len[ps] >= ('hs'.includes(ps) ? 3 : 4)) {
      if (pts >= 13) return at('hs'.includes(ps) || !balanced ? game(ps) : '3n');
      if (pts >= 10) return can.includes((+p[0] + 2) + ps) ? (+p[0] + 2) + ps : at(cheapest(ps)); // a jump raise
      return pts >= 6 ? at(cheapest(ps)) : 'P';
    }
    if (pts < 6) return 'P';
    const own = SUITS.filter((s) => len[s] >= 4 && s !== ps).sort((a, b) => len[b] - len[a])[0];
    const nb = own && cheapest(own);
    if (nb && (+nb[0] === 1 || pts >= 10) && +nb[0] <= 2) return nb;
    if (hcp >= 13) return at('3n');
    if (hcp >= 10) return at('2n');
    return hcp >= 6 && !opp.length ? at('1n') : 'P';
  }
  // later rounds: add what partner has shown to what is held, and bid game if it is there
  const pl = theirs.length ? theirs[theirs.length - 1].b : null;
  let shown = 0;
  if (theirs.length) {
    const first = theirs[0].b, opened = st.auction.findIndex((a) => a.seat === partner && isBid(a.b)) < st.auction.findIndex((a) => a.seat === seat && isBid(a.b)) || !mine.length;
    shown = opened ? (first === '1n' ? 15 : 12) : +pl[0] >= 3 ? 10 : 6;
    if (!opened && pl[1] === 'n') shown = +pl[0] >= 3 ? 13 : +pl[0] === 2 ? 10 : 6;
  }
  if (!theirs.length || pts + shown < 25) return 'P';
  const fit = SUITS.filter((s) => len[s] + (theirs.some((a) => a.b[1] === s) ? 4 : 0) >= 8) // a suit the two hands hold eight of, as far as can be told
    .sort((a, b) => STRAINS.indexOf(b) - STRAINS.indexOf(a))[0];
  const g = fit && 'hs'.includes(fit) ? game(fit) : '3n';
  if (bid && team(by) === team(seat) && bidValue(bid) >= bidValue(g)) return 'P';
  return at(g);
}

function botCard(st) {
  const seat = st.toPlay, hand = st.players[seat].hand, can = playable(st), tr = trump(st);
  const declaring = team(seat) === team(st.contract.by);
  const mate = declaring ? st.players[seat === st.dummy ? st.contract.by : st.dummy].hand : [];
  const gone = new Set(st.played);
  // is this card the highest of its suit still unplayed, counting what this hand and its visible partner hold
  const master = (c) => R52.slice(ord(c) + 1).every((r) => gone.has(r + c[1]) || hand.includes(r + c[1]) || mate.includes(r + c[1]));
  const plain = can.filter((c) => c[1] !== tr);
  if (!st.trick.length) {
    if (declaring && tr) {
      const ours = ofSuit(hand, tr).length + ofSuit(mate, tr).length, out = 13 - ours - [...gone].filter((c) => c[1] === tr).length;
      if (out > 0 && ours >= 7 && ofSuit(hand, tr).length) return highest(ofSuit(hand, tr)); // draw trumps
    }
    const top = plain.filter(master);
    if (top.length) return highest(top);
    const pool = plain.length ? plain : can;
    const suit = SUITS.slice().sort((a, b) => ofSuit(pool, b).length - ofSuit(pool, a).length)[0], cards = ofSuit(pool, suit).sort((a, b) => ord(b) - ord(a));
    // from touching honours lead the top one, otherwise a low card
    if (cards.length >= 2 && ord(cards[0]) >= ord('T') && ord(cards[0]) - ord(cards[1]) === 1) return cards[0];
    return cards[cards.length - 1];
  }
  const best = winner(st.trick, tr), ours = team(best.seat) === team(seat), led = st.trick[0].c[1];
  const beats = (c) => winner([...st.trick, { seat, c }], tr).seat === seat;
  const winners = can.filter(beats).sort((a, b) => (a[1] === tr) - (b[1] === tr) || ord(a) - ord(b));
  const junk = () => lowest(plain.length ? plain : can);
  if (can[0][1] !== led) { // cannot follow: ruff if the other side is winning, otherwise throw a loser
    if (ours || !winners.length) return junk();
    return winners[0];
  }
  const last = st.trick.length === 3;
  if (ours && (last || ord(best.c) >= ord('Q') || master(best.c))) return lowest(can);
  if (!winners.length) return lowest(can);
  if (last) return winners[0];                        // the cheapest card that takes it
  if (st.trick.length === 1) return master(highest(can)) && ord(highest(can)) >= ord('K') ? highest(can) : lowest(can); // second hand low
  return winners[winners.length - 1];                 // third hand high
}

export function botMove(st, seat) {
  if (st.stage === 'bid') return { t: 'bid', b: botBid(st, seat) };
  return { t: 'card', c: botCard(st) };
}
