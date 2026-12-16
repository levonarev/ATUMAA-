// The test bench for Atumaa Originals. Nothing here is shipped to the page: it plays many
// thousands of games between simple programmed players and prints what happened, so that a
// rule can be judged on numbers before anyone draws a screen for it.
//
//   node tools/originals-lab.mjs            all three reports
//   node tools/originals-lab.mjs heist      one of: poison, heist, crown (heist2, crown2: only the second round of questions)
//
// Programmed players are a baseline, not people: they show what a rule makes possible
// (dead choices, runaway leads, ties, luck against skill), not how a table of friends feels.

import * as P from '../cards/poison.js';

let seed = 20261215;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const pct = (x, n) => (n && x === x ? (100 * x / n).toFixed(1) + '%' : '-');
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const row = (...c) => console.log('  ' + c.map((x, i) => String(x).padEnd(i ? 15 : 40)).join(' '));
const head = (s) => console.log('\n' + s + '\n' + '-'.repeat(s.length));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ====================================================================================
   POISON
   ==================================================================================== */
// senders
const sendMix = (st, i) => { const m = st.players[i]; return m.d === 0 ? 'p' : m.p === 0 ? 'd' : rnd() < m.d / (m.d + m.p) ? 'd' : 'p'; };
const sendCoin = (st, i) => { const m = st.players[i]; return m.d === 0 ? 'p' : m.p === 0 ? 'd' : rnd() < 0.5 ? 'd' : 'p'; };
const sendPoisonFirst = (st, i) => (st.players[i].p ? 'p' : 'd');
// recipients (d, p: what the sender held before this card; everyone can count it)
const takeCoin = () => rnd() < 0.5;
const takeAlways = () => true;
const takeNever = () => false;
const takeCount = (d, p) => rnd() < d / (d + p);            // accept as often as a Diamond is likely
const takeSharp = (d, p) => (d === p ? rnd() < 0.5 : d > p); // always back the likelier card
const PZ = {
  coin: { send: sendCoin, take: takeCoin }, mix: { send: sendMix, take: takeCount }, sharp: { send: sendMix, take: takeSharp },
  trusting: { send: sendCoin, take: takeAlways }, wary: { send: sendCoin, take: takeNever }, poisoner: { send: sendPoisonFirst, take: takeCoin },
};
function poisonGame(n, who, seal) {
  const st = P.create('poison', n, rnd);
  while (st.phase !== 'over') {
    const i = st.turn, pol = PZ[who[i]];
    if (st.stage === 'offer') { const left = st.rounds - st.round; P.apply(st, i, { t: 'offer', c: pol.send(st, i), seal: seal && st.players[i].seal && rnd() < 1 / left }); } else {
      const s = st.players[st.players.findIndex((_, k) => P.target(st, k) === i)], o = s.offer; // the sender
      P.apply(st, i, { t: pol.take(s.d + (o.c === 'd' ? 1 : 0), s.p + (o.c === 'p' ? 1 : 0)) ? 'accept' : 'return' });
    }
  }
  return st.result;
}
function poisonDuel(a, b, G, seal = true) {
  let w = 0, l = 0, d = 0, diff = 0;
  for (let g = 0; g < G; g++) { const flip = g % 2, r = poisonGame(2, flip ? [b, a] : [a, b], seal), me = flip ? 1 : 0; if (r.winner === null) d++; else if (r.winner === me) w++; else l++; diff += r.scores[me] - r.scores[1 - me]; }
  return { w, l, d, diff: diff / G };
}
function poisonReport() {
  const G = 20000;
  head('POISON: who beats whom (two players, ' + G + ' matches each, six rounds, Golden Seal on)');
  row('first against second', 'wins', 'loses', 'draws', 'points ahead');
  for (const [a, b] of [['coin', 'coin'], ['mix', 'coin'], ['sharp', 'coin'], ['sharp', 'mix'], ['coin', 'trusting'], ['coin', 'wary'], ['mix', 'poisoner'], ['sharp', 'poisoner'], ['poisoner', 'coin']]) {
    const r = poisonDuel(a, b, G); row(a + ' v ' + b, pct(r.w, G), pct(r.l, G), pct(r.d, G), f2(r.diff));
  }
  head('POISON: how often a match is level after six rounds (and goes to sudden death)');
  row('table', 'draws');
  for (const n of [2, 3, 4]) for (const seal of [true, false]) { let d = 0; for (let g = 0; g < G; g++) if (poisonGame(n, Array(n).fill('mix'), seal).sudden) d++; row(n + ' players, seal ' + (seal ? 'on' : 'off'), pct(d, G)); }
  head('POISON: does the scoring table matter? (sharp v coin, two players)');
  row('who scores what', 'sharp wins', 'coin wins', 'draws');
  const tables = {
    'as shipped': { da: [0, 1], dr: [1, 0], pa: [1, 0], pr: [0, 1] },
    'a Poison that lands counts double': { da: [0, 1], dr: [1, 0], pa: [2, 0], pr: [0, 1] },
    'an accepted Diamond pays both': { da: [1, 1], dr: [0, 0], pa: [1, 0], pr: [0, 1] },
    'a returned Diamond pays nobody': { da: [0, 1], dr: [0, 0], pa: [1, 0], pr: [0, 1] },
  };
  for (const k of Object.keys(tables)) { P.rules({ pay: tables[k] }); const r = poisonDuel('sharp', 'coin', G); row(k, pct(r.w, G), pct(r.l, G), pct(r.d, G)); }
  P.rules({ pay: tables['as shipped'] });
}

