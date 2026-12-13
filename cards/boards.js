// Board games for two: chess, checkers (Russian rules) and backgammon. Like the card games,
// nothing here knows about pages or networks: the page runs it against a bot, the table
// server runs the same file for friends. Everything is in the open, so a view hides nothing.
//
// Squares of the 8×8 board are numbered 0–63: 0 is a1, 7 is h1, 63 is h8.

const fail = (why) => { throw new Error(why); };
const say = (st, ev) => { st.seq++; st.ev = { ...ev, seq: st.seq }; };
const THINK = { chess: 90000, checkers: 60000, backgammon: 45000 }; // a move's time at a table with friends
let NODES = 1500; // how many positions a bot may look at; the page raises it, the server keeps it small
export function tune(o) { if (o && o.nodes > 0) NODES = o.nodes; }

const file = (i) => i & 7, rank = (i) => i >> 3;
const on = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
const isW = (p) => p !== '' && p === p.toUpperCase();
const colorOf = (p) => (p === '' ? '' : isW(p) ? 'w' : 'b');
const other = (c) => (c === 'w' ? 'b' : 'w');
// who plays which colour: white moves first
const seatOf = (st, c) => (c === 'w' ? st.white : 1 - st.white);
const colOf = (st, seat) => (seat === st.white ? 'w' : 'b');

function base(game, rnd) {
  return { game, n: 2, seq: 0, phase: 'play', turn: 0, ev: null, result: null, think: THINK[game], players: [{ out: false }, { out: false }], white: rnd() < 0.5 ? 0 : 1 };
}
function finish(st, winner, why, extra = {}) {
  st.phase = 'over'; st.turn = -1;
  st.result = { winner, why, ...extra };
}

/* ====================================================================== chess */

const START = 'RNBQKBNR' + 'PPPPPPPP' + ' '.repeat(32) + 'pppppppp' + 'rnbqkbnr';
const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DIAG, ...ORTH];

function chessNew(st) {
  st.b = [...START].map((c) => (c === ' ' ? '' : c));
  st.side = 'w'; st.cast = 'KQkq'; st.ep = -1; st.half = 0; st.last = null; st.seen = {};
  st.turn = seatOf(st, 'w');
  chessNote(st);
}
const chessKey = (st) => st.b.map((p) => p || '.').join('') + st.side + st.cast + st.ep;
function chessNote(st) { const k = chessKey(st); st.seen[k] = (st.seen[k] || 0) + 1; return st.seen[k]; }

// is square sq attacked by a piece of colour c
function attacked(b, sq, c) {
  const f = file(sq), r = rank(sq), w = c === 'w';
  const at = (df, dr) => (on(f + df, r + dr) ? b[(r + dr) * 8 + f + df] : null);
  const pawn = w ? 'P' : 'p', dir = w ? -1 : 1; // a white pawn attacks upward, so it stands below
  if (at(1, dir) === pawn || at(-1, dir) === pawn) return true;
  const kn = w ? 'N' : 'n', kg = w ? 'K' : 'k';
  for (const [df, dr] of KN) if (at(df, dr) === kn) return true;
  for (const [df, dr] of ALL) if (at(df, dr) === kg) return true;
  const slide = (dirs, a, q) => {
    for (const [df, dr] of dirs) {
      for (let k = 1; k < 8; k++) {
        const p = at(df * k, dr * k);
        if (p === null) break;
        if (p === '') continue;
        if (p === a || p === q) return true;
        break;
      }
    }
    return false;
  };
  return slide(DIAG, w ? 'B' : 'b', w ? 'Q' : 'q') || slide(ORTH, w ? 'R' : 'r', w ? 'Q' : 'q');
}
const kingOf = (b, c) => b.indexOf(c === 'w' ? 'K' : 'k');
const inCheck = (b, c) => attacked(b, kingOf(b, c), other(c));

