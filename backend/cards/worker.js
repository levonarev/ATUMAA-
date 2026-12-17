// Atumaa card table: a Cloudflare Worker that seats friends at one table and runs the game.
// One Durable Object per table holds the deck and every hand, checks each move against the
// rules in cards/engine.js, and sends each player only what they are allowed to see.
//
// Bindings: Durable Object namespaces TABLE (class Table) and ACCOUNT (class Account), the secret BOT_TOKEN.
// Optional variables: ALLOW_ORIGIN (default https://atumaa.com), BOT_NAME (atumaa_ai_bot),
// APP_NAME (play), DEV ("1" accepts unsigned test players; never set it on the live server).
//
//   POST /table  { auth, game, seats }   -> { id }
//   POST /shop, /shop/wear, /shop/buy    what a player owns and wears; an invoice in Telegram Stars
//   POST /tg                             Telegram's messages to the bot: payments, /paysupport
//   GET  /ad/KEY?userid=N                an advertising network confirming a watched advertisement
//   GET  /ws?table=ID  (WebSocket)       first message { t:'hello', auth }
//
// The player sends: hello, start, act { a }, again, leave, chat { text }, invite { lang }.
// The server sends: table (the whole picture for that player), chat, invite { prepared }, err { code }.

import * as E from '../../cards/engine.js';
import { ITEMS, WORN, PASS, GIFT, DAY_MS, giftable } from '../../cards/shop.js';
import { NOTES, giftRead } from '../../cards/poison.js';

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

// ---------- the shop: Telegram Stars ----------

// one call to the bot's own interface at Telegram; a test server without a token pretends
async function tgApi(env, method, body) {
  if (!env.BOT_TOKEN) return env.DEV === '1' ? { ok: true, result: method === 'createInvoiceLink' ? 'dev:' + body.payload : true } : { ok: false };
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false }; }
}
// keys made from the bot's token, so nothing more has to be kept secret
const derived = async (env, what) => hex(await hmac(env.BOT_TOKEN || 'dev', what)).slice(0, 40);
const account = (env, uid) => env.ACCOUNT.get(env.ACCOUNT.idFromName(uid));
const acct = async (env, uid, path, body) => (await account(env, uid).fetch('https://account' + path, { method: 'POST', body: JSON.stringify(body || {}) })).json();

// What an invoice is for is written into it: "b|item" a thing to own, "p" the supporter pass,
// "g|table|item" a look for everyone at one table. The price is always looked up here.
function priceOf(payload) {
  const [kind, a, b] = String(payload || '').split('|');
  if (kind === 'b' && ITEMS[a]) return ITEMS[a].stars;
  if (kind === 'p') return PASS.stars;
  if (kind === 'g' && /^[a-z0-9]{6,16}$/.test(a || '') && giftable(b)) return GIFT.stars;
  return 0;
}
// A payment Telegram has confirmed. Everything here can safely run twice: the account knows each
// payment by its number, and the table knows each gift by it. Anything that fails throws, the
// webhook then answers with an error, and Telegram sends the same payment again later.
async function paid(env, tgId, pay, lang) {
  if (!priceOf(pay.invoice_payload)) return; // nothing this shop sells
  const [kind, a, b] = pay.invoice_payload.split('|'), uid = (typeof tgId === 'string' ? tgId : 't' + tgId), charge = pay.telegram_payment_charge_id || '';
  if (kind === 'b') return acct(env, uid, '/grant', { item: a, charge, stars: pay.total_amount });
  if (kind === 'p') return acct(env, uid, '/grant', { pass: pay.subscription_expiration_date ? pay.subscription_expiration_date * 1000 : Date.now() + (PASS.period + 86400) * 1000, charge, stars: pay.total_amount });
  if (kind === 'g') {
    const had = await acct(env, uid, '/grant', { charge, stars: pay.total_amount, note: 'gift ' + b });
    if ((had.paid || []).some((x) => x.charge === charge && x.back)) return; // already given back
    const r = await env.TABLE.get(env.TABLE.idFromName(a)).fetch('https://table/gift', { method: 'POST', body: JSON.stringify({ item: b, uid, charge }) });
    if (r.ok) return;
    if (r.status !== 404) throw new Error('gift not delivered');
    // the table closed while the payment was being made: the Stars go back by themselves
    const back = typeof tgId === 'number' || env.DEV === '1' ? await tgApi(env, 'refundStarPayment', { user_id: tgId, telegram_payment_charge_id: charge }) : { ok: false };
    if (!back.ok && !/ALREADY_REFUNDED/i.test(back.description || '')) throw new Error('gift not refunded');
    await acct(env, uid, '/revoke', { charge });
    if (typeof tgId === 'number') await tgApi(env, 'sendMessage', { chat_id: tgId, text: BOT_TEXT[lang === 'ru' ? 'ru' : 'en'].giftBack.replace('{s}', pay.total_amount) });
  }
}
// the envelope as a Telegram card with a button; null where the bot cannot prepare one (a browser guest)
// Once a challenge is answered, each of the two is told the other's key in their own book, so the
// next challenge can go to the same person. Who that person is to the server never leaves it.
async function keyed(env, user, gifts) {
  const uids = [...new Set(gifts.map((g) => g && g._o).filter(Boolean))];
  const book = uids.length ? await acct(env, user.uid, '/rkey', { uids }) : {}, keys = book.keys || {}, recs = book.recs || {};
  for (const g of gifts) if (g && g._o) { if (keys[g._o]) { g.k = keys[g._o]; g.vs = recs[g._o]; } delete g._o; } // vs: my wins, their wins, my run, across everything we have played
  return gifts;
}
// the words of a Quick Poison challenge, the same on the share card and in the bot's message
const challengeText = (name, note, lang) => (lang === 'ru'
  ? `💌 Тайная карта от ${name}\n«${NOTES.ru[note]}»\n\n💎 Алмаз или 🐝 Жало?\nДоверяешь ${name}?`
  : `💌 ${name} sent you a secret card.\n“${NOTES.en[note]}”\n\n💎 A Diamond or a 🐝 Sting?\nDo you trust ${name}?`);
