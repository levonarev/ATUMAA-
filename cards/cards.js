// The card table: lobby, waiting room and table for Durak, 21 and Bust.
// The rules live in engine.js. Practice runs them here against bots; a table with friends is
// run by the server in backend/cards, which this page talks to over a WebSocket.
import * as E from './engine.js';
import * as P from './p2p.js';

// The table server's address, e.g. 'https://atumaa-cards.<name>.workers.dev'. While this is
// empty, tables with friends are trial tables: the initiator's page runs the game and the
// players reach it through a public relay (see p2p.js).
const SERVER_URL = '';
const TG_APP = 'https://t.me/atumaa_ai_bot/play';
const LOCALHOST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const QS = new URLSearchParams(location.search);
// a local server may be named in the address, but only on a developer's own machine:
// the page's Telegram sign-in is never sent to an address taken from a link
const SERVER = LOCALHOST && QS.get('server') ? QS.get('server') : SERVER_URL;
const RELAY = LOCALHOST && QS.get('relay') ? QS.get('relay') : '';
const TRIAL = !SERVER && P.available();

/* ---------- words ---------- */

const TEXT = {
  en: {
    title: 'Card table', lead: 'A table for people who are apart.', seats: 'Seats', players: 'players',
    invite: 'Invite friends', practice: 'Practice with bots', rules: 'Rules', hide: 'Hide rules', back: '‹ The Seventh Seat',
    soon: 'Tables with friends are opening soon. Practice is open now.', needTg: 'Tables with friends open inside Telegram.', openTg: 'Open in Telegram',
    durak: 'Durak', g21: '21', bust: 'Bust',
    durakPitch: 'The classic. Beat every card or pick them up.', g21Pitch: 'Closest to 21 takes the round. First to five.', bustPitch: 'Only here. Durak’s attack, 21’s nerve.',
    waiting: 'Waiting for friends', seated: 'at the table', empty: 'Empty seat', sendInvite: 'Send the invitation', copy: 'Copy the link', copied: 'Link copied',
    start: 'Start now', startNote: 'The game starts by itself when every seat is taken.', leave: 'Leave the table', leaveAsk: 'Leave the table? The game goes on without you.', hostTag: 'host', you: 'You', bot: 'bot',
    connecting: 'Finding the table…', lost: 'Connection lost. Reconnecting…', full: 'This table is full.', gone: 'This table has closed.', auth: 'Telegram could not confirm who you are. Open the game again from the chat.', newTable: 'Open my own table', failed: 'The table could not be opened. Try again.',
    yourAttack: 'Your attack: play any card', yourAdd: 'Add a card of the same rank, or finish', yourDefend: 'Beat the card, or take', attacks: '{n} attacks', defends: '{n} defends', adds: '{n} may add a card',
    take: 'Take', done: 'Done', beaten: 'Beaten', takes: '{n} takes', takesYou: 'You take',
    bustAttack: 'Your attack: choose 1–3 cards, 21 or less', bustDefend: 'Beat {a}: go higher, never over 21', bustTrump: ' · a trump is needed', bustTie: ' · your trump wins the tie',
    attackBtn: 'Attack', hitStock: 'Card from the stock', beat: 'Beat', busts: '{n} goes over!', bustsYou: 'Over 21!', attackLbl: 'Attack', defenceLbl: 'Defence', stockLbl: 'stock', trumpLbl: 'Trump',
    hit: 'Card', stand: 'Enough', hitOrStand: 'You have {v}. Another card?', thinks: '{n} is thinking', round: 'Round {r} · first to {t}', roundWin: '{n} takes the round', roundYou: 'You take the round', roundWins: '{n} share the round', roundNone: 'Everyone went over', stood: 'enough', over21: 'over', natural: '21!',
    youWin: 'You win the match', wins: '{n} wins the match', youDurak: 'You are the durak', isDurak: '{n} is the durak', youLeft: 'You are left holding the cards', isLeft: '{n} is left holding the cards', draw: 'A draw', lastOne: '{n} wins: everyone else left', lastYou: 'You win: everyone else left',
    again: 'Play again', againWait: 'Waiting for the others… {a}/{b}', toLobby: 'Choose another game', out: 'out', leftTag: 'left',
    chat: 'Table talk', say: 'Say something…', yourTurn: 'Your turn',
    inviteText: 'Join me for a game of {g}. Tap to sit down at the table.',
    trialNote: 'Trial table: it lives on the phone of whoever opens it. Keep the game open while you play.', hostAway: 'The host is away. Waiting for them to come back…', yourName: 'Your name', noRelay: 'The table could not be reached. Check the connection and try again.',
    rulesDurak: ['36 cards, six each. The last card of the stock shows the trump suit.', 'The attacker plays a card. The defender beats it with a higher card of the same suit, or with any trump.', 'Others may add cards of a rank already on the table, up to six.', 'Beaten cards leave the game and the defender attacks next. A defender who cannot beat takes everything and misses a turn.', 'Everyone draws back up to six. When the stock is gone, the last player holding cards is the durak.'],
    rules21: ['Everyone gets two cards. Pictures count 10, an ace 11 or 1.', 'On your turn take another card or say enough. Over 21 and you are out of the round.', 'Closest to 21 takes the round. 21 in two cards beats any other 21. A tie is shared.', 'First to five rounds wins the match. Points only: nothing is staked.'],
    rulesBust: ['36 cards, six each, a trump suit as in Durak. Cards count 6–10 as written, jack 2, queen 3, king 4, ace 11.', 'The attacker lays one to three cards. Their sum is the attack.', 'The defender lays cards that add up to more than the attack, but never over 21.', 'Short of the mark? Take a card off the stock, blind. Over 21 and you pick up everything.', 'An attack with a trump is answered only with a trump. A defence with a trump wins a tie.', 'Beat it and the cards leave the game, and you attack next. The last player holding cards loses.'],
  },
  ru: {
    title: 'Карточный стол', lead: 'Стол для тех, кто сейчас далеко друг от друга.', seats: 'Мест', players: 'игрока',
    invite: 'Позвать друзей', practice: 'Тренировка с ботами', rules: 'Правила', hide: 'Скрыть правила', back: '‹ The Seventh Seat',
    soon: 'Столы с друзьями скоро откроются. Тренировка уже работает.', needTg: 'Столы с друзьями открываются внутри Telegram.', openTg: 'Открыть в Telegram',
    durak: 'Дурак', g21: '21', bust: 'Перебор',
    durakPitch: 'Классика. Отбейся или забирай.', g21Pitch: 'Кто ближе к 21, берёт раунд. Игра до пяти.', bustPitch: 'Только здесь. Атака из «Дурака», нервы из «21».',
    waiting: 'Ждём друзей', seated: 'за столом', empty: 'Свободно', sendInvite: 'Отправить приглашение', copy: 'Скопировать ссылку', copied: 'Ссылка скопирована',
    start: 'Начать сейчас', startNote: 'Игра начнётся сама, когда все места будут заняты.', leave: 'Выйти из-за стола', leaveAsk: 'Выйти из-за стола? Игра продолжится без вас.', hostTag: 'хозяин', you: 'Вы', bot: 'бот',
    connecting: 'Ищем стол…', lost: 'Связь пропала. Подключаемся…', full: 'За этим столом нет мест.', gone: 'Этот стол уже закрыт.', auth: 'Telegram не подтвердил, кто вы. Откройте игру из чата ещё раз.', newTable: 'Открыть свой стол', failed: 'Не удалось открыть стол. Попробуйте ещё раз.',
    yourAttack: 'Ваш ход: любая карта', yourAdd: 'Подкиньте карту того же достоинства или скажите «Бито»', yourDefend: 'Отбейтесь или забирайте', attacks: '{n} ходит', defends: '{n} отбивается', adds: '{n} может подкинуть',
    take: 'Беру', done: 'Бито', beaten: 'Бито', takes: '{n} забирает', takesYou: 'Вы забираете',
    bustAttack: 'Ваш ход: 1–3 карты, в сумме не больше 21', bustDefend: 'Перебейте {a}: больше, но не выше 21', bustTrump: ' · нужен козырь', bustTie: ' · с козырем хватит и ровно',
    attackBtn: 'Ходить', hitStock: 'Карту из колоды', beat: 'Бито', busts: '{n}: перебор!', bustsYou: 'Перебор!', attackLbl: 'Атака', defenceLbl: 'Защита', stockLbl: 'в колоде', trumpLbl: 'Козырь',
    hit: 'Ещё', stand: 'Хватит', hitOrStand: 'У вас {v}. Ещё карту?', thinks: '{n} думает', round: 'Раунд {r} · игра до {t}', roundWin: '{n} берёт раунд', roundYou: 'Вы берёте раунд', roundWins: 'Раунд делят: {n}', roundNone: 'У всех перебор', stood: 'хватит', over21: 'перебор', natural: '21!',
    youWin: 'Вы выиграли партию', wins: '{n} выигрывает партию', youDurak: 'Вы остались в дураках', isDurak: 'В дураках: {n}', youLeft: 'Вы остались с картами', isLeft: 'С картами остаётся {n}', draw: 'Ничья', lastOne: '{n} побеждает: остальные вышли', lastYou: 'Вы победили: остальные вышли',
    again: 'Сыграть ещё', againWait: 'Ждём остальных… {a}/{b}', toLobby: 'Выбрать другую игру', out: 'вышел', leftTag: 'ушёл',
    chat: 'Разговор за столом', say: 'Скажите что-нибудь…', yourTurn: 'Ваш ход',
    inviteText: 'Сыграем в «{g}»? Нажми, чтобы сесть за стол.',
    trialNote: 'Пробный стол: он живёт в телефоне того, кто его открыл. Не закрывайте игру, пока играете.', hostAway: 'Хозяин стола отошёл. Ждём, когда вернётся…', yourName: 'Ваше имя', noRelay: 'Не удалось связаться со столом. Проверьте связь и попробуйте ещё раз.',
    rulesDurak: ['36 карт, по шесть каждому. Последняя карта колоды показывает козырь.', 'Ходящий кладёт карту. Отбивающийся бьёт её старшей картой той же масти или любым козырем.', 'Остальные могут подкидывать карты тех достоинств, что уже лежат на столе, всего до шести.', 'Отбитые карты уходят в отбой, и отбившийся ходит следующим. Кто не отбился, забирает всё и пропускает ход.', 'Все добирают до шести. Когда колода кончится, последний с картами на руках остаётся в дураках.'],
    rules21: ['Каждому по две карты. Картинки считаются за 10, туз за 11 или 1.', 'В свой ход возьмите ещё карту или скажите «хватит». Больше 21, и раунд для вас окончен.', 'Раунд берёт тот, кто ближе к 21. 21 на двух картах старше любого другого 21. Ничья делится.', 'Партия идёт до пяти раундов. Только очки: ставок нет.'],
    rulesBust: ['36 карт, по шесть каждому, козырь как в «Дураке». Карты от 6 до 10 считаются по номиналу, валет 2, дама 3, король 4, туз 11.', 'Ходящий кладёт от одной до трёх карт. Их сумма и есть атака.', 'Отбивающийся выкладывает карты на сумму больше атаки, но не выше 21.', 'Не хватает? Тяните карту из колоды вслепую. Перебор, и вы забираете всё.', 'На атаку с козырем отвечают только с козырем. Защита с козырем выигрывает при равной сумме.', 'Отбились: карты уходят из игры, и вы ходите следующим. Проигрывает последний, у кого остались карты.'],
  },
};
const GAME_KEY = { durak: 'durak', 21: 'g21', bust: 'bust' };
const RULES_KEY = { durak: 'rulesDurak', 21: 'rules21', bust: 'rulesBust' };
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
const RU_RANK = { J: 'В', Q: 'Д', K: 'К', A: 'Т' };
const BOTS = { en: ['Mila', 'Oscar', 'Vera'], ru: ['Мила', 'Оскар', 'Вера'] };
const REACTIONS = ['👍', '😂', '😮', '😡', '🎉', '❤️'];
const COLORS = ['#e8c66a', '#7fc8f8', '#f49ac2', '#b5e48c'];