/* ====================================================================================
   HEIST
   ==================================================================================== */
// Three vaults, eight rounds, everyone picks one in secret. Alone: take the gold. Together:
// nobody does. One Ghost each: a Ghost among ordinary players takes the gold, two Ghosts cancel.
const HEIST = { small: 3, rounds: 8, ghost: true, lockdown: true, cap: 15 };
// the mix at which every vault is worth the same to enter, if everyone else uses it too
function balanced(v, n) {
  let lo = 0, hi = Math.max(...v); const share = (c) => v.map((x) => Math.max(0, 1 - Math.pow(c / x, 1 / (n - 1))));
  for (let k = 0; k < 60; k++) { const c = (lo + hi) / 2; if (share(c).reduce((a, b) => a + b, 0) > 1) lo = c; else hi = c; }
  const p = share((lo + hi) / 2), s = p.reduce((a, b) => a + b, 0); return p.map((x) => x / s);
}
const draw = (p) => { let r = rnd(); for (let i = 0; i < p.length; i++) { r -= p[i]; if (r <= 0) return i; } return p.length - 1; };
const HP = {
  random: { vault: (v) => Math.floor(rnd() * v.length), ghost: (o) => rnd() < 1 / o.left },
  greedy: { vault: (v) => v.indexOf(Math.max(...v)), ghost: (o) => o.left === 1 },
  byValue: { vault: (v) => draw(v.map((x) => x / v.reduce((a, b) => a + b, 0))), ghost: (o) => o.value >= 9 || o.left === 1 },
  balanced: { vault: (v, n) => draw(balanced(v, n)), ghost: (o) => o.value >= 9 || o.left === 1 },
  balancedLast: { vault: (v, n) => draw(balanced(v, n)), ghost: (o) => o.left === 1 },                     // keeps the Ghost for the last round
  balancedEarly: { vault: (v, n) => draw(balanced(v, n)), ghost: (o) => o.value >= 7 },                 // spends the Ghost on the first good vault
  balancedSpread: { vault: (v, n) => draw(balanced(v, n)), ghost: (o) => o.value >= 7 && rnd() < 0.4 }, // may or may not: nobody can count on it
  second: { vault: (v) => v.map((x, i) => i).sort((a, b) => v[b] - v[a])[1], ghost: (o) => o.left === 1 },       // always the middle vault
  // Watches where each rival goes (the richest vault, the second, ...) and enters the vault that is worth most
  // once the chance of meeting someone there is taken off. The first rounds, with nothing seen yet, it mixes.
  reader: { vault: (v, n, r, c) => (r < 2 ? draw(balanced(v, n)) : best(v, c, 0)), ghost: (o) => o.value >= 9 || o.left === 1 },
  // the same reading, but it does not always take the single best vault: a reader that can itself be read is no better than a camper
  readerMix: { vault: (v, n, r, c) => (r < 2 ? draw(balanced(v, n)) : best(v, c, 0.35)), ghost: (o) => o.value >= 9 || o.left === 1 },
  // two-player Ghost habits, all on the balanced mix
  ghostNever: { vault: (v, n) => draw(balanced(v, n)), ghost: () => false },
  ghostBig: { vault: (v, n) => draw(balanced(v, n)), ghost: (o) => o.value >= 10 || o.left === 1 },
  ghostBehind: { vault: (v, n) => draw(balanced(v, n)), ghost: (o) => (o.behind >= 4 && o.value >= 6) || o.left === 1 },
};
// what each vault is worth to me if my rivals keep their habits; with some looseness, a draw in proportion to that worth
function best(v, c, loose) {
  const order = v.map((x, i) => i).sort((a, b) => v[b] - v[a]), rank = []; order.forEach((k, r) => { rank[k] = r; });
  const worth = v.map((x, k) => x * c.hist.reduce((p, h, j) => (j === c.me ? p : p * (1 - (h[rank[k]] + 1) / (c.seen + v.length))), 1));
  if (loose && rnd() < loose) return draw(worth.map((w) => w / worth.reduce((a, b) => a + b, 0)));
  return worth.indexOf(Math.max(...worth));
}
function heistGame(who, R = HEIST, log) {
  const n = who.length, v = R.vaults ? R.vaults.slice() : [R.small, 4, 7], V = v.length, ids = v.map((x, i) => i), gold = Array(n).fill(0), ghost = Array(n).fill(R.ghost), since = v.map(() => 0), hist = who.map(() => v.map(() => 0));
  const S = { rounds: 0, entries: 0, wasted: 0, taken: 0, ghosts: 0, ghostClash: 0, lastGhosts: 0, lastClash: 0, lead: -1, changes: 0, pickSmall: 0, firstPicks: 0, lockSwing: false };
  for (let r = 0; r < R.rounds; r++) {
    const last = r === R.rounds - 1;
    let cap = R.cap;
    if (last && R.lockdown) { const old = Math.max(...since); let c = ids.filter((i) => since[i] === old); const low = Math.min(...c.map((i) => v[i])); c = c.filter((i) => v[i] === low); const k = pick(c); cap = R.cap + 3; v[k] = Math.min(cap, v[k] + 3); }
    const start = v.slice(), top0 = Math.max(...gold), ch = who.map((w, i) => HP[w].vault(start, n, r, { hist, me: i, seen: r })), gh = who.map((w, i) => ghost[i] && HP[w].ghost({ left: R.rounds - r, value: start[ch[i]], behind: top0 - gold[i] }));
    { const order = ids.slice().sort((a, b) => start[b] - start[a]); ch.forEach((c, i) => { hist[i][order.indexOf(c)]++; }); }
    if (r === 0) { S.firstPicks += n; S.pickSmall += ch.filter((c) => c === 0).length; }
    const before = gold.slice();
    for (let k = 0; k < V; k++) {
      const all = ch.map((c, i) => (c === k ? i : -1)).filter((i) => i >= 0), gs = all.filter((i) => gh[i]);
      S.entries += all.length;
      let win = -1;
      if (all.length === 1) win = all[0]; else if (gs.length === 1) win = gs[0];
      if (gs.length > 1) { S.ghostClash++; if (last) S.lastClash++; }
      for (const i of gs) { ghost[i] = false; S.ghosts++; if (last) S.lastGhosts++; }
      if (win >= 0) { gold[win] += v[k]; S.taken += v[k]; S.wasted += all.length - 1; v[k] = 3 + Math.floor(rnd() * 4); since[k] = 0; } else { S.wasted += all.length; v[k] = Math.min(cap, v[k] + (all.length ? 2 : 1)); since[k]++; }
    }
    const top = Math.max(...gold), leaders = gold.map((g, i) => (g === top ? i : -1)).filter((i) => i >= 0), lead = leaders.length === 1 ? leaders[0] : -1;
    if (lead >= 0 && S.lead >= 0 && lead !== S.lead) S.changes++;
    if (lead >= 0) S.lead = lead;
    if (last) { const t0 = Math.max(...before), l0 = before.map((g, i) => (g === t0 ? i : -1)).filter((i) => i >= 0); S.before = l0.length === 1 ? l0[0] : -1; }
    if (log) log.push({ r, start, ch, gh, gold: gold.slice() });
  }
  const top = Math.max(...gold), ws = gold.map((g, i) => (g === top ? i : -1)).filter((i) => i >= 0);
  return { gold, winner: ws.length === 1 ? ws[0] : -1, S };
}
function heistTable(who, G, R) {
  const n = who.length, wins = Array(n).fill(0), g = Array(n).fill(0); let ties = 0, wasted = 0, entries = 0, changes = 0, held = 0, heldN = 0, lastG = 0, lastC = 0, small = 0, first = 0, margin = 0, taken = 0;
  for (let k = 0; k < G; k++) {
    const order = shuffle(who.map((w, i) => i)), r = heistGame(order.map((i) => who[i]), R);
    r.gold.forEach((x, s) => { g[order[s]] += x; });
    if (r.winner < 0) ties++; else wins[order[r.winner]]++;
    const sorted = r.gold.slice().sort((a, b) => b - a); margin += sorted[0] - sorted[1];
    wasted += r.S.wasted; entries += r.S.entries; changes += r.S.changes; lastG += r.S.lastGhosts; lastC += r.S.lastClash; small += r.S.pickSmall; first += r.S.firstPicks; taken += r.S.taken;
    if (r.S.before >= 0) { heldN++; if (r.winner === r.S.before) held++; }
  }
  return { wins, ties, gold: g.map((x) => x / G), wasted: wasted / entries, changes: changes / G, held: held / heldN, lastG: lastG / G, lastC: lastC / G, small: small / first, margin: margin / G, taken: taken / G };
}
function heistReport() {
  const G = 20000;
  head('HEIST: the opening, two players (the mix at which no vault is better than another)');
  row('vaults', 'small', 'middle', 'big', 'worth');
  for (const v of [[2, 4, 7], [3, 4, 7]]) {
    const p = balanced(v, 2), worth = v.map((x, i) => x * (1 - p[i])).filter((_, i) => p[i] > 0)[0];
    row(v.join(' / '), pct(p[0], 1), pct(p[1], 1), pct(p[2], 1), f2(worth));
  }
  for (const n of [3, 4]) { const p = balanced([3, 4, 7], n); row('3 / 4 / 7 with ' + n + ' players', pct(p[0], 1), pct(p[1], 1), pct(p[2], 1), ''); }

  head('HEIST: one kind of player at every seat (' + G + ' matches, eight rounds, Ghost and Lockdown on)');
  row('players', 'gold each', 'entries lost', 'lead changes', 'leader holds', 'ties', 'win margin');
  for (const w of ['random', 'greedy', 'byValue', 'balanced']) for (const n of [2, 3, 4]) {
    const r = heistTable(Array(n).fill(w), G, HEIST); row(n + ' × ' + w, f1(avg(r.gold)), pct(r.wasted, 1), f2(r.changes), pct(r.held, 1), pct(r.ties, G), f1(r.margin));
  }
  head('HEIST: does thinking pay? (win share of the first player named; an even share would be 1/n)');
  row('table', 'first wins', 'even share', 'gold: first', 'gold: others');
  for (const t of [['balanced', 'random'], ['balanced', 'greedy'], ['balanced', 'byValue'], ['greedy', 'random'], ['balanced', 'random', 'random'], ['balanced', 'greedy', 'greedy'], ['balanced', 'byValue', 'byValue'], ['second', 'greedy', 'greedy'], ['balanced', 'random', 'random', 'random'], ['balanced', 'greedy', 'greedy', 'greedy'], ['balanced', 'byValue', 'byValue', 'byValue'], ['greedy', 'balanced', 'balanced', 'balanced'], ['balancedLast', 'balanced', 'balanced', 'balanced'], ['balancedLast', 'balancedSpread', 'balancedSpread', 'balancedSpread'], ['balancedSpread', 'balancedLast', 'balancedLast', 'balancedLast']]) {
    const r = heistTable(t, G, HEIST); row(t[0] + ' v ' + (t.length - 1) + ' × ' + t[1], pct(r.wins[0], G), pct(1 / t.length, 1), f1(r.gold[0]), f1(avg(r.gold.slice(1))));
  }
  head('HEIST: the Ghost in the last round (four players)');
  row('how the table uses its Ghost', 'Ghosts in round 8', 'vaults where two Ghosts met', 'leader holds');
  for (const w of ['greedy', 'balancedLast', 'balanced', 'balancedEarly', 'balancedSpread', 'random']) { const r = heistTable(Array(4).fill(w), G, HEIST); row(w, f2(r.lastG), f2(r.lastC), pct(r.held, 1)); }
  head('HEIST: what each rule does (four balanced players)');
  row('rules', 'gold each', 'entries lost', 'lead changes', 'leader holds', 'ties', 'win margin');
  for (const [name, R] of [['as proposed (3/4/7, Ghost, Lockdown)', HEIST], ['small vault 2', { ...HEIST, small: 2 }], ['no Lockdown', { ...HEIST, lockdown: false }], ['no Ghost', { ...HEIST, ghost: false }], ['no Ghost, no Lockdown', { ...HEIST, ghost: false, lockdown: false }], ['six rounds', { ...HEIST, rounds: 6 }]]) {
    const r = heistTable(Array(4).fill('balanced'), G, R); row(name, f1(avg(r.gold)), pct(r.wasted, 1), f2(r.changes), pct(r.held, 1), pct(r.ties, G), f1(r.margin));
  }
}

