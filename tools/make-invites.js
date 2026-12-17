// Draws the invitation pictures: one per game and language (cards/invite/<game>-<en|ru>.jpg) and
// the general one (cards/invite.jpg), and The Secret Card's own (invite/gift-*, secret-*). Needs Playwright:  node tools/make-invites.js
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
  poison: { en: ['The Secret Card', 'Only at Atumaa. A Diamond, or a Sting? Read your friend.'], ru: ['Тайная карта', 'Только в Atumaa. Алмаз или Жало? Раскусите друга.'], pz: ['d', 'p'] },
};
const WORDS = { en: { top: 'YOU ARE INVITED', cta: 'Your seat is waiting', all: ['Play together.', 'Wherever you are.'], list: 'CARDS · CHESS · CHECKERS · BACKGAMMON' }, ru: { top: 'ВАС ЗОВУТ ЗА СТОЛ', cta: 'Место ждёт', all: ['Играйте вместе.', 'Где бы вы ни были.'], list: 'КАРТЫ · ШАХМАТЫ · ШАШКИ · НАРДЫ' } };
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };

const card = (c, i, n) => {
  const red = c[1] === 'h' || c[1] === 'd', r = c[0] === 'T' ? '10' : c[0], a = (i - (n - 1) / 2) * 13;
  return `<div class="card${red ? ' red' : ''}" style="transform:rotate(${a}deg) translateY(${Math.abs(a) * 1.4}px);margin:0 -34px"><b>${r}</b><i>${SUIT[c[1]]}</i><u>${SUIT[c[1]]}</u></div>`;
};
const die = (n) => { const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; return `<div class="die">${Array.from({ length: 9 }, (_, i) => `<s class="${on.includes(i) ? 'on' : ''}"></s>`).join('')}</div>`; };
const PZ = { d: ['<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 9h20l9 11-19 21L5 20z" fill="#bfeeff"/><path d="M14 9l-9 11h38L34 9z" fill="#7fd6ff"/><path d="M5 20l19 21 0-21z" fill="#4fb8ee"/><path d="M24 20v21l19-21z" fill="#2a8fd0"/><path d="M14 9l5 11 5-11 5 11 5-11" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" opacity=".9"/><path d="M19 20l5 21 5-21" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/></svg>', 'pd'], p: ['<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="18" cy="14.500" rx="8" ry="5.500" fill="#dff3ff" opacity=".92" transform="rotate(-25 18 14.500)"/><ellipse cx="30" cy="13.500" rx="8" ry="5.500" fill="#dff3ff" opacity=".92" transform="rotate(25 30 13.500)"/><ellipse cx="23" cy="27" rx="13" ry="9.500" fill="#ffc93c"/><path d="M18 18.800v16.400M24 17.700v18.600M30 19.200v15.600" stroke="#2b1836" stroke-width="3.200"/><circle cx="13" cy="25" r="1.700" fill="#2b1836"/><path d="M35.500 24.300L46 27l-10.500 2.700z" fill="#f4f1e6"/></svg>', 'pp'], '?': ['?', 'pq'] };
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
// The Secret Card's own picture: a sealed golden envelope, a Diamond and a bee, and the question.
// Drawn twice: 1200x800 for the Telegram challenge card (invite/gift-*), 1200x630 for link previews (secret-*).
const SECRET = { en: { q: ['DO YOU', 'TRUST ME?'], sub: 'A Diamond, or a Sting?', cta: 'Open your envelope', top: 'A SECRET CARD FOR YOU' }, ru: { q: ['ТЫ МНЕ', 'ДОВЕРЯЕШЬ?'], sub: 'Алмаз или Жало?', cta: 'Открой конверт', top: 'ТАЙНАЯ КАРТА ДЛЯ ТЕБЯ' } };
function secretPage(lang, h) {
  const W = SECRET[lang], k = h / 800;
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:${h}px;font-family:Inter,'DejaVu Sans',sans-serif;color:#fbf7ea;overflow:hidden;background:radial-gradient(120% 100% at 30% 40%, #86389a, #4a1c5c 55%, #1c0926)}
body:before{content:'';position:absolute;inset:24px;border:2px solid rgba(232,198,106,.55);border-radius:34px}
.wrap{position:absolute;inset:0;display:flex;align-items:center;padding:0 84px 0 70px;gap:44px}
.art{flex:0 0 500px;height:${Math.round(470 * k + 60)}px;position:relative}
.env{position:absolute;left:30px;right:30px;bottom:${Math.round(30 * k)}px}
.env svg{width:100%;display:block;filter:drop-shadow(0 22px 40px rgba(0,0,0,.55))}
.gem,.bee{position:absolute;width:${Math.round(170 * k + 20)}px}
.gem{left:0;top:0;transform:rotate(-14deg);filter:drop-shadow(0 0 26px rgba(127,214,255,.75))}
.bee{right:0;top:${Math.round(10 * k)}px;transform:rotate(12deg);filter:drop-shadow(0 0 24px rgba(255,214,90,.6))}
.gem svg,.bee svg{width:100%;display:block}
.txt{flex:1;min-width:0}
.brand{font-weight:800;letter-spacing:.42em;font-size:30px;color:#e8c66a}
.top{margin-top:${Math.round(30 * k)}px;font-weight:700;letter-spacing:.18em;font-size:21px;opacity:.82;white-space:nowrap}
h1{font-family:'Inter Display',Inter,sans-serif;font-weight:900;font-size:${lang === 'ru' ? 76 : 92}px;line-height:1.02;margin:8px 0 ${Math.round(16 * k)}px;letter-spacing:-.02em;white-space:nowrap}
h1 span{color:#e8c66a}
p.sub{font-size:34px;font-weight:600;opacity:.95}
.cta{display:inline-block;margin-top:${Math.round(34 * k)}px;padding:17px 34px;border-radius:999px;background:#e8c66a;color:#1b1608;font-weight:800;font-size:29px}
</style><div class="wrap"><div class="art"><div class="gem">${PZ.d[0]}</div><div class="bee">${PZ.p[0]}</div><div class="env"><svg viewBox="0 0 440 300">
<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc8c"/><stop offset="1" stop-color="#c99a3a"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9ad"/><stop offset="1" stop-color="#e2b955"/></linearGradient></defs>
<rect x="4" y="34" width="432" height="262" rx="20" fill="url(#g1)" stroke="#8a6420" stroke-width="3"/>
<path d="M6 290 L170 168 M434 290 L270 168" stroke="#8a6420" stroke-width="3" opacity=".55" fill="none"/>
<path d="M6 44 Q6 34 20 34 H420 Q434 34 434 44 L236 196 Q220 208 204 196 Z" fill="url(#g2)" stroke="#8a6420" stroke-width="3" stroke-linejoin="round"/>
<circle cx="220" cy="190" r="44" fill="#8f1d2c" stroke="#5c0f1a" stroke-width="4"/><circle cx="220" cy="190" r="33" fill="none" stroke="#c0485a" stroke-width="2"/>
<text x="220" y="207" text-anchor="middle" font-family="Inter,DejaVu Sans,sans-serif" font-weight="900" font-size="46" fill="#f3d27c">?</text></svg></div></div>
<div class="txt"><div class="brand">ATUMAA</div><div class="top">${W.top}</div><h1>${W.q[0]}<br><span>${W.q[1]}</span></h1><p class="sub">${W.sub}</p><span class="cta">${W.cta} →</span></div></div>`;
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
  for (const lang of ['en', 'ru']) {
    await pg.setContent(secretPage(lang, 800)); await pg.waitForTimeout(60);
    await pg.screenshot({ path: path.join(out, 'invite', `gift-${lang}.jpg`), type: 'jpeg', quality: 86 });
    await pg.setViewportSize({ width: 1200, height: 630 });
    await pg.setContent(secretPage(lang, 630)); await pg.waitForTimeout(60);
    await pg.screenshot({ path: path.join(out, `secret-${lang}.jpg`), type: 'jpeg', quality: 88 });
    await pg.setViewportSize({ width: 1200, height: 800 });
  }
  await pg.setContent(page('', 'en')); await pg.waitForTimeout(60);
  await pg.screenshot({ path: path.join(out, 'invite.jpg'), type: 'jpeg', quality: 88 });
  await browser.close();
})();