// moves that obey how the pieces go, before asking whether the king is left in check
function chessPseudo(b, c, cast, ep) {
  const out = [], w = c === 'w';
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p === '' || isW(p) !== w) continue;
    const f = file(sq), r = rank(sq), kind = p.toUpperCase();
    const add = (to, extra) => out.push({ from: sq, to, ...extra });
    if (kind === 'P') {
      const d = w ? 1 : -1, home = w ? 1 : 6, last = w ? 7 : 0;
      const push = (to) => { if (rank(to) === last) for (const q of ['q', 'r', 'b', 'n']) add(to, { promo: q }); else add(to); };
      if (on(f, r + d) && b[sq + 8 * d] === '') {
        push(sq + 8 * d);
        if (r === home && b[sq + 16 * d] === '') add(sq + 16 * d, { two: true });
      }
      for (const df of [-1, 1]) {
        if (!on(f + df, r + d)) continue;
        const to = sq + 8 * d + df;
        if (b[to] !== '' && isW(b[to]) !== w) push(to);
        else if (to === ep) add(to, { ep: true });
      }
    } else if (kind === 'N' || kind === 'K') {
      for (const [df, dr] of kind === 'N' ? KN : ALL) {
        if (!on(f + df, r + dr)) continue;
        const to = (r + dr) * 8 + f + df;
        if (b[to] === '' || isW(b[to]) !== w) add(to);
      }
      if (kind === 'K' && sq === (w ? 4 : 60)) {
        const row = w ? 0 : 56, K = w ? 'K' : 'k', Q = w ? 'Q' : 'q', R = w ? 'R' : 'r', foe = other(c);
        if (cast.includes(K) && b[row + 5] === '' && b[row + 6] === '' && b[row + 7] === R && !attacked(b, row + 4, foe) && !attacked(b, row + 5, foe)) add(row + 6, { castle: 'k' });
        if (cast.includes(Q) && b[row + 3] === '' && b[row + 2] === '' && b[row + 1] === '' && b[row] === R && !attacked(b, row + 4, foe) && !attacked(b, row + 3, foe)) add(row + 2, { castle: 'q' });
      }
    } else {
      for (const [df, dr] of kind === 'B' ? DIAG : kind === 'R' ? ORTH : ALL) {
        for (let k = 1; k < 8; k++) {
          if (!on(f + df * k, r + dr * k)) break;
          const to = (r + dr * k) * 8 + f + df * k;
          if (b[to] === '') { add(to); continue; }
          if (isW(b[to]) !== w) add(to);
          break;
        }
      }
    }
  }
  return out;
}
// plays a move on a board, in place; returns what is needed to take it back
function chessDo(b, m) {
  const p = b[m.from], undo = { m, p, took: b[m.to], epSq: -1 };
  b[m.to] = m.promo ? (isW(p) ? m.promo.toUpperCase() : m.promo) : p;
  b[m.from] = '';
  if (m.ep) { undo.epSq = m.to + (isW(p) ? -8 : 8); undo.epP = b[undo.epSq]; b[undo.epSq] = ''; }
  if (m.castle) { const row = m.to - file(m.to); if (m.castle === 'k') { b[row + 5] = b[row + 7]; b[row + 7] = ''; } else { b[row + 3] = b[row]; b[row] = ''; } }
  return undo;
}
function chessUndo(b, u) {
  const m = u.m;
  b[m.from] = u.p; b[m.to] = u.took;
  if (u.epSq >= 0) b[u.epSq] = u.epP;
  if (m.castle) { const row = m.to - file(m.to); if (m.castle === 'k') { b[row + 7] = b[row + 5]; b[row + 5] = ''; } else { b[row] = b[row + 3]; b[row + 3] = ''; } }
}
function chessLegalFor(b, c, cast, ep) {
  return chessPseudo(b, c, cast, ep).filter((m) => { const u = chessDo(b, m), ok = !inCheck(b, c); chessUndo(b, u); return ok; });
}
function castAfter(cast, b0, m) {
  const p = b0[m.from];
  const lose = (s) => { cast = cast.replace(s, ''); };
  if (p === 'K') { lose('K'); lose('Q'); }
  if (p === 'k') { lose('k'); lose('q'); }
  for (const sq of [m.from, m.to]) { if (sq === 0) lose('Q'); if (sq === 7) lose('K'); if (sq === 56) lose('q'); if (sq === 63) lose('k'); }
  return cast;
}
// too little left on the board for anyone to give mate
function bare(b) {
  const left = b.filter((p) => p !== '' && p.toUpperCase() !== 'K');
  return !left.length || (left.length === 1 && 'NB'.includes(left[0].toUpperCase()));
}
function chessLegal(st, seat) {
  if (seat !== st.turn) return [];
  return chessLegalFor(st.b, st.side, st.cast, st.ep).map((m) => ({ t: 'move', from: m.from, to: m.to, ...(m.promo ? { promo: m.promo } : {}) }));
}
function chessApply(st, seat, a) {
  const m = chessLegalFor(st.b, st.side, st.cast, st.ep).find((x) => x.from === a.from && x.to === a.to && (x.promo || '') === (a.promo || ''));
  if (!m) fail('move');
  const piece = st.b[m.from], took = st.b[m.to] !== '' || !!m.ep;
  st.cast = castAfter(st.cast, st.b, m);
  chessDo(st.b, m);
  st.ep = m.two ? (m.from + m.to) / 2 : -1;
  st.half = piece.toUpperCase() === 'P' || took ? 0 : st.half + 1;
  st.last = { from: m.from, to: m.to };
  st.side = other(st.side);
  st.turn = seatOf(st, st.side);
  const reply = chessLegalFor(st.b, st.side, st.cast, st.ep), check = inCheck(st.b, st.side);
  say(st, { t: 'move', seat, from: m.from, to: m.to, took, check, castle: m.castle || null });
  const times = chessNote(st);
  if (!reply.length) return finish(st, check ? seat : null, check ? 'mate' : 'stalemate');
  if (bare(st.b)) return finish(st, null, 'material');
  if (st.half >= 100) return finish(st, null, 'fifty');
  if (times >= 3) return finish(st, null, 'repeat');
}