const openWord = (lang) => (lang === 'ru' ? 'Открыть конверт 💌' : 'Open your envelope 💌');
const appLink = (env, start) => `https://t.me/${env.BOT_NAME || 'atumaa_ai_bot'}/${env.APP_NAME || 'play'}?startapp=${start}`;
// a Telegram player's number, from who they are here (a guest has none)
const tgOf = (uid) => (/^t\d{1,16}$/.test(uid || '') ? Number(uid.slice(1)) : 0);
async function giftCard(env, user, id, note, lang) {
  if (!env.BOT_TOKEN || !user.tg) return null;
  const ru = lang === 'ru', picture = `${env.ALLOW_ORIGIN || 'https://atumaa.com'}/cards/invite/gift-${lang}.jpg?v=4`;
  const caption = challengeText(user.name, note, lang);
  const result = { type: 'photo', id: 'g' + id, photo_url: picture, thumbnail_url: picture, photo_width: 1200, photo_height: 800, caption,
    reply_markup: { inline_keyboard: [[{ text: openWord(lang), url: appLink(env, 'g-' + id) }]] } };
  const r = await tgApi(env, 'savePreparedInlineMessage', { user_id: user.tg, result, allow_user_chats: true, allow_group_chats: true, allow_bot_chats: false, allow_channel_chats: false });
  return r.ok && r.result ? r.result.id : null;
}
const BOT_TEXT = {
  en: { start: 'Atumaa: cards and board games with friends, wherever they are.', open: 'Open Atumaa', support: 'Payment support. Purchases here are looks for the table and the supporter pass; they change nothing in the games. If something you paid for did not arrive, or you want a refund, write to {c} with the date of the purchase. The supporter pass is cancelled in Telegram: Settings → My Stars.', giftBack: 'The table closed before your gift arrived, so your {s} Stars have been returned.', terms: 'Purchases are made in Telegram Stars and are digital decorations: card backs, table felts, board sets, avatar frames, reactions and the supporter pass. Chips and points in the games cannot be bought or cashed out. Refunds: /paysupport.' },
  ru: { start: 'Atumaa: карты и настольные игры с друзьями, где бы они ни были.', open: 'Открыть Atumaa', support: 'Поддержка по платежам. Здесь покупают оформление стола и пропуск поддержки; на сами игры это не влияет. Если покупка не появилась или нужен возврат, напишите {c} и укажите дату покупки. Пропуск поддержки отменяется в Telegram: Настройки → Мои звёзды.', giftBack: 'Стол закрылся раньше, чем дошёл ваш подарок, поэтому {s} звёзд возвращены.', terms: 'Покупки оплачиваются звёздами Telegram и являются цифровым оформлением: рубашки карт, сукно, наборы для досок, рамки аватара, реакции и пропуск поддержки. Фишки и очки в играх нельзя купить или обменять. Возвраты: /paysupport.' },
};
// what Telegram tells the bot: someone is about to pay, someone has paid, someone wrote a command
async function telegram(update, env) {
  const q = update.pre_checkout_query;
  if (q) {
    const ok = q.currency === 'XTR' && priceOf(q.invoice_payload) === q.total_amount && q.total_amount > 0;
    return tgApi(env, 'answerPreCheckoutQuery', ok ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: 'This offer has changed. Please open the shop again.' });
  }
  const m = update.message;
  if (!m || !m.from || !m.chat) return;
  if (m.successful_payment) return paid(env, m.from.id, m.successful_payment, (m.from.language_code || '').startsWith('ru') ? 'ru' : 'en');
  const cmd = typeof m.text === 'string' ? m.text.split(/[\s@]/)[0] : '', T = BOT_TEXT[(m.from.language_code || '').startsWith('ru') ? 'ru' : 'en'];
  const app = `https://t.me/${env.BOT_NAME || 'atumaa_ai_bot'}/${env.APP_NAME || 'play'}`;
  if (cmd === '/paysupport') return tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: T.support.replace('{c}', env.SUPPORT_CONTACT || 'atumaa.com') });
  if (cmd === '/terms') return tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: T.terms });
  if (cmd === '/start') return tgApi(env, 'sendMessage', { chat_id: m.chat.id, text: T.start, reply_markup: { inline_keyboard: [[{ text: T.open, url: app }]] } });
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

    // opening tables and taking passes is rationed per address, so nobody can flood the server
    // (one small counter object per address; see Table.fetch)
    const rationed = async () => {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      try { return (await env.TABLE.get(env.TABLE.idFromName('gate:' + ip)).fetch('https://table/gate')).status === 429; } catch (e) { return false; }
    };


    // Telegram and the advertising network call from their own servers, not from the page:
    // each is let in by a key only they were given
    if (url.pathname === '/tg' && request.method === 'POST') {
      if (!same(request.headers.get('x-telegram-bot-api-secret-token') || '', await derived(env, 'webhook'))) return json({ error: 'key' }, 403, {});
      let update = null;
      try { update = await request.json(); } catch (e) { return json({ ok: true }, 200, {}); }
      try { await telegram(update, env); } catch (e) {
        // A payment that could not be written down must not be lost: an error here makes Telegram
        // send it again (it keeps trying for a while). Anything else is answered and forgotten.
        if (update && update.message && update.message.successful_payment) { console.error('payment not fulfilled', update.message.successful_payment.telegram_payment_charge_id, String(e)); return json({ ok: false }, 500, {}); }
      }
      return json({ ok: true }, 200, {});
    }
    if (url.pathname.startsWith('/ad/') && request.method === 'GET') {
      const id = url.searchParams.get('userid') || '';
      if (!same(url.pathname.slice(4), await derived(env, 'ad-reward')) || !/^\d{1,16}$/.test(id)) return json({ error: 'key' }, 403, {});
      await acct(env, 't' + id, '/grant', { lend: Date.now() + DAY_MS });
      return json({ ok: true }, 200, {});
    }
    // The owner's own door, shut unless a secret ADMIN_KEY is set: connect the bot to this server,
    // see where the advertising network should report, give a payment back.
    if (url.pathname.startsWith('/admin/')) {
      if (!env.ADMIN_KEY || !same(request.headers.get('x-admin-key') || '', env.ADMIN_KEY)) return json({ error: 'not found' }, 404, {});
      let body = {};
      try { body = await request.json(); } catch (e) { /* none */ }
      if (url.pathname === '/admin/webhook') {
        const info = await tgApi(env, 'getWebhookInfo', {});
        if (!body.set) return json({ info: info.result || null, adUrl: `${url.origin}/ad/${await derived(env, 'ad-reward')}?userid=[userId]` }, 200, {});
        return json(await tgApi(env, 'setWebhook', { url: url.origin + '/tg', secret_token: await derived(env, 'webhook'), allowed_updates: ['message', 'pre_checkout_query'] }), 200, {});
      }
      if (url.pathname === '/admin/refund' && Number.isSafeInteger(body.tg) && typeof body.charge === 'string') {
        const r = await tgApi(env, 'refundStarPayment', { user_id: body.tg, telegram_payment_charge_id: body.charge });
        if (r.ok) await acct(env, 't' + body.tg, '/revoke', { charge: body.charge });
        return json(r, 200, {});
      }
      if (url.pathname === '/admin/account' && typeof body.uid === 'string') return json(await (await account(env, body.uid).fetch('https://account/get', { method: 'POST', headers: { 'x-full': '1' }, body: '{}' })).json(), 200, {});
      return json({ error: 'not found' }, 404, {});
    }
    if (!c.ok) return json({ error: 'origin' }, 403, c.headers);

    if (url.pathname.startsWith('/shop') && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, c.headers); }
      const user = await identify(body.auth, env, '');
      if (!user) return json({ error: 'auth' }, 401, c.headers);
      const canPay = !!user.tg || env.DEV === '1';
      if (url.pathname === '/shop') return json({ ...(await acct(env, user.uid, '/get')), canPay }, 200, c.headers);
      if (url.pathname === '/shop/want') return json({ ...(await acct(env, user.uid, '/want', { item: body.item })), canPay }, 200, c.headers);
      if (url.pathname === '/shop/wear') return json({ ...(await acct(env, user.uid, '/wear', { slot: body.slot, item: body.item })), canPay }, 200, c.headers);
      if (url.pathname === '/shop/buy') {
        if (!canPay) return json({ error: 'telegram' }, 403, c.headers);
        if (await rationed()) return json({ error: 'slow down' }, 429, c.headers);
        const ru = body.lang === 'ru', item = ITEMS[body.item];
        const payload = body.pass ? 'p' : body.table ? `g|${body.table}|${body.item}` : `b|${body.item}`, stars = priceOf(payload);
        if (!stars) return json({ error: 'item' }, 400, c.headers);
        const slotName = item && { back: ru ? 'Рубашка карт' : 'Card back', felt: ru ? 'Сукно' : 'Table felt', set: ru ? 'Набор для досок' : 'Board set', frame: ru ? 'Рамка аватара' : 'Avatar frame', pack: ru ? 'Реакции' : 'Reactions' }[item.slot];
        const title = body.pass ? (ru ? 'Пропуск поддержки Atumaa' : 'Atumaa supporter pass') : `${slotName}: ${ru ? item.ru : item.en}`;
        const description = body.pass ? (ru ? 'Всё оформление, значок у имени, столы живут дольше и носят ваше название. На 30 дней, продлевается само.' : 'Every look, a badge by your name, tables that last longer and carry your name. Thirty days, renewed automatically.')
          : body.table ? (ru ? 'Для всех за этим столом, пока стол открыт.' : 'For everyone at this table, while the table is open.') : (ru ? 'Оформление стола. На игру не влияет.' : 'A look for the table. It changes nothing in the game.');
        const made = await tgApi(env, 'createInvoiceLink', { title, description, payload, provider_token: '', currency: 'XTR', prices: [{ label: title, amount: stars }], ...(body.pass ? { subscription_period: PASS.period } : {}) });
        return made.ok ? json({ link: made.result }, 200, c.headers) : json({ error: 'failed' }, 502, c.headers);
      }
      return json({ error: 'not found' }, 404, c.headers);
    }
    // a test server only: pretend Telegram reported a payment
    if (url.pathname === '/dev/pay' && env.DEV === '1' && request.method === 'POST') {
      const b = await request.json(), who = await identify(b.auth, env, '');
      if (!who || !priceOf(b.payload)) return json({ error: 'bad' }, 400, c.headers);
      await paid(env, who.uid, { invoice_payload: b.payload, total_amount: priceOf(b.payload), telegram_payment_charge_id: 'dev' + Date.now() });
      return json({ ok: true }, 200, c.headers);
    }

    if (url.pathname === '/guest' && request.method === 'POST') {
      if (await rationed()) return json({ error: 'slow down' }, 429, c.headers);
      let body = {};
      try { body = await request.json(); } catch (e) { /* no old pass */ }
      // an old pass that still holds keeps its seat number, so a reload returns to the same seat
      const uid = (typeof body.pass === 'string' && await guestOf(body.pass, env)) || 'g' + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      const made = await passFor(uid, env);
      return made ? json(made, 200, c.headers) : json({ error: 'failed' }, 500, c.headers);
    }

    // the Rivalry Book: my record against each person I have played
    if (url.pathname === '/rivals' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, c.headers); }
      const user = await identify(body.auth, env, '');
      if (!user) return json({ error: 'auth' }, 401, c.headers);
      // asked from a table of two: the record against the other person there, found by who they are
      let vs = '';
      if (typeof body.t === 'string' && /^[a-z0-9]{4,24}$/.test(body.t)) { try { vs = (await (await env.TABLE.get(env.TABLE.idFromName(body.t)).fetch('https://table/who', { method: 'POST', body: JSON.stringify({ uid: user.uid }) })).json()).uid || ''; } catch (e) { vs = ''; } }
      return json(await acct(env, user.uid, '/rivals', { vs }), 200, c.headers);
    }

    // My Rivals: call one of them to the table I have just opened; an invitation I have dealt with
    if ((url.pathname === '/rivals/invite' || url.pathname === '/inbox/done') && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, c.headers); }
      const user = await identify(body.auth, env, body.name);
      if (!user) return json({ error: 'auth' }, 401, c.headers);
      const id = String(body.id || body.t || '');
      if (!/^[a-z0-9]{4,24}$/.test(id)) return json({ error: 'id' }, 400, c.headers);
      if (url.pathname === '/inbox/done') { await acct(env, user.uid, '/inbox', { del: id }); return json({}, 200, c.headers); }
      if (await rationed()) return json({ error: 'slow down' }, 429, c.headers);
      const who = await acct(env, user.uid, '/rkey', { k: String(body.to || '') });
      if (!who.uid) return json({ error: 'rival' }, 404, c.headers);
      let seat = {};
      try { seat = await (await env.TABLE.get(env.TABLE.idFromName(id)).fetch('https://table/who', { method: 'POST', body: JSON.stringify({ uid: user.uid }) })).json(); } catch (e) { seat = {}; }
      if (!seat.sits) return json({ error: 'table' }, 403, c.headers);
      await acct(env, who.uid, '/inbox', { add: { kind: 't', id, from: user.name, game: seat.game } });
      let told = false;
      if (tgOf(who.uid)) {
        const ru = body.lang === 'ru';
        const r = await tgApi(env, 'sendMessage', { chat_id: tgOf(who.uid), text: ru ? `🃏 ${user.name} зовёт вас за стол в Atumaa. Место ждёт.` : `🃏 ${user.name} invites you to a table at Atumaa. Your seat is waiting.`, reply_markup: { inline_keyboard: [[{ text: ru ? 'Сесть за стол' : 'Take a seat', url: appLink(env, 't-' + id) }]] } });
        told = !!r.ok;
      }
      return json({ to: who.name, told }, 200, c.headers);
    }

    // Quick Poison: a sealed card sent as an invitation, answered whenever the friend opens it
    if (url.pathname.startsWith('/poison/') && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, c.headers); }
      const user = await identify(body.auth, env, body.name);
      if (!user) return json({ error: 'auth' }, 401, c.headers);
      const lang = body.lang === 'ru' ? 'ru' : 'en', gift = (id) => env.TABLE.get(env.TABLE.idFromName('pg:' + id));
      const ask = async (id, path, b) => { const r = await gift(id).fetch('https://table' + path, { method: 'POST', body: JSON.stringify(b) }); return [r.status, await r.json().catch(() => ({}))]; };
      if (url.pathname === '/poison/send') {
        if (await rationed()) return json({ error: 'slow down' }, 429, c.headers);
        const note = Number(body.note);
        if ((body.card !== 'd' && body.card !== 'p') || !NOTES.en[note]) return json({ error: 'gift' }, 400, c.headers);
        const id = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
        // for one rival in particular (chosen in My Rivals), or for whoever the link is sent to
        const who = body.to ? await acct(env, user.uid, '/rkey', { k: String(body.to) }) : {};
        if (body.to && !who.uid) return json({ error: 'rival' }, 404, c.headers);
        const [st] = await ask(id, '/pg/make', { id, from: user, c: body.card, note, lang, re: /^[a-z0-9]{6,16}$/.test(String(body.re || '')), to: who.uid ? { uid: who.uid, name: who.name } : null });
        if (st !== 200) return json({ error: 'failed' }, 500, c.headers);
        await acct(env, user.uid, '/gifts', { add: id });
        if (!who.uid) return json({ id, prepared: await giftCard(env, user, id, note, lang) }, 200, c.headers);
        await acct(env, who.uid, '/inbox', { add: { kind: 'g', id, from: user.name } });
        let told = false;
        if (tgOf(who.uid)) { const r = await tgApi(env, 'sendMessage', { chat_id: tgOf(who.uid), text: challengeText(user.name, note, lang), reply_markup: { inline_keyboard: [[{ text: openWord(lang), url: appLink(env, 'g-' + id) }]] } }); told = !!r.ok; }
        return json({ id, to: who.name, told }, 200, c.headers);
      }
      const id = String(body.id || '');
      if (url.pathname === '/poison/mine') {
        const ids = (await acct(env, user.uid, '/gifts')).gifts || [];
        const all = await Promise.all(ids.slice(0, 12).map((g) => ask(g, '/pg/see', { uid: user.uid })));
        // what is waiting for me: challenges I have not answered, tables I was called to
        const box = (await acct(env, user.uid, '/inbox', {})).inbox || [], inbox = [];
        for (const m of box.slice(0, 8)) {
          if (m.kind === 'g') { const [st2, g] = await ask(m.id, '/pg/see', { uid: user.uid }); if (st2 !== 200 || g.done) { await acct(env, user.uid, '/inbox', { del: m.id }); continue; } }
          inbox.push(m);
        }
        return json({ gifts: await keyed(env, user, all.filter((x) => x[0] === 200).map((x) => x[1])), inbox }, 200, c.headers);
      }
      if (!/^[a-z0-9]{6,16}$/.test(id)) return json({ error: 'gift' }, 400, c.headers);
      if (url.pathname === '/poison/see') { const [st, g] = await ask(id, '/pg/see', { uid: user.uid }); await keyed(env, user, [g]); return json(g, st, c.headers); }
      if (url.pathname === '/poison/answer') {
        const [st, g] = await ask(id, '/pg/answer', { user, take: !!body.take });
        if (st === 200 && g.fresh) {
          await acct(env, user.uid, '/inbox', { del: id });
          // both books remember it, and the sender hears how it went if the bot may write to them
          const read = giftRead(g.c, g.took);
          await Promise.all([acct(env, user.uid, '/rival', { uid: g.fromUid, name: g.from, game: 'gift', res: read ? 1 : -1 }), acct(env, g.fromUid, '/rival', { uid: user.uid, name: user.name, game: 'gift', res: read ? -1 : 1 })]);
          if (g.fromTg) {
            const ru = g.lang === 'ru', n = user.name;
            const text = g.c === 'p'
              ? (g.took ? (ru ? `😈 Получилось! ${n} принял(а) твоё Жало.\n+2 тебе.` : `😈 You fooled them! ${n} accepted your Sting.\n+2 to you.`) : (ru ? `🐝 Тебя раскусили! ${n} вернул(а) твоё Жало.` : `🐝 You've been caught! ${n} returned your Sting.`))
              : (g.took ? (ru ? `💎 ${n} тебе доверяет: твой Алмаз принят.` : `💎 ${n} trusted you and accepted your Diamond.`) : (ru ? `😈 ${n} тебе не поверил(а) и вернул(а) Алмаз.\n+2 тебе.` : `😈 ${n} did not trust you and returned a real Diamond.\n+2 to you.`));
            await tgApi(env, 'sendMessage', { chat_id: g.fromTg, text, reply_markup: { inline_keyboard: [[{ text: ru ? (read ? 'Смотреть · Ещё попытка' : 'Смотреть · Отправить ещё') : (read ? 'See it · Try again' : 'See it · Send another'), url: appLink(env, 'g-' + id) }]] } });
          }
        }
        await keyed(env, user, [g]);
        delete g.fromUid; delete g.fromTg; delete g.fresh; delete g._o;
        return json(g, st, c.headers);
      }
      return json({ error: 'not found' }, 404, c.headers);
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
      const mine = await acct(env, user.uid, '/get');
      const made = await env.TABLE.get(env.TABLE.idFromName(id)).fetch('https://table/init', { method: 'POST', body: JSON.stringify({ id, game: body.game, seats, user, long: mine.look.badge, title: mine.look.badge ? clean(body.title, 28) : '' }) });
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
    const wake = T.phase === 'lobby' ? T.made + LOBBY_MS * this.keep() : T.phase === 'play' ? T.deadline : T.overAt + OVER_MS * this.keep();
    await this.ctx.storage.setAlarm(wake);
  }
  async drop() {
    for (const ws of this.ctx.getWebSockets()) { this.tell(ws, { t: 'err', code: 'gone' }); try { ws.close(1000, 'gone'); } catch (e) { /* already closed */ } }
    this.T = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  keep() { return this.T.long ? 4 : 1; } // a supporter's table waits four times as long
  tell(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { /* gone */ } }
  who(ws) { const a = ws.deserializeAttachment(); return a ? a.uid : null; }
  online() { return new Set(this.ctx.getWebSockets().map((ws) => this.who(ws)).filter(Boolean)); }
  seat(uid) { return this.T.players.findIndex((p) => p.uid === uid); }

  // everyone gets the same table, each with their own hand
  cast() {
    const T = this.T, on = this.online();
    const players = T.players.map((p) => ({ name: p.name, photo: p.photo, on: !!p.bot || on.has(p.uid), gone: !!p.gone, bot: !!p.bot, look: p.look || null }));
    // how the table is dressed: a gift comes first, then the host's own choice
    const hostLook = (T.players.find((p) => p.uid === T.host) || {}).look || {}, gifts = T.gifts || {};
    const style = { felt: gifts.felt || hostLook.felt || '', set: gifts.set || hostLook.set || '', back: gifts.back || hostLook.back || '', title: T.title || '' };
    const again = T.again.map((uid) => this.seat(uid)).filter((i) => i >= 0);
    for (const ws of this.ctx.getWebSockets()) {
      const uid = this.who(ws);
      if (!uid) continue;
      const you = this.seat(uid);
      this.tell(ws, { t: 'table', id: T.id, game: T.game, seats: T.seats, phase: T.phase, host: this.seat(T.host), you, players, again, style,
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
    if (T.g.phase === 'over') { if (T.phase !== 'over') this.ctx.waitUntil(this.record()); T.phase = 'over'; T.overAt = Date.now(); T.again = []; } else T.deadline = Date.now() + (T.g.phase === 'show' ? T.g.wait || SHOW_MS : this.botTurn() ? BOT_MS : T.g.think || TURN_MS);
  }
  botSeat() { const T = this.T; return T.g && T.g.phase === 'play' ? E.botSeat(T.g, (i) => !!(T.players[i] && T.players[i].bot)) : -1; }
  botTurn() { return this.botSeat() >= 0; }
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
    if (url.pathname.startsWith('/pg/')) return this.sealed(url.pathname, await request.json());
    if (url.pathname === '/who') { // the other person at a table of two, for someone who sits there
      const T = await this.load(), b = await request.json(), ps = T ? T.players.filter((p) => !p.bot) : [];
      const other = T && T.players.length === 2 && ps.length === 2 && ps.some((p) => p.uid === b.uid) ? ps.find((p) => p.uid !== b.uid) : null;
      return new Response(JSON.stringify({ uid: other ? other.uid : '', sits: !!(T && T.players.some((p) => p.uid === b.uid)), game: T ? T.game : '' }), { headers: { 'content-type': 'application/json' } });
    }
    if (url.pathname === '/init') {
      if (await this.load()) return new Response('taken', { status: 409 });
      const b = await request.json();
      this.T = { id: b.id, game: b.game, seats: b.seats, host: b.user.uid, phase: 'lobby', made: Date.now(), players: [], g: null, deadline: 0, overAt: 0, again: [], long: !!b.long, title: b.title || '', gifts: {} };
      await this.save();
      return new Response('ok');
    }
    if (url.pathname === '/gift') { // someone paid to dress this table for everyone
      const T = await this.load(), b = await request.json();
      if (!T || !giftable(b.item)) return new Response('gone', { status: 404 });
      if (b.charge && (T.giftSeen || []).includes(b.charge)) return new Response('ok'); // the same payment, reported twice
      T.gifts = { ...(T.gifts || {}), [ITEMS[b.item].slot]: b.item };
      if (b.charge) T.giftSeen = [...(T.giftSeen || []), b.charge].slice(-20);
      await this.save();
      const from = this.seat(b.uid);
      for (const ws of this.ctx.getWebSockets()) if (this.who(ws)) this.tell(ws, { t: 'gift', from, item: b.item });
      this.cast();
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
      const look = (await acct(this.env, user.uid, '/get')).look;
      if (i < 0 || T.players[i].gone) {
        if (T.phase !== 'lobby' || T.players.length >= T.seats) return refuse('full');
        T.players.push({ uid: user.uid, tg: user.tg || 0, name: user.name, photo: user.photo, miss: 0, look });
      } else Object.assign(T.players[i], { name: user.name, photo: user.photo, look });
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
    } else if (m.t === 'look') { // the player has changed what they wear
      if (Date.now() - (me.looked || 0) < 1500) return;
      me.looked = Date.now();
      me.look = (await acct(this.env, uid, '/get')).look;
    } else if (m.t === 'invite') {
      return this.tell(ws, { t: 'invite', prepared: await this.invitation(me, m.lang === 'ru' ? 'ru' : 'en') });
    } else return;

    await this.save();
    this.cast();
  }

  async webSocketClose() { if (await this.load()) this.cast(); }
  async webSocketError() { if (await this.load()) this.cast(); }

  // A sealed gift (Quick Poison): not a table, just one card waiting for one answer. Kept a week.
  async sealed(path, b) {
    const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    let G = await this.ctx.storage.get('G');
    if (path === '/pg/make') {
      if (G || (await this.load())) return out({}, 409);
      G = { id: b.id, from: { uid: b.from.uid, name: b.from.name, tg: b.from.tg || 0 }, c: b.c, note: b.note, lang: b.lang, re: !!b.re, to: b.to || null, at: Date.now(), by: null, took: null };
      await this.ctx.storage.put('G', G);
      await this.ctx.storage.setAlarm(Date.now() + 7 * 24 * 3600000);
      return out({ id: G.id });
    }
    if (!G) return out({ error: 'gone' }, 404);
    // the card stays hidden from everyone but its sender until it has been answered
    const shown = (uid) => ({ id: G.id, from: G.from.name, note: G.note, at: G.at, mine: G.from.uid === uid, done: !!G.by, re: !!G.re, ...(G.to ? { forName: G.to.name, forMe: G.to.uid === uid } : {}), ...(G.by ? { c: G.c, took: G.took, by: G.by.name, byMe: G.by.uid === uid, ...(G.by.uid === uid ? { _o: G.from.uid } : G.from.uid === uid ? { _o: G.by.uid } : {}) } : G.from.uid === uid ? { c: G.c } : { _o: G.from.uid }) });
    if (path === '/pg/see') return out(shown(b.uid));
    if (path === '/pg/answer') {
      if (G.from.uid === b.user.uid) return out({ ...shown(b.user.uid), error: 'own' }, 403);
      if (G.to && G.to.uid !== b.user.uid) return out({ ...shown(b.user.uid), error: 'notyours' }, 403); // sent to one person: only they may answer
      if (G.by) return out(shown(b.user.uid)); // answered already: whoever comes later is shown how it went
      G.by = { uid: b.user.uid, name: b.user.name }; G.took = !!b.take;
      await this.ctx.storage.put('G', G);
      return out({ ...shown(b.user.uid), fresh: true, fromUid: G.from.uid, fromTg: G.from.tg, lang: G.lang });
    }
    return out({}, 404);
  }

  // The Rivalry Book: when a game between people ends, each of them remembers how it went with each other.
  async record() {
    const T = this.T, r = T.g && T.g.result, n = T.players.length;
    if (!r) return;
    const res = (a, b) => { // how seat a did against seat b: 1 won, -1 lost, 0 level, null nothing to say
      if (T.game === 'bridge' && !r.left) return r.team === null || r.team === undefined ? 0 : (a % 2 === b % 2 ? null : a % 2 === r.team ? 1 : -1);
      if ('loser' in r && !r.left) return r.loser === null ? 0 : a === r.loser ? -1 : b === r.loser ? 1 : null;
      if (r.winner === null || r.winner === undefined) return 0;
      return a === r.winner ? 1 : b === r.winner ? -1 : null;
    };
    const jobs = [];
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const A = T.players[a], B = T.players[b];
      if (a === b || A.bot || B.bot || !A.uid || !B.uid) continue;
      const x = res(a, b);
      if (x !== null) jobs.push(acct(this.env, A.uid, '/rival', { uid: B.uid, name: B.name, game: T.game, res: x }));
    }
    try { await Promise.all(jobs); } catch (e) { /* the game itself is not held up by the book */ }
  }

  // the clock: a move nobody made, a round of 21 to clear away, a table nobody came back to
  async alarm() {
    const T = await this.load(), now = Date.now();
    if (!T) return this.ctx.storage.deleteAll(); // a sealed gift whose week is up, or nothing at all
    if (T.phase === 'lobby') { if (now >= T.made + LOBBY_MS * this.keep()) return this.drop(); return this.save(); }
    if (T.phase === 'over') { if (now >= T.overAt + OVER_MS * this.keep()) return this.drop(); return this.save(); }
    if (now < T.deadline - 50) return this.save();
    if (this.botTurn()) {
      const s = this.botSeat();
      try { E.apply(T.g, s, E.botMove(T.g, s, rnd, T.players[s].name), rnd); } catch (e) { const a = E.autoMove(T.g); E.apply(T.g, a.seat, a.action, rnd); }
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
    const names = { en: { durak: 'Durak', 21: 'Blackjack (21)', bust: 'Bust', seka: 'Seka', poker: 'Poker', bridge: 'Bridge', chess: 'Chess', checkers: 'Checkers', backgammon: 'Backgammon', poison: 'The Secret Card' }, ru: { durak: 'Дурак', 21: 'Очко (21)', bust: 'Перебор', seka: 'Сека', poker: 'Покер', bridge: 'Бридж', chess: 'Шахматы', checkers: 'Шашки', backgammon: 'Нарды', poison: 'Тайная карта' } };
    const board = E.BOARD.includes(T.game), mark = { chess: '♟', checkers: '⚪', backgammon: '🎲' }[T.game];
    if (T.title) player = { ...player, name: `${player.name} («${T.title}»)` };
    const caption = lang === 'ru'
      ? (board ? `${mark} ${player.name} зовёт сыграть: «${names.ru[T.game]}», один на один. Место ждёт.` : `🃏 ${player.name} зовёт за стол: «${names.ru[T.game]}», мест: ${T.seats}. Садитесь, пока стол свободен.`)
        : (board ? `${mark} ${player.name} invites you to a game of ${names.en[T.game]}, one on one. Your seat is waiting.` : `🃏 ${player.name} invites you to the table: ${names.en[T.game]}, ${T.seats} seats. Sit down while there is room.`);
    const link = `https://t.me/${env.BOT_NAME || 'atumaa_ai_bot'}/${env.APP_NAME || 'play'}?startapp=t-${T.id}`;
    const picture = `${env.ALLOW_ORIGIN || 'https://atumaa.com'}/cards/invite/${T.game}-${lang}.jpg?v=3`; // one picture per game and language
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

// What one player owns and wears. Kept apart from the tables, which come and go.
const rkey = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');

export class Account {
  constructor(ctx) { this.ctx = ctx; this.A = undefined; }
  async load() {
    if (this.A === undefined) this.A = (await this.ctx.storage.get('A')) || { owned: [], wear: {}, pass: 0, paid: [] };
    return this.A;
  }
  // mine, or the pass is running, or it is the one style an advertisement opened for a day
  has(item) { const A = this.A, now = Date.now(); return A.owned.includes(item) || A.pass > now || (!!A.lend && A.lend.item === item && A.lend.until > now); }
  // what the others at a table are shown
  look() {
    const A = this.A, look = { badge: A.pass > Date.now() };
    for (const slot of WORN) if (A.wear[slot] && this.has(A.wear[slot])) look[slot] = A.wear[slot];
    return look;
  }
  async fetch(request) {
    const url = new URL(request.url), A = await this.load();
    let b = {};
    try { b = await request.json(); } catch (e) { /* nothing sent */ }
    if (url.pathname === '/wear' && WORN.includes(b.slot)) {
      if (!b.item) delete A.wear[b.slot];
      else if (ITEMS[b.item] && ITEMS[b.item].slot === b.slot && this.has(b.item)) A.wear[b.slot] = b.item;
      await this.ctx.storage.put('A', A);
    } else if (url.pathname === '/rival' && typeof b.uid === 'string') { // one finished game against one person
      const R = A.rivals || (A.rivals = {}), x = R[b.uid] || (R[b.uid] = { name: '', g: {}, run: 0, at: 0 });
      if (!x.k) x.k = rkey();
      const k = x.g[b.game] || (x.g[b.game] = [0, 0, 0]);
      k[b.res > 0 ? 0 : b.res < 0 ? 1 : 2]++;
      x.name = String(b.name || x.name).slice(0, 24); x.at = Date.now();
      x.run = b.res > 0 ? Math.max(1, x.run + 1) : b.res < 0 ? Math.min(-1, x.run - 1) : 0; // wins in a row, or losses below zero
      const ids = Object.keys(R);
      if (ids.length > 60) delete R[ids.sort((p, q) => R[p].at - R[q].at)[0]];
      await this.ctx.storage.put('A', A);
      return new Response('{}', { headers: { 'content-type': 'application/json' } });
    } else if (url.pathname === '/rivals') {
      // each rival carries a key of their own in my book: the page asks for them by it, and never learns who they are to the server
      const R = A.rivals || {};
      let fresh = false;
      for (const uid of Object.keys(R)) if (!R[uid].k) { R[uid].k = rkey(); fresh = true; }
      if (fresh) await this.ctx.storage.put('A', A);
      const show = (x) => ({ k: x.k, name: x.name, g: x.g, run: x.run, at: x.at });
      const list = Object.keys(R).map((uid) => show(R[uid])).sort((p, q) => q.at - p.at);
      const v = b && typeof b.vs === 'string' && R[b.vs] ? show(R[b.vs]) : null;
      return new Response(JSON.stringify({ rivals: list, vs: v }), { headers: { 'content-type': 'application/json' } });
    } else if (url.pathname === '/rkey') { // which rival a key stands for
      const R = A.rivals || {}, uid = Object.keys(R).find((u) => R[u].k && R[u].k === b.k);
      if (Array.isArray(b.uids)) { const keys = {}; let fresh = false; const recs = {}; for (const u of b.uids) if (R[u]) { if (!R[u].k) { R[u].k = rkey(); fresh = true; } keys[u] = R[u].k; const t = Object.values(R[u].g).reduce((a, k) => [a[0] + k[0], a[1] + k[1]], [0, 0]); recs[u] = { w: t[0], l: t[1], run: R[u].run }; } if (fresh) await this.ctx.storage.put('A', A); return new Response(JSON.stringify({ keys, recs }), { headers: { 'content-type': 'application/json' } }); }
      return new Response(JSON.stringify(uid ? { uid, name: R[uid].name } : {}), { headers: { 'content-type': 'application/json' } });
    } else if (url.pathname === '/inbox') { // what others have sent me and I have not dealt with: a challenge keeps a week, a table a day
      const now = Date.now();
      let box = (A.inbox || []).filter((m) => now - m.at < (m.kind === 'g' ? 7 * 24 : 24) * 3600000), ch = box.length !== (A.inbox || []).length;
      if (b.add && typeof b.add.id === 'string') { box = [{ kind: b.add.kind === 't' ? 't' : 'g', id: b.add.id, from: String(b.add.from || '').slice(0, 24), game: String(b.add.game || '').slice(0, 12), at: now }, ...box.filter((m) => m.id !== b.add.id)].slice(0, 20); ch = true; }
      if (b.del) { const n = box.length; box = box.filter((m) => m.id !== b.del); ch = ch || box.length !== n; }
      if (ch) { A.inbox = box; await this.ctx.storage.put('A', A); }
      return new Response(JSON.stringify({ inbox: box }), { headers: { 'content-type': 'application/json' } });
    } else if (url.pathname === '/gifts') { // the sealed gifts I have sent, newest first
      if (b.add) { A.gifts = [b.add, ...(A.gifts || [])].slice(0, 20); await this.ctx.storage.put('A', A); }
      return new Response(JSON.stringify({ gifts: A.gifts || [] }), { headers: { 'content-type': 'application/json' } });
    } else if (url.pathname === '/want') { // which style to open if an advertisement is watched next
      if (ITEMS[b.item] && WORN.includes(ITEMS[b.item].slot)) { A.want = b.item; await this.ctx.storage.put('A', A); }
    } else if (url.pathname === '/grant') {
      const rec = b.charge && A.paid.find((x) => x.charge === b.charge), seen = !!rec; // Telegram may report one payment twice
      const back = !!(rec && rec.back);                                               // and a payment that was given back grants nothing
      if (!back && b.item && ITEMS[b.item] && !A.owned.includes(b.item)) A.owned.push(b.item);
      if (!back && b.pass) A.pass = Math.max(A.pass, Number(b.pass) || 0);
      if (b.lend && A.want) { A.lend = { item: A.want, until: Number(b.lend) || 0 }; A.wear[ITEMS[A.want].slot] = A.want; }
      if (b.charge && !seen) A.paid = [...A.paid, { charge: b.charge, item: b.item || (b.pass ? 'pass' : b.note || ''), stars: b.stars || 0, at: Date.now() }].slice(-60);
      await this.ctx.storage.put('A', A);
    } else if (url.pathname === '/revoke') {
      const x = A.paid.find((y) => y.charge === b.charge);
      if (x && !x.back) { if (x.item === 'pass') A.pass = 0; else A.owned = A.owned.filter((i) => i !== x.item); x.back = Date.now(); await this.ctx.storage.put('A', A); }
    }
    // the owner of the account sees what was bought and what was given back; the payment numbers stay inside
    const full = url.pathname === '/grant' || (url.pathname === '/get' && request.headers.get('x-full') === '1');
    const history = A.paid.slice(-12).reverse().map((x) => ({ item: x.item, stars: x.stars, at: x.at, back: x.back || 0 }));
    return new Response(JSON.stringify({ owned: A.owned, wear: A.wear, pass: A.pass, lend: A.lend && A.lend.until > Date.now() ? A.lend : null, look: this.look(), history, ...(full ? { paid: A.paid } : {}) }), { headers: { 'content-type': 'application/json' } });
  }
}