const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };

/* ---------- Telegram ---------- */

let tg = null, startParam = '';
try {
  startParam = QS.get('tgWebAppStartParam') || '';
  const m = /tgWebAppData=([^&]*)/.exec(location.hash);
  if (!startParam && m) startParam = new URLSearchParams(decodeURIComponent(m[1])).get('start_param') || '';
} catch (e) { /* not in Telegram */ }
let inTg = /tgWebApp/.test(location.hash);
try { inTg = inTg || !!sessionStorage.getItem('__telegram__initParams'); } catch (e) { /* no storage */ }

function loadTelegram() {
  if (!inTg) return Promise.resolve();
  return new Promise((done) => {
    const sc = document.createElement('script');
    sc.src = 'https://telegram.org/js/telegram-web-app.js';
    sc.onload = () => {
      try {
        tg = window.Telegram && window.Telegram.WebApp;
        if (tg && !tg.initData) tg = null;
        if (tg) {
          tg.ready(); tg.expand();
          if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
          if (tg.setHeaderColor) tg.setHeaderColor('#0b3d2a');
          if (tg.setBackgroundColor) tg.setBackgroundColor('#0b3d2a');
          startParam = startParam || (tg.initDataUnsafe && tg.initDataUnsafe.start_param) || '';
        }
      } catch (e) { tg = null; }
      done();
    };
    sc.onerror = done;
    document.head.appendChild(sc);
    setTimeout(done, 4000);
  });
}
const buzz = (kind) => { try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(kind || 'light'); } catch (e) { /* ignore */ } };