const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
// from the side of colour c: material, and a little for standing well
function chessScore(b, c) {
  let s = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p === '') continue;
    const w = isW(p), k = p.toUpperCase(), f = file(sq), r = w ? rank(sq) : 7 - rank(sq);
    const centre = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(rank(sq) - 3.5)); // 0 at the rim, 3 in the middle
    let v = VAL[k];
    if (k === 'P') v += r * 6 + (f > 1 && f < 6 ? r * 3 : 0);
    else if (k === 'N' || k === 'B') v += centre * 8 + (r === 0 ? -12 : 0);
    else if (k === 'Q') v += centre * 2;
    else if (k === 'K') v += (r === 0 && (f < 3 || f > 5) ? 25 : 0) - centre * 6;
    s += w === (c === 'w') ? v : -v;
  }
  return s;
}
function chessBot(st, rnd) {
  const b = st.b.slice();
  let left = NODES;
  const order = (ms) => ms.sort((x, y) => (VAL[(b[y.to] || 'k').toUpperCase()] + (y.promo ? 800 : 0)) - (VAL[(b[x.to] || 'k').toUpperCase()] + (x.promo ? 800 : 0)));
  const search = (c, cast, ep, depth, alpha, beta) => {
    left--;
    const ms = chessLegalFor(b, c, cast, ep);
    if (!ms.length) return inCheck(b, c) ? -100000 - depth : 0;
    if (depth <= 0 || left <= 0) return chessScore(b, c);
    order(ms);
    let best = -1e9;
    for (const m of ms) {
      const cast2 = castAfter(cast, b, m), u = chessDo(b, m);
      const v = -search(other(c), cast2, m.two ? (m.from + m.to) / 2 : -1, depth - 1, -beta, -alpha);
      chessUndo(b, u);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta || left <= 0) break;
    }
    return best;
  };
  const root = order(chessLegalFor(b, st.side, st.cast, st.ep));
  let pick = root[0];
  for (let depth = 1; depth <= 4 && left > 0; depth++) {
    let best = -1e9, at = null, whole = true;
    for (const m of root) {
      const cast2 = castAfter(st.cast, b, m), u = chessDo(b, m);
      const v = -search(other(st.side), cast2, m.two ? (m.from + m.to) / 2 : -1, depth - 1, -1e9, 1e9) + rnd() * 12;
      chessUndo(b, u);
      if (left <= 0) { whole = false; break; }
      if (v > best) { best = v; at = m; }
    }
    if (whole && at) pick = at; else break; // a search cut short is not trusted
  }
  return { t: 'move', from: pick.from, to: pick.to, ...(pick.promo ? { promo: 'q' } : {}) };
}