// The second round of questions, after the first report: can the vault camper be punished, does a fourth
// vault thin the crowd at a table of four, and when should two players spend their Ghost.
function heistReport2() {
  const G = 20000;
  head('HEIST: a player who watches the others (win share of the first player named)');
  row('table', 'first wins', 'even share', 'gold: first', 'gold: others');
  for (const t of [['greedy', 'balanced', 'balanced', 'balanced'], ['reader', 'balanced', 'balanced', 'balanced'], ['reader', 'greedy', 'balanced', 'balanced'], ['reader', 'greedy', 'greedy', 'greedy'], ['greedy', 'reader', 'reader', 'reader'], ['balanced', 'reader', 'reader', 'reader'], ['readerMix', 'reader', 'reader', 'reader'], ['reader', 'readerMix', 'readerMix', 'readerMix'], ['balanced', 'readerMix', 'readerMix', 'readerMix'], ['reader', 'balanced'], ['reader', 'greedy'], ['balanced', 'reader'], ['readerMix', 'balanced']]) {
    const r = heistTable(t, G, HEIST), rest = [...new Set(t.slice(1))].join(' + ');
    row(t[0] + ' v ' + (t.length - 1) + ' × ' + rest, pct(r.wins[0], G), pct(1 / t.length, 1), f1(r.gold[0]), f1(avg(r.gold.slice(1))));
  }
  head('HEIST: whole tables of one kind, four players (does watching make the table better or worse?)');
  row('players', 'gold each', 'entries lost', 'lead changes', 'leader holds', 'ties', 'win margin');
  for (const w of ['balanced', 'reader', 'readerMix']) { const r = heistTable(Array(4).fill(w), G, HEIST); row('4 × ' + w, f1(avg(r.gold)), pct(r.wasted, 1), f2(r.changes), pct(r.held, 1), pct(r.ties, G), f1(r.margin)); }
  head('HEIST: a fourth vault at a table of four (balanced players)');
  row('vaults', 'gold each', 'entries lost', 'lead changes', 'leader holds', 'ties', 'win margin');
  for (const [name, R, n] of [['3 / 4 / 7, four players', HEIST, 4], ['3 / 4 / 5 / 7, four players', { ...HEIST, vaults: [3, 4, 5, 7] }, 4], ['2 / 3 / 4 / 7, four players', { ...HEIST, vaults: [2, 3, 4, 7] }, 4], ['3 / 4 / 7, three players', HEIST, 3], ['3 / 4 / 5 / 7, three players', { ...HEIST, vaults: [3, 4, 5, 7] }, 3]]) {
    const r = heistTable(Array(n).fill('balanced'), G, R); row(name, f1(avg(r.gold)), pct(r.wasted, 1), f2(r.changes), pct(r.held, 1), pct(r.ties, G), f1(r.margin));
  }
  row('the camper against three balanced players', 'camper wins', 'even share');
  for (const [name, R] of [['3 / 4 / 7', HEIST], ['3 / 4 / 5 / 7', { ...HEIST, vaults: [3, 4, 5, 7] }]]) { const r = heistTable(['greedy', 'balanced', 'balanced', 'balanced'], G, R); row(name, pct(r.wins[0], G), '25.0%'); }
  head('HEIST: two players, when to spend the Ghost (win share of the first player named)');
  row('duel', 'first wins', 'ties');
  for (const t of [['balanced', 'ghostNever'], ['balancedLast', 'balanced'], ['balancedEarly', 'balanced'], ['ghostBig', 'balanced'], ['ghostBehind', 'balanced'], ['ghostBehind', 'balancedLast'], ['balancedSpread', 'balanced']]) { const r = heistTable(t, G, HEIST); row(t[0] + ' v ' + t[1], pct(r.wins[0], G), pct(r.ties, G)); }
}