// who the player is, as the server will check it
function authString() {
  if (tg) return tg.initData;
  if (!LOCALHOST) return '';
  let id = store.get('cards.dev');
  if (!id) { id = Math.random().toString(36).slice(2, 10); store.set('cards.dev', id); }
  if (QS.get('as')) id = QS.get('as');
  return 'dev:' + id + ':' + (QS.get('name') || 'Guest ' + id.slice(0, 3));
}

// who the player says they are at a trial table (nobody checks it there)
function me() {
  const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (u) return { name: u.first_name || 'Player', photo: typeof u.photo_url === 'string' && u.photo_url.startsWith('https://t.me/') ? u.photo_url : '' };
  return { name: QS.get('name') || S.name || (S.lang === 'ru' ? 'Гость' : 'Guest'), photo: '' };
}

/* ---------- state ---------- */

const S = {
  lang: 'en', game: 'durak', seats: 2, rules: false,
  conn: null,       // the table in use: LocalTable or RemoteTable
  T: null,          // its latest snapshot
  note: '',         // a line shown instead of a table: connecting, full, closed
  sel: [],          // cards picked for a Bust attack
  bubbles: {},      // seat -> { text, until }
  chat: [], unread: false, wantInvite: false, lastEv: 0, wasTurn: false, shown: new Set(),
};
{
  const saved = store.get('cards.lang');
  const guess = (navigator.language || 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en';
  S.lang = saved === 'ru' || saved === 'en' ? saved : guess;
  S.name = (store.get('cards.name') || '').slice(0, 24);
  if (GAME_KEY[store.get('cards.game')]) S.game = store.get('cards.game');
}
const t = (key, vars) => {
  let s = TEXT[S.lang][key];
  if (typeof s === 'string' && vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const gameName = (g) => t(GAME_KEY[g]);

/* ---------- a table played here, against bots ---------- */

class LocalTable {
  constructor(game, seats, onSnap) {
    this.game = game; this.seats = seats; this.onSnap = onSnap; this.timer = 0;
    this.names = [null, ...BOTS[S.lang].slice(0, seats - 1)];
    this.deal();
  }
  deal() { this.st = E.create(this.game, this.seats); this.push(); }
  snap() {
    return { local: true, game: this.game, seats: this.seats, phase: this.st.phase === 'over' ? 'over' : 'play', host: 0, you: 0,
      players: this.names.map((n, i) => ({ name: n, bot: i > 0, on: true })), view: E.view(this.st, 0), deadline: 0, again: [] };
  }
  push() {
    this.onSnap(this.snap());
    clearTimeout(this.timer);
    const st = this.st;
    if (st.phase === 'over') return;
    if (st.phase === 'show') this.timer = setTimeout(() => { E.apply(st, -1, { t: 'next' }); this.push(); }, 3800);
    else if (st.turn !== 0) this.timer = setTimeout(() => { E.apply(st, st.turn, E.botMove(st, st.turn)); this.push(); }, 750 + Math.random() * 650);
  }
  act(a) { try { E.apply(this.st, 0, a); } catch (e) { return; } this.push(); }
  again() { this.deal(); }
  leave() { clearTimeout(this.timer); }
}

/* ---------- a table run by the server, with friends ---------- */

class RemoteTable {
  constructor(id, on) {
    this.id = id; this.on = on; this.closed = false; this.tries = 0;
    this.open();
  }
  open() {
    const ws = this.ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/ws?table=' + encodeURIComponent(this.id));
    ws.onopen = () => { this.tries = 0; this.send({ t: 'hello', auth: authString(), lang: S.lang }); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'err' && ['full', 'gone', 'auth'].includes(m.code)) this.closed = true;
      this.on(m);
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.on({ t: 'lost' });
      this.retry = setTimeout(() => this.open(), Math.min(8000, 800 * 2 ** this.tries++));
    };
  }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  act(a) { this.send({ t: 'act', a }); }
  again() { this.send({ t: 'again' }); }
  leave() { this.closed = true; clearTimeout(this.retry); this.send({ t: 'leave' }); try { this.ws.close(); } catch (e) { /* ignore */ } }
}

function leaveTable() {
  if (S.conn) S.conn.leave();
  S.conn = null; S.T = null; S.note = ''; S.sel = []; S.chat = []; S.bubbles = {}; S.unread = false; S.lastEv = 0;
  $('chat').hidden = true;
  try { if (tg && tg.disableClosingConfirmation) tg.disableClosingConfirmation(); } catch (e) { /* ignore */ }
  render();
}

function practice() {
  store.set('cards.game', S.game);
  S.conn = new LocalTable(S.game, S.seats, (T) => { S.T = T; render(); });
}

// what a table says, whether it is run by the server or by a friend's phone
function onTable(m) {
  if (m.t === 'table') { S.T = m; S.skew = Date.now() - (m.now || Date.now()); S.note = ''; if (S.wantInvite && m.phase === 'lobby') { S.wantInvite = false; askInvite(); } render(); }
  else if (m.t === 'lost') { if (S.T) toast(t('lost')); else { S.note = t('lost'); render(); } }
  else if (m.t === 'away') toast(t('hostAway'));
  else if (m.t === 'err') {
    if (['full', 'gone', 'auth'].includes(m.code)) { S.T = null; S.conn = null; S.note = t(m.code); S.dead = true; render(); }
  } else if (m.t === 'chat') addChat(m.from, m.text);
  else if (m.t === 'invite') shareInvite(m.prepared);
}

function joinTable(id, game, seats) {
  S.note = t('connecting'); S.dead = false;
  // a table that has been left may still have a message on its way: only the current one is heard
  let conn = null;
  const on = (m) => { if (S.conn === conn) onTable(m); };
  if (!P.isTrialId(id)) conn = new RemoteTable(id, on);
  else if (game || P.savedHost() === id) conn = new P.HostTable(id, me(), game, seats, on, RELAY); // my own table, new or picked up again
  else conn = new P.GuestTable(id, me(), on, RELAY);
  S.conn = conn;
  render();
}

async function openTable() {
  store.set('cards.game', S.game);
  S.note = t('connecting'); S.dead = false; render();
  if (!SERVER) {
    const relay = await P.pickRelay(RELAY);
    if (relay < 0) { S.note = t('noRelay'); S.dead = true; return render(); }
    S.wantInvite = true;
    return joinTable(P.newTrialId(relay), S.game, S.seats);
  }
  try {
    const r = await fetch(SERVER + '/table', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ auth: authString(), game: S.game, seats: S.seats }) });
    const j = await r.json();
    if (!r.ok || !j.id) throw new Error(j.error || 'failed');
    S.wantInvite = true;
    joinTable(j.id);
  } catch (e) { S.note = t('failed'); S.dead = true; render(); }
}