/* ====================================================================== checkers (Russian) */

// Dark squares only (a1 is dark). White starts on the three near rows and moves up the board.
// Men move one step forward and capture forward or backward; kings fly along the diagonals;
// a capture must be made and carried on to its end; a man that reaches the far row in the
// middle of a capture goes on as a king. Captured pieces leave the board when the move ends.
function checkersNew(st) {
  st.b = Array(64).fill('');
  for (let sq = 0; sq < 64; sq++) {
    if ((file(sq) + rank(sq)) % 2) continue;
    if (rank(sq) < 3) st.b[sq] = 'w'; else if (rank(sq) > 4) st.b[sq] = 'b';
  }
  st.side = 'w'; st.chain = -1; st.dead = []; st.quiet = 0; st.last = null; st.seen = {};
  st.turn = seatOf(st, 'w');
}
const ckCol = (p) => (p === '' ? '' : p.toLowerCase());
const ckKing = (p) => p === 'W' || p === 'B';
// the captures open to the piece on sq
function ckCaps(b, dead, sq) {
  const p = b[sq], c = ckCol(p), f = file(sq), r = rank(sq), out = [];
  for (const [df, dr] of DIAG) {
    if (!ckKing(p)) {
      if (!on(f + 2 * df, r + 2 * dr)) continue;
      const mid = (r + dr) * 8 + f + df, to = (r + 2 * dr) * 8 + f + 2 * df;
      if (b[mid] !== '' && ckCol(b[mid]) !== c && !dead.includes(mid) && b[to] === '') out.push({ from: sq, to, cap: mid });
      continue;
    }
    let k = 1, mid = -1;
    for (; on(f + df * k, r + dr * k); k++) {
      const x = (r + dr * k) * 8 + f + df * k;
      if (b[x] === '') continue;
      if (ckCol(b[x]) !== c && !dead.includes(x)) mid = x;
      break;
    }
    if (mid < 0) continue;
    const lands = [];
    for (k++; on(f + df * k, r + dr * k); k++) {
      const x = (r + dr * k) * 8 + f + df * k;
      if (b[x] !== '') break;
      lands.push(x);
    }
    // a king must stop where it can go on capturing, if there is such a square
    const more = lands.filter((to) => { b[to] = p; b[sq] = ''; const again = ckCaps(b, [...dead, mid], to).length > 0; b[sq] = p; b[to] = ''; return again; });
    for (const to of more.length ? more : lands) out.push({ from: sq, to, cap: mid });
  }
  return out;
}
function ckSteps(b, sq) {
  const p = b[sq], f = file(sq), r = rank(sq), out = [];
  for (const [df, dr] of DIAG) {
    if (!ckKing(p)) {
      if (dr !== (p === 'w' ? 1 : -1) || !on(f + df, r + dr)) continue;
      const to = (r + dr) * 8 + f + df;
      if (b[to] === '') out.push({ from: sq, to });
      continue;
    }
    for (let k = 1; on(f + df * k, r + dr * k); k++) {
      const to = (r + dr * k) * 8 + f + df * k;
      if (b[to] !== '') break;
      out.push({ from: sq, to });
    }
  }
  return out;
}
function ckMoves(b, side, chain, dead) {
  if (chain >= 0) return ckCaps(b, dead, chain);
  const caps = [], steps = [];
  for (let sq = 0; sq < 64; sq++) if (ckCol(b[sq]) === side) caps.push(...ckCaps(b, dead, sq));
  if (caps.length) return caps;
  for (let sq = 0; sq < 64; sq++) if (ckCol(b[sq]) === side) steps.push(...ckSteps(b, sq));
  return steps;
}
// one step on a position { b, side, chain, dead }; says whether the same side moves again
function ckDo(pos, m) {
  const b = pos.b;
  let p = b[m.from];
  b[m.from] = '';
  if (p === 'w' && rank(m.to) === 7) p = 'W';
  if (p === 'b' && rank(m.to) === 0) p = 'B';
  b[m.to] = p;
  if (m.cap !== undefined) {
    pos.dead.push(m.cap);
    if (ckCaps(b, pos.dead, m.to).length) { pos.chain = m.to; return true; }
  }
  for (const x of pos.dead) b[x] = '';
  pos.dead = []; pos.chain = -1; pos.side = other(pos.side);
  return false;
}
function checkersLegal(st, seat) {
  if (seat !== st.turn) return [];
  return ckMoves(st.b, st.side, st.chain, st.dead).map((m) => ({ t: 'move', from: m.from, to: m.to }));
}
function checkersApply(st, seat, a) {
  const m = ckMoves(st.b, st.side, st.chain, st.dead).find((x) => x.from === a.from && x.to === a.to);
  if (!m) fail('move');
  const king = ckKing(st.b[m.from]), took = m.cap !== undefined;
  const again = ckDo(st, m);
  st.last = { from: m.from, to: m.to };
  st.quiet = took || !king ? 0 : st.quiet + 1;
  st.turn = seatOf(st, st.side);
  say(st, { t: 'move', seat, from: m.from, to: m.to, took, again });
  if (again) return;
  if (!ckMoves(st.b, st.side, -1, []).length) return finish(st, seat, 'blocked');
  const k = st.b.map((p) => p || '.').join('') + st.side;
  st.seen[k] = (st.seen[k] || 0) + 1;
  if (st.seen[k] >= 3) return finish(st, null, 'repeat');
  if (st.quiet >= 30) return finish(st, null, 'quiet'); // fifteen king moves each with nothing taken
}
function ckScore(b, c) {
  let s = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p === '') continue;
    const w = ckCol(p) === 'w', adv = w ? rank(sq) : 7 - rank(sq);
    const v = ckKing(p) ? 330 : 100 + adv * 5 + (file(sq) > 1 && file(sq) < 6 ? 4 : 0) + (adv === 0 ? 8 : 0);
    s += w === (c === 'w') ? v : -v;
  }
  return s;
}
function checkersBot(st, rnd) {
  let left = NODES;
  const copy = (pos) => ({ b: pos.b.slice(), side: pos.side, chain: pos.chain, dead: pos.dead.slice() });
  // the value for whoever is to move in pos
  const search = (pos, depth, alpha, beta) => {
    left--;
    const ms = ckMoves(pos.b, pos.side, pos.chain, pos.dead);
    if (!ms.length) return -100000 - depth;
    if ((depth <= 0 && pos.chain < 0) || left <= 0) return ckScore(pos.b, pos.side);
    let best = -1e9;
    for (const m of ms) {
      const next = copy(pos), again = ckDo(next, m);
      const v = again ? search(next, depth, alpha, beta) : -search(next, depth - 1, -beta, -alpha);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta || left <= 0) break;
    }
    return best;
  };
  const root = ckMoves(st.b, st.side, st.chain, st.dead), here = { b: st.b, side: st.side, chain: st.chain, dead: st.dead };
  let pick = root[Math.floor(rnd() * root.length)];
  if (root.length === 1) return { t: 'move', from: pick.from, to: pick.to };
  for (let depth = 1; depth <= 7 && left > 0; depth++) {
    let best = -1e9, at = null, whole = true;
    for (const m of root) {
      const next = copy(here), again = ckDo(next, m);
      const v = (again ? search(next, depth, -1e9, 1e9) : -search(next, depth - 1, -1e9, 1e9)) + rnd() * 6;
      if (left <= 0) { whole = false; break; }
      if (v > best) { best = v; at = m; }
    }
    if (whole && at) pick = at; else break;
  }
  return { t: 'move', from: pick.from, to: pick.to };
}

