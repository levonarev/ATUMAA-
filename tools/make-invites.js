// Draws the invitation pictures: one per game and language (cards/invite/<game>-<en|ru>.jpg) and
// the general one (cards/invite.jpg). Needs Playwright:  node tools/make-invites.js
const { chromium } = require('playwright');
const path = require('path');

const GAMES = {
  21: { en: ['Blackjack (21)', 'Closest to 21 takes the round. First to five.'], ru: ['Очко (21)', 'Кто ближе к 21, берёт раунд. Игра до пяти.'], cards: ['Ad', 'Ks'] },
  bust: { en: ['Bust', 'Only at Atumaa. Beat the total, never pass 21.'], ru: ['Перебор', 'Только в Atumaa. Перебей сумму, но не больше 21.'], cards: ['7c', 'Jd', 'Ah'] },
  poker: { en: ['Poker', "Texas hold'em for points. No money, all nerve."], ru: ['Покер', 'Техасский холдем на очки. Без денег, на характер.'], cards: ['Ah', 'Kh'] },
  seka: { en: ['Seka', 'Three cards, one bluff. For points only.'], ru: ['Сека', 'Три карты и один блеф. Только на очки.'], cards: ['7c', 'As', 'Ks'] },
  durak: { en: ['Durak', 'The classic. Beat every card or pick them up.'], ru: ['Дурак', 'Классика. Отбейся или забирай.'], cards: ['6s', 'Ah', 'Qd'] },
  bridge: { en: ['Bridge', 'Four seats, two partnerships.'], ru: ['Бридж', 'Четыре места, две пары.'], cards: ['As', 'Qh', 'Jd', 'Tc'] },
  chess: { en: ['Chess', 'One board. Two players.'], ru: ['Шахматы', 'Одна доска. Двое.'] },
  checkers: { en: ['Checkers', 'Russian checkers, one on one.'], ru: ['Шашки', 'Русские шашки, один на один.'] },
  backgammon: { en: ['Backgammon', 'Roll the dice. Your move.'], ru: ['Нарды', 'Бросайте кости. Ваш ход.'] },
  poison: { en: ['Poison', 'Only at Atumaa. A Diamond, or Poison? Read your friend.'], ru: ['Яд', 'Только в Atumaa. Алмаз или яд? Раскусите друга.'], pz: ['d', 'p'] },
  // Quick Poison: the invitation is itself the first move
  gift: { en: ['Poison', 'A secret card: a Diamond, or Poison. Would you take it?'], ru: ['Яд', 'Тайная карта: Алмаз или Яд. А вы бы приняли?'], pz: ['d', '?', 'p'], top: { en: 'YOU ARE CHALLENGED', ru: 'ВАМ БРОСИЛИ ВЫЗОВ' }, cta: { en: 'Play now · 10 seconds', ru: 'Играть · 10 секунд' } },
};
const WORDS = { en: { top: 'YOU ARE INVITED', cta: 'Your seat is waiting', all: ['Play together.', 'Wherever you are.'], list: 'CARDS · CHESS · CHECKERS · BACKGAMMON' }, ru: { top: 'ВАС ЗОВУТ ЗА СТОЛ', cta: 'Место ждёт', all: ['Играйте вместе.', 'Где бы вы ни были.'], list: 'КАРТЫ · ШАХМАТЫ · ШАШКИ · НАРДЫ' } };
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };

const card = (c, i, n) => {
  const red = c[1] === 'h' || c[1] === 'd', r = c[0] === 'T' ? '10' : c[0], a = (i - (n - 1) / 2) * 13;
  return `<div class="card${red ? ' red' : ''}" style="transform:rotate(${a}deg) translateY(${Math.abs(a) * 1.4}px);margin:0 -34px"><b>${r}</b><i>${SUIT[c[1]]}</i><u>${SUIT[c[1]]}</u></div>`;
};
const die = (n) => { const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; return `<div class="die">${Array.from({ length: 9 }, (_, i) => `<s class="${on.includes(i) ? 'on' : ''}"></s>`).join('')}</div>`; };
const PZ = { d: ['<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 9h20l9 11-19 21L5 20z" fill="#bfeeff"/><path d="M14 9l-9 11h38L34 9z" fill="#7fd6ff"/><path d="M5 20l19 21 0-21z" fill="#4fb8ee"/><path d="M24 20v21l19-21z" fill="#2a8fd0"/><path d="M14 9l5 11 5-11 5 11 5-11" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" opacity=".9"/><path d="M19 20l5 21 5-21" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/></svg>', 'pd'], p: ['<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="19.5" y="4" width="9" height="5" rx="1.5" fill="#b98a4a"/><path d="M20.5 9h7v9.5a13 13 0 1 1-7 0z" fill="#2b1836" stroke="#c9a2e6" stroke-width="1.6"/><path d="M12.6 30a11.4 11.4 0 0 0 22.8 0c-4-2.6-7.4 1.6-11.4 0s-7.400-2.200-11.400 0z" fill="#7dff6a"/><circle cx="24" cy="29.500" r="6.200" fill="#f4f1e6"/><circle cx="21.700" cy="28.700" r="1.700" fill="#2b1836"/><circle cx="26.300" cy="28.700" r="1.700" fill="#2b1836"/><path d="M21.500 35.700h5v2.600a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1z" fill="#f4f1e6"/><path d="M24 35.500v3.600M22.700 35.700v3.300M25.300 35.700v3.300" stroke="#2b1836" stroke-width=".7"/></svg>', 'pp'], '?': ['?', 'pq'] };
function art(g) {
  if (GAMES[g] && GAMES[g].pz) return `<div class="fan">${GAMES[g].pz.map((c, i, a) => `<div class="card pzc ${PZ[c][1]}" style="transform:rotate(${(i - (a.length - 1) / 2) * 14}deg);margin:0 -14px"><span class="g">${PZ[c][0]}</span></div>`).join('')}</div>`;
  if (GAMES[g] && GAMES[g].cards) return `<div class="fan">${GAMES[g].cards.map((c, i, a) => card(c, i, a.length)).join('')}</div>`;
  if (g === 'chess' || g === 'checkers') {
    const pcs = g === 'chess' ? { 1: '♜', 2: '♞', 6: '♟', 9: '♟', 11: '♛', 13: '♞', 14: '♚' } : { 1: 'm', 3: 'm', 4: 'm', 9: 'M', 12: 'M', 14: 'M' };
    const dark = g === 'chess' ? [9, 11, 13, 14] : [9, 12, 14];
    return `<div class="board">${Array.from({ length: 16 }, (_, i) => { const p = pcs[i], d = dark.includes(i); return `<div class="${(i + (i >> 2)) % 2 ? 'dk' : 'lt'}">${!p ? '' : g === 'chess' ? `<span class="${d ? 'pb' : 'pw'}">${p}︎</span>` : `<em class="${d ? 'mb' : 'mw'}"></em>`}</div>`; }).join('')}</div>`;
  }
  if (g === 'backgammon') {
    const stacks = { 0: ['a', 3], 2: ['b', 2], 4: ['a', 2], 5: ['b', 4] };
    return `<div class="bg"><div class="pts">${Array.from({ length: 6 }, (_, i) => `<div class="pt ${i % 2 ? 'p2' : 'p1'}">${stacks[i] ? Array.from({ length: stacks[i][1] }, () => `<em class="${stacks[i][0] === 'a' ? 'mw' : 'mb'}"></em>`).join('') : ''}</div>`).join('')}</div><div class="dice">${die(5)}${die(2)}</div></div>`;
  }
  // the general picture: a little of everything
  return `<div class="mix"><div class="fan">${['As', 'Kh'].map((c, i, a) => card(c, i, a.length)).join('')}</div><span class="pw big">♞︎</span><div class="dice">${die(5)}${die(2)}</div></div>`;
}
function page(g, lang) {
  const W = WORDS[lang], G = GAMES[g], boardGame = ['chess', 'checkers', 'backgammon'].includes(g);
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:800px;font-family:Inter,'DejaVu Sans',sans-serif;color:#fbf7ea;overflow:hidden;
  background:radial-gradient(120% 95% at 50% 28%, ${G && G.pz ? '#74307f, #431a52 60%, #1f0b2a' : boardGame ? '#2c3d63, #16213c 60%, #0a1122' : '#1f7a4f, #0f4a31 60%, #072517'})}