/* ---------- the invitation ---------- */

function tableLink() {
  const id = S.T.id, here = location.origin + location.pathname;
  if (tg) return TG_APP + '?startapp=t-' + id;
  if (S.T.trial) return here + '?t=' + id + (RELAY ? '&relay=' + encodeURIComponent(RELAY) : ''); // a trial table also opens in any browser
  return LOCALHOST ? here + '?server=' + encodeURIComponent(SERVER) + '&t=' + id : TG_APP + '?startapp=t-' + id;
}
// inside Telegram the server prepares a card with a button; the answer comes back as 'invite'
function askInvite() { if (tg && tg.shareMessage && !S.T.trial) S.conn.send({ t: 'invite', lang: S.lang }); else shareInvite(null); }
function shareInvite(prepared) {
  if (!S.T) return;
  const text = t('inviteText', { g: gameName(S.T.game) }), link = tableLink();
  try {
    if (prepared && tg && tg.shareMessage) return tg.shareMessage(prepared);
    if (tg && tg.openTelegramLink) return tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text));
    if (navigator.share) return void navigator.share({ text, url: link }).catch(() => {});
  } catch (e) { /* fall through to copying */ }
  copyLink();
}
function copyLink() {
  const link = tableLink();
  (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast(t('copied')), () => window.prompt(t('copy'), link));
}