/* ====================================================================== backgammon */

// The board is 24 points. A checker's "place" is how far it still has to go, as its owner
// counts: 24 is the far end, 1 the last point before home is cleared, 25 the bar, 0 off the
// board. pts[i] holds seat 0's checkers as a positive count and seat 1's as a negative one;
// seat 0's place p is index p-1, seat 1's place p is index 24-p, so each sees the other's
// 24 as their own 1.
const idx = (s, p) => (s === 0 ? p - 1 : 24 - p);
const mineAt = (pos, s, p) => { const v = pos.pts[idx(s, p)]; return s === 0 ? Math.max(v, 0) : Math.max(-v, 0); };
const theirsAt = (pos, s, p) => mineAt(pos, 1 - s, 25 - p);
const bgCopy = (pos) => ({ pts: pos.pts.slice(), bar: pos.bar.slice(), off: pos.off.slice() });

function bgNew(st, rnd) {
  st.pts = Array(24).fill(0);
  for (const [p, n] of [[24, 2], [13, 5], [8, 3], [6, 5]]) { st.pts[idx(0, p)] = n; st.pts[idx(1, p)] = -n; }
  st.bar = [0, 0]; st.off = [0, 0]; st.last = null;
  // the opening roll: one die each, the higher goes first and plays both
  let a, b;
  do { a = 1 + Math.floor(rnd() * 6); b = 1 + Math.floor(rnd() * 6); } while (a === b);
  st.turn = a > b ? 0 : 1; st.white = st.turn;
  st.rolled = [a, b]; st.dice = [a, b];
}
function bgRoll(st, rnd) {
  const a = 1 + Math.floor(rnd() * 6), b = 1 + Math.floor(rnd() * 6);
  st.rolled = [a, b];
  st.dice = a === b ? [a, a, a, a] : [a, b];
}
// where a checker of seat s on place p ends with this die, or -1 if it may not move
function bgTo(pos, s, p, die) {
  if (pos.bar[s] && p !== 25) return -1; // checkers on the bar come in first
  if (p === 25 ? !pos.bar[s] : !mineAt(pos, s, p)) return -1;
  const to = p - die;
  if (to >= 1) return theirsAt(pos, s, to) >= 2 ? -1 : to;
  // bearing off: only when every checker is home, and with a larger die only from the highest point
  if (pos.bar[s]) return -1;
  for (let q = 7; q <= 24; q++) if (mineAt(pos, s, q)) return -1;
  if (to === 0) return 0;
  for (let q = p + 1; q <= 6; q++) if (mineAt(pos, s, q)) return -1;
  return 0;
}
function bgDo(pos, s, p, die) {
  const to = bgTo(pos, s, p, die), sign = s === 0 ? 1 : -1;
  if (p === 25) pos.bar[s]--; else pos.pts[idx(s, p)] -= sign;
  let hit = false;
  if (to === 0) pos.off[s]++;
  else {
    if (theirsAt(pos, s, to) === 1) { pos.pts[idx(s, to)] = 0; pos.bar[1 - s]++; hit = true; }
    pos.pts[idx(s, to)] += sign;
  }
  return { to, hit };
}
function bgSteps(pos, s, die) {
  const out = [];
  for (let p = 25; p >= 1; p--) if (bgTo(pos, s, p, die) >= 0) out.push(p);
  return out;
}
// the most dice that can be played from here
function bgDepth(pos, s, dice) {
  if (!dice.length) return 0;
  let best = 0;
  const tried = new Set();
  for (let i = 0; i < dice.length; i++) {
    const die = dice[i];
    if (tried.has(die)) continue;
    tried.add(die);
    const rest = dice.slice(0, i).concat(dice.slice(i + 1));
    for (const p of bgSteps(pos, s, die)) {
      const next = bgCopy(pos);
      bgDo(next, s, p, die);
      best = Math.max(best, 1 + bgDepth(next, s, rest));
      if (best === dice.length) return best;
    }
  }
  return best;
}
// the moves allowed now: as many dice as possible must be played, and the larger one if only one can be
function bgMoves(pos, s, dice) {
  const most = bgDepth(pos, s, dice), out = [];
  if (!most) return out;
  const tried = new Set();
  for (let i = 0; i < dice.length; i++) {
    const die = dice[i];
    if (tried.has(die)) continue;
    tried.add(die);
    const rest = dice.slice(0, i).concat(dice.slice(i + 1));
    for (const p of bgSteps(pos, s, die)) {
      const next = bgCopy(pos);
      bgDo(next, s, p, die);
      if (1 + bgDepth(next, s, rest) === most) out.push({ from: p, die, to: bgTo(pos, s, p, die) });
    }
  }
  if (most === 1 && dice.length === 2 && dice[0] !== dice[1]) { const big = Math.max(...dice); if (out.some((m) => m.die === big)) return out.filter((m) => m.die === big); }
  return out;
}
function bgLegal(st, seat) {
  if (seat !== st.turn) return [];
  return bgMoves(st, seat, st.dice).map((m) => ({ t: 'move', from: m.from, die: m.die, to: m.to }));
}
const pips = (pos, s) => { let n = pos.bar[s] * 25; for (let p = 1; p <= 24; p++) n += mineAt(pos, s, p) * p; return n; };
function bgPass(st, rnd) {
  // the dice go to the other player; someone who cannot move at all loses the turn
  for (let k = 0; k < 40; k++) {
    st.turn = 1 - st.turn;
    bgRoll(st, rnd);
    if (bgMoves(st, st.turn, st.dice).length) return;
    say(st, { t: 'nomove', seat: st.turn, dice: st.rolled.slice() });
  }
}
function bgApply(st, seat, a, rnd) {
  const m = bgMoves(st, seat, st.dice).find((x) => x.from === a.from && x.die === a.die);
  if (!m) fail('move');
  const { to, hit } = bgDo(st, seat, m.from, m.die);
  st.dice.splice(st.dice.indexOf(m.die), 1);
  st.last = { seat, from: m.from, to };
  say(st, { t: 'move', seat, from: m.from, to, hit });
  if (st.off[seat] === 15) {
    const foe = 1 - seat;
    let far = st.bar[foe] > 0;
    for (let p = 19; p <= 24; p++) if (mineAt(st, foe, p)) far = true; // still in the winner's home
    return finish(st, seat, st.off[foe] ? 'off' : far ? 'backgammon' : 'gammon');
  }
  if (!st.dice.length || !bgMoves(st, seat, st.dice).length) bgPass(st, rnd);
}
// how good a position is for seat s, once its move is over
function bgScore(pos, s) {
  const foe = 1 - s;
  let v = (pips(pos, foe) - pips(pos, s)) * 1.0 + pos.bar[foe] * 14 + pos.off[s] * 6;
  let foeAhead = pos.bar[foe]; // their checkers that still have to pass this place
  for (let p = 1; p <= 24; p++) {
    const n = mineAt(pos, s, p);
    if (n >= 2) v += p <= 6 ? 7 : p <= 12 ? 4 : 2;        // a made point, worth most at home
    if (n === 1) {
      // a lone checker can be hit by anything of theirs that has not passed it yet
      let near = 0;
      for (let q = p + 1; q <= Math.min(24, p + 11); q++) near += theirsAt(pos, s, q) ? 1 : 0;
      if (near || pos.bar[foe]) v -= (4 + near * 2.5 + (pos.bar[foe] && p <= 6 ? 4 : 0)) * (0.6 + (25 - p) / 30);
    }
    foeAhead += theirsAt(pos, s, p);
  }
  return v;
}
function bgBot(st, seat, rnd) {
  // every way of playing the dice out, judged by where it ends; the first step of the best is played
  let best = -1e9, pick = null, seen = 0;
  const walk = (pos, dice, first) => {
    const ms = bgMoves(pos, seat, dice);
    if (!ms.length || seen > 600) {
      const v = bgScore(pos, seat) + rnd() * 0.5;
      if (first && v > best) { best = v; pick = first; }
      return;
    }
    for (const m of ms) {
      seen++;
      const next = bgCopy(pos);
      bgDo(next, seat, m.from, m.die);
      const rest = dice.slice();
      rest.splice(rest.indexOf(m.die), 1);
      walk(next, rest, first || m);
    }
  };
  walk(st, st.dice.slice(), null);
  if (!pick) pick = bgMoves(st, seat, st.dice)[0];
  return { t: 'move', from: pick.from, die: pick.die };
}