/* ====================================================================================
   THE CROWN
   ==================================================================================== */
// An ordinary deck. One card lies open: the Crown. Everyone plays a card at once. Equal ranks
// cancel; an exact match of the Crown's rank wins, otherwise the highest card. The winner takes
// the Crown (its face value in points) and the winning card becomes the next Crown. An exact-match
// win turns the order upside down for the next round (Revolution).
const CROWN = { deck: 52, clash: true, revolution: true, coronation: false, penalty: false };
const shape = (deck) => (deck === 52 ? { low: 2, hand: 5, rounds: 8, draws: 5 } : { low: 6, hand: 4, rounds: 6, draws: 3 });
const CP = {
  random: (h) => Math.floor(rnd() * h.length),
  high: (h, o) => h.indexOf(o.rev ? Math.min(...h) : Math.max(...h)),
  // spend strength in proportion to the prize: the exact match first, the best card for a rich Crown, the worst for a poor one
  measured: (h, o) => {
    const m = h.indexOf(o.crown); if (m >= 0 && o.prize >= 6) return m;
    const s = h.slice().sort((a, b) => (o.rev ? b - a : a - b)), want = o.prize >= 11 || o.last ? s.length - 1 : o.prize >= 8 ? Math.floor(s.length / 2) : 0;
    return h.indexOf(s[want]);
  },
  // the same, but steps one card down from the very top when a clash is likely (many players)
  cautious: (h, o) => {
    const m = h.indexOf(o.crown); if (m >= 0 && o.prize >= 6) return m;
    const s = h.slice().sort((a, b) => (o.rev ? b - a : a - b)), top = s.length - 1, want = o.prize >= 11 || o.last ? (o.n > 2 && top > 0 && rnd() < 0.35 ? top - 1 : top) : o.prize >= 8 ? Math.floor(s.length / 2) : 0;
    return h.indexOf(s[want]);
  },
  // Counts every card shown so far. For each card in hand it works out the chance of taking the Crown
  // with it (nobody plays the same rank, nobody beats it), and plays the one whose chance times the
  // prize is worth more than keeping it for an average later Crown.
  counter: (h, o) => {
    const U = o.unseen.reduce((a, b) => a + b, 0) || 1, foes = o.n - 1;
    const chance = (c, crown) => {
      let beat = 0; for (let r = o.low; r <= 14; r++) if (r !== c && (r === crown || (c !== crown && (o.rev ? r < c : r > c)))) beat += o.unseen[r];
      // a rival's card: one drawn from what I have not seen; for a rich Crown, the better of two
      const tie = o.unseen[c] / U, lose = beat / U, safe = Math.max(0, 1 - tie - lose);
      return Math.pow(o.prize >= 9 ? safe * safe : safe, foes);
    };
    let bestK = 0, bestV = -1e9;
    h.forEach((c, k) => { const now = chance(c, o.crown) * o.prize, later = o.left > 0 ? chance(c, -1) * 8 * Math.min(1, o.left / h.length + 0.4) : 0, val = now - later; if (val > bestV) { bestV = val; bestK = k; } });
    return bestK;
  },
};
function crownGame(who, R = CROWN) {
  const n = who.length, sh = shape(R.deck), deck = [];
  for (let r = sh.low; r <= 14; r++) for (let s = 0; s < 4; s++) deck.push(r);
  shuffle(deck);
  const hand = who.map(() => deck.splice(0, sh.hand)), dealt = hand.map((h) => h.reduce((a, b) => a + b, 0));
  let crown = deck.pop(), pot = 0, rev = false;
  const gone = Array(15).fill(0); gone[crown]++; // every card that has been shown to the table
  const unseenFor = (i) => { const u = Array(15).fill(0); for (let r = sh.low; r <= 14; r++) u[r] = 4 - gone[r]; for (const c of hand[i]) u[c]--; return u; };
  const score = Array(n).fill(0), S = { rounds: 0, allCancel: 0, clash: 0, exact: 0, revRounds: 0, lowWin: 0, pots: [], finalShare: 0, finalNeg: null, finalWon: false, lead: -1, changes: 0 };
  const play = (r, last) => {
    const cards = who.map((w, i) => { const k = CP[w](hand[i], { crown, prize: crown + pot, rev, last, n, round: r, left: sh.rounds - 1 - r, low: sh.low, unseen: w === 'counter' ? unseenFor(i) : null }); return hand[i].splice(k, 1)[0]; });
    for (const c of cards) gone[c]++;
    const count = {}; cards.forEach((c) => { count[c] = (count[c] || 0) + 1; });
    const live = cards.map((c, i) => (R.clash && count[c] > 1 ? -1 : i)).filter((i) => i >= 0);
    S.rounds++; if (rev) S.revRounds++;
    if (live.length < n) S.clash++;
    if (!live.length) { S.allCancel++; pot += cards.reduce((a, b) => a + b, 0); return -1; }
    let w = live.find((i) => cards[i] === crown), exact = w !== undefined;
    if (!exact) {
      const best = (rev ? Math.min : Math.max)(...live.map((i) => cards[i])), tops = live.filter((i) => cards[i] === best);
      w = tops.length === 1 ? tops[0] : pick(tops); // only without the clash rule can two cards tie here
    }
    let pts = crown + pot;
    if (pot) S.pots.push(pts);
    if (last) {
      S.finalWon = true;
      if (R.penalty) pts -= cards[w];
      S.finalNeg = crown + pot - cards[w] < 0;
      if (R.coronation) pts += exact ? 3 : cards[w] < crown ? 2 : 0;
      S.finalPts = pts;
    }
    if (!exact && cards[w] < crown) S.lowWin++;
    if (exact) S.exact++;
    score[w] += pts; pot = 0; crown = cards[w]; rev = R.revolution && exact;
    const top = Math.max(...score), ls = score.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
    if (ls.length === 1) { if (S.lead >= 0 && ls[0] !== S.lead) S.changes++; S.lead = ls[0]; }
    return w;
  };
  for (let r = 0; r < sh.rounds; r++) {
    const last = r === sh.rounds - 1;
    if (last) { const top = Math.max(...score), ls = score.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0); S.before = ls.length === 1 ? ls[0] : -1; }
    const w = play(r, last);
    if (last && w < 0) { while (hand[0].length && play(r, true) < 0) { /* sudden death from what is left */ } if (pot) { const each = pot / n; for (let i = 0; i < n; i++) score[i] += each; S.split = true; pot = 0; } }
    if (r < sh.draws) for (let i = 0; i < n; i++) { const c = deck.pop(); hand[i].push(c); dealt[i] += c; }
  }
  const top = Math.max(...score), ws = score.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
  const rich = Math.max(...dealt), rs = dealt.map((x, i) => (x === rich ? i : -1)).filter((i) => i >= 0);
  return { score, winner: ws.length === 1 ? ws[0] : -1, richest: rs.length === 1 ? rs[0] : -1, S };
}
function crownTable(who, G, R) {
  const n = who.length, wins = Array(n).fill(0); let ties = 0, rounds = 0, allCancel = 0, clash = 0, exact = 0, revR = 0, lowWin = 0, neg = 0, fin = 0, changes = 0, held = 0, heldN = 0, rich = 0, richN = 0, split = 0, finalPts = 0, total = 0, margin = 0; const pots = [];
  for (let k = 0; k < G; k++) {
    const order = shuffle(who.map((w, i) => i)), r = crownGame(order.map((i) => who[i]), R), S = r.S;
    if (r.winner < 0) ties++; else wins[order[r.winner]]++;
    rounds += S.rounds; allCancel += S.allCancel; clash += S.clash; exact += S.exact; revR += S.revRounds; lowWin += S.lowWin; changes += S.changes; pots.push(...S.pots);
    if (S.finalWon) { fin++; if (S.finalNeg) neg++; finalPts += S.finalPts; }
    if (S.split) split++;
    if (S.before >= 0) { heldN++; if (r.winner === S.before) held++; }
    if (r.richest >= 0) { richN++; if (r.winner === r.richest) rich++; }
    total += r.score.reduce((a, b) => a + b, 0); const s = r.score.slice().sort((a, b) => b - a); margin += s[0] - s[1];
  }
  return { wins, ties, allCancel: allCancel / rounds, clash: clash / rounds, exact: exact / rounds, rev: revR / rounds, lowWin: lowWin / rounds, neg: neg / fin, changes: changes / G, held: held / heldN, rich: rich / richN, split: split / G, pot: avg(pots), potMax: pots.length ? Math.max(...pots) : 0, potRate: pots.length / G, finalShare: finalPts / total, margin: margin / G };
}
function crownReport() {
  const G = 15000;
  head('THE CROWN: a check against the strategy paper (random play, 52 cards, final-round penalty)');
  row('players', 'final wins below zero', 'paper says');
  for (const [n, paper] of [[2, '40.7%'], [3, '40.2%'], [4, '38.0%']]) { const r = crownTable(Array(n).fill('random'), G, { ...CROWN, penalty: true }); row(n, pct(r.neg, 1), paper); }

  for (const deck of [52, 36]) {
    head('THE CROWN, ' + deck + ' cards: how a match runs (measured players at every seat, ' + G + ' matches)');
    row('players', 'rounds with a clash', 'everyone cancels', 'exact-match wins', 'Revolution rounds', 'jackpots per match', 'ties');
    for (const n of [2, 3, 4]) { const r = crownTable(Array(n).fill('measured'), G, { ...CROWN, deck }); row(n, pct(r.clash, 1), pct(r.allCancel, 1), pct(r.exact, 1), pct(r.rev, 1), f2(r.potRate), pct(r.ties, G)); }
    row('players', 'lead changes', 'leader holds', 'best cards wins', 'even share', 'win margin', 'last round share');
    for (const n of [2, 3, 4]) { const r = crownTable(Array(n).fill('measured'), G, { ...CROWN, deck }); row(n, f2(r.changes), pct(r.held, 1), pct(r.rich, 1), pct(1 / n, 1), f1(r.margin), pct(r.finalShare, 1)); }
  }
  head('THE CROWN: luck against skill (win share of the first player named, 52 cards)');
  row('table', 'first wins', 'even share', 'ties');
  for (const t of [['measured', 'random'], ['measured', 'high'], ['high', 'random'], ['cautious', 'measured'], ['measured', 'random', 'random'], ['measured', 'high', 'high'], ['measured', 'random', 'random', 'random'], ['measured', 'high', 'high', 'high'], ['cautious', 'measured', 'measured', 'measured'], ['high', 'measured', 'measured', 'measured']]) {
    const r = crownTable(t, G, CROWN); row(t[0] + ' v ' + (t.length - 1) + ' × ' + t[1], pct(r.wins[0], G), pct(1 / t.length, 1), pct(r.ties, G));
  }
  head('THE CROWN: what each rule does (four measured players, 52 cards)');
  row('rules', 'lead changes', 'leader holds', 'best cards wins', 'ties', 'win margin', 'last round share');
  for (const [name, R] of [['as proposed (Clash, Revolution)', CROWN], ['with the Coronation bonus', { ...CROWN, coronation: true }], ['with the final-round penalty', { ...CROWN, penalty: true }], ['no Revolution', { ...CROWN, revolution: false }], ['no Clash (ties broken by chance)', { ...CROWN, clash: false }]]) {
    const r = crownTable(Array(4).fill('measured'), G, R); row(name, f2(r.changes), pct(r.held, 1), pct(r.rich, 1), pct(r.ties, G), f1(r.margin), pct(r.finalShare, 1));
  }
  head('THE CROWN: the Coronation bonus, does it change who wins? (measured v 3 × high, 52 cards)');
  row('rules', 'measured wins', 'ties');
  for (const [name, R] of [['ordinary last round', CROWN], ['Coronation', { ...CROWN, coronation: true }]]) { const r = crownTable(['measured', 'high', 'high', 'high'], G, R); row(name, pct(r.wins[0], G), pct(r.ties, G)); }
}