/* ---------- chat ---------- */

function addChat(seat, text) {
  S.chat.push({ seat, text });
  if (S.chat.length > 60) S.chat.shift();
  S.bubbles[seat] = { text, until: Date.now() + 3500 };
  setTimeout(render, 3600);
  if ($('chat').hidden) S.unread = true;
  renderChat();
  render();
}
function renderChat() {
  const T = S.T;
  $('chat-list').innerHTML = S.chat.map((m) => `<p><b style="color:${COLORS[m.seat % 4]}">${esc(nameOf(T, m.seat))}</b> ${esc(m.text)}</p>`).join('');
  $('chat-list').scrollTop = 1e6;
}
function sendChat(text) {
  text = text.trim().slice(0, 200);
  if (text && S.conn && S.conn.send) S.conn.send({ t: 'chat', text });
}

/* ---------- drawing ---------- */

let toastTimer = 0;
function toast(text) {
  const el = $('toast');
  el.textContent = text; el.hidden = false;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 1900);
}

const nameOf = (T, seat) => (!T || !T.players[seat] ? '' : seat === T.you ? t('you') : T.players[seat].name);
const rankText = (c) => (c[0] === 'T' ? '10' : S.lang === 'ru' && RU_RANK[c[0]] ? RU_RANK[c[0]] : c[0]);
function card(c, o = {}) {
  const cls = ['card', 'hd'.includes(c[1]) ? 'red' : 'black', o.cls || ''];
  if (o.fresh && !S.shown.has(o.fresh)) cls.push('in');
  if (o.fresh) S.next.add(o.fresh);
  return `<${o.tap ? 'button type="button"' : 'div'} class="${cls.join(' ')}"${o.tap ? ` data-card="${c}"` : ''}${o.style ? ` style="${o.style}"` : ''}><b>${rankText(c)}</b><i>${SUIT[c[1]]}</i><u>${SUIT[c[1]]}</u></${o.tap ? 'button' : 'div'}>`;
}
const back = (cls = '', style = '') => `<div class="card back ${cls}"${style ? ` style="${style}"` : ''}></div>`;

function sortHand(hand, trump) {
  const so = ['s', 'h', 'c', 'd'].filter((s) => s !== trump).concat(trump);
  const ro = '6789TJQKA';
  return hand.slice().sort((a, b) => so.indexOf(a[1]) - so.indexOf(b[1]) || ro.indexOf(a[0]) - ro.indexOf(b[0]));
}

function avatar(T, seat) {
  const p = T.players[seat], name = p.name || t('you');
  const inner = p.photo ? `<img src="${esc(p.photo)}" alt="" referrerpolicy="no-referrer">` : p.bot ? '🤖' : esc([...name][0] || '?').toUpperCase();
  return `<span class="ava${p.on === false ? ' off' : ''}" style="--c:${COLORS[seat % 4]}">${inner}</span>`;
}

// the bar that runs down while someone thinks
function clock(T) {
  if (!T.deadline) return '';
  const left = Math.max(0, T.deadline + (S.skew || 0) - Date.now()), all = T.turnMs || 40000;
  return `<span class="clock"><i style="width:${Math.min(100, (left / all) * 100)}%;animation-duration:${left}ms"></i></span>`;
}

function lobby() {
  const games = E.GAMES.map((g) => `
    <button type="button" class="game${g === S.game ? ' on' : ''}" data-game="${g}">
      <span class="fan">${g === 'durak' ? card('6s') + card('Ah') : g === '21' ? card('Ad') + card('Ks') : card('7c') + card('Jd') + card('Ah')}</span>
      <span class="game-text"><b>${gameName(g)}${g === 'bust' ? ' <em>★</em>' : ''}</b><small>${t(GAME_KEY[g] + 'Pitch')}</small></span>
    </button>`).join('');
  const seats = [2, 3, 4].map((n) => `<button type="button" class="${n === S.seats ? 'on' : ''}" data-seats="${n}">${n}</button>`).join('');
  const online = SERVER ? authString() : TRIAL;
  const why = !SERVER ? t('soon') : t('needTg');
  const ask = TRIAL && !tg && !QS.get('name');
  return `<section class="lobby">
    <h1>${t('title')}</h1><p class="lead">${t('lead')}</p>
    <div class="games">${games}</div>
    <button type="button" class="link" data-do="rules">${S.rules ? t('hide') : t('rules') + ': ' + gameName(S.game)}</button>
    ${S.rules ? `<ol class="rules">${t(RULES_KEY[S.game]).map((r) => `<li>${r}</li>`).join('')}</ol>` : ''}
    <div class="seats"><span>${t('seats')}</span><div class="seg">${seats}</div></div>
    ${ask ? `<input id="name" type="text" maxlength="24" placeholder="${t('yourName')}" value="${esc(S.name)}" autocomplete="nickname">` : ''}
    <button type="button" class="primary" data-do="open"${online ? '' : ' disabled'}>${t('invite')}</button>
    ${TRIAL ? `<p class="note">${t('trialNote')}</p>` : ''}
    ${online ? '' : `<p class="note">${why}</p>${SERVER && !inTg ? `<a class="link" href="${TG_APP}?startapp=cards">${t('openTg')}</a>` : ''}`}
    <button type="button" class="secondary" data-do="practice">${t('practice')}</button>
    <a class="link" href="../?home=1${location.hash}">${t('back')}</a>
  </section>`;
}