body:before{content:'';position:absolute;inset:26px;border:2px solid rgba(232,198,106,.55);border-radius:34px}
.wrap{position:absolute;inset:0;display:flex;align-items:center;padding:0 90px;gap:60px}
.art{flex:0 0 430px;display:flex;justify-content:center;align-items:center;height:520px}
.txt{flex:1;min-width:0}
.brand{font-weight:800;letter-spacing:.42em;font-size:30px;color:#e8c66a}
.top{margin-top:44px;font-weight:700;letter-spacing:.2em;font-size:24px;opacity:.8}
h1{font-family:'Inter Display',Inter,sans-serif;font-weight:900;font-size:${G && G[lang][0].length > 9 ? 84 : 104}px;line-height:1.02;margin:10px 0 18px;letter-spacing:-.02em}
h1.gen{font-size:62px;line-height:1.1;white-space:nowrap}
p.sub{font-size:33px;line-height:1.3;opacity:.92;font-weight:500}
p.list{font-size:20px;white-space:nowrap;letter-spacing:.1em;font-weight:700;opacity:.8;margin-top:22px}
.cta{display:inline-block;margin-top:40px;padding:18px 36px;border-radius:999px;background:#e8c66a;color:#1b1608;font-weight:800;font-size:30px}
.fan{display:flex;align-items:center;justify-content:center}
.card{width:190px;height:268px;border-radius:20px;background:#fdfaf0;color:#14171c;position:relative;box-shadow:0 18px 40px rgba(0,0,0,.45);flex:none}
.card.red{color:#c5283d}
.card b{position:absolute;left:16px;top:8px;font-size:50px;font-weight:800;letter-spacing:-.04em}
.card i{position:absolute;left:18px;top:62px;font-size:40px;font-style:normal;font-family:'DejaVu Sans',sans-serif}
.card u{position:absolute;left:0;right:0;bottom:36px;text-align:center;font-size:118px;text-decoration:none;font-family:'DejaVu Sans',sans-serif;line-height:1}
.board{display:grid;grid-template-columns:repeat(4,104px);border:10px solid #3b2a17;border-radius:14px;box-shadow:0 18px 40px rgba(0,0,0,.5);transform:rotate(-4deg)}
.board div{height:104px;display:flex;align-items:center;justify-content:center}
.lt{background:#ead9b0}.dk{background:#8a5a35}
.pw,.pb{font-family:'DejaVu Sans',sans-serif;font-size:84px;line-height:1}
.pw{color:#fffaf0;text-shadow:0 0 2px #000,0 2px 0 #3a2a18,0 -1px 0 #3a2a18,1px 0 0 #3a2a18,-1px 0 0 #3a2a18}
.pb{color:#191512;text-shadow:0 1px 0 rgba(255,255,255,.35)}
.pw.big{font-size:200px;margin:0 6px 0 34px}
em{display:block;width:72px;height:72px;border-radius:50%;box-shadow:inset 0 -6px 0 rgba(0,0,0,.25),0 4px 8px rgba(0,0,0,.4)}
.mw{background:radial-gradient(circle at 50% 40%,#fffdf4 0 38%,#e6dcc0 40% 100%)}
.mb{background:radial-gradient(circle at 50% 40%,#4a2a26 0 38%,#2a1512 40% 100%)}
.bg{position:relative;width:430px;height:470px;background:#3f2b18;border:12px solid #2a1b0e;border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.5);transform:rotate(-3deg)}
.pts{display:flex;height:300px}
.pt{flex:1;position:relative;display:flex;flex-direction:column;align-items:center}
.pt:before{content:'';position:absolute;inset:0;clip-path:polygon(0 0,100% 0,50% 100%)}
.p1:before{background:#d9b56d}.p2:before{background:#9c3b2b}
.pt em{width:62px;height:62px;position:relative;margin-bottom:-8px}
.dice{display:flex;gap:18px;justify-content:center}
.bg .dice{position:absolute;left:0;right:0;bottom:34px}
.die{width:92px;height:92px;border-radius:18px;background:#fdfaf0;display:grid;grid-template-columns:repeat(3,1fr);padding:13px;gap:4px;box-shadow:0 8px 18px rgba(0,0,0,.45)}
.die:nth-child(2){transform:rotate(11deg)}
.die s{border-radius:50%}.die s.on{background:#14171c}
.mix{display:flex;flex-direction:column;align-items:center;gap:26px}.mix .fan .card{width:150px;height:212px}.mix .card u{font-size:90px;bottom:26px}.mix .card b{font-size:40px}.mix .card i{font-size:32px;top:52px}
.mix .row{display:flex;align-items:center}
.pzc{display:flex;align-items:center;justify-content:center;width:210px;height:296px}.pzc .g{font-size:120px;line-height:1;display:flex}.pzc .g svg{width:150px}
.pp{background:linear-gradient(160deg,#3a2a44,#1d1424)}
.pq{z-index:1;background:repeating-linear-gradient(45deg,#5a1320 0 14px,#6d1a2a 14px 28px);border:5px solid #e8c66a}.pq .g{color:#e8c66a;font-weight:900;font-size:170px}
</style><div class="wrap"><div class="art">${g ? art(g) : `<div class="mix">${`<div class="fan">${['As', 'Kh'].map((c, i, a) => card(c, i, a.length)).join('')}</div>`}<div class="row"><span class="pw big" style="margin:0 30px 0 0;font-size:150px">♞︎</span><div class="dice">${die(5)}${die(2)}</div></div></div>`}</div>
<div class="txt"><div class="brand">ATUMAA</div>${g ? `<div class="top">${G.top ? G.top[lang] : W.top}</div><h1>${G[lang][0]}</h1><p class="sub">${G[lang][1]}</p><span class="cta">${G.cta ? G.cta[lang] : W.cta} →</span>`
    : `<h1 class="gen" style="margin-top:40px">${W.all[0]}<br>${W.all[1]}</h1><p class="list">${W.list}</p>`}</div></div>`;
}

(async () => {
  const browser = await chromium.launch(), pg = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const out = path.join(__dirname, '..', 'cards');
  for (const lang of ['en', 'ru']) for (const g of Object.keys(GAMES)) {
    await pg.setContent(page(g, lang)); await pg.waitForTimeout(60);
    await pg.screenshot({ path: path.join(out, 'invite', `${g}-${lang}.jpg`), type: 'jpeg', quality: 86 });
  }
  await pg.setContent(page('', 'en')); await pg.waitForTimeout(60);
  await pg.screenshot({ path: path.join(out, 'invite.jpg'), type: 'jpeg', quality: 88 });
  await browser.close();
})();