// The second round of questions: how much does counting cards add, and which deck lets the better player win more often.
function crownReport2() {
  const G = 15000;
  for (const deck of [52, 36]) {
    head('THE CROWN, ' + deck + ' cards: the ladder of skill (win share of the first player named)');
    row('table', 'first wins', 'even share', 'ties');
    for (const t of [['high', 'random'], ['measured', 'random'], ['counter', 'random'], ['measured', 'high'], ['counter', 'high'], ['counter', 'measured'], ['counter', 'random', 'random', 'random'], ['counter', 'high', 'high', 'high'], ['counter', 'measured', 'measured', 'measured'], ['measured', 'counter', 'counter', 'counter']]) {
      const r = crownTable(t, G, { ...CROWN, deck }); row(t[0] + ' v ' + (t.length - 1) + ' × ' + t[1], pct(r.wins[0], G), pct(1 / t.length, 1), pct(r.ties, G));
    }
    row('four of a kind at the table', 'rounds with a clash', 'best cards wins', 'leader holds', 'lead changes');
    for (const w of ['measured', 'counter']) { const r = crownTable(Array(4).fill(w), G, { ...CROWN, deck }); row('4 × ' + w, pct(r.clash, 1), pct(r.rich, 1), pct(r.held, 1), f2(r.changes)); }
  }
  head('THE CROWN: does Revolution reward the card counter? (counter v 3 × measured, 52 cards)');
  row('rules', 'counter wins', 'ties');
  for (const [name, R] of [['as proposed', CROWN], ['no Revolution', { ...CROWN, revolution: false }], ['no Clash', { ...CROWN, clash: false }]]) { const r = crownTable(['counter', 'measured', 'measured', 'measured'], G, R); row(name, pct(r.wins[0], G), pct(r.ties, G)); }
}

const want = process.argv[2];
if (!want || want === 'poison') poisonReport();
if (!want || want === 'heist') heistReport();
if (!want || want === 'heist' || want === 'heist2') heistReport2();
if (!want || want === 'crown') crownReport();
if (!want || want === 'crown' || want === 'crown2') crownReport2();