function notice() {
  return `<section class="lobby center"><p class="lead">${esc(S.note)}</p>${S.dead ? `<button type="button" class="primary" data-do="home">${t('newTable')}</button>` : '<div class="spin"></div>'}</section>`;
}

function room(T) {
  const seats = Array.from({ length: T.seats }, (_, i) => {
    const p = T.players[i];
    if (!p) return `<li class="free"><span class="ava empty">+</span><span>${t('empty')}</span></li>`;
    return `<li>${avatar(T, i)}<span>${esc(i === T.you ? t('you') : p.name)}${i === T.host ? ` <small>${t('hostTag')}</small>` : ''}</span></li>`;
  }).join('');
  const host = T.you === T.host;
  return `<section class="lobby">
    <h1>${gameName(T.game)}</h1><p class="lead">${t('waiting')} · ${T.players.length}/${T.seats} ${t('seated')}</p>
    <ul class="room">${seats}</ul>
    <button type="button" class="primary" data-do="invite">${t('sendInvite')}</button>
    <button type="button" class="secondary" data-do="copy">${t('copy')}</button>
    ${host && T.players.length >= 2 ? `<button type="button" class="secondary" data-do="start">${t('start')}</button>` : ''}
    <p class="note">${t('startNote')}${T.trial ? ' ' + t('trialNote') : ''}</p>
    <button type="button" class="link" data-do="leave">${t('leave')}</button>
  </section>`;
}

function opponents(T) {
  const v = T.view, n = T.players.length;
  let html = '';
  for (let k = 1; k < n; k++) {
    const i = (T.you + k) % n, p = v.players[i], turn = v.turn === i;
    let tag = '', cards = '';
    if (v.game === '21') {
      tag = `<em class="score">★ ${p.score}</em>` + (p.out ? `<em>${t('leftTag')}</em>` : p.bust ? `<em class="bad">${t('over21')}</em>` : p.nat ? `<em class="good">${t('natural')}</em>` : p.hand ? `<em>${p.value}</em>` : p.done ? `<em>${t('stood')}</em>` : '');
      cards = p.hand ? p.hand.map((c) => card(c, { cls: 'sm', fresh: 'o' + i + c + v.round })).join('') : back('sm').repeat(p.n);
    } else {
      tag = p.left ? `<em>${t('leftTag')}</em>` : p.out ? `<em class="good">${t('out')}</em>` : i === v.attacker ? '<em class="role">⚔</em>' : i === v.defender ? '<em class="role">🛡</em>' : '';
      cards = p.out ? '' : back('sm').repeat(Math.min(p.n, 8)) + `<span class="count">${p.n}</span>`;
    }
    const b = S.bubbles[i] && S.bubbles[i].until > Date.now() ? `<span class="bubble">${esc(S.bubbles[i].text)}</span>` : '';
    html += `<div class="opp${turn ? ' turn' : ''}${p.out ? ' gone' : ''}">${avatar(T, i)}<span class="who">${esc(T.players[i].name)}</span><span class="tags">${tag}</span><span class="mini">${cards}</span>${turn ? clock(T) : ''}${b}</div>`;
  }
  return `<div class="opps n${n - 1}">${html}</div>`;
}

function stock(v) {
  const trump = `<span class="trump ${'hd'.includes(v.trump) ? 'red' : 'black'}" title="${t('trumpLbl')}">${SUIT[v.trump]}</span>`;
  if (!v.stock) return `<div class="stock none">${trump}<small>${t('trumpLbl')}</small></div>`;
  return `<div class="stock">${card(v.trumpCard, { cls: 'under' })}${v.stock > 1 ? back('top') : ''}<small>${v.stock} ${t('stockLbl')}</small>${trump}</div>`;
}

function centre(T) {
  const v = T.view;
  if (v.game === 'durak') {
    const pairs = v.table.map((x, i) => `<div class="pair">${card(x.a, { fresh: 'a' + x.a })}${x.d ? card(x.d, { cls: 'cover', fresh: 'd' + x.d }) : ''}</div>`).join('');
    return `<div class="felt">${stock(v)}<div class="pairs">${pairs}</div></div>`;
  }
  if (v.game === 'bust') {
    const row = (label, total, cards, cls) => `<div class="row ${cls}"><span class="sum"><small>${label}</small><b>${total || '–'}</b></span><span class="cards">${cards}</span></div>`;
    const att = v.attack.map((c) => card(c, { fresh: 'a' + c })).join('');
    const def = v.defence.map((x) => card(x.c, { cls: x.h ? 'hit' : '', fresh: 'd' + x.c })).join('');
    return `<div class="felt">${stock(v)}<div class="rows">${row(t('attackLbl'), v.asum, att, 'att')}${row(t('defenceLbl'), v.dsum, def, 'def' + (v.beats ? ' ok' : ''))}</div></div>`;
  }
  const names = v.winners.map((i) => nameOf(T, i));
  const line = v.phase === 'play' ? '' : !names.length ? t('roundNone') : names.length > 1 ? t('roundWins', { n: names.join(', ') }) : v.winners[0] === T.you ? t('roundYou') : t('roundWin', { n: names[0] });
  return `<div class="felt g21"><p class="round">${t('round', { r: v.round, t: v.target })}</p>${line ? `<p class="call">${esc(line)}</p>` : '<div class="deck">' + back() + '</div>'}</div>`;
}