/* ====================================================================== what the table calls */

export function create(game, n, rnd) {
  const st = base(game, rnd);
  if (game === 'chess') chessNew(st); else if (game === 'checkers') checkersNew(st); else bgNew(st, rnd);
  return st;
}
export function legal(st, seat) {
  if (st.phase !== 'play') return [];
  return st.game === 'chess' ? chessLegal(st, seat) : st.game === 'checkers' ? checkersLegal(st, seat) : bgLegal(st, seat);
}
export function apply(st, seat, a, rnd) {
  if (st.phase !== 'play') fail('over');
  if (a && a.t === 'resign' && (seat === 0 || seat === 1)) { say(st, { t: 'resign', seat }); return finish(st, 1 - seat, 'resign'); }
  if (seat !== st.turn) fail('turn');
  if (!a || a.t !== 'move') fail('move');
  if (st.game === 'chess') chessApply(st, seat, a); else if (st.game === 'checkers') checkersApply(st, seat, a); else bgApply(st, seat, a, rnd);
}
export function forfeit(st, seat) {
  st.players[seat].out = true;
  say(st, { t: 'left', seat });
  finish(st, 1 - seat, 'left', { left: true });
}
export function view(st, seat) {
  const v = { game: st.game, n: 2, seq: st.seq, phase: st.phase, turn: st.turn, ev: st.ev, result: st.result, legal: legal(st, seat), white: st.white, last: st.last };
  if (st.game === 'backgammon') return { ...v, pts: st.pts.slice(), bar: st.bar.slice(), off: st.off.slice(), dice: st.dice.slice(), rolled: st.rolled.slice(), pips: [pips(st, 0), pips(st, 1)] };
  v.b = st.b.slice();
  v.side = st.side;
  if (st.game === 'chess') v.check = st.phase === 'play' && inCheck(st.b, st.side) ? kingOf(st.b, st.side) : -1;
  else { v.chain = st.chain; v.dead = st.dead.slice(); }
  return v;
}
export function botMove(st, seat, rnd) {
  return st.game === 'chess' ? chessBot(st, rnd) : st.game === 'checkers' ? checkersBot(st, rnd) : bgBot(st, seat, rnd);
}
// a move nobody made in time is made for them, sensibly
export function autoMove(st) { return { seat: st.turn, action: botMove(st, st.turn, Math.random) }; }