function statusLine(T) {
  const v = T.view, mine = v.turn === T.you, who = esc(nameOf(T, v.turn));
  if (v.phase !== 'play') return '';
  if (v.game === '21') return mine ? t('hitOrStand', { v: v.players[T.you].value }) : t('thinks', { n: who });
  if (v.game === 'durak') {
    if (mine) return T.you === v.defender ? t('yourDefend') : v.table.length ? t('yourAdd') : t('yourAttack');
    return v.turn === v.defender ? t('defends', { n: who }) : v.table.length ? t('adds', { n: who }) : t('attacks', { n: who });
  }
  if (v.stage === 'attack') return mine ? t('bustAttack') : t('attacks', { n: who });
  if (!mine) return t('defends', { n: who });
  const needs = v.attack.some((c) => c[1] === v.trump), has = v.defence.some((x) => x.c[1] === v.trump);
  return t('bustDefend', { a: v.asum }) + (needs && !has ? t('bustTrump') : has ? t('bustTie') : '');
}

function buttons(T) {
  const v = T.view, can = (k) => v.legal.some((a) => a.t === k);
  const b = (act, label, cls = 'secondary', off = false) => `<button type="button" class="${cls}" data-act="${act}"${off ? ' disabled' : ''}>${label}</button>`;
  if (v.turn !== T.you || v.phase !== 'play') return '';
  if (v.game === '21') return b('hit', t('hit'), 'primary') + b('stand', t('stand'));
  if (v.game === 'durak') return (can('take') ? b('take', t('take')) : '') + (can('pass') ? b('pass', t('done'), 'primary') : '');
  if (v.stage === 'attack') return b('attack', t('attackBtn') + (S.sel.length ? ' · ' + E.sum(S.sel) : ''), 'primary', !S.sel.length);
  return (can('beat') ? b('beat', t('beat'), 'primary') : '') + (can('hit') ? b('hit', t('hitStock')) : '') + b('take', t('take'));
}

function hand(T) {
  const v = T.view, me = v.players[T.you], mine = v.turn === T.you && v.phase === 'play';
  if (v.game === '21') {
    const tag = me.bust ? `<em class="bad">${t('over21')}</em>` : me.nat ? `<em class="good">${t('natural')}</em>` : `<em>${me.value}</em>`;
    return `<div class="hand g21">${me.hand.map((c) => card(c, { fresh: 'm' + c + v.round })).join('')}<span class="mine">★ ${me.score} ${tag}</span></div>`;
  }
  if (me.out) return `<div class="hand"><p class="note">${v.result ? '' : t('out')}</p></div>`;
  const cards = sortHand(v.hand, v.trump);
  S.sel = S.sel.filter((c) => cards.includes(c));
  const ok = new Set(v.legal.filter((a) => a.c).map((a) => a.c));
  const free = mine && v.game === 'bust' && v.stage === 'attack';
  // long hands overlap, and very long ones take a second row
  const rows = cards.length > 12 ? 2 : 1, per = Math.ceil(cards.length / rows);
  let html = '';
  for (let r = 0; r < rows; r++) {
    const part = cards.slice(r * per, (r + 1) * per);
    html += `<div class="fanrow" style="--n:${part.length}">` + part.map((c) => {
      const picked = S.sel.includes(c);
      const live = free ? picked || (S.sel.length < 3 && E.sum(S.sel) + E.pts(c) <= 21) : ok.has(c);
      return card(c, { tap: true, cls: (mine ? (live ? 'live' : 'dim') : '') + (picked ? ' up' : '') + (c[1] === v.trump ? ' tr' : '') });
    }).join('') + '</div>';
  }
  return `<div class="hand rows${rows}">${html}</div>`;
}

function overPanel(T) {
  const v = T.view, r = v.result, n = (i) => esc(nameOf(T, i));
  let line;
  if (v.game === '21') line = r.winner === T.you ? (r.left ? t('lastYou') : t('youWin')) : r.left ? t('lastOne', { n: n(r.winner) }) : t('wins', { n: n(r.winner) });
  else if (r.left) line = r.winner === T.you ? t('lastYou') : t('lastOne', { n: n(r.winner) });
  else if (r.loser === null) line = t('draw');
  else if (v.game === 'durak') line = r.loser === T.you ? t('youDurak') : t('isDurak', { n: n(r.loser) });
  else line = r.loser === T.you ? t('youLeft') : t('isLeft', { n: n(r.loser) });
  const good = v.game === '21' ? r.winner === T.you : r.left ? r.winner === T.you : r.loser !== T.you;
  const voted = T.again.includes(T.you), here = T.players.filter((p) => p.on !== false && !p.gone).length;
  return `<div class="over"><div class="panel"><p class="big">${good ? '🏆' : '🃏'}</p><h2>${line}</h2>
    ${voted ? `<p class="note">${t('againWait', { a: T.again.length, b: here })}</p>` : `<button type="button" class="primary" data-do="again">${t('again')}</button>`}
    <button type="button" class="secondary" data-do="home">${t('toLobby')}</button></div></div>`;
}

function table(T) {
  const v = T.view, mine = v.turn === T.you && v.phase === 'play';
  const b = S.bubbles[T.you] && S.bubbles[T.you].until > Date.now() ? `<span class="bubble me">${esc(S.bubbles[T.you].text)}</span>` : '';
  return `<section class="table${mine ? ' mine' : ''}">
    ${opponents(T)}${centre(T)}
    <div class="me">${b}<p class="status">${statusLine(T)}</p>${mine ? clock(T) : ''}<div class="btns">${buttons(T)}</div>${hand(T)}</div>
    ${T.phase === 'over' ? overPanel(T) : ''}
  </section>`;
}

// what just happened, said once
function announce(T) {
  const v = T.view, ev = v && v.ev;
  if (!ev || ev.seq === S.lastEv) return;
  S.lastEv = ev.seq;
  const me = ev.seat === T.you, n = nameOf(T, ev.seat);
  if (ev.t === 'take') toast(me ? t('takesYou') : t('takes', { n }));
  else if (ev.t === 'beaten') toast(t('beaten'));
  else if (ev.t === 'bust') toast(me ? t('bustsYou') : t('busts', { n }));
  if (ev.t === 'bust' || ev.t === 'take') buzz('medium');
}

function render() {
  const T = S.T;
  S.next = new Set();
  document.documentElement.lang = S.lang;
  $('btn-lang').textContent = S.lang === 'en' ? 'RU' : 'EN';
  $('bar-title').textContent = T ? gameName(T.game) : t('title');
  $('btn-back').hidden = !S.conn && !S.note;
  $('btn-chat').hidden = !(T && !T.local);
  $('chat-dot').hidden = !S.unread;
  $('chat-title').textContent = t('chat');
  $('chat-input').placeholder = t('say');
  $('main').innerHTML = S.note ? notice() : !T ? lobby() : T.phase === 'lobby' ? room(T) : table(T);
  S.shown = S.next;
  if (T && T.view) {
    announce(T);
    const mine = T.view.turn === T.you && T.view.phase === 'play';
    if (mine && !S.wasTurn) buzz('light');
    S.wasTurn = mine;
    try { if (tg && tg.enableClosingConfirmation && !T.local) T.phase === 'play' ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation(); } catch (e) { /* ignore */ }
  }
}

/* ---------- taps ---------- */

$('main').addEventListener('click', (e) => {
  const el = e.target.closest('[data-game],[data-seats],[data-do],[data-act],[data-card]');
  if (!el || el.disabled) return;
  const d = el.dataset, T = S.T, v = T && T.view;
  if (d.game) { S.game = d.game; return render(); }
  if (d.seats) { S.seats = +d.seats; return render(); }
  if (d.do === 'rules') { S.rules = !S.rules; return render(); }
  if (d.do === 'practice') return practice();
  if (d.do === 'open') return openTable();
  if (d.do === 'home') return leaveTable();
  if (d.do === 'leave') return leaveTable();
  if (d.do === 'invite') return askInvite();
  if (d.do === 'copy') return copyLink();
  if (d.do === 'start') return S.conn.send({ t: 'start' });
  if (d.do === 'again') return S.conn.again();
  if (!v || v.turn !== T.you) return;
  if (d.act === 'attack') { const cs = S.sel.slice(); S.sel = []; return S.conn.act({ t: 'attack', cs }); }
  if (d.act) return S.conn.act({ t: d.act });
  if (d.card) {
    const c = d.card;
    if (v.game === 'bust' && v.stage === 'attack') {
      if (S.sel.includes(c)) S.sel = S.sel.filter((x) => x !== c);
      else if (S.sel.length < 3 && E.sum(S.sel) + E.pts(c) <= 21) S.sel.push(c);
      return render();
    }
    const a = v.legal.find((x) => x.c === c);
    if (a) { buzz('light'); S.conn.act(a); }
  }
});
$('main').addEventListener('input', (e) => { if (e.target.id === 'name') { S.name = e.target.value.trim().slice(0, 24); store.set('cards.name', S.name); } });
$('btn-lang').addEventListener('click', () => { S.lang = S.lang === 'en' ? 'ru' : 'en'; store.set('cards.lang', S.lang); renderChat(); render(); });
$('btn-back').addEventListener('click', () => {
  const T = S.T;
  if (T && !T.local && T.phase === 'play' && !window.confirm(t('leaveAsk'))) return;
  leaveTable();
});
$('btn-chat').addEventListener('click', () => { $('chat').hidden = !$('chat').hidden; S.unread = false; $('chat-dot').hidden = true; renderChat(); });
$('chat-close').addEventListener('click', () => { $('chat').hidden = true; });
$('chat-quick').innerHTML = REACTIONS.map((r) => `<button type="button">${r}</button>`).join('');
$('chat-quick').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { sendChat(e.target.textContent); $('chat').hidden = true; } });
$('chat-form').addEventListener('submit', (e) => { e.preventDefault(); sendChat($('chat-input').value); $('chat-input').value = ''; });

/* ---------- start ---------- */

loadTelegram().then(() => {
  if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && !store.get('cards.lang')) S.lang = (tg.initDataUnsafe.user.language_code || '').startsWith('ru') ? 'ru' : S.lang;
  const m = /^t-([a-z0-9]{6,16})$/.exec(startParam) || /^([a-z0-9]{6,16})$/.exec(QS.get('t') || '');
  const id = m ? m[1] : TRIAL ? P.savedHost() : null; // no invitation, but a table of my own still open: back to it
  if (id && P.isTrialId(id) ? TRIAL : id && SERVER && authString() && (startParam || LOCALHOST)) joinTable(id); else render();
});
