// The card table: lobby, waiting room and table for Durak, 21 and Bust.
// The rules live in engine.js. Practice runs them here against bots; a table with friends is
// run by the server in backend/cards, which this page talks to over a WebSocket.
import * as E from './engine.js';
import * as P from './p2p.js';
import { ITEMS, SLOTS, WORN, PACKS, PASS, GIFT, giftable } from './shop.js';
import { NOTES, WHISPERS } from './poison.js';

// The table server's address (backend/cards). Were it empty, every table with friends would be
// a trial table: the initiator's page runs the game and the players reach it through a public
// relay (see p2p.js).
const SERVER_URL = 'https://atumaa-cards.atumaa.workers.dev';
const TG_APP = 'https://t.me/atumaa_ai_bot/play';
const LOCALHOST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const QS = new URLSearchParams(location.search);
// a local server may be named in the address, but only on a developer's own machine:
// the page's Telegram sign-in is never sent to an address taken from a link
const SERVER = LOCALHOST && QS.get('server') ? QS.get('server') : SERVER_URL;
const RELAY = LOCALHOST && QS.get('relay') ? QS.get('relay') : '';
// inside Telegram a table is opened on the server; outside it, or if the server cannot be reached, a trial table is used
const TRIAL = P.available();

/* ---------- words ---------- */

const TEXT = {
  en: {
    title: 'Card table', lead: 'A table for people who are apart.', seats: 'Seats', players: 'players',
    invite: 'Invite friends', practice: 'Play with bots', rules: 'Rules', hide: 'Hide rules', back: '‹ All games',
    soon: 'Tables with friends are opening soon. Practice is open now.', needTg: 'Tables with friends open inside Telegram.', openTg: 'Open in Telegram',
    durak: 'Durak', g21: 'Blackjack (21)', bust: 'Bust', close: 'Close',
    durakPitch: 'The classic. Beat every card or pick them up.', g21Pitch: 'Closest to 21 takes the round. First to five.', bustPitch: 'Only here. Lay up to three cards; beat the total, never pass 21.',
    waiting: 'Waiting for friends', seated: 'at the table', empty: 'Empty seat', sendInvite: 'Send the invitation', copy: 'Copy the link', copied: 'Link copied',
    start: 'Start now', startNote: 'The game starts by itself when every seat is taken.', leave: 'Leave the table', leaveAsk: 'Leave the table? The game goes on without you.', hostTag: 'host', you: 'You', bot: 'bot',
    connecting: 'Finding the table…', lost: 'Connection lost. Reconnecting…', full: 'This table is full.', gone: 'This table has closed.', auth: 'Telegram could not confirm who you are. Open the game again from the chat.', newTable: 'Open my own table', failed: 'The table could not be opened. Try again.',
    yourAttack: 'Your attack: play any card', yourAdd: 'Add a card of the same rank, or finish', yourDefend: 'Beat the card, or take', attacks: '{n} attacks', defends: '{n} defends', adds: '{n} may add a card',
    take: 'Take', done: 'Done', beaten: 'Beaten', takes: '{n} takes', takesYou: 'You take',
    bustAttack: 'Your attack: pick 1–3 cards, 21 or less in total', bustDefend: 'Beat {a} with up to {k} of your cards. Never over 21.', bustMore: 'You have {d} against {a}. Up to {k} more of your cards.', bustShort: 'You have {d} against {a}. Risk a blind card from the stock, or take.', bustStuck: 'You have {d} against {a}. Nothing left but to take.', bustTrump: ' You need a trump.', bustTie: ' With a trump, a tie wins.',
    attackBtn: 'Attack', hitStock: 'Card from the stock', beat: 'Beat', busts: '{n} goes over!', bustsYou: 'Over 21!', attackLbl: 'Attack', defenceLbl: 'Defence', stockLbl: 'stock', trumpLbl: 'Trump',
    hit: 'Card', stand: 'Enough', hitOrStand: 'You have {v}. Another card?', thinks: '{n} is thinking', round: 'Round {r} · first to {t}', roundWin: '{n} takes the round', roundYou: 'You take the round', roundWins: '{n} share the round', roundNone: 'Everyone went over', stood: 'enough', over21: 'over', natural: '21!',
    youWin: 'You win the match', wins: '{n} wins the match', youDurak: 'You are the durak', isDurak: '{n} is the durak', youLeft: 'You are left holding the cards', isLeft: '{n} is left holding the cards', draw: 'A draw', lastOne: '{n} wins: everyone else left', lastYou: 'You win: everyone else left',
    again: 'Play again', againWait: 'Waiting for the others… {a}/{b}', toLobby: 'Choose another game', out: 'out', leftTag: 'left',
    chat: 'Table talk', say: 'Say something…', yourTurn: 'Your turn',
    inviteText: '🃏 {n} invites you to a game of {g}. Your seat is waiting: tap to sit down.', stats: 'Anonymous play statistics are collected. No cookies.', brand: 'ATUMAA',
    trialNote: 'Trial table: it lives on the phone of whoever opens it. Keep the game open while you play.', hostAway: 'The host is away. Waiting for them to come back…', yourName: 'Your name', noRelay: 'The table could not be reached. Check the connection and try again.',
    seka: 'Seka', poker: 'Poker', bridge: 'Bridge',
    sekaPitch: 'Three cards, one round of bets, steady nerves.', pokerPitch: 'Texas hold’em. The chips are only points.', bridgePitch: 'Four players, two partnerships, thirteen tricks.',
    addBot: 'Seat a bot', invited: 'You are invited to the table. What shall we call you?', sit: 'Sit down', warm: 'Warm up against bots while you wait', warmBar: 'Warm-up · {k}/{s} at your table', warmBack: 'Back to the table', warmOver: 'Everyone is here. The game begins!', joined: '{n} has joined · {k}/{s}', musicBy: 'Music by Project LA', music: 'Music',
    fold: 'Fold', check: 'Check', callBtn: 'Call', raise: 'Raise', allin: 'All-in', minBtn: 'Min', pot: 'Pot', handNo: 'Hand {h}', blinds: 'blinds {a}/{b}', ante: 'ante {a}',
    toCall: 'To call: {a}', yourMove: 'Your move', folded: 'folded', noChips: 'out of chips', betLbl: 'bet', folds: '{n} folds', raises: '{n} raises to {a}', goesAllin: '{n} is all-in', jokerIs: 'Joker:',
    pk: ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'],
    pass: 'pass', nt: 'NT', dbl: 'Double', rdbl: 'Redouble', passBtn: 'Pass', yourCall: 'Your call', bids: '{n} is bidding', yourLead: 'Your lead', yourCard: 'Your card', dummyCard: 'Play a card from the dummy',
    toPlay: '{n} to play', dummy: 'dummy', partner: 'partner', tricks: 'tricks', dealNo: 'Deal {d} of {n}', us: 'We', them: 'They', passedOut: 'Passed out: nobody bid',
    made: '{m} tricks, made.', down: '{m} tricks, {d} down.', toUs: 'to us', toThem: 'to them',
    weWin: 'Your side wins {a} : {b}', theyWin: '{n} win {a} : {b}', brDraw: 'A draw, {a} : {b}', stopped: 'The match stopped: a player left',
    rulesSeka: ['36 cards, three each, and everyone puts in the ante. The chips are points: nothing is staked.', 'Cards of one suit add up: ace 11, pictures and the ten 10, the rest as written. Your hand is worth its best suit.', 'Two aces make 22. Three of a kind beat any suit, and three sixes beat everything.', 'The seven of clubs is the joker: it stands for whatever card helps you most.', 'One round of bets: fold, check or call, or raise. The best hand left takes the pot; equal hands share it.', 'The ante doubles every four hands. The last player with chips wins.'],
    rulesPoker: ['Texas hold’em. Everyone starts with 1,000 chips. They are points: nothing is staked.', 'Two cards each, then five on the table in three steps: three, one, one. Bets before each step and after the last.', 'On your turn: fold, check or call, or raise.', 'Make the best five cards from your two and the five on the table. From the top: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card.', 'The blinds double every four hands. The last player with chips wins.'],
    rulesBridge: ['Four players, partners facing each other. 13 cards each.', 'The auction: in turn, bid a number of tricks over six and a trump suit (or no trumps), each bid higher than the last; or pass, or double the other side. Three passes end it.', 'The last bid is the contract. Whoever of that side named the suit first plays the hand; their partner’s cards go face up as the dummy, and the declarer plays both.', 'Follow suit if you can. The highest card of the suit led wins the trick, unless a trump is played.', 'Make the contract and your side scores; fall short and the defenders score. Four deals, duplicate scoring, nobody vulnerable. The higher total wins.', 'An empty seat is taken by a bot.'],
    chess: 'Chess', checkers: 'Checkers', backgammon: 'Backgammon', titleBoard: 'Board games', leadBoard: 'Two players, one board, any distance.', tabCards: 'Cards', tabBoard: 'Board',
    chessPitch: 'The royal game. Mate the king.', checkersPitch: 'Russian rules: men take backwards, kings fly.', backgammonPitch: 'Roll, race and hit. First to bear off wins.',
    bdMove: 'Your move', bdWaits: '{n} to move', inCheck: 'Check!', mustTake: 'Your move: you must capture', goOn: 'Keep capturing with the same piece', bgPick: 'Your move: tap a checker, then where it goes', bgEnter: 'Bring your checker in from the bar', noMove: '{n} rolled {d}: no move', noMoveYou: 'You rolled {d}: no move, the turn passes',
    resign: 'Resign', resignAsk: 'Resign this game?', pipsLbl: 'to go', offLbl: 'off', promoTo: 'Promote to', white: 'white', black: 'black', bdWin: 'You win', bdLose: '{n} wins',
    whyMate: 'Checkmate.', whyStalemate: 'Stalemate.', whyMaterial: 'Not enough pieces left to mate.', whyFifty: 'Fifty moves with no capture and no pawn move.', whyRepeat: 'The same position three times.', whyBlocked: 'No moves left.', whyQuiet: 'Fifteen king moves each with nothing taken.', whyGammon: 'A gammon!', whyBackgammon: 'A backgammon!', whyResign: 'Resignation.', whyOff: '', whyLeft: '',
    rulesChess: ['The usual rules of chess. White and black are drawn by lot; white moves first.', 'Tap a piece, then the square it goes to. The squares it may go to are marked.', 'Castling, taking en passant and promotion are all here. A pawn that reaches the last row becomes the piece you choose.', 'Checkmate wins. Stalemate, the same position three times, fifty moves without a capture or a pawn move, or too few pieces to mate: a draw.', 'With friends you have 90 seconds for a move. You may resign at any time.'],
    rulesCheckers: ['Russian checkers on 64 squares, twelve men each. White moves first.', 'A man moves one square forward along the diagonal. It captures by jumping, forward or backward.', 'Capturing is compulsory, and a capture must be carried on while there is something to take. Tap square by square.', 'A man that reaches the far row becomes a king, even in the middle of a capture. A king moves any distance along a diagonal.', 'You win when the other side has no pieces or no moves. The same position three times, or fifteen king moves each with nothing taken, is a draw.'],
    rulesBackgammon: ['Fifteen checkers each. Yours travel round the board to your home, the lower right quarter, and then off the board.', 'The dice are rolled for you. Each die is a separate move; a double is played four times.', 'A point with two or more of the other side’s checkers is closed. A single checker can be hit and goes to the bar.', 'A checker on the bar must come back in before anything else moves.', 'Both dice must be played if that is possible. If only one can be, it must be the larger.', 'When all your checkers are home, bear them off. First to bear off all fifteen wins. No doubling cube, nothing is staked.'],
    shop: 'Styles and supporter pass', shopTitle: 'Styles', shopLead: 'Dress your table. Everyone you play with sees it.', slot_back: 'Card backs', slot_felt: 'Table felts', slot_set: 'Board sets', slot_frame: 'Avatar frames', slot_pack: 'Reaction packs',
    classic: 'Classic', wear: 'Wear', wearing: 'Wearing', yours: 'Yours', passTitle: 'Supporter pass', passPerks: 'Every style, a ★ by your name, tables that wait four times longer and carry your own name.', passBuy: '⭐ {s} a month', passOn: 'You are a supporter until {d}. Thank you!', 
    homeBtn: '📲 Add to home screen', homeDone: 'Atumaa is on your home screen.', homeTgNote: 'One tap puts an Atumaa icon on your home screen. It opens the game in Telegram, so it needs a connection.', ios1: 'Tap Share in Safari', ios1b: 'Tap Share in your browser', ios2: 'Choose «Add to Home Screen»', ios3: 'Tap «Add». Open Atumaa from the new icon.',
    offBtn: '✈ Play offline', offTitle: 'Play offline', offLead: 'On a plane or with no signal, every game here still plays against bots. Set it up once while you are online.',
    offGames: 'The games', offReady: '✓ Saved on this device. Ready to play with no connection.', offSaving: 'Saving the games…', offSave: 'Save the games for offline play', offNoSw: 'This browser cannot keep the games for offline play. Try Safari or Chrome.',
    offApp: 'An icon on your home screen', offInstalled: '✓ You are using the home-screen app.', offInstall: 'Add Atumaa to the home screen', offOther: 'In your browser menu choose «Install app» or «Add to Home screen». Atumaa then opens like an app, with or without a connection.',
    offTg: 'Telegram needs a connection to open a mini app, so offline play happens in your browser. Open Atumaa there once, and it is ready for the flight.', offOpen: 'Open Atumaa in the browser',
    offMusic: 'Music', offMusicLead: '{k} of {n} tracks saved.', offMusicGet: 'Save all the music ({mb} MB)', offMusicBusy: 'Saving the music… {k}/{n}', offMusicDone: '✓ All {n} tracks are saved.', offMusicDrop: 'Remove the saved music', offMusicFail: 'Some tracks could not be saved. Check the connection and try again.',
    offNow: '✈ No connection. Play with bots now; tables with friends come back with the connection.', offBack: 'Back to the games',
    tabOrig: 'Originals ★', titleOrig: 'Atumaa Originals', leadOrig: 'Games you will find only here.', poison: 'The Secret Card', poisonPitch: 'A Diamond, or a Sting? Read your friend.',
    rulesPoison: ['Everyone holds four Diamonds and four Stings. Six rounds are played, so two of your cards are never used.', 'Each round everyone slides one card, face down, to another player, all at the same time. You may add a whisper: a line the other reads before deciding.', 'Without seeing the card that came to you, accept it or return it. Nothing is shown until everyone has decided.', 'Read the other right and you score 2: accept a Diamond, or return a Sting.', 'Fool them and you score 2: your Diamond comes back, or your Sting is accepted.', 'Once in a match you may put the Golden Seal on a card. It counts double, and the other player sees the seal before deciding.', 'Most points after six rounds wins. If the leaders are level, sudden death: everyone who is level sends one more envelope. After three such rounds still level, they share the victory.'],
    pzOffer: 'Round {r} of {k}. Choose a card for {n}.', pzWaitFor: 'Waiting for {n}…', pzDecide: '{n} slid you a card. Accept it, or return it?', pzDecideSeal: '{n} slid you a card with the Golden Seal: it counts double. Accept it, or return it?',
    pzAccept: 'Accept', pzReturn: 'Return', pzSeal: 'Golden Seal: double', pzSealOn: 'Golden Seal is on', pzSent: 'Your card is with {n}.', pzDiamond: 'Diamond', pzPoison: 'Sting', pzTook: 'accepted', pzBack: 'returned', pzLast: 'Last round', pzFirst: 'Slide a card to your friend. They will not see it.',
    pzWhisper: 'Add a whisper', pzSudden: '⚡ Sudden death · envelope {k} of 3', pzSuddenToast: '⚡ Level at the top! Sudden death: {n}.', pzSuddenOffer: '⚡ Sudden death. Diamond or Sting for {n}? Everything rides on it.', pzSuddenDecide: '⚡ Sudden death. An envelope from {n}: accept it, or return it?', pzSuddenWatch: '⚡ Sudden death between {n}. You are watching.',
    pzOutYou: 'You outsmarted {n}', pzOutThey: '{n} outsmarted you', pzOutWin: 'You outsmarted the table', pzByEnvelope: 'Decided by the last envelope.', pzStats: 'You caught {a} of their Stings and fooled them {b} times. They fooled you {c} times.', pzStatsYou: 'You read {a} cards right, caught {b} Stings and were fooled {c} times.',
    giftBtn1: '<b>Quick Challenge</b> A secret card for a friend · 10 seconds', giftTitle1: 'Quick Challenge', giftLead1: 'Choose a secret card, add a line, send the envelope. Your friend accepts it or returns it without seeing inside.', giftPick: '1 · Choose your secret card', giftNote: '2 · What will you tell them?', giftSend: '3 · Send the envelope', giftSending: 'Sealing the envelope…', giftFail: 'The envelope could not be sent. Check the connection and try again.',
    giftShare: '💌 {n} sent you a secret card.\n“{m}”\n\n💎 A Diamond or a 🐝 Sting?\nDo you trust {n}?\nOpen your envelope 👇', giftMine: 'My challenges', giftWait: 'not opened yet', giftGot: '{n} {did} your {c}', giftFooled: 'you fooled them', giftCaught: 'they read you right',
    giftNick: 'Your name on the envelope', giftNickHint: 'Leave it empty and you will be “{n}”.',
    giftFrom: 'A secret envelope from {n}', giftInside: 'What is in the envelope: a Diamond, or a Sting?', giftOwn: 'This is your own envelope. Send it to a friend; their answer will appear here.', giftGone: 'This envelope is no longer here.', giftTaken: '{n} has already opened this one.',
    giftWinDA: '💎 A Diamond! {n} meant it, and you trusted them.', giftWinPR: '🐝 It was a Sting! {n}’s trick failed!', giftLoseDR: '💎 It was a real Diamond… and you sent it back. {n} takes the points.', giftLosePA: '🐝 Gotcha! It was a Sting. {n} fooled you.',
    giftAgain: 'My turn: take revenge', giftAgainWon: 'My turn!', giftMatch: 'Play 6 rounds', giftAll: 'All games', giftLoad: 'Opening the envelope…', giftNew: 'New challenge',
    giftAnswered: '{n} answered your challenge!', giftAnsCaught: 'They caught you.', giftAnsFooled: 'You fooled them.', giftSee: 'See', vsBehind: 'One behind. Level it?', vsLevel: 'All square. This one decides.', vsRunW: 'You have won the last {k}. Can you keep it going?', vsRunL: '{n} has won the last {k}. Time for revenge?', vsYou: 'You', aFriend: 'Your friend', giftMore: 'More ↻', giftNickPh: 'Your name on the envelope (or “{n}”)', sndAgain: 'Send another', sndAgainCaught: 'Try again', sndDRs: '{n} returned a real Diamond. +2 to you.', sndDR: '😈 They did not trust you!', sndDAs: '{n} accepted your Diamond.', sndDA: '💎 They trusted you!', sndPRs: '{n} returned your Sting.', sndPR: '🐝 You’ve been caught!', sndPAs: '{n} accepted your Sting. +2 to you.', sndPA: '😈 You fooled them!', giftMatchWith: 'Play 6 rounds against {n}', giftTrust: 'Do you trust {n}?', rvInvitedLater: '{n} will see the invitation in Atumaa. You can send the link as well.', rvInvited: '{n} has been invited. Telegram has told them.', inboxSit: 'Sit down', inboxTable: '{n} invites you to a table', inboxOpen: 'Open', inboxGiftSub: 'Diamond or Sting? Do you trust them?', inboxGift: '{n} sent you a secret card!', giftNotYours: 'This envelope was sent to {n}.', giftLink: 'Send the link', giftOwnFor: 'Waiting for {n} to answer. The answer will appear here.', giftSentLater: '{n} will find your envelope when they next open Atumaa. You can send the link as well.', giftSentTo: '{n} has your envelope. Telegram has told them.', giftForAny: 'Send to someone else', giftFor: 'For {n}', pzLastSd: 'The last sudden-death envelopes', pzSharedNote: 'Three sudden-death envelopes could not separate the leaders.', pzSharedThey: '{n} share the victory', pzSharedYou: 'You share the victory with {n}', pzDecWin: '{n} wins it', pzDidBack: 'returned', pzDidTook: 'accepted', pzDecRow: '{a} sent {b} a {c}, and it was {did}.', pzDecisiveN: 'The deciding envelope (sudden death, round {k})', pzDecisive: 'The deciding envelope', pzRegular: 'Level after {k} rounds', pzSdThey: '{n} wins the sudden death', pzSdYou: 'You win the sudden death', pzSuddenMore: '⚡ Still level! Another envelope: {n}.',
    rivalsBtn: '⚔ Rivals', rivalsTitle: 'My Rivals', rivalsLead: 'Your record against everyone you have played here. Only you see it.', rivalsNone: 'Play someone at a table, or send a Quick Challenge, and your record with them appears here.', rivalsYou: 'You', rivalsRunW: '🔥 {k} wins in a row', rivalsRunL: 'they won the last {k}', rivalsLevel: 'next match decides', rivalsBehind: 'one win behind', rivalsGift: 'Quick Challenge', rivalsAll: 'All time: you {a} : {b} {n}', rivalsDraws: 'draws {d}', rivalsLastAt: 'last played {d}',
    rivalsChallenge: '⚡ Quick Challenge', rivalsPlay: 'Play {g}', rivalsGuest: 'Your record is kept for this browser. Clearing its data, or using another browser, starts a new one. In Telegram it follows your account.',
    revenge: 'Revenge', inviteThis: 'Play this with a friend', challenge: 'Challenge another friend', shareResult: 'Share the result', tallyTwo: 'You {a} : {b} {n}', tallyMany: 'Your wins at this table: {a} of {k}', streak: '{k} wins in a row.', oneBehind: 'One win and you are level.', level: 'All level. The next one decides.',
    shareWon: '🏆 I just won at {g} on Atumaa. Think you can beat me?', shareLost: 'I just lost at {g} on Atumaa. Come and do better than I did.', sharePlayed: 'A game of {g} on Atumaa. Sit down with me?', shareOpen: 'Play {g}',
    nowPlaying: '♪ {n}', nextTrack: 'Next track ›', tryBtn: '▶ 1 day', lendOn: '«{i}» is open until {d}.', history: 'Your purchases', histBack: 'returned', histGift: 'Gift for a table', histPass: 'Supporter pass', support: 'Something missing? Write /paysupport to the bot.',
    adLead: 'Or try one style for a day by watching an advertisement: tap ▶ on it.', adThanks: 'Thank you! It is yours for a day.', adNone: 'No advertisement right now. Try later.',
    shopTg: 'Buying opens inside Telegram, with Telegram Stars.', shopNote: 'Styles change how a table looks and nothing in the games. Chips and points cannot be bought. Refunds: /paysupport in the bot.', shopOff: 'The shop could not be reached. Check the connection.',
    thanks: 'Thank you! It is yours.', payFail: 'The payment could not be started. Try again.', tableName: 'A name for your tables', giftBtn: '🎁 Dress the table for everyone', giftTitle: 'A gift for the table', giftLead: 'Everyone at this table sees it while the table is open. ⭐ {s}', giftDone: '{n} dressed the table: {i}', giftYou: 'You dressed the table: {i}',
    rulesDurak: ['36 cards, six each. The last card of the stock shows the trump suit.', 'The attacker plays a card. The defender beats it with a higher card of the same suit, or with any trump.', 'Others may add cards of a rank already on the table, up to six.', 'Beaten cards leave the game and the defender attacks next. A defender who cannot beat takes everything and misses a turn.', 'Everyone draws back up to six. When the stock is gone, the last player holding cards is the durak.'],
    rules21: ['Everyone gets two cards. Pictures count 10, an ace 11 or 1.', 'On your turn take another card or say enough. Over 21 and you are out of the round.', 'Closest to 21 takes the round. 21 in two cards beats any other 21. A tie is shared.', 'First to five rounds wins the match. Points only: nothing is staked.'],
    rulesBust: ['36 cards, six each, one trump suit. Every card shows its points in the corner: 6–10 as written, jack 2, queen 3, king 4, ace 11.', 'The attacker lays one, two or three cards. Their total is the attack (21 at most).', 'The defender answers with no more cards than the attack has, and needs a higher total without going over 21. The moment the total is higher, the attack is beaten.', 'Example: the attack is K + 9 = 13. A 10 and a 6 make 16: beaten.', 'Still short? Draw a blind card from the stock, as many times as you dare. Over 21 and you pick everything up. Or simply take the cards.', 'Trumps: an attack with a trump in it can only be beaten by cards that include a trump. And with a trump among your cards, an equal total is enough.', 'Beaten cards leave the game and the defender attacks next. If the defender takes, the next player attacks. Hands are refilled to six from the stock. Get rid of your cards: the last player holding any loses.'],
  },
  ru: {
    title: 'Карточный стол', lead: 'Стол для тех, кто сейчас далеко друг от друга.', seats: 'Мест', players: 'игрока',
    invite: 'Позвать друзей', practice: 'Играть с ботами', rules: 'Правила', hide: 'Скрыть правила', back: '‹ Все игры',
    soon: 'Столы с друзьями скоро откроются. Тренировка уже работает.', needTg: 'Столы с друзьями открываются внутри Telegram.', openTg: 'Открыть в Telegram',
    durak: 'Дурак', g21: 'Очко (21)', bust: 'Перебор', close: 'Закрыть',
    durakPitch: 'Классика. Отбейся или забирай.', g21Pitch: 'Кто ближе к 21, берёт раунд. Игра до пяти.', bustPitch: 'Только здесь. До трёх карт в атаке; перебей сумму, но не больше 21.',
    waiting: 'Ждём друзей', seated: 'за столом', empty: 'Свободно', sendInvite: 'Отправить приглашение', copy: 'Скопировать ссылку', copied: 'Ссылка скопирована',
    start: 'Начать сейчас', startNote: 'Игра начнётся сама, когда все места будут заняты.', leave: 'Выйти из-за стола', leaveAsk: 'Выйти из-за стола? Игра продолжится без вас.', hostTag: 'хозяин', you: 'Вы', bot: 'бот',
    connecting: 'Ищем стол…', lost: 'Связь пропала. Подключаемся…', full: 'За этим столом нет мест.', gone: 'Этот стол уже закрыт.', auth: 'Telegram не подтвердил, кто вы. Откройте игру из чата ещё раз.', newTable: 'Открыть свой стол', failed: 'Не удалось открыть стол. Попробуйте ещё раз.',
    yourAttack: 'Ваш ход: любая карта', yourAdd: 'Подкиньте карту того же достоинства или скажите «Бито»', yourDefend: 'Отбейтесь или забирайте', attacks: '{n} ходит', defends: '{n} отбивается', adds: '{n} может подкинуть',
    take: 'Беру', done: 'Бито', beaten: 'Бито', takes: '{n} забирает', takesYou: 'Вы забираете',
    bustAttack: 'Ваш ход: выберите 1–3 карты, в сумме не больше 21', bustDefend: 'Перебейте {a}: не больше {k} своих карт и не выше 21.', bustMore: 'У вас {d} против {a}. Ещё не больше {k} своих карт.', bustShort: 'У вас {d} против {a}. Рискните картой из колоды вслепую или забирайте.', bustStuck: 'У вас {d} против {a}. Остаётся только забрать.', bustTrump: ' Нужен козырь.', bustTie: ' С козырем хватит и ровно.',
    attackBtn: 'Ходить', hitStock: 'Карту из колоды', beat: 'Бито', busts: '{n}: перебор!', bustsYou: 'Перебор!', attackLbl: 'Атака', defenceLbl: 'Защита', stockLbl: 'в колоде', trumpLbl: 'Козырь',
    hit: 'Ещё', stand: 'Хватит', hitOrStand: 'У вас {v}. Ещё карту?', thinks: '{n} думает', round: 'Раунд {r} · игра до {t}', roundWin: '{n} берёт раунд', roundYou: 'Вы берёте раунд', roundWins: 'Раунд делят: {n}', roundNone: 'У всех перебор', stood: 'хватит', over21: 'перебор', natural: '21!',
    youWin: 'Вы выиграли партию', wins: '{n} выигрывает партию', youDurak: 'Вы остались в дураках', isDurak: 'В дураках: {n}', youLeft: 'Вы остались с картами', isLeft: 'С картами остаётся {n}', draw: 'Ничья', lastOne: '{n} побеждает: остальные вышли', lastYou: 'Вы победили: остальные вышли',
    again: 'Сыграть ещё', againWait: 'Ждём остальных… {a}/{b}', toLobby: 'Выбрать другую игру', out: 'вышел', leftTag: 'ушёл',
    chat: 'Разговор за столом', say: 'Скажите что-нибудь…', yourTurn: 'Ваш ход',
    inviteText: '🃏 {n} зовёт сыграть в «{g}». Место за столом ждёт: нажмите, чтобы сесть.', stats: 'Собирается анонимная статистика игры. Без cookie.', brand: 'ATUMAA',
    trialNote: 'Пробный стол: он живёт в телефоне того, кто его открыл. Не закрывайте игру, пока играете.', hostAway: 'Хозяин стола отошёл. Ждём, когда вернётся…', yourName: 'Ваше имя', noRelay: 'Не удалось связаться со столом. Проверьте связь и попробуйте ещё раз.',
    seka: 'Сека', poker: 'Покер', bridge: 'Бридж',
    sekaPitch: 'Три карты, один круг ставок, крепкие нервы.', pokerPitch: 'Техасский холдем. Фишки тут просто очки.', bridgePitch: 'Четверо, две пары, тринадцать взяток.',
    addBot: 'Посадить бота', invited: 'Вас зовут за стол. Как вас представить?', sit: 'Сесть за стол', warm: 'Размяться с ботами, пока ждёте', warmBar: 'Разминка · за вашим столом {k}/{s}', warmBack: 'К столу', warmOver: 'Все в сборе. Игра начинается!', joined: '{n} за столом · {k}/{s}', musicBy: 'Музыка: Project LA', music: 'Музыка',
    fold: 'Пас', check: 'Чек', callBtn: 'Уравнять', raise: 'Повысить', allin: 'Ва-банк', minBtn: 'Мин', pot: 'Банк', handNo: 'Раздача {h}', blinds: 'блайнды {a}/{b}', ante: 'анте {a}',
    toCall: 'Уравнять: {a}', yourMove: 'Ваше слово', folded: 'пас', noChips: 'без фишек', betLbl: 'ставка', folds: '{n} пасует', raises: '{n} повышает до {a}', goesAllin: '{n} идёт ва-банк', jokerIs: 'Джокер:',
    pk: ['Старшая карта', 'Пара', 'Две пары', 'Тройка', 'Стрит', 'Флеш', 'Фулл-хаус', 'Каре', 'Стрит-флеш'],
    pass: 'пас', nt: 'БК', dbl: 'Контра', rdbl: 'Реконтра', passBtn: 'Пас', yourCall: 'Ваша заявка', bids: '{n} торгуется', yourLead: 'Ваш ход', yourCard: 'Ваша карта', dummyCard: 'Сыграйте картой болвана',
    toPlay: 'Ходит {n}', dummy: 'болван', partner: 'партнёр', tricks: 'взятки', dealNo: 'Сдача {d} из {n}', us: 'Мы', them: 'Они', passedOut: 'Все спасовали',
    made: '{m} взяток, контракт выполнен.', down: '{m} взяток, без {d}.', toUs: 'нам', toThem: 'им',
    weWin: 'Ваша пара победила {a} : {b}', theyWin: 'Победили {n}, {a} : {b}', brDraw: 'Ничья, {a} : {b}', stopped: 'Матч остановлен: игрок вышел',
    rulesSeka: ['36 карт, по три каждому, все ставят анте. Фишки это очки: на кону ничего нет.', 'Карты одной масти складываются: туз 11, картинки и десятка 10, остальные по номиналу. Рука стоит столько, сколько её лучшая масть.', 'Два туза дают 22. Три одинаковые карты старше любой масти, а три шестёрки старше всего.', 'Семёрка треф это джокер: она заменяет любую карту.', 'Один круг ставок: пас, чек или уравнять, либо повысить. Банк забирает лучшая из оставшихся рук; равные делят его.', 'Анте удваивается каждые четыре раздачи. Побеждает последний, у кого остались фишки.'],
    rulesPoker: ['Техасский холдем. У каждого на старте 1000 фишек. Это очки: на кону ничего нет.', 'По две карты каждому, затем пять на стол в три приёма: три, одна, одна. Ставки перед каждым приёмом и после последнего.', 'В свой ход: пас, чек или уравнять, либо повысить.', 'Соберите лучшие пять карт из своих двух и пяти на столе. Сверху вниз: стрит-флеш, каре, фулл-хаус, флеш, стрит, тройка, две пары, пара, старшая карта.', 'Блайнды удваиваются каждые четыре раздачи. Побеждает последний, у кого остались фишки.'],
    rulesBridge: ['Четыре игрока, партнёры сидят напротив. По 13 карт.', 'Торговля: по очереди заявляйте число взяток сверх шести и козырь (или «без козыря»), каждая заявка выше предыдущей; либо пас, либо контра сопернику. Три паса завершают торг.', 'Последняя заявка становится контрактом. Разыгрывает тот из пары, кто первым назвал эту масть; карты его партнёра открываются, это болван, и разыгрывающий ходит за обоих.', 'Ходите в масть, если она есть. Взятку берёт старшая карта масти хода, если не сыгран козырь.', 'Выполнили контракт: очки вашей паре; не добрали: очки защите. Четыре сдачи, спортивный подсчёт, без зон. Побеждает пара с большей суммой.', 'Свободное место занимает бот.'],
    chess: 'Шахматы', checkers: 'Шашки', backgammon: 'Нарды', titleBoard: 'Настольные игры', leadBoard: 'Двое, одна доска, любое расстояние.', tabCards: 'Карты', tabBoard: 'Доска',
    chessPitch: 'Королевская игра. Поставьте мат.', checkersPitch: 'Русские шашки: бьют назад, дамки летают.', backgammonPitch: 'Короткие нарды. Кто первым снимет шашки, тот победил.',
    bdMove: 'Ваш ход', bdWaits: 'Ходит {n}', inCheck: 'Шах!', mustTake: 'Ваш ход: бить обязательно', goOn: 'Бейте дальше той же шашкой', bgPick: 'Ваш ход: нажмите шашку, затем куда она идёт', bgEnter: 'Сначала введите шашку с бара', noMove: '{n}: выпало {d}, хода нет', noMoveYou: 'Выпало {d}: хода нет, ход переходит',
    resign: 'Сдаться', resignAsk: 'Сдать эту партию?', pipsLbl: 'до конца', offLbl: 'снято', promoTo: 'Превратить в', white: 'белые', black: 'чёрные', bdWin: 'Вы победили', bdLose: 'Побеждает {n}',
    whyMate: 'Мат.', whyStalemate: 'Пат.', whyMaterial: 'Фигур для мата не осталось.', whyFifty: 'Пятьдесят ходов без взятий и ходов пешкой.', whyRepeat: 'Позиция повторилась трижды.', whyBlocked: 'Ходов больше нет.', whyQuiet: 'По пятнадцать ходов дамками без взятий.', whyGammon: 'Марс!', whyBackgammon: 'Кокс!', whyResign: 'Соперник сдался.', whyOff: '', whyLeft: '',
    rulesChess: ['Обычные шахматные правила. Цвет определяет жребий; белые ходят первыми.', 'Нажмите фигуру, затем поле, куда она идёт. Доступные поля отмечены.', 'Есть рокировка, взятие на проходе и превращение. Пешка, дошедшая до последнего ряда, становится фигурой на ваш выбор.', 'Мат приносит победу. Пат, троекратное повторение позиции, пятьдесят ходов без взятий и ходов пешкой или нехватка фигур для мата: ничья.', 'За столом с друзьями на ход даётся 90 секунд. Сдаться можно в любой момент.'],
    rulesCheckers: ['Русские шашки на 64 клетках, по двенадцать шашек. Белые ходят первыми.', 'Шашка ходит на одну клетку вперёд по диагонали. Бьёт прыжком, вперёд и назад.', 'Бить обязательно, и бой продолжается, пока есть что брать. Нажимайте клетку за клеткой.', 'Шашка, дошедшая до последнего ряда, становится дамкой, даже посреди боя. Дамка ходит по диагонали на любое расстояние.', 'Побеждает тот, у чьего соперника не осталось шашек или ходов. Троекратное повторение позиции или по пятнадцать ходов дамками без взятий: ничья.'],
    rulesBackgammon: ['Короткие нарды, по пятнадцать шашек. Ваши идут по кругу в ваш дом, правую нижнюю четверть, а затем снимаются с доски.', 'Кости бросаются сами. Каждая кость это отдельный ход; дубль играется четыре раза.', 'Пункт, где стоят две или больше чужих шашек, закрыт. Одинокую шашку можно побить, и она уходит на бар.', 'Шашку с бара нужно ввести в игру прежде любых других ходов.', 'Если можно сыграть обе кости, нужно сыграть обе. Если только одну, то большую.', 'Когда все шашки дома, снимайте их. Побеждает тот, кто первым снимет все пятнадцать. Без куба удвоения и без ставок.'],
    shop: 'Оформление и пропуск поддержки', shopTitle: 'Оформление', shopLead: 'Оденьте свой стол. Это видят все, с кем вы играете.', slot_back: 'Рубашки карт', slot_felt: 'Сукно', slot_set: 'Наборы для досок', slot_frame: 'Рамки аватара', slot_pack: 'Наборы реакций',
    classic: 'Классика', wear: 'Выбрать', wearing: 'Выбрано', yours: 'Ваше', passTitle: 'Пропуск поддержки', passPerks: 'Всё оформление, ★ у имени, столы ждут вчетверо дольше и носят ваше название.', passBuy: '⭐ {s} в месяц', passOn: 'Вы поддерживаете проект до {d}. Спасибо!', 
    homeBtn: '📲 На главный экран', homeDone: 'Atumaa теперь на главном экране.', homeTgNote: 'Одно нажатие, и значок Atumaa появится на главном экране. Он открывает игру в Telegram, поэтому нужна связь.', ios1: 'Нажмите «Поделиться» в Safari', ios1b: 'Нажмите «Поделиться» в браузере', ios2: 'Выберите «На экран „Домой“»', ios3: 'Нажмите «Добавить». Открывайте Atumaa с нового значка.',
    offBtn: '✈ Играть без интернета', offTitle: 'Игра без интернета', offLead: 'В самолёте или без связи все игры работают против ботов. Подготовьте один раз, пока есть интернет.',
    offGames: 'Игры', offReady: '✓ Сохранено на этом устройстве. Можно играть без связи.', offSaving: 'Сохраняем игры…', offSave: 'Сохранить игры для игры без интернета', offNoSw: 'Этот браузер не умеет хранить игры для работы без интернета. Попробуйте Safari или Chrome.',
    offApp: 'Значок на главном экране', offInstalled: '✓ Вы уже в приложении с главного экрана.', offInstall: 'Добавить Atumaa на главный экран', offOther: 'В меню браузера выберите «Установить приложение» или «Добавить на главный экран». Atumaa будет открываться как приложение, со связью и без неё.',
    offTg: 'Telegram не открывает мини-приложения без связи, поэтому без интернета играют в браузере. Откройте там Atumaa один раз, и всё готово к полёту.', offOpen: 'Открыть Atumaa в браузере',
    offMusic: 'Музыка', offMusicLead: 'Сохранено треков: {k} из {n}.', offMusicGet: 'Сохранить всю музыку ({mb} МБ)', offMusicBusy: 'Сохраняем музыку… {k}/{n}', offMusicDone: '✓ Все {n} треков сохранены.', offMusicDrop: 'Удалить сохранённую музыку', offMusicFail: 'Часть треков сохранить не удалось. Проверьте связь и попробуйте ещё раз.',
    offNow: '✈ Нет связи. Сейчас можно играть с ботами; столы с друзьями вернутся вместе со связью.', offBack: 'К играм',
    tabOrig: 'Авторские ★', titleOrig: 'Atumaa Originals', leadOrig: 'Игры, которых больше нигде нет.', poison: 'Тайная карта', poisonPitch: 'Алмаз или Жало? Раскусите друга.',
    rulesPoison: ['У каждого четыре Алмаза и четыре Жала. Играют шесть раундов, так что две карты остаются в руке.', 'Каждый раунд все одновременно кладут по одной карте рубашкой вверх другому игроку. Можно добавить шёпот: фразу, которую соперник прочтёт перед решением.', 'Не видя пришедшую карту, примите её или верните. Ничего не открывается, пока не решат все.', 'Раскусили соперника — 2 очка: приняли Алмаз или вернули Жало.', 'Обманули — 2 очка: ваш Алмаз вернули или ваше Жало приняли.', 'Раз за партию можно поставить на карту Золотую печать. Она удваивает очки, и соперник видит печать до решения.', 'Побеждает тот, у кого больше очков после шести раундов. Если лидеры наравне, решающий раунд: все, кто наравне, отправляют ещё по конверту. Если и после трёх таких раундов ничья, победа общая.'],
    pzOffer: 'Раунд {r} из {k}. Выберите карту для: {n}.', pzWaitFor: 'Ждём: {n}…', pzDecide: '{n}: карта для вас. Принять или вернуть?', pzDecideSeal: '{n}: карта с Золотой печатью, очки вдвойне. Принять или вернуть?',
    pzAccept: 'Принять', pzReturn: 'Вернуть', pzSeal: 'Золотая печать: вдвойне', pzSealOn: 'Золотая печать стоит', pzSent: 'Ваша карта у игрока {n}.', pzDiamond: 'Алмаз', pzPoison: 'Жало', pzTook: 'принято', pzBack: 'возвращено', pzLast: 'Прошлый раунд', pzFirst: 'Положите карту другу. Он её не увидит.',
    pzWhisper: 'Добавить шёпот', pzSudden: '⚡ Решающий раунд · конверт {k} из 3', pzSuddenToast: '⚡ Ничья наверху! Решающий раунд: {n}.', pzSuddenOffer: '⚡ Решающий раунд. Алмаз или Жало для: {n}? От него зависит всё.', pzSuddenDecide: '⚡ Решающий раунд. Конверт от: {n}. Принять или вернуть?', pzSuddenWatch: '⚡ Решающий раунд: {n}. Вы наблюдаете.',
    pzOutYou: 'Вы перехитрили: {n}', pzOutThey: '{n} вас перехитрил(а)', pzOutWin: 'Вы перехитрили весь стол', pzByEnvelope: 'Решил последний конверт.', pzStats: 'Вы поймали Жал: {a}, обманули соперника раз: {b}. Вас обманули раз: {c}.', pzStatsYou: 'Верно раскусили карт: {a}, поймали Жал: {b}, вас обманули раз: {c}.',
    giftBtn1: '<b>Быстрый вызов</b> Тайная карта другу · 10 секунд', giftTitle1: 'Быстрый вызов', giftLead1: 'Выбери тайную карту, добавь фразу и отправь конверт. Друг примет его или вернёт, не заглядывая внутрь.', giftPick: '1 · Выбери тайную карту', giftNote: '2 · Что ты скажешь?', giftSend: '3 · Отправить конверт', giftSending: 'Запечатываем конверт…', giftFail: 'Конверт не удалось отправить. Проверь связь и попробуй ещё раз.',
    giftShare: '💌 Тайная карта от {n}\n«{m}»\n\n💎 Алмаз или 🐝 Жало?\nДоверяешь {n}?\nОткрой конверт 👇', giftMine: 'Мои вызовы', giftWait: 'ещё не открыт', giftGot: '{n}: {did}, внутри {c}', giftFooled: 'ты перехитрил(а)', giftCaught: 'тебя раскусили',
    giftNick: 'Ваше имя на конверте', giftNickHint: 'Оставьте пустым, и вы будете «{n}».',
    giftFrom: 'Тайный конверт от {n}', giftInside: 'Что в конверте — Алмаз или Жало?', giftOwn: 'Это твой конверт. Отправь его другу; ответ появится здесь.', giftGone: 'Этого конверта больше нет.', giftTaken: '{n} уже открыл(а) этот конверт.',
    giftWinDA: '💎 Алмаз! {n} не обманывает, и ты это знал(а).', giftWinPR: '🐝 Это было Жало! Хитрость {n} не удалась!', giftLoseDR: '💎 Это был настоящий Алмаз… а ты его вернул(а). Очки получает {n}.', giftLosePA: '🐝 Попался! Это было Жало. {n} тебя провёл(а).',
    giftAgain: 'Мой ход: реванш!', giftAgainWon: 'Мой ход!', giftMatch: 'Сыграть 6 раундов', giftAll: 'Все игры', giftLoad: 'Открываем конверт…', giftNew: 'Новый вызов',
    giftAnswered: '{n} ответил(а) на ваш вызов!', giftAnsCaught: 'Вас раскусили.', giftAnsFooled: 'Вы перехитрили.', giftSee: 'Смотреть', vsBehind: 'Отстаёшь на одну. Сравняешь?', vsLevel: 'Счёт равный. Этот конверт решает.', vsRunW: 'Ты выиграл(а) последние {k}. Продолжишь серию?', vsRunL: '{n} выиграл(а) последние {k}. Пора взять реванш?', vsYou: 'Ты', aFriend: 'Друг', giftMore: 'Ещё ↻', giftNickPh: 'Твоё имя на конверте (или «{n}»)', sndAgain: 'Отправить ещё', sndAgainCaught: 'Ещё попытка', sndDRs: '{n} вернул(а) настоящий Алмаз. +2 тебе.', sndDR: '😈 Тебе не поверили!', sndDAs: '{n} принял(а) твой Алмаз.', sndDA: '💎 Тебе доверяют!', sndPRs: '{n} вернул(а) твоё Жало.', sndPR: '🐝 Тебя раскусили!', sndPAs: '{n} принял(а) твоё Жало. +2 тебе.', sndPA: '😈 Получилось!', giftMatchWith: 'Сыграть 6 раундов против {n}', giftTrust: 'Доверяешь {n}?', rvInvitedLater: '{n} увидит приглашение в Atumaa. Можно также отправить ссылку.', rvInvited: 'Приглашение отправлено: {n}. Telegram уже сообщил.', inboxSit: 'Сесть', inboxTable: '{n} зовёт тебя за стол', inboxOpen: 'Открыть', inboxGiftSub: 'Алмаз или Жало? Доверяешь?', inboxGift: '{n} прислал(а) тебе тайную карту!', giftNotYours: 'Этот конверт отправлен другому игроку: {n}.', giftLink: 'Отправить ссылку', giftOwnFor: 'Ждём ответа: {n}. Он появится здесь.', giftSentLater: '{n} увидит конверт, когда откроет Atumaa. Можно также отправить ссылку.', giftSentTo: 'Конверт доставлен: {n}. Telegram уже сообщил.', giftForAny: 'Отправить другому', giftFor: 'Для: {n}', pzLastSd: 'Последние решающие конверты', pzSharedNote: 'Три решающих конверта не выявили победителя.', pzSharedThey: 'Победу делят: {n}', pzSharedYou: 'Вы делите победу: {n}', pzDecWin: 'Победа: {n}', pzDidBack: 'карта возвращена', pzDidTook: 'карта принята', pzDecRow: '{a} → {b}: {c}, {did}.', pzDecisiveN: 'Решающий конверт (решающий раунд, попытка {k})', pzDecisive: 'Решающий конверт', pzRegular: 'Ничья после {k} раундов', pzSdThey: '{n} побеждает в решающем раунде', pzSdYou: 'Вы победили в решающем раунде', pzSuddenMore: '⚡ Снова ничья! Ещё конверт: {n}.',
    rivalsBtn: '⚔ Соперники', rivalsTitle: 'Мои соперники', rivalsLead: 'Ваш счёт с каждым, с кем вы здесь играли. Видите только вы.', rivalsNone: 'Сыграйте с кем-нибудь за столом или отправьте «Быстрый вызов», и счёт появится здесь.', rivalsYou: 'Вы', rivalsRunW: '🔥 побед подряд: {k}', rivalsRunL: 'соперник выиграл последние {k}', rivalsLevel: 'следующая партия решает', rivalsBehind: 'одна победа до ничьей', rivalsGift: 'Быстрый вызов', rivalsAll: 'За всё время: вы {a} : {b} {n}', rivalsDraws: 'ничьих {d}', rivalsLastAt: 'последняя игра {d}',
    rivalsChallenge: '⚡ Быстрый вызов', rivalsPlay: 'Сыграть: {g}', rivalsGuest: 'Счёт хранится для этого браузера. Если очистить его данные или открыть другой браузер, счёт начнётся заново. В Telegram он привязан к вашему аккаунту.',
    revenge: 'Реванш', inviteThis: 'Сыграть в это с другом', challenge: 'Позвать другого соперника', shareResult: 'Поделиться результатом', tallyTwo: 'Вы {a} : {b} {n}', tallyMany: 'Ваших побед за этим столом: {a} из {k}', streak: 'Побед подряд: {k}.', oneBehind: 'Одна победа, и счёт равный.', level: 'Счёт равный. Следующая партия решает.',
    shareWon: '🏆 Я только что выиграл в «{g}» на Atumaa. Сможешь обыграть меня?', shareLost: 'Я только что проиграл в «{g}» на Atumaa. Попробуй сыграть лучше.', sharePlayed: 'Партия в «{g}» на Atumaa. Сыграем?', shareOpen: 'Играть: {g}',
    nowPlaying: '♪ {n}', nextTrack: 'Следующий трек ›', tryBtn: '▶ 1 день', lendOn: '«{i}» открыто до {d}.', history: 'Ваши покупки', histBack: 'возвращено', histGift: 'Подарок столу', histPass: 'Пропуск поддержки', support: 'Что-то не пришло? Напишите боту /paysupport.',
    adLead: 'Или примерьте один стиль на сутки за просмотр рекламы: нажмите ▶ на нём.', adThanks: 'Спасибо! Это ваше на сутки.', adNone: 'Сейчас рекламы нет. Попробуйте позже.',
    shopTg: 'Покупки открываются внутри Telegram, за звёзды Telegram.', shopNote: 'Оформление меняет вид стола и ничего не меняет в играх. Фишки и очки купить нельзя. Возвраты: /paysupport в боте.', shopOff: 'Не удалось связаться с магазином. Проверьте связь.',
    thanks: 'Спасибо! Теперь это ваше.', payFail: 'Не удалось начать оплату. Попробуйте ещё раз.', tableName: 'Название ваших столов', giftBtn: '🎁 Одеть стол для всех', giftTitle: 'Подарок столу', giftLead: 'Это видят все за столом, пока он открыт. ⭐ {s}', giftDone: '{n} дарит столу: {i}', giftYou: 'Вы подарили столу: {i}',
    rulesDurak: ['36 карт, по шесть каждому. Последняя карта колоды показывает козырь.', 'Ходящий кладёт карту. Отбивающийся бьёт её старшей картой той же масти или любым козырем.', 'Остальные могут подкидывать карты тех достоинств, что уже лежат на столе, всего до шести.', 'Отбитые карты уходят в отбой, и отбившийся ходит следующим. Кто не отбился, забирает всё и пропускает ход.', 'Все добирают до шести. Когда колода кончится, последний с картами на руках остаётся в дураках.'],
    rules21: ['Каждому по две карты. Картинки считаются за 10, туз за 11 или 1.', 'В свой ход возьмите ещё карту или скажите «хватит». Больше 21, и раунд для вас окончен.', 'Раунд берёт тот, кто ближе к 21. 21 на двух картах старше любого другого 21. Ничья делится.', 'Партия идёт до пяти раундов. Только очки: ставок нет.'],
    rulesBust: ['36 карт, по шесть каждому, один козырь. Очки написаны в углу каждой карты: от 6 до 10 по номиналу, валет 2, дама 3, король 4, туз 11.', 'Ходящий кладёт одну, две или три карты. Их сумма и есть атака (не больше 21).', 'Отбивающийся отвечает не большим числом карт, чем в атаке, и должен набрать больше, но не выше 21. Как только сумма больше, атака отбита.', 'Пример: атака К + 9 = 13. Десятка и шестёрка дают 16: отбито.', 'Не хватает? Тяните карту из колоды вслепую, сколько хватит смелости. Перебор (больше 21), и вы забираете всё. Или просто заберите карты.', 'Козыри: атаку, в которой есть козырь, можно отбить только с козырем. А если среди ваших карт есть козырь, хватит и равной суммы.', 'Отбитые карты уходят из игры, и отбившийся ходит следующим. Если он забрал, ходит следующий игрок. Руки добираются из колоды до шести. Избавьтесь от карт: проигрывает последний, у кого они остались.'],
  },
};
const GAME_KEY = { durak: 'durak', 21: 'g21', bust: 'bust', seka: 'seka', poker: 'poker', bridge: 'bridge', chess: 'chess', checkers: 'checkers', backgammon: 'backgammon', poison: 'poison' };
const RULES_KEY = { durak: 'rulesDurak', 21: 'rules21', bust: 'rulesBust', seka: 'rulesSeka', poker: 'rulesPoker', bridge: 'rulesBridge', chess: 'rulesChess', checkers: 'rulesCheckers', backgammon: 'rulesBackgammon', poison: 'rulesPoison' };
const isBoard = (g) => E.BOARD.includes(g);
// the lobby's three shelves; Bust stands on two of them
const SHELF = { cards: () => CARD_ORDER, board: () => E.BOARD, orig: () => E.ORIGINALS };
const kindOf = (g) => (isBoard(g) ? 'board' : g === 'poison' ? 'orig' : 'cards');
const ADS_BLOCK = ''; // the block number from the advertising network (Adsgram); while empty, no advertisement is ever offered
// the colours of everything in the shop (cards/shop.js holds the names and prices)
const LOOKS = {
  'back-navy': ['#1d3a7a', '#2a4c9c', '#fbf7ea'], 'back-emerald': ['#0f5c46', '#17775b', '#fbf7ea'], 'back-rose': ['#b0476a', '#c65c80', '#fff1f4'], 'back-gold': ['#111111', '#242016', '#d9b95a'],
  'felt-midnight': ['#2b4480', '#1c2f5a', '#0c1730', '#070f22'], 'felt-burgundy': ['#8a2a3c', '#641c2a', '#3a0e17', '#27080f'], 'felt-ocean': ['#1f7f8c', '#156270', '#093a44', '#06272e'], 'felt-charcoal': ['#4a4f57', '#33373d', '#1b1d21', '#101113'],
  'set-marble': ['#f1f1ec', '#8d98a3', '#4b525a', '#6f7a86', '#2f3a48'], 'set-forest': ['#eeeed2', '#769656', '#3c4a2c', '#a8552f', '#2f5a3c'], 'set-night': ['#cbd5ea', '#3f5c8e', '#1c2a47', '#7d4ea3', '#27407a'],
  'frame-gold': ['#e8c66a', '#7d6220'], 'frame-neon': ['#5ef2ff', '#0c6a78'], 'frame-ruby': ['#e0314b', '#6d1020'],
};
const CARD_ORDER = ['21', 'bust', 'poker', 'seka', 'durak', 'bridge']; // the order of the lobby
E.tune({ nodes: 5000 }); // a phone has more time to think than the table server
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
const RU_RANK = { J: 'В', Q: 'Д', K: 'К', A: 'Т' };
const BOTS = { en: ['Mila', 'Oscar', 'Vera'], ru: ['Мила', 'Оскар', 'Вера'] };
const REACTIONS = ['👍', '😂', '😮', '😡', '🎉', '❤️'];
const COLORS = ['#e8c66a', '#7fc8f8', '#f49ac2', '#b5e48c'];

const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };

/* ---------- counting (GoatCounter: no cookies, no personal data) ---------- */
// What is counted: tables opened, invitations opened and really sent, guests sitting down, games
// started and finished, rematches. Names, cards and chat are never sent.
const trackQ = [], tracked = new Set();
function track(path, once) {
  if (once) { if (tracked.has(path)) return; tracked.add(path); }
  if (trackQ.length < 40) trackQ.push(path);
  const gc = window.goatcounter;
  if (!gc || typeof gc.count !== 'function') return;
  while (trackQ.length) { const p = trackQ.shift(); try { gc.count({ path: 'event/cards/' + p, title: 'cards/' + p, event: true }); } catch (e) { /* counting never interrupts play */ } }
}
setInterval(() => { if (trackQ.length) track(trackQ.pop()); }, 3000);

/* ---------- Telegram ---------- */

const HOME = { tg: '' }; // Telegram's answer about its home-screen icon: '', unknown, missed, added, unsupported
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
          // Telegram can put the mini app's icon on the home screen (since version 8.0); on an iPhone it cannot say whether it is there already
          if (tg.addToHomeScreen && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0')) {
            HOME.tg = 'unknown';
            const got = (st) => { HOME.tg = st || 'unknown'; if (window.atumaaPaint) window.atumaaPaint(); };
            try { tg.checkHomeScreenStatus((st) => got(st)); } catch (e) { /* stays unknown */ }
            try { tg.onEvent('homeScreenAdded', () => { got('added'); track('home/tg-added', true); }); } catch (e) { /* no event */ }
          }
        }
      } catch (e) { tg = null; }
      done();
    };
    sc.onerror = done;
    document.head.appendChild(sc);
    setTimeout(done, 4000);
  });
}
// a touch you can feel: in Telegram its own haptics, elsewhere the phone's vibration where the browser has it
const BUZZ = { light: 12, medium: 22, heavy: 40, success: [18, 60, 28], error: [45, 50, 45], warning: [30, 40, 30] };
const buzz = (kind = 'light') => { try {
  const h = tg && tg.HapticFeedback;
  if (h) return ['success', 'error', 'warning'].includes(kind) ? h.notificationOccurred(kind) : h.impactOccurred(kind);
  if (navigator.vibrate) navigator.vibrate(BUZZ[kind] || 12);
} catch (e) { /* ignore */ } };

// who the player is, as the server will check it
function authString() {
  if (tg) return tg.initData;
  if (!LOCALHOST || !QS.get('as')) return ''; // a made-up player, only on a developer's machine and only when asked for
  let id = store.get('cards.dev');
  if (!id) { id = Math.random().toString(36).slice(2, 10); store.set('cards.dev', id); }
  if (QS.get('as')) id = QS.get('as');
  return 'dev:' + id + ':' + (QS.get('name') || 'Guest ' + id.slice(0, 3));
}

// The same, ready to send. Outside Telegram it is a guest pass: the server hands one out and
// this browser keeps it, so a reload returns to the same seat.
async function getAuth() {
  const a = authString();
  if (a || !SERVER) return a;
  let kept = null;
  try { kept = JSON.parse(store.get('cards.pass') || 'null'); } catch (e) { /* none */ }
  if (kept && kept.exp - Date.now() > 24 * 3600000) return kept.pass;
  try {
    const r = await fetch(SERVER + '/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pass: kept ? kept.pass : '' }) });
    const j = await r.json();
    if (!r.ok || !j.pass) return '';
    store.set('cards.pass', JSON.stringify(j));
    return j.pass;
  } catch (e) { return ''; }
}

// who the player says they are at a trial table (nobody checks it there)
function me() {
  const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (u) return { name: u.first_name || 'Player', photo: typeof u.photo_url === 'string' && u.photo_url.startsWith('https://t.me/') ? u.photo_url : '' };
  return { name: QS.get('name') || S.name || (S.lang === 'ru' ? 'Гость' : 'Guest'), photo: '' };
}

/* ---------- state ---------- */

const S = {
  lang: 'en', game: '21', seats: 2, rules: false, help: false,
  conn: null,       // the table in use: LocalTable or RemoteTable
  T: null,          // its latest snapshot
  note: '',         // a line shown instead of a table: connecting, full, closed
  sel: [],          // cards picked for a Bust attack
  bubbles: {},      // seat -> { text, until }
  view: '', acct: null, gifting: false, tname: '', // the shop is open; what I own and wear; the gift list is open; my tables' name
  pzW: -1, kind: 'cards', pick: -1, promo: null, // the lobby's tab; the piece picked on a board; a pawn waiting for its new rank
  raising: false, bidLevel: 0, // the raise sizes are open; the level picked in the bidding box
  chat: [], unread: false, wantInvite: false, lastEv: 0, wasTurn: false, shown: new Set(),
};
{
  const saved = store.get('cards.lang');
  const guess = (navigator.language || 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en';
  S.lang = saved === 'ru' || saved === 'en' ? saved : guess;
  S.name = (store.get('cards.name') || '').slice(0, 24);
  S.tname = (store.get('cards.tname') || '').slice(0, 28);
  try { S.acct = JSON.parse(store.get('cards.acct') || 'null'); } catch (e) { S.acct = null; }
  if (GAME_KEY[store.get('cards.game')]) S.game = store.get('cards.game');
  S.kind = 'cards';
}
// A link can name where to land: "cards", "board" or a game, and after an underscore the campaign
// it came from ("backgammon_ig1"). What the link says wins over the game played last time.
// Where a player came from: the tag after the underscore in a link (quick_ig01, poison_tg02) or ?c=.
// The first tag a browser arrives with is kept, and the steps that matter are counted under it.
const isNew = !store.get('cards.first'); if (isNew) store.set('cards.first', String(Date.now()));
function campaign(tag, what) { tag = String(tag || '').toLowerCase(); if (!/^[a-z0-9-]{1,24}$/.test(tag)) return; if (!store.get('cards.src')) store.set('cards.src', tag); track('campaign/' + tag + '/' + what, true); }
const camp = (step) => { const c = store.get('cards.src'); if (c) track('campaign/' + c + '/' + step); };
function landOn(word) {
  const m = /^([a-z0-9]+)(?:_([a-z0-9-]{1,24}))?$/.exec(String(word || '').toLowerCase());
  if (!m) return false;
  const g = m[1] === 'blackjack' ? '21' : m[1];
  if (g === 'board') { if (!isBoard(S.game)) S.game = 'chess'; } else if (g === 'cards') { if (kindOf(S.game) !== 'cards') S.game = '21'; } else if (g === 'originals') { S.kind = 'orig'; if (!E.ORIGINALS.includes(S.game)) S.game = 'poison'; } else if (GAME_KEY[g]) S.game = g; else return false;
  if (m[2]) campaign(m[2], g);
  return true;
}
function settle() { if (!SHELF[S.kind] || !SHELF[S.kind]().includes(S.game)) S.kind = kindOf(S.game); if (!E.seatsFor(S.game).includes(S.seats)) S.seats = E.seatsFor(S.game)[0]; }
landOn(QS.get('game') ? QS.get('game') + (QS.get('c') ? '_' + QS.get('c') : '') : QS.get('kind'));
settle();
const t = (key, vars) => {
  let s = TEXT[S.lang][key];
  if (typeof s === 'string' && vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const gameName = (g) => t(GAME_KEY[g]);

/* ---------- the shop: styles for Telegram Stars ---------- */

const lent = (id) => { const a = S.acct; return !!a && !!a.lend && a.lend.item === id && a.lend.until > Date.now(); };
const owns = (id) => { const a = S.acct; return !!a && (a.owned.includes(id) || a.pass > Date.now() || lent(id)); };
const itemName = (id) => (ITEMS[id] ? ITEMS[id][S.lang] : t('classic'));
// what I wear, as far as I still own it
function myLook() {
  const a = S.acct, look = { badge: !!a && a.pass > Date.now() };
  if (a) for (const slot of WORN) if (a.wear[slot] && owns(a.wear[slot])) look[slot] = a.wear[slot];
  return look;
}
// The table is dressed by a gift first, then by its host, then by my own choice.
function paintLook() {
  const mine = myLook(), st = (S.T && S.T.style) || {}, css = document.body.style;
  const felt = LOOKS[st.felt || mine.felt], set = LOOKS[st.set || mine.set], back = LOOKS[st.back || mine.back];
  const put = (names, vals) => names.forEach((n, i) => (vals ? css.setProperty(n, vals[i]) : css.removeProperty(n)));
  // Poison has its own room: purple and burgundy, unless the table's owner has chosen a felt
  const pz = S.T ? S.T.game === 'poison' : S.view === 'quick' || S.view === 'gift';
  document.body.classList.toggle('pz', pz);
  put(['--felt-hi', '--felt', '--felt-deep', '--rail'], pz && !st.felt ? ['#6a2c74', '#431a52', '#1f0b2a', '#160720'] : felt);
  put(['--sq-lt', '--sq-dk', '--bd-frame', '--pt-a', '--pt-b'], set);
  put(['--bk1', '--bk2', '--bk3'], back);
}
async function shopCall(path, body) {
  if (!SERVER) return null;
  const auth = await getAuth();
  if (!auth) return null;
  try {
    const r = await fetch(SERVER + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ auth, lang: S.lang, ...body }) });
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}
function setAcct(a) {
  if (!a || !a.owned) return false;
  const changed = JSON.stringify(a) !== JSON.stringify(S.acct);
  S.acct = a; store.set('cards.acct', JSON.stringify(a));
  quickReactions();
  return changed;
}
const loadAcct = () => shopCall('/shop').then((a) => { if (setAcct(a)) render(); });
// the others at my table should see a change at once
const showLook = () => { if (S.conn && S.conn.send && S.T && !S.T.local && !S.T.trial) S.conn.send({ t: 'look' }); if (S.real) S.real.conn.send({ t: 'look' }); };
// after paying, Telegram tells the server; the page asks until it has heard
async function awaitPurchase() {
  for (let i = 0; i < 8; i++) {
    if (setAcct(await shopCall('/shop'))) break;
    await new Promise((r) => setTimeout(r, 1200));
  }
  showLook(); render();
}
async function buy(what) {
  const r = await shopCall('/shop/buy', what);
  if (!r || !r.link) return toast(t('payFail'));
  const kind = what.pass ? 'pass' : what.table ? 'gift' : 'item';
  track('shop/checkout/' + kind);
  const done = (status) => { if (status !== 'paid') return; track('shop/paid/' + kind); if (!what.table) toast(t('thanks')); awaitPurchase(); };
  if (LOCALHOST && r.link.startsWith('dev:')) { await shopCall('/dev/pay', { payload: r.link.slice(4) }); return done('paid'); }
  if (tg && tg.openInvoice) tg.openInvoice(r.link, done); else toast(t('shopTg'));
}
async function wear(slot, item) {
  if (setAcct(await shopCall('/shop/wear', { slot, item }))) { showLook(); render(); }
}
// An advertisement is shown only to someone who asked for one. The network tells the server
// when it was watched to the end, and the server opens the one chosen style for a day.
async function watchAd(item) {
  if (!ADS_BLOCK || !tg) return;
  try {
    if (!await shopCall('/shop/want', { item })) throw new Error('shop');
    if (!window.Adsgram) await new Promise((ok, no) => { const el = document.createElement('script'); el.src = 'https://sad.adsgram.ai/js/sad.min.js'; el.onload = ok; el.onerror = no; document.head.appendChild(el); });
    await window.Adsgram.init({ blockId: ADS_BLOCK }).show();
    track('ad/watched'); toast(t('adThanks')); awaitPurchase();
  } catch (e) { toast(t('adNone')); }
}
function swatch(id, slot) {
  const c = LOOKS[id];
  if (slot === 'back') return `<i class="card back sw" style="${c ? `--bk1:${c[0]};--bk2:${c[1]};--bk3:${c[2]}` : '--bk1:#8e1f2b;--bk2:#a62a37;--bk3:#fbf7ea'}"></i>`;
  if (slot === 'felt') return `<i class="sw felt" style="background:radial-gradient(120% 90% at 50% 30%, ${c ? c[0] : '#1f7a4f'}, ${c ? c[2] : '#0b3d2a'})"></i>`;
  if (slot === 'set') { const lt = c ? c[0] : '#ead9b0', dk = c ? c[1] : '#8a5a35'; return `<i class="sw set" style="background:conic-gradient(${dk} 25%, ${lt} 0 50%, ${dk} 0 75%, ${lt} 0)"></i>`; }
  if (slot === 'frame') return `<span class="ava sw" style="--c:#7fc8f8;${c ? `box-shadow:0 0 0 3px ${c[0]},0 0 0 5px ${c[1]}` : ''}">A</span>`;
  return `<i class="sw pack">${PACKS[id].slice(0, 3).join('')}</i>`;
}
function shop() {
  const a = S.acct, now = Date.now(), canPay = !!(a && a.canPay), ads = !!(ADS_BLOCK && tg && a && !(a.pass > now) && !(a.lend && a.lend.until > now));
  const tile = (id, slot) => {
    const worn = a && (a.wear[slot] || '') === id, mine = !id || owns(id);
    const btn = slot === 'pack' ? (mine ? `<em class="good">${t('yours')}</em>` : `<button type="button" class="secondary" data-buy="${id}"${canPay ? '' : ' disabled'}>⭐ ${ITEMS[id].stars}</button>`)
      : mine ? `<button type="button" class="${worn ? 'primary' : 'secondary'}" data-wear="${slot}:${id}"${worn || !a ? ' disabled' : ''}>${t(worn ? 'wearing' : 'wear')}</button>`
        : `<button type="button" class="secondary" data-buy="${id}"${canPay ? '' : ' disabled'}>⭐ ${ITEMS[id].stars}</button>${ads ? `<button type="button" class="link try" data-try="${id}">${t('tryBtn')}</button>` : ''}`;
    return `<div class="tile${worn ? ' on' : ''}">${swatch(id, slot)}<b>${itemName(id)}</b>${btn}</div>`;
  };
  const shelves = SLOTS.map((slot) => `<h3>${t('slot_' + slot)}</h3><div class="shelf">${slot === 'pack' ? '' : tile('', slot)}${Object.keys(ITEMS).filter((id) => ITEMS[id].slot === slot).map((id) => tile(id, slot)).join('')}</div>`).join('');
  const date = (ms) => new Date(ms).toLocaleDateString(S.lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long' });
  const pass = a && a.pass > now
    ? `<p class="passon">★ ${t('passOn', { d: date(a.pass) })}</p><input id="tname" type="text" maxlength="28" placeholder="${t('tableName')}" value="${esc(S.tname)}">`
    : `<p class="note">${t('passPerks')}</p><button type="button" class="primary" data-buy="pass"${canPay ? '' : ' disabled'}>${t('passBuy', { s: PASS.stars })}</button>`;
  const day = a && a.lend && a.lend.until > now && !(a.pass > now) ? `<p class="passon">${t('lendOn', { i: itemName(a.lend.item), d: new Date(a.lend.until).toLocaleTimeString(S.lang === 'ru' ? 'ru-RU' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) })}</p>` : '';
  const what = (x) => (ITEMS[x.item] ? `${t('slot_' + ITEMS[x.item].slot)}: ${itemName(x.item)}` : x.item === 'pass' ? t('histPass') : t('histGift'));
  const hist = a && a.history && a.history.length ? `<h3>${t('history')}</h3><ul class="hist">${a.history.map((x) => `<li><span>${date(x.at)}</span><b>${what(x)}</b><em>${x.back ? t('histBack') : '⭐ ' + x.stars}</em></li>`).join('')}</ul>` : '';
  return `<section class="lobby shop">
    <h1>${t('shopTitle')}</h1><p class="lead">${t('shopLead')}</p>
    ${!a ? `<p class="note">${t('shopOff')}</p>` : canPay ? '' : `<p class="note">${t('shopTg')}</p><a class="link" href="${TG_APP}?startapp=cards">${t('openTg')}</a>`}
    <div class="passbox"><h2>★ ${t('passTitle')}</h2>${pass}</div>
    ${day}${ads ? `<p class="note">${t('adLead')}</p>` : ''}
    ${shelves}
    ${hist}
    <p class="note">${t('shopNote')}${canPay ? ' ' + t('support') : ''}</p>
  </section>`;
}
/* ---------- playing with no connection ---------- */
// The pages are kept by the service worker (sw.js); this screen makes that visible, fetches
// whatever is still missing, and saves the music if the player wants it.
const OFF = { ready: null, busy: false, saved: new Set(), music: 0, fail: false, install: null };
const NEED = ['./', 'cards.css', 'cards.js', 'engine.js', 'betting.js', 'bridge.js', 'boards.js', 'shop.js', 'poison.js', 'p2p.js', '../', '../style.css', '../game.js', '../manifest.webmanifest', '../favicon.svg'];
const MUSIC_MB = 51, MUSIC_CACHE = 'atumaa-music';
const trackUrl = (n) => new URL('../music/' + n + '.mp3', location.href).href;
const canKeep = () => 'serviceWorker' in navigator && 'caches' in window && !window.ATUMAA_PORTAL;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// can an icon be offered with one tap right now: 'tg' Telegram's own, 'app' the browser's install prompt
const homeOffer = () => (tg ? (HOME.tg && HOME.tg !== 'added' && HOME.tg !== 'unsupported' && !store.get('cards.homeAsked') ? 'tg' : '') : OFF.install && !standalone() ? 'app' : '');
function addHome(from) {
  if (tg) { track('home/tg-ask/' + from); store.set('cards.homeAsked', '1'); try { tg.addToHomeScreen(); } catch (e) { /* not offered here */ } return render(); }
  const e = OFF.install; OFF.install = null;
  if (e) { track('home/install-ask/' + from); e.prompt(); if (e.userChoice) e.userChoice.then((c) => { if (c && c.outcome === 'accepted') track('home/installed', true); }).catch(() => {}); }
  render();
}
const IOS_SHARE = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/></svg>';
const IOS_PLUS = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
const iosGuide = () => `<ol class="ios"><li><i>${IOS_SHARE}</i><span>${t(/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent) ? 'ios1b' : 'ios1')}</span></li><li><i>${IOS_PLUS}</i><span>${t('ios2')}</span></li><li><i class="app">A</i><span>${t('ios3')}</span></li></ol>`;
const standalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
async function offCheck() {
  if (!canKeep()) { OFF.ready = false; return; }
  try {
    const hits = await Promise.all(NEED.map((u) => caches.match(new URL(u, location.href).href.split('?')[0], { ignoreSearch: true })));
    OFF.ready = hits.every(Boolean);
    const c = await caches.open(MUSIC_CACHE), keys = (await c.keys()).map((r) => r.url);
    OFF.saved = new Set(TRACKS.filter((n) => keys.includes(trackUrl(n))));
  } catch (e) { OFF.ready = false; }
  if (S.view === 'offline' && !S.T) render();
}
// ask for every file once more: the service worker keeps each one as it passes
async function offSave() {
  if (OFF.busy || !canKeep()) return;
  OFF.busy = true; render();
  try { await navigator.serviceWorker.ready; await Promise.all(NEED.map((u) => fetch(new URL(u, location.href).href, { cache: 'reload' }).catch(() => null))); } catch (e) { /* checked below */ }
  OFF.busy = false; track('offline/saved', true);
  await offCheck(); render();
}
async function offMusic() {
  if (OFF.music || !canKeep()) return;
  OFF.fail = false; track('offline/music', true);
  try {
    const c = await caches.open(MUSIC_CACHE);
    for (const n of TRACKS) {
      OFF.music = OFF.saved.size + 1; if (S.view === 'offline') render();
      if (OFF.saved.has(n)) continue;
      try { const r = await fetch(trackUrl(n), { cache: 'reload' }); if (r.status !== 200) throw new Error('status'); await c.put(trackUrl(n), r); OFF.saved.add(n); } catch (e) { OFF.fail = true; }
    }
  } catch (e) { OFF.fail = true; }
  OFF.music = 0; render();
}
async function offDrop() {
  try { const c = await caches.open(MUSIC_CACHE); for (const n of TRACKS) if (n !== TRACKS[0]) await c.delete(trackUrl(n)); } catch (e) { /* nothing kept */ }
  await offCheck(); render();
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); OFF.install = e; if (!S.T || S.T.phase === 'over') render(); });
window.addEventListener('appinstalled', () => { OFF.install = null; toast(t('homeDone')); render(); });
window.atumaaPaint = () => { if (!S.T) render(); };
window.addEventListener('online', () => { if (!S.T) render(); });
window.addEventListener('offline', () => { if (!S.T) render(); });
function offlineScreen() {
  const n = TRACKS.length, k = OFF.saved.size, ios = isIos(), on = navigator.onLine !== false;
  const games = !canKeep() ? `<p class="note">${t('offNoSw')}</p>`
    : OFF.ready ? `<p class="passon">${t('offReady')}</p>`
      : OFF.busy || OFF.ready === null ? `<p class="note">${t('offSaving')}</p>` : `<button type="button" class="primary" data-do="offsave"${on ? '' : ' disabled'}>${t('offSave')}</button>`;
  const app = tg ? `<p class="note">${t('offTg')}</p><button type="button" class="primary" data-do="offopen">${t('offOpen')}</button>${homeOffer() ? `<p class="note">${t('homeTgNote')}</p><button type="button" class="secondary" data-do="addhome" data-from="offline">${t('homeBtn')}</button>` : ''}`
    : standalone() ? `<p class="passon">${t('offInstalled')}</p>`
      : OFF.install ? `<button type="button" class="primary" data-do="addhome" data-from="offline">${t('offInstall')}</button>` : ios ? iosGuide() : `<p class="note">${t('offOther')}</p>`;
  const tunes = !canKeep() ? '' : `<div class="passbox"><h2>♪ ${t('offMusic')}</h2>${OFF.music ? `<p class="note">${t('offMusicBusy', { k: Math.min(OFF.music, n), n })}</p><div class="bar"><i style="width:${Math.round(100 * k / n)}%"></i></div>`
    : k >= n ? `<p class="passon">${t('offMusicDone', { n })}</p><button type="button" class="link" data-do="offdrop">${t('offMusicDrop')}</button>`
      : `<p class="note">${t('offMusicLead', { k, n })}${OFF.fail ? ' ' + t('offMusicFail') : ''}</p><button type="button" class="secondary" data-do="offmusic"${on ? '' : ' disabled'}>${t('offMusicGet', { mb: Math.max(1, Math.round(MUSIC_MB * (n - k) / n)) })}</button>`}</div>`;
  return `<section class="lobby shop off">
    <h1>${t('offTitle')}</h1><p class="lead">${t('offLead')}</p>
    ${tg ? '' : `<div class="passbox"><h2>1 · ${t('offGames')}</h2>${games}</div>`}
    <div class="passbox"><h2>${tg ? '' : '2 · '}${t('offApp')}</h2>${app}</div>
    ${tg ? '' : tunes}
    <button type="button" class="secondary" data-do="offback">${t('offBack')}</button>
  </section>`;
}

// a look bought for everyone at this table
function giftPanel(T) {
  const slots = isBoard(T.game) ? ['set', 'felt'] : ['felt', 'back'];
  const tiles = Object.keys(ITEMS).filter((id) => giftable(id) && slots.includes(ITEMS[id].slot)).map((id) => `<button type="button" class="tile" data-gift="${id}">${swatch(id, ITEMS[id].slot)}<b>${itemName(id)}</b></button>`).join('');
  return `<div class="over gift" data-do="ungift"><div class="panel"><h2>${t('giftTitle')}</h2><p class="note">${t('giftLead', { s: GIFT.stars })}</p><div class="shelf">${tiles}</div><button type="button" class="secondary" data-do="ungift">${t('close')}</button></div></div>`;
}
const canGift = (T) => !!(T && !T.local && !T.trial && S.acct && S.acct.canPay);
function quickReactions() {
  const extra = Object.keys(PACKS).filter(owns).flatMap((id) => PACKS[id]);
  $('chat-quick').innerHTML = [...REACTIONS, ...extra].map((r) => `<button type="button">${r}</button>`).join('');
}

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
      players: this.names.map((n, i) => ({ name: n, bot: i > 0, on: true, look: i ? null : myLook() })), view: E.view(this.st, 0), deadline: 0, again: [] };
  }
  push() {
    this.onSnap(this.snap());
    clearTimeout(this.timer);
    const st = this.st;
    if (st.phase === 'over') return;
    if (st.phase === 'show') this.timer = setTimeout(() => { E.apply(st, -1, { t: 'next' }); this.push(); }, st.wait || 3800);
    else { const b = E.botSeat(st, (i) => i > 0); if (b >= 0) this.timer = setTimeout(() => { E.apply(st, b, E.botMove(st, b, Math.random, this.names[b])); this.push(); }, 750 + Math.random() * 650); }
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
    ws.onopen = () => { this.tries = 0; getAuth().then((auth) => { if (!auth) { this.closed = true; return this.on({ t: 'err', code: 'auth' }); } this.send({ t: 'hello', auth, name: me().name, lang: S.lang }); }); };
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
  if (S.real) { S.conn.leave(); S.conn = S.real.conn; S.real = null; }
  store.set('cards.table', '');
  if (S.conn) S.conn.leave();
  S.conn = null; S.T = null; S.note = ''; S.sel = []; S.pick = -1; S.promo = null; S.chat = []; S.bubbles = {}; S.unread = false; S.lastEv = 0;
  $('chat').hidden = true;
  try { if (tg && tg.disableClosingConfirmation) tg.disableClosingConfirmation(); } catch (e) { /* ignore */ }
  render();
}

// Warming up: while the table waits for friends, the host plays the same game against bots.
// The real table stays connected behind it and takes over the moment the game there begins.
function warmUp() {
  const T = S.T;
  if (!T || T.phase !== 'lobby' || S.real) return;
  track('warmup');
  S.real = { conn: S.conn, T };
  S.sel = []; S.lastEv = 0;
  S.conn = new LocalTable(T.game, E.seatsFor(T.game)[0], (L) => { L.warm = true; S.T = L; render(); });
  render();
}
function endWarm(note) {
  if (!S.real) return;
  S.conn.leave();
  S.conn = S.real.conn; S.T = S.real.T; S.real = null;
  S.sel = []; S.lastEv = 0; S.raising = false;
  if (note) toast(note);
  render();
}
function onReal(m) {
  if (m.t === 'table') {
    const before = S.real.T.players.length;
    S.real.T = m; S.skew = Date.now() - (m.now || Date.now());
    if (m.phase !== 'lobby') { tableSeen(m); return endWarm(t('warmOver')); }
    if (m.players.length > before) toast(t('joined', { n: m.players[m.players.length - 1].name, k: m.players.length, s: m.seats }));
    return render();
  }
  if (m.t === 'chat' || m.t === 'lost' || m.t === 'away') return;
  endWarm(); onTable(m);
}

function practice() {
  store.set('cards.game', S.game);
  track('practice/' + S.game);
  S.conn = new LocalTable(S.game, S.seats, (T) => { S.T = T; render(); });
  render(); // the first picture was drawn before the table was in place
}

// the moments worth counting at a table with friends
function tableSeen(m) {
  const was = S.T && !S.T.local ? S.T.phase : S.real ? S.real.T.phase : null, guest = m.you !== m.host;
  if (!was && guest && m.you >= 0) { track('joined/' + m.game); store.set('cards.wasGuest', '1'); }
  if (guest) return; // a game is counted once, by its host
  if ((was === 'lobby' || was === 'over') && m.phase === 'play') track((was === 'over' ? 'rematch/' : 'started/') + m.game);
  if (was === 'play' && m.phase === 'over') track('finished/' + m.game);
}

// A table opened from My Rivals: the rival is called to it by who they are. If Telegram could not
// tell them, the usual invitation follows so the link can be sent as well.
async function inviteRival(id) {
  const to = S.inviteTo; S.inviteTo = null;
  const r = await api('/rivals/invite', { t: id, to: to.k });
  if (r && r.to) { track(r.told ? 'rivals/invite-told' : 'rivals/invite-kept'); toast(t(r.told ? 'rvInvited' : 'rvInvitedLater', { n: r.to })); if (r.told) return; }
  if (S.T && S.T.id === id && S.T.phase === 'lobby') askInvite();
}
// what a table says, whether it is run by the server or by a friend's phone
function onTable(m) {
  if (m.t === 'table') { tableSeen(m); S.T = m; S.skew = Date.now() - (m.now || Date.now()); S.note = ''; if (S.wantInvite && m.phase === 'lobby') { S.wantInvite = false; if (S.inviteTo) inviteRival(m.id); else askInvite(); } render(); }
  else if (m.t === 'lost') { if (S.T) toast(t('lost')); else { S.note = t('lost'); render(); } }
  else if (m.t === 'away') toast(t('hostAway'));
  else if (m.t === 'err') {
    if (['full', 'gone', 'auth'].includes(m.code)) { store.set('cards.table', ''); if (m.code === 'auth') store.set('cards.pass', ''); S.T = null; S.conn = null; S.note = t(m.code); S.dead = true; render(); }
  } else if (m.t === 'chat') addChat(m.from, m.text);
  else if (m.t === 'invite') shareInvite(m.prepared);
  else if (m.t === 'gift') { S.gifting = false; toast(m.from === (S.T && S.T.you) ? t('giftYou', { i: itemName(m.item) }) : t('giftDone', { n: nameOf(S.T, m.from) || '…', i: itemName(m.item) })); }
}

// a server table this browser sits at, so a reload comes back to it
function keptTable() {
  try { const k = JSON.parse(store.get('cards.table') || 'null'); return k && Date.now() - k.at < 2 * 3600000 ? k.id : null; } catch (e) { return null; }
}

function joinTable(id, game, seats) {
  S.note = t('connecting'); S.dead = false;
  if (!P.isTrialId(id)) store.set('cards.table', JSON.stringify({ id, at: Date.now() }));
  // a table that has been left may still have a message on its way: only the current one is heard
  let conn = null;
  const on = (m) => { if (S.conn === conn) onTable(m); else if (S.real && S.real.conn === conn) onReal(m); };
  if (!P.isTrialId(id)) conn = new RemoteTable(id, on);
  else if (game || P.savedHost() === id) conn = new P.HostTable(id, me(), game, seats, on, RELAY); // my own table, new or picked up again
  else conn = new P.GuestTable(id, me(), on, RELAY);
  S.conn = conn;
  render();
}

async function openTable() {
  store.set('cards.game', S.game);
  S.note = t('connecting'); S.dead = false; render();
  const trial = async () => {
    const relay = await P.pickRelay(RELAY);
    if (relay < 0) { S.note = t('noRelay'); S.dead = true; return render(); }
    S.wantInvite = true;
    return joinTable(P.newTrialId(relay), S.game, S.seats);
  };
  const auth = SERVER && !RELAY ? await getAuth() : '';
  if (!auth) return trial();
  try {
    const r = await fetch(SERVER + '/table', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ auth, name: me().name, game: S.game, seats: S.seats, title: S.tname }) });
    const j = await r.json();
    if (!r.ok || !j.id) throw new Error(j.error || 'failed');
    S.wantInvite = true;
    track('table/' + S.game); if (store.get('cards.wasGuest')) track('guest-became-host', true);
    joinTable(j.id);
  } catch (e) { if (TRIAL) return trial(); S.note = t('failed'); S.dead = true; render(); }
}

/* ---------- the invitation ---------- */

function tableLink() {
  const id = S.T.id, here = location.origin + location.pathname;
  if (tg) return TG_APP + '?startapp=t-' + id;
  if (S.T.trial) return here + '?t=' + id + (RELAY ? '&relay=' + encodeURIComponent(RELAY) : ''); // a trial table also opens in any browser
  return here + '?' + (LOCALHOST && QS.get('server') ? 'server=' + encodeURIComponent(SERVER) + '&' : '') + 't=' + id; // a browser table: the link opens in any browser
}
// inside Telegram the server prepares a card with a button; the answer comes back as 'invite'
function askInvite() { if (tg && tg.shareMessage && !S.T.trial) S.conn.send({ t: 'invite', lang: S.lang }); else shareInvite(null); }
function shareInvite(prepared) {
  if (!S.T) return;
  const text = t('inviteText', { g: gameName(S.T.game), n: me().name }), link = tableLink();
  track('invite/opened');
  try {
    if (prepared && tg && tg.shareMessage) return tg.shareMessage(prepared, (sent) => track(sent ? 'invite/sent' : 'invite/cancelled')); // opening the picker and really sending are different things
    if (tg && tg.openTelegramLink) return tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text));
    if (navigator.share) return void navigator.share({ text, url: link }).then(() => track('invite/sent'), () => track('invite/cancelled'));
  } catch (e) { /* fall through to copying */ }
  copyLink();
}
function copyLink() {
  const link = tableLink();
  track('invite/copied');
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
  return `<${o.tap ? 'button type="button"' : 'div'} class="${cls.join(' ')}"${o.tap ? ` data-card="${c}"` : ''}${o.style ? ` style="${o.style}"` : ''}><b>${rankText(c)}</b><i>${SUIT[c[1]]}</i><u>${SUIT[c[1]]}</u>${o.pv ? `<s class="pv">${E.pts(c)}</s>` : ''}</${o.tap ? 'button' : 'div'}>`;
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
  const look = p.look || {}, fr = LOOKS[look.frame];
  return `<span class="ava${p.on === false ? ' off' : ''}${look.badge ? ' sup' : ''}" style="--c:${COLORS[seat % 4]}${fr ? `;box-shadow:0 0 0 3px ${fr[0]},0 0 0 5px ${fr[1]}` : ''}">${inner}</span>`;
}

// the bar that runs down while someone thinks
function clock(T) {
  if (!T.deadline) return '';
  const left = Math.max(0, T.deadline + (S.skew || 0) - Date.now()), all = T.turnMs || 40000;
  return `<span class="clock"><i style="width:${Math.min(100, (left / all) * 100)}%;animation-duration:${left}ms"></i></span>`;
}

function lobby() {
  const board = S.kind === 'board', orig = S.kind === 'orig', off0 = navigator.onLine === false;
  const art = (g) => (g === 'poison' ? `<span class="fan bd pz">${pzCard('d', { cls: 'sm' })}${pzCard('p', { cls: 'sm' })}</span>` : isBoard(g) ? `<span class="fan bd ${g}">${{ chess: '<i>♞\uFE0E</i>', checkers: '<i class="man w"></i><i class="man b"></i>', backgammon: '<i class="die">⚄</i><i class="die">⚁</i>' }[g]}</span>`
    : `<span class="fan">${{ durak: ['6s', 'Ah'], 21: ['Ad', 'Ks'], bust: ['7c', 'Jd', 'Ah'], seka: ['7c', 'As', 'Ks'], poker: ['Ah', 'Kh'], bridge: ['As', 'Qh', 'Jd'] }[g].map((c) => card(c)).join('')}</span>`);
  const games = SHELF[S.kind]().map((g) => `
    <button type="button" class="game${g === S.game ? ' on' : ''}" data-game="${g}">
      ${art(g)}
      <span class="game-text"><b>${gameName(g)}${g === 'bust' ? ' <em>★</em>' : ''}</b><small>${t(GAME_KEY[g] + 'Pitch')}</small></span>
    </button>`).join('');
  const seats = E.seatsFor(S.game).map((n) => `<button type="button" class="${n === S.seats ? 'on' : ''}" data-seats="${n}">${n}</button>`).join('');
  const offline = navigator.onLine === false, online = (SERVER || TRIAL) && !offline;
  const why = !SERVER ? t('soon') : t('needTg');
  const ask = !tg && !QS.get('name');
  return `<section class="lobby">
    <p class="brand">${t('brand')}</p><h1>${t(board ? 'titleBoard' : orig ? 'titleOrig' : 'title')}</h1><p class="lead">${t(board ? 'leadBoard' : orig ? 'leadOrig' : 'lead')}</p>
    ${offline ? `<p class="offnow">${t('offNow')}</p>` : ''}
    <div class="seg tabs"><button type="button" class="${board || orig ? '' : 'on'}" data-kind="cards">${t('tabCards')}</button><button type="button" class="${board ? 'on' : ''}" data-kind="board">${t('tabBoard')}</button><button type="button" class="${orig ? 'on' : ''}" data-kind="orig">${t('tabOrig')}</button></div>
    ${SERVER && !off0 ? answeredBanner() : ''}
    <div class="games">${games}</div>
    ${S.game === 'poison' && SERVER && !off0 ? `<button type="button" class="giftbtn" data-do="quick"><i>${PZ_ART.d}</i><span>${t('giftBtn1')}</span><i>${PZ_ART.p}</i></button>` : ''}
    <button type="button" class="link" data-do="rules">${S.rules ? t('hide') : t('rules') + ': ' + gameName(S.game)}</button>
    <div class="pills">${SERVER && !offline ? `<button type="button" class="pill" data-do="shop">🎨 ${t('shop')}</button><button type="button" class="pill" data-do="rivals">${t('rivalsBtn')}</button>` : ''}${window.ATUMAA_PORTAL ? '' : `<button type="button" class="pill" data-do="offline">${t('offBtn')}</button>`}${homeOffer() ? `<button type="button" class="pill" data-do="addhome" data-from="lobby">${t('homeBtn')}</button>` : ''}</div>
    ${S.rules ? `<ol class="rules">${t(RULES_KEY[S.game]).map((r) => `<li>${r}</li>`).join('')}</ol>` : ''}
    ${E.seatsFor(S.game).length > 1 ? `<div class="seats"><span>${t('seats')}</span><div class="seg">${seats}</div></div>` : ''}
    ${ask ? `<input id="name" type="text" maxlength="24" placeholder="${t('yourName')}" value="${esc(S.name)}" autocomplete="nickname">` : ''}
    <div class="dock">${offline ? '' : `<button type="button" class="primary" data-do="open"${online ? '' : ' disabled'}>${t('invite')}</button>`}<button type="button" class="${offline ? 'primary' : 'secondary'}" data-do="practice">${t('practice')}</button></div>
    ${TRIAL && !SERVER ? `<p class="note">${t('trialNote')}</p>` : ''}
    ${online || offline ? '' : `<p class="note">${why}</p>${SERVER && !inTg ? `<a class="link" href="${TG_APP}?startapp=cards">${t('openTg')}</a>` : ''}`}
    ${music.on && music.live ? `<p class="note now">${t('nowPlaying', { n: 'Project LA — ' + trackName() })} <button type="button" class="link inline" data-do="skip">${t('nextTrack')}</button></p>` : ''}
    <p class="note">${t('musicBy')} · ${t('stats')}</p>
    <a class="link" href="../?home=1${location.hash}">${t('back')}</a>
  </section>`;
}

// someone who followed an invitation in a browser is asked for a name before sitting down
function joinAsk() {
  return `<section class="lobby center"><h1>${t('title')}</h1><p class="lead">${t('invited')}</p>
    <input id="name" type="text" maxlength="24" placeholder="${t('yourName')}" value="${esc(S.name)}" autocomplete="nickname">
    <button type="button" class="primary" data-do="join">${t('sit')}</button></section>`;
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
    <h1>${T.style && T.style.title ? esc(T.style.title) : gameName(T.game)}</h1><p class="lead">${T.style && T.style.title ? gameName(T.game) + ' · ' : ''}${t('waiting')} · ${T.players.length}/${T.seats} ${t('seated')}</p>
    <ul class="room">${seats}</ul>
    <button type="button" class="primary" data-do="invite">${t('sendInvite')}</button>
    <button type="button" class="secondary" data-do="copy">${t('copy')}</button>
    ${host && T.players.length < T.seats ? `<button type="button" class="secondary" data-do="bot">${t('addBot')}</button>` : ''}
    <button type="button" class="secondary" data-do="warm">${t('warm')}</button>
    ${host && T.players.length >= 2 && E.seatsFor(T.game).includes(T.players.length) ? `<button type="button" class="secondary" data-do="start">${t('start')}</button>` : ''}
    <p class="note">${t('startNote')}${T.trial ? ' ' + t('trialNote') : ''}</p>
    ${canGift(T) ? `<button type="button" class="link" data-do="gift">${t('giftBtn')}</button>` : ''}
    <button type="button" class="link" data-do="leave">${t('leave')}</button>
    ${S.gifting ? giftPanel(T) : ''}
  </section>`;
}

function opponents(T) {
  const v = T.view, n = T.players.length;
  if (EXTRA[v.game]) return EXTRA[v.game].opps(T);
  let html = '';
  for (let k = 1; k < n; k++) {
    const i = (T.you + k) % n, p = v.players[i], turn = v.turn === i;
    let tag = '', cards = '';
    if (v.game === '21') {
      tag = `<em class="score">★ ${p.score}</em>` + (p.out ? `<em>${t('leftTag')}</em>` : p.bust ? `<em class="bad">${t('over21')}</em>` : p.nat ? `<em class="good">${t('natural')}</em>` : p.hand ? `<em>${p.value}</em>` : p.done ? `<em>${t('stood')}</em>` : '');
      cards = p.hand ? p.hand.map((c) => card(c, { cls: 'sm', fresh: 'o' + i + c + v.round })).join('') : back('sm').repeat(p.n);
    } else {
      tag = p.left ? `<em>${t('leftTag')}</em>` : p.out ? `<em class="good">${t('out')}</em>` : i === v.attacker ? '<em class="role">⚔</em>' : i === v.defender ? '<em class="role">🛡</em>' : '';
      cards = p.out ? '' : back('sm').repeat(Math.min(p.n, n > 3 ? 5 : 8)) + `<span class="count">${p.n}</span>`;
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
  if (EXTRA[v.game]) return EXTRA[v.game].centre(T);
  if (v.game === 'durak') {
    const pairs = v.table.map((x, i) => `<div class="pair">${card(x.a, { fresh: 'a' + x.a })}${x.d ? card(x.d, { cls: 'cover', fresh: 'd' + x.d }) : ''}</div>`).join('');
    return `<div class="felt">${stock(v)}<div class="pairs">${pairs}</div></div>`;
  }
  if (v.game === 'bust') {
    const row = (label, total, cards, cls) => `<div class="row ${cls}"><span class="sum"><small>${label}</small><b>${total || '–'}</b></span><span class="cards">${cards}</span></div>`;
    const att = v.attack.map((c) => card(c, { fresh: 'a' + c, pv: true })).join('');
    const def = v.defence.map((x) => card(x.c, { cls: x.h ? 'hit' : '', fresh: 'd' + x.c, pv: true })).join('');
    return `<div class="felt">${stock(v)}<div class="rows">${row(t('attackLbl'), v.asum, att, 'att')}${row(t('defenceLbl'), v.dsum, def, 'def')}</div></div>`;
  }
  const names = v.winners.map((i) => nameOf(T, i));
  const line = v.phase === 'play' ? '' : !names.length ? t('roundNone') : names.length > 1 ? t('roundWins', { n: names.join(', ') }) : v.winners[0] === T.you ? t('roundYou') : t('roundWin', { n: names[0] });
  return `<div class="felt g21"><p class="round">${t('round', { r: v.round, t: v.target })}</p>${line ? `<p class="call">${esc(line)}</p>` : '<div class="deck">' + back() + '</div>'}</div>`;
}

function statusLine(T) {
  const v = T.view, mine = v.turn === T.you, who = esc(nameOf(T, v.turn));
  if (v.phase !== 'play') return '';
  if (EXTRA[v.game]) return EXTRA[v.game].status(T);
  if (v.game === '21') return mine ? t('hitOrStand', { v: v.players[T.you].value }) : t('thinks', { n: who });
  if (v.game === 'durak') {
    if (mine) return T.you === v.defender ? t('yourDefend') : v.table.length ? t('yourAdd') : t('yourAttack');
    return v.turn === v.defender ? t('defends', { n: who }) : v.table.length ? t('adds', { n: who }) : t('attacks', { n: who });
  }
  if (v.stage === 'attack') return mine ? t('bustAttack') : t('attacks', { n: who });
  if (!mine) return t('defends', { n: who });
  const needs = v.attack.some((c) => c[1] === v.trump), has = v.defence.some((x) => x.c[1] === v.trump);
  const canHit = v.legal.some((a) => a.t === 'hit');
  if (!v.legal.some((x) => x.t === 'play')) return t(canHit ? 'bustShort' : 'bustStuck', { a: v.asum, d: v.dsum });
  return t(v.defence.length ? 'bustMore' : 'bustDefend', { a: v.asum, d: v.dsum, k: v.room }) + (needs && !has ? t('bustTrump') : v.asum <= 21 ? t('bustTie') : '');
}

function buttons(T) {
  const v = T.view, can = (k) => v.legal.some((a) => a.t === k);
  const b = (act, label, cls = 'secondary', off = false) => `<button type="button" class="${cls}" data-act="${act}"${off ? ' disabled' : ''}>${label}</button>`;
  if (v.turn !== T.you || v.phase !== 'play') return '';
  if (EXTRA[v.game]) return EXTRA[v.game].buttons(T);
  if (v.game === '21') return b('hit', t('hit'), 'primary') + b('stand', t('stand'));
  if (v.game === 'durak') return (can('take') ? b('take', t('take')) : '') + (can('pass') ? b('pass', t('done'), 'primary') : '');
  if (v.stage === 'attack') return b('attack', t('attackBtn') + (S.sel.length ? ' · ' + E.sum(S.sel) : ''), 'primary', !S.sel.length);
  return (can('hit') ? b('hit', t('hitStock')) : '') + b('take', t('take'));
}

function hand(T) {
  if (EXTRA[T.view.game]) return EXTRA[T.view.game].hand(T);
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
      return card(c, { tap: true, pv: v.game === 'bust', cls: (mine ? (live ? 'live' : 'dim') : '') + (picked ? ' up' : '') + (c[1] === v.trump ? ' tr' : '') });
    }).join('') + '</div>';
  }
  return `<div class="hand rows${rows}">${html}</div>`;
}

/* ---------- poker and seka ---------- */

const bubble = (i, cls = '') => (S.bubbles[i] && S.bubbles[i].until > Date.now() ? `<span class="bubble ${cls}">${esc(S.bubbles[i].text)}</span>` : '');
// what a hand is called: a poker category, or a seka count
const rankName = (v, x) => (x === null || x === undefined ? '' : v.game === 'poker' ? t('pk')[x] : String(Math.floor(x)));

function betOpps(T) {
  const v = T.view, n = T.players.length;
  let html = '';
  for (let k = 1; k < n; k++) {
    const i = (T.you + k) % n, p = v.players[i], turn = v.turn === i, won = !!v.shown && v.shown.winners.includes(i);
    const state = p.left ? t('leftTag') : p.out ? t('noChips') : p.folded ? t('folded') : p.allin ? t('allin') : '';
    const tag = `<em class="score">◎ ${p.chips}</em>` + (i === v.dealer ? '<em class="dealer">D</em>' : '') + (state ? `<em>${state}</em>` : '')
      + (p.hand && v.shown && v.shown.ranks[i] !== undefined ? `<em class="${won ? 'good' : ''}">${rankName(v, v.shown.ranks[i])}</em>` : '');
    const cards = p.out || p.folded ? '' : p.hand ? p.hand.map((c) => card(c, { cls: 'sm', fresh: 'o' + i + c + v.handNo })).join('') : back('sm').repeat(p.n);
    html += `<div class="opp${turn ? ' turn' : ''}${p.out || p.folded ? ' gone' : ''}${won ? ' won' : ''}">${avatar(T, i)}<span class="who">${esc(T.players[i].name)}</span><span class="tags">${tag}</span><span class="mini">${cards}${p.bet ? `<span class="bet">${p.bet}</span>` : ''}</span>${turn ? clock(T) : ''}${bubble(i)}</div>`;
  }
  return `<div class="opps n${n - 1}">${html}</div>`;
}

function betCentre(T) {
  const v = T.view;
  const info = t('handNo', { h: v.handNo }) + ' · ' + (v.game === 'poker' ? t('blinds', { a: v.blinds[0], b: v.blinds[1] }) : t('ante', { a: v.blinds[0] }));
  const board = v.game === 'poker'
    ? `<div class="board">${v.board.map((c) => card(c, { fresh: 'b' + c + v.handNo })).join('')}${'<i class="slot"></i>'.repeat(5 - v.board.length)}</div>`
    : `<p class="joker">${t('jokerIs')} ${card('7c', { cls: 'sm' })}</p>`;
  const call = v.shown ? v.shown.winners.map((i) => nameOf(T, i) + ' +' + v.shown.gain[i]).join(', ') : '';
  return `<div class="felt bet"><p class="round">${info}</p>${board}<p class="pot">${t('pot')} <b>${v.pot}</b></p>${call ? `<p class="call">${esc(call)}</p>` : ''}</div>`;
}

function betStatus(T) {
  const v = T.view, call = v.legal.find((a) => a.t === 'call');
  if (v.turn !== T.you) return t('thinks', { n: esc(nameOf(T, v.turn)) });
  return call ? t('toCall', { a: call.amount }) : t('yourMove');
}

function betButtons(T) {
  const v = T.view, call = v.legal.find((a) => a.t === 'call'), raise = v.legal.find((a) => a.t === 'raise');
  const b = (act, label, cls = 'secondary') => `<button type="button" class="${cls}" data-act="${act}">${label}</button>`;
  if (S.raising && raise) {
    // a few sensible sizes, each named by the bet it raises to
    const fit = (x) => Math.max(raise.min, Math.min(raise.max, Math.round(x / 10) * 10));
    const sizes = [[t('minBtn'), raise.min], ['½', fit(v.toCall + v.pot / 2)], [t('pot'), fit(v.toCall + v.pot)], [t('allin'), raise.max]];
    const seen = new Set();
    return sizes.filter(([, x]) => !seen.has(x) && seen.add(x)).map(([l, x]) => `<button type="button" class="secondary" data-raise="${x}">${l} · ${x}</button>`).join('')
      + `<button type="button" class="secondary" data-do="noraise">×</button>`;
  }
  return b('fold', t('fold')) + (call ? b('call', t('callBtn') + ' ' + call.amount, 'primary') : b('check', t('check'), 'primary'))
    + (raise ? `<button type="button" class="secondary" data-do="raise">${t('raise')}</button>` : '');
}

function betHand(T) {
  const v = T.view, me = v.players[T.you];
  const cards = me.hand && !me.out ? me.hand.map((c) => card(c, { fresh: 'm' + c + v.handNo, cls: me.folded ? 'dim' : '' })).join('') : '';
  const tag = me.out ? t('noChips') : me.folded ? t('folded') : me.allin ? t('allin') : rankName(v, v.mine);
  return `<div class="hand g21">${cards}<span class="mine">◎ ${me.chips}${me.bet ? ` · ${t('betLbl')} ${me.bet}` : ''}${T.you === v.dealer ? ' · D' : ''} <em>${tag}</em></span></div>`;
}

/* ---------- bridge ---------- */

function callText(b) {
  if (b === 'P') return `<span class="pass">${t('pass')}</span>`;
  if (b === 'X') return '<b class="red">×</b>';
  if (b === 'XX') return '<b class="red">××</b>';
  return `<b>${b[0]}${b[1] === 'n' ? t('nt') : `<span class="${'hd'.includes(b[1]) ? 'red' : ''}">${SUIT[b[1]]}</span>`}</b>`;
}
const contractText = (c) => callText(c.level + c.strain) + (c.dbl === 1 ? ' <b class="red">×</b>' : c.dbl === 2 ? ' <b class="red">××</b>' : '');
const brSort = (hand, trump) => sortHand(hand.map((c) => c), trump && trump !== 'n' ? trump : null).reverse();

function brOpps(T) {
  const v = T.view;
  let html = '';
  for (let k = 1; k < 4; k++) {
    const i = (T.you + k) % 4, p = v.players[i], turn = v.phase === 'play' && (v.stage === 'card' ? v.toPlay === i : v.turn === i);
    const tag = (k === 2 ? `<em class="score">${t('partner')}</em>` : '') + (v.stage === 'bid' && i === v.dealer ? '<em class="dealer">D</em>' : '')
      + (v.contract && i === v.contract.by ? '<em class="good">★</em>' : '') + (v.contract && i === v.dummy ? `<em>${t('dummy')}</em>` : '');
    html += `<div class="opp${turn ? ' turn' : ''}">${avatar(T, i)}<span class="who">${esc(T.players[i].name)}</span><span class="tags">${tag}</span><span class="mini">${back('sm').repeat(Math.min(p.n, 5))}<span class="count">${p.n}</span></span>${turn ? clock(T) : ''}${bubble(i)}</div>`;
  }
  return `<div class="opps n3 br">${html}</div>`;
}

function brCentre(T) {
  const v = T.view, my = T.you % 2;
  const score = `<p class="round">${t('dealNo', { d: v.deal, n: v.deals })} · ${t('us')} ${v.score[my]} : ${v.score[1 - my]} ${t('them')}</p>`;
  if (v.phase !== 'play' && v.last) {
    const L = v.last, c = L.contract;
    const line = L.passed ? t('passedOut') : `${contractText(c)} · ${esc(nameOf(T, c.by))}: ` + (L.made >= L.need ? t('made', { m: L.made }) : t('down', { m: L.made, d: L.need - L.made }))
      + ` <span class="${L.side === my ? 'good' : 'bad'}">+${L.pts} ${L.side === my ? t('toUs') : t('toThem')}</span>`;
    return `<div class="felt g21">${score}<p class="call">${line}</p></div>`;
  }
  if (v.stage === 'bid') {
    const cols = [1, 2, 3, 0].map((k) => (T.you + k) % 4);
    const cells = Array(cols.indexOf(v.dealer)).fill('').concat(v.auction.map((a) => callText(a.b)), ['<i class="q">?</i>']);
    let rows = '';
    for (let i = 0; i < cells.length; i += 4) rows += '<tr>' + cells.slice(i, i + 4).map((x) => `<td>${x}</td>`).join('') + '</tr>';
    return `<div class="felt g21">${score}<table class="auction"><tr>${cols.map((i) => `<th>${esc(nameOf(T, i))}</th>`).join('')}</tr>${rows}</table></div>`;
  }
  const c = v.contract, side = c.by % 2;
  const head = `<p class="contract">${contractText(c)} · ${esc(nameOf(T, c.by))} · ${t('tricks')} ${v.tricks[side]}/${c.level + 6}</p>`;
  let dummy = '';
  if (v.dummyHand && v.dummy !== T.you) {
    const mine = v.turn === T.you && v.toPlay === v.dummy, ok = new Set(v.legal.map((a) => a.c));
    const order = ['s', 'h', 'c', 'd'].filter((s) => s !== c.strain);
    if (c.strain !== 'n') order.unshift(c.strain);
    dummy = `<div class="dummy${mine ? ' act' : ''}"><small>${t('dummy')}: ${esc(nameOf(T, v.dummy))}</small>` + order.map((s) => `<div class="suitrow">` + v.dummyHand.filter((x) => x[1] === s).sort((a, b) => '23456789TJQKA'.indexOf(b[0]) - '23456789TJQKA'.indexOf(a[0]))
      .map((x) => card(x, { cls: 'sm' + (mine ? (ok.has(x) ? ' live' : ' dim') : ''), tap: mine })).join('') + '</div>').join('') + '</div>';
  }
  const shown = v.trick.length ? v.trick : v.prev ? v.prev.cards : [];
  const trick = `<div class="trick${v.trick.length ? '' : ' old'}">` + shown.map((x) => card(x.c, { cls: 'p' + ((x.seat - T.you + 4) % 4) + (!v.trick.length && v.prev.won === x.seat ? ' took' : ''), fresh: 't' + x.c + v.deal })).join('') + '</div>';
  return `<div class="felt br">${dummy}<div class="play">${score}${head}${trick}</div></div>`;
}

function brStatus(T) {
  const v = T.view, mine = v.turn === T.you;
  if (v.stage === 'bid') return mine ? t('yourCall') : t('bids', { n: esc(nameOf(T, v.turn)) });
  if (!mine) return t('toPlay', { n: esc(nameOf(T, v.toPlay)) });
  return v.toPlay === v.dummy ? t('dummyCard') : v.trick.length ? t('yourCard') : t('yourLead');
}

// the bidding box: a level, then a strain; pass, double and redouble beside them
function brButtons(T) {
  const v = T.view;
  if (v.stage !== 'bid') return '';
  const can = new Set(v.legal.map((a) => a.b)), levels = [1, 2, 3, 4, 5, 6, 7].filter((l) => ['c', 'd', 'h', 's', 'n'].some((s) => can.has(l + s)));
  if (!levels.includes(S.bidLevel)) S.bidLevel = levels[0] || 0;
  const lv = levels.map((l) => `<button type="button" class="${l === S.bidLevel ? 'on' : ''}" data-level="${l}">${l}</button>`).join('');
  const st = S.bidLevel ? ['c', 'd', 'h', 's', 'n'].map((s) => `<button type="button" data-bid="${S.bidLevel + s}"${can.has(S.bidLevel + s) ? '' : ' disabled'}>${callText(S.bidLevel + s)}</button>`).join('') : '';
  return `<div class="bidbox"><div class="seg lv">${lv}</div><div class="seg">${st}</div><div class="seg"><button type="button" class="wide" data-bid="P">${t('passBtn')}</button>`
    + (can.has('X') ? `<button type="button" class="wide" data-bid="X">${t('dbl')}</button>` : '') + (can.has('XX') ? `<button type="button" class="wide" data-bid="XX">${t('rdbl')}</button>` : '') + '</div></div>';
}

function brHand(T) {
  const v = T.view, mine = v.turn === T.you && v.stage === 'card' && v.toPlay === T.you, ok = new Set(mine ? v.legal.map((a) => a.c) : []);
  const cards = brSort(v.hand, v.contract ? v.contract.strain : null);
  const rows = cards.length > 9 ? 2 : 1, per = Math.ceil(cards.length / rows);
  let html = '';
  for (let r = 0; r < rows; r++) {
    const part = cards.slice(r * per, (r + 1) * per);
    html += `<div class="fanrow" style="--n:${part.length}">` + part.map((c) => card(c, { tap: true, cls: (mine ? (ok.has(c) ? 'live' : 'dim') : '') + (v.contract && c[1] === v.contract.strain ? ' tr' : '') })).join('') + '</div>';
  }
  return `<div class="hand rows${rows}">${html}</div>`;
}


/* ---------- chess, checkers and backgammon ---------- */

const PIECE = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const START_SET = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const bgMine = (v, s, p) => { const x = v.pts[s === 0 ? p - 1 : 24 - p]; return s === 0 ? Math.max(x, 0) : Math.max(-x, 0); };
// what is said beside a player's name
function bdTag(T, i) {
  const v = T.view;
  if (v.game === 'backgammon') return `<em><i class="ck c${i}"></i></em><em>${v.pips[i]} ${t('pipsLbl')}</em>${v.off[i] ? `<em class="good">${v.off[i]} ${t('offLbl')}</em>` : ''}`;
  const white = v.white === i, chip = `<em><i class="ck ${white ? 'c0' : 'c1'}"></i> ${t(white ? 'white' : 'black')}</em>`;
  if (v.game === 'checkers') return chip + `<em>${v.b.filter((p) => p && (p.toLowerCase() === 'w') === white).length}</em>`;
  // chess: the pieces this player has taken
  let taken = '';
  for (const k of ['q', 'r', 'b', 'n', 'p']) {
    const theirs = white ? k : k.toUpperCase(), gone = Math.max(0, START_SET[k] - v.b.filter((p) => p === theirs).length);
    taken += (PIECE[k] + '︎').repeat(gone);
  }
  return chip + `<em class="taken ${white ? 'b' : 'w'}">${taken}</em>`;
}
function bdOpps(T) {
  const v = T.view, i = 1 - T.you, turn = v.turn === i && v.phase === 'play';
  const b = S.bubbles[i] && S.bubbles[i].until > Date.now() ? `<span class="bubble">${esc(S.bubbles[i].text)}</span>` : '';
  return `<div class="opps n1 bd"><div class="opp${turn ? ' turn' : ''}">${avatar(T, i)}<span class="who">${esc(T.players[i].name)}</span><span class="tags">${bdTag(T, i)}</span>${turn ? clock(T) : ''}${b}</div></div>`;
}
function bdCentre(T) {
  const v = T.view, mine = v.turn === T.you && v.phase === 'play';
  if (v.game === 'backgammon') return bgBoard(T, mine);
  const flip = v.white !== T.you;
  const pick = !mine ? -1 : v.game === 'checkers' && v.chain >= 0 ? v.chain : S.pick;
  const from = new Set(v.legal.map((a) => a.from)), to = new Set(v.legal.filter((a) => a.from === pick).map((a) => a.to));
  let html = '';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const r = flip ? row : 7 - row, f = flip ? 7 - col : col, sq = r * 8 + f, p = v.b[sq];
      let cls = (f + r) % 2 ? 'lt' : 'dk', piece = '';
      if (v.last && (v.last.from === sq || v.last.to === sq)) cls += ' last';
      if (sq === pick) cls += ' pick';
      if (to.has(sq)) cls += p ? ' to hit' : ' to';
      if (mine && from.has(sq)) cls += ' can';
      if (v.check === sq) cls += ' check';
      if (p && v.game === 'chess') piece = `<i class="pc ${p === p.toUpperCase() ? 'w' : 'b'}">${PIECE[p.toLowerCase()]}︎</i>`;
      else if (p) piece = `<i class="man ${p.toLowerCase()}${p === p.toUpperCase() ? ' king' : ''}${v.dead.includes(sq) ? ' dead' : ''}"></i>`;
      const mark = (col === 0 ? `<small class="rk">${r + 1}</small>` : '') + (row === 7 ? `<small class="fl">${'abcdefgh'[f]}</small>` : '');
      html += `<button type="button" class="sq ${cls}" data-sq="${sq}">${piece}${mark}</button>`;
    }
  }
  const promo = S.promo && mine ? `<div class="promo"><span>${t('promoTo')}</span>${['q', 'r', 'b', 'n'].map((k) => `<button type="button" data-promo="${k}"><i class="pc ${flip ? 'b' : 'w'}">${PIECE[k]}︎</i></button>`).join('')}</div>` : '';
  return `<div class="felt bd"><div class="grid8 ${v.game}">${html}${promo}</div></div>`;
}
function bgBoard(T, mine) {
  const v = T.view, me = T.you, foe = 1 - me;
  const pick = !mine ? -1 : v.bar[me] ? 25 : S.pick;
  const from = new Set(v.legal.map((a) => a.from)), to = new Set(v.legal.filter((a) => a.from === pick).map((a) => a.to));
  const stack = (n, c) => { let h = ''; for (let k = 0; k < Math.min(n, 5); k++) h += `<i class="ck c${c}">${k === Math.min(n, 5) - 1 && n > 5 ? n : ''}</i>`; return h; };
  const point = (p, top) => {
    const a = bgMine(v, me, p), b = bgMine(v, foe, 25 - p);
    let cls = `pt ${top ? 'top' : 'bot'} ${p % 2 ? 'odd' : 'even'}`;
    if (p === pick) cls += ' pick';
    if (to.has(p)) cls += ' to';
    if (mine && from.has(p)) cls += ' can';
    if (v.last && v.last.seat === me ? v.last.to === p : v.last && 25 - v.last.to === p && v.last.to > 0) cls += ' last';
    return `<button type="button" class="${cls}" data-pt="${p}">${stack(a, me)}${stack(b, foe)}</button>`;
  };
  const row = (ps, top) => ps.map((p) => point(p, top)).join('');
  const half = (ps, top) => `<div class="half">${row(ps, top)}</div>`;
  const bar = (top) => (top ? `<div class="bar">${stack(v.bar[foe], foe)}</div>` : `<button type="button" class="bar${pick === 25 ? ' pick' : ''}" data-pt="25">${stack(v.bar[me], me)}</button>`);
  const tray = (top) => (top ? `<div class="tray"><i class="ck c${foe} flat"></i><b>${v.off[foe]}</b></div>` : `<button type="button" class="tray${to.has(0) ? ' to' : ''}" data-pt="0"><i class="ck c${me} flat"></i><b>${v.off[me]}</b></button>`);
  // the dice of whoever is moving: the ones already played are dimmed
  const left = v.dice.slice(), all = v.rolled[0] === v.rolled[1] ? Array(4).fill(v.rolled[0]) : v.rolled;
  const dice = v.phase !== 'play' ? '' : all.map((d) => { const k = left.indexOf(d); if (k >= 0) left.splice(k, 1); return `<i class="die${k >= 0 ? '' : ' used'} c${v.turn}">${DIE[d]}</i>`; }).join('');
  return `<div class="felt bd"><div class="bg">
    <div class="bgrow">${half([13, 14, 15, 16, 17, 18], true)}${bar(true)}${half([19, 20, 21, 22, 23, 24], true)}${tray(true)}</div>
    <div class="dice">${dice}</div>
    <div class="bgrow">${half([12, 11, 10, 9, 8, 7], false)}${bar(false)}${half([6, 5, 4, 3, 2, 1], false)}${tray(false)}</div>
  </div></div>`;
}
function bdStatus(T) {
  const v = T.view, mine = v.turn === T.you;
  if (!mine) return t('bdWaits', { n: esc(nameOf(T, v.turn)) });
  if (v.game === 'backgammon') return t(v.bar[T.you] ? 'bgEnter' : 'bgPick');
  if (v.game === 'chess') return v.check >= 0 ? t('inCheck') + ' ' + t('bdMove') : t('bdMove');
  if (v.chain >= 0) return t('goOn');
  // a man's capture is a jump of two rows; a king's passes over a piece
  const takes = v.legal.some((a) => { const d = (a.to - a.from) / Math.abs((a.to >> 3) - (a.from >> 3)); for (let x = a.from + d; x !== a.to; x += d) if (v.b[x]) return true; return false; });
  return t(takes ? 'mustTake' : 'bdMove');
}
function bdHand(T) {
  const v = T.view;
  return `<div class="hand bd"><span class="tags">${bdTag(T, T.you)}</span>${v.phase === 'play' ? `<button type="button" class="link" data-do="resign">${t('resign')}</button>` : ''}</div>`;
}
function tapSquare(T, sq) {
  const v = T.view, pick = v.game === 'checkers' && v.chain >= 0 ? v.chain : S.pick;
  const go = v.legal.filter((a) => a.from === pick && a.to === sq);
  if (go.length > 1) { S.promo = { from: pick, to: sq }; return render(); }
  S.promo = null;
  if (go.length) { S.pick = -1; buzz('light'); return S.conn.act(go[0]); }
  S.pick = v.legal.some((a) => a.from === sq) && sq !== pick ? sq : -1;
  render();
}
function tapPoint(T, p) {
  const v = T.view, pick = v.bar[T.you] ? 25 : S.pick;
  const go = v.legal.filter((a) => a.from === pick && a.to === p).sort((a, b) => a.die - b.die);
  if (go.length) { S.pick = -1; buzz('light'); return S.conn.act(go.find((a) => a.die === pick) || go[0]); }
  S.pick = v.legal.some((a) => a.from === p) && p !== pick ? p : -1;
  render();
}
const BD = { opps: bdOpps, centre: bdCentre, status: bdStatus, buttons: () => '', hand: bdHand };

// the games drawn by the functions above, rather than by the ones written for Durak, Bust and 21
const BET = { opps: betOpps, centre: betCentre, status: betStatus, buttons: betButtons, hand: betHand };
/* ---------- Poison ---------- */
// drawn here, not emoji: the Diamond, the Poison, the Golden Seal
const PZ_ART = {
  d: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 9h20l9 11-19 21L5 20z" fill="#bfeeff"/><path d="M14 9l-9 11h38L34 9z" fill="#7fd6ff"/><path d="M5 20l19 21 0-21z" fill="#4fb8ee"/><path d="M24 20v21l19-21z" fill="#2a8fd0"/><path d="M14 9l5 11 5-11 5 11 5-11" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" opacity=".9"/><path d="M19 20l5 21 5-21" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/></svg>',
  p: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="18" cy="14.500" rx="8" ry="5.500" fill="#dff3ff" opacity=".92" transform="rotate(-25 18 14.500)"/><ellipse cx="30" cy="13.500" rx="8" ry="5.500" fill="#dff3ff" opacity=".92" transform="rotate(25 30 13.500)"/><ellipse cx="23" cy="27" rx="13" ry="9.500" fill="#ffc93c"/><path d="M18 18.800v16.400M24 17.700v18.600M30 19.200v15.600" stroke="#2b1836" stroke-width="3.200"/><circle cx="13" cy="25" r="1.700" fill="#2b1836"/><path d="M35.500 24.300L46 27l-10.500 2.700z" fill="#f4f1e6"/></svg>',
  seal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.400 2.300 3.300-.5 1 3.200 3 1.500-1 3.200 1 3.200-3 1.500-1 3.200-3.300-.5L12 21.400l-2.400-2.300-3.300.5-1-3.200-3-1.500 1-3.200-1-3.200 3-1.500 1-3.200 3.300.5z" fill="#e8c66a" stroke="#8a6a1f" stroke-width=".8"/><path d="M12 6.500l1.500 3.200 3.500.4-2.600 2.400.7 3.500-3.100-1.800-3.100 1.800.7-3.500L7 10.100l3.500-.4z" fill="#8a6a1f"/></svg>',
};
const pzSeal = () => `<u>${PZ_ART.seal}</u>`;
const pzCard = (c, o = {}) => `<span class="pzc ${c ? 'f-' + c : 'back'}${o.seal ? ' seal' : ''}${o.cls ? ' ' + o.cls : ''}">${c ? PZ_ART[c] : '<b>?</b>'}${o.seal ? pzSeal() : ''}</span>`;
const whisper = (w) => (w >= 0 && WHISPERS[S.lang][w] ? WHISPERS[S.lang][w] : '');
const names = (T, seats) => seats.map((i) => esc(nameOf(T, i))).join(', ');
function pzOpps(T) {
  const v = T.view, n = T.players.length;
  let html = '';
  for (let k = 1; k < n; k++) {
    const i = (T.you + k) % n, p = v.players[i], turn = v.phase === 'play' && v.wait.includes(i);
    const tag = `<em class="score">★ ${p.score}</em><em>🂠 ${p.n}</em>${p.seal ? `<em class="hasseal">${PZ_ART.seal}</em>` : ''}${p.out ? `<em>${t('leftTag')}</em>` : ''}`;
    html += `<div class="opp${turn ? ' turn' : ''}${p.out ? ' gone' : ''}">${avatar(T, i)}<span class="who">${esc(T.players[i].name)}</span><span class="tags">${tag}</span>${turn && v.turn === i ? clock(T) : ''}${bubble(i)}</div>`;
  }
  return `<div class="opps n${n - 1}">${html}</div>`;
}
const pzRows = (T) => { const n = (i) => esc(nameOf(T, i)); return (T.view.last || []).map((x) => `<li class="${x.win === T.you ? 'won' : x.from === T.you || x.to === T.you ? 'lost' : ''}">${pzCard(x.c, { seal: x.seal, cls: 'sm' })}<span>${n(x.from)} → ${n(x.to)}: ${t(x.took ? 'pzTook' : 'pzBack')}${whisper(x.w) ? ` <q>${esc(whisper(x.w))}</q>` : ''}</span>${x.pts ? `<b>+${x.pts} ${n(x.win)}</b>` : T.view.sudden || (T.view.result && T.view.result.sudden) ? `<b>✔ ${n(x.win)}</b>` : ''}</li>`).join(''); };
function pzCentre(T) {
  const v = T.view, n = (i) => esc(nameOf(T, i));
  const rows = pzRows(T);
  const now = v.phase !== 'play' ? '' : v.incoming && v.mine ? `<div class="pzin">${pzCard('', { seal: v.incoming.seal, cls: 'big' })}${whisper(v.incoming.w) ? `<p class="pznote say">“${esc(whisper(v.incoming.w))}”</p>` : ''}</div>`
    : v.sent && v.to >= 0 ? `<p class="note">${pzCard(v.sent.c, { seal: v.sent.seal, cls: 'sm' })} ${t('pzSent', { n: n(v.to) })}${whisper(v.sent.w) ? ` <q>${esc(whisper(v.sent.w))}</q>` : ''}</p>` : '';
  return `<div class="centre pz">${v.sudden && v.phase === 'play' ? `<p class="sudden">${t('pzSudden', { k: v.sudden.n })}</p>` : ''}${now}${rows ? `<p class="note">${t(v.sudden && v.sudden.n > 1 ? 'pzLastSd' : 'pzLast')}</p><ul class="pzlast">${rows}</ul>` : v.phase === 'play' && !now ? `<p class="note">${t('pzFirst')}</p>` : ''}</div>`;
}
function pzStatus(T) {
  const v = T.view, o = { r: v.round, k: v.rounds }, n = (i) => esc(nameOf(T, i));
  if (v.sudden) {
    if (v.mine) return v.stage === 'offer' ? t('pzSuddenOffer', { n: n(v.to) }) : t('pzSuddenDecide', { n: n(v.from) });
    return v.sudden.seats.includes(T.you) ? t('pzWaitFor', { n: names(T, v.wait) }) : t('pzSuddenWatch', { n: names(T, v.sudden.seats) });
  }
  if (!v.mine) return t('pzWaitFor', { n: names(T, v.wait) });
  if (v.stage === 'offer') return t('pzOffer', { ...o, n: n(v.to) });
  return t(v.incoming && v.incoming.seal ? 'pzDecideSeal' : 'pzDecide', { n: n(v.from) });
}
function pzButtons(T) {
  const v = T.view;
  if (!v.mine) return '';
  if (v.stage === 'decide') return `<button type="button" class="primary" data-act="accept">${t('pzAccept')}</button><button type="button" class="secondary" data-act="return">${t('pzReturn')}</button>`;
  return !v.sudden && v.players[T.you].seal ? `<button type="button" class="${S.pzSeal ? 'primary' : 'secondary'} sealbtn" data-do="pzseal">${PZ_ART.seal} ${t(S.pzSeal ? 'pzSealOn' : 'pzSeal')}</button>` : '';
}
function pzHand(T) {
  const v = T.view, me = v.players[T.you], can = v.phase === 'play' && v.mine && v.stage === 'offer';
  const pile = (c) => `<button type="button" class="pzpile" data-pz="${c}"${can && (v.sudden || me[c] > 0) ? '' : ' disabled'}>${pzCard(c, { seal: can && S.pzSeal && !v.sudden })}<b>${t(c === 'd' ? 'pzDiamond' : 'pzPoison')}${v.sudden ? '' : ' × ' + me[c]}</b></button>`;
  const wh = can ? `<div class="whrow" aria-label="${t('pzWhisper')}"><span>${t('pzWhisper')}</span>${WHISPERS[S.lang].map((m, i) => `<button type="button" class="chip${S.pzW === i ? ' on' : ''}" data-wh="${i}">${esc(m)}</button>`).join('')}</div>` : '';
  return `${wh}<div class="hand pz">${pile('d')}${pile('p')}<span class="mine">★ ${me.score}</span></div>`;
}
const PZ = { opps: pzOpps, centre: pzCentre, status: pzStatus, buttons: pzButtons, hand: pzHand };
// the result of a Poison match: the score, and what actually happened
function pzOver(T) {
  const v = T.view, r = v.result, two = T.players.length === 2, me = v.stats ? v.stats[T.you] : null, n = (i) => esc(nameOf(T, i));
  const won = r.winner === T.you, foe = two ? 1 - T.you : r.winner;
  const score = two ? `${r.scores[T.you]} — ${r.scores[1 - T.you]}` : r.scores.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).map(([x, i]) => `${n(i)} ${x}`).join(' · ');
  const stats = !me ? '' : two ? t('pzStats', { a: me.caught, b: me.bluffs, c: me.fooled }) : t('pzStatsYou', { a: me.reads, b: me.caught, c: me.fooled });
  const big = `<p class="pzscore${two ? '' : ' many'}">${score}</p>`;
  if (!r.sudden) return { line: won ? (two ? t('pzOutYou', { n: n(foe) }) : t('pzOutWin')) : t('pzOutThey', { n: n(foe) }), big, sub: stats };
  // Sudden death: who won, the score the six rounds ended on, and the envelope that settled it, spelt out
  const what = (c) => t(c === 'd' ? 'pzDiamond' : 'pzPoison'), real = (i) => esc(T.players[i].name); // by name here, so the sentence reads the same for everyone
  const rows = (v.last || []).map((x) => `<li class="${x.win === T.you ? 'won' : x.from === T.you || x.to === T.you ? 'lost' : ''}">${pzCard(x.c, { cls: 'sm' })}<span>${t('pzDecRow', { a: real(x.from), b: real(x.to), c: what(x.c), did: t(x.took ? 'pzDidTook' : 'pzDidBack') })}${whisper(x.w) ? ` <q>${esc(whisper(x.w))}</q>` : ''}</span><b>✔ ${t('pzDecWin', { n: real(x.win) })}</b></li>`).join('');
  const sd = `<p class="pzreg">${t('pzRegular', { k: v.rounds })}</p>${big}<p class="pzreg dec">⚡ ${r.sudden > 1 ? t('pzDecisiveN', { k: r.sudden }) : t('pzDecisive')}</p><ul class="pzlast decisive">${rows}</ul>`;
  if (r.shared) { const inIt = r.tie.includes(T.you), others = r.tie.filter((i) => i !== T.you); return { line: inIt ? t('pzSharedYou', { n: names(T, others) }) : t('pzSharedThey', { n: names(T, r.tie) }), big: sd, sub: [t('pzSharedNote'), stats].filter(Boolean).join(' ') }; }
  return { line: won ? t('pzSdYou') : t('pzSdThey', { n: n(r.winner) }), big: sd, sub: stats };
}

/* ---------- the sounds of Poison ---------- */
// Made here, with no files. Each moment has its own few notes, and the game has a signature: the
// Diamond is a rising fourth-and-fifth on a bright string, the Poison the same shape falling into
// a low tritone. A win plays the Diamond's phrase in full, a loss the Poison's.
//   d  a Diamond shown        p  a Poison shown         win / lose  the end of a match
//   send  my card leaves      arrive  a card for me     seal  the Golden Seal goes on
//   tick  a whisper chosen    beat  sudden death        open  an envelope arrives or is sent
let actx = null;
const MOTIF = {
  d: { w: 'triangle', g: 0.16, len: 0.42, n: [[523, 0], [659, 0.11], [784, 0.22], [1047, 0.36]] },
  p: { w: 'triangle', g: 0.16, len: 0.46, n: [[392, 0], [370, 0.12], [311, 0.24], [147, 0.42]] },
  win: { w: 'triangle', g: 0.17, len: 0.5, n: [[523, 0], [698, 0.12], [784, 0.24], [1047, 0.38], [1319, 0.52], [1568, 0.7], [1047, 0.7]] },
  lose: { w: 'triangle', g: 0.16, len: 0.55, n: [[523, 0], [392, 0.14], [370, 0.28], [262, 0.44], [185, 0.62], [131, 0.62]] },
  send: { w: 'sine', g: 0.1, len: 0.16, n: [[440, 0], [660, 0.07], [990, 0.14]] },
  arrive: { w: 'sine', g: 0.13, len: 0.22, n: [[294, 0], [220, 0.13]] },
  seal: { w: 'sine', g: 0.09, len: 0.5, n: [[1568, 0], [2093, 0.06], [2637, 0.12]] },
  tick: { w: 'sine', g: 0.07, len: 0.07, n: [[880, 0]] },
  open: { w: 'triangle', g: 0.12, len: 0.3, n: [[392, 0], [523, 0.1], [740, 0.2]] },
  beat: { w: 'sine', g: 0.25, len: 0.18, n: [[82, 0], [82, 0.22]] },
};
function pluck(kind) {
  const m = MOTIF[kind];
  if (!music.on || !m) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime + 0.02;
    for (const [f, at] of m.n) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = m.w; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(m.g, t0 + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + m.len);
      o.connect(g); g.connect(actx.destination); o.start(t0 + at); o.stop(t0 + at + m.len + 0.08);
    }
  } catch (e) { /* no sound is fine */ }
}

/* ---------- Quick Poison: one card, one decision, and the invitation is the first move ---------- */
const Q = { c: 'd', note: 0, busy: false, mine: null, inbox: [], to: null, gift: null, id: '', re: '', fresh: false };
const api = (path, body) => shopCall(path, { name: me().name, ...body });
const shown = (n) => (!n || /^(Гость|Guest)$/.test(n) ? t('aFriend') : n);
// outside Telegram the link goes through a small page of its own, so a messenger shows the Secret Card's picture for it
const giftLink = (id) => (tg ? TG_APP + '?startapp=g-' + id : LOCALHOST ? location.origin + location.pathname + '?' + (QS.get('server') ? 'server=' + encodeURIComponent(SERVER) + '&' : '') + 'g=' + id : 'https://atumaa.com/c/' + (S.lang === 'ru' ? 'ru/' : '') + '?g=' + id);
// a name for the envelope: a browser guest is asked once, and offered one if they would rather not say
const NICKS = { en: ['Silver Fox', 'Night Owl', 'Lucky Seven', 'Quiet Storm', 'Red Queen', 'Wild Card', 'Green Tea', 'Blue Moon'], ru: ['Серебряный Лис', 'Ночная Сова', 'Счастливая Семёрка', 'Тихий Шторм', 'Красная Дама', 'Джокер', 'Зелёный Чай', 'Синяя Луна'] };
const needNick = () => !tg && !QS.get('name');
function nick() { if (!S.nick) S.nick = NICKS[S.lang][Math.floor(Math.random() * NICKS[S.lang].length)]; return S.nick; }
// envelopes whose answer I have already looked at
const seenGifts = () => { try { return JSON.parse(store.get('cards.gseen') || '[]'); } catch (e) { return []; } };
const markSeen = (ids) => { const a = seenGifts(); let ch = false; for (const id of ids) if (!a.includes(id)) { a.push(id); ch = true; } if (ch) store.set('cards.gseen', JSON.stringify(a.slice(-60))); };
const unseen = () => { const a = seenGifts(); return (Q.mine || []).filter((g) => g.mine && g.done && !a.includes(g.id)); };
// Ask the server how my envelopes are doing. Runs while the screen is open, when the app comes
// back to the front, and now and then in the lobby, so nobody has to go looking for an answer.
async function giftsRefresh() {
  // only for someone the server already knows: nobody is signed in just to be asked
  if (!SERVER || navigator.onLine === false || !(tg || authString() || store.get('cards.pass'))) return;
  const r = await api('/poison/mine');
  if (!r || !r.gifts) return;
  const was = JSON.stringify([Q.mine, Q.inbox]), had = Q.inbox.length, open0 = (Q.mine || []).filter((g) => g.mine && !g.done).map((g) => g.id);
  Q.mine = r.gifts; Q.inbox = r.inbox || [];
  if (Q.inbox.length > had && !S.T) { pluck('open'); buzz('medium'); }
  // an envelope of mine has just been answered: say so wherever I am
  const ans = Q.mine.find((g) => g.mine && g.done && open0.includes(g.id));
  if (ans && !(S.view === 'gift' && Q.id === ans.id)) { const k = sndKey(ans); toast(t(k) + ' ' + t(k + 's', { n: shown(ans.by) })); pluck((ans.c === 'd') === ans.took ? 'lose' : 'win'); buzz((ans.c === 'd') === ans.took ? 'warning' : 'success'); }
  if (S.view === 'gift' && Q.gift && Q.gift.mine && !Q.gift.done) { const g = r.gifts.find((x) => x.id === Q.id); if (g && g.done) { Q.gift = g; Q.fresh = true; } }
  if (was !== JSON.stringify([Q.mine, Q.inbox]) && !S.T && !S.askJoin && !S.note && ['', 'quick', 'gift'].includes(S.view || '')) render();
}
let giftTick = 0;
setInterval(() => { if (document.hidden) return; giftTick++; if (S.T) { if (giftTick % 5 === 0) giftsRefresh(); return; } const waitingFor = (Q.mine || []).some((g) => g.mine && !g.done && Date.now() - g.at < 2 * 3600000); if (S.view === 'quick' || (S.view === 'gift' && Q.gift && Q.gift.mine && !Q.gift.done) || (waitingFor && giftTick % 2 === 0) || giftTick % 10 === 0) giftsRefresh(); }, 6000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) giftsRefresh(); });
window.addEventListener('focus', () => giftsRefresh());
function quickOpen(re, to) { Q.re = re || ''; Q.to = to && to.k ? to : null; S.view = 'quick'; $('main').scrollTop = 0; render(); giftsRefresh(); }
async function quickSend() {
  if (Q.busy) return;
  if (needNick() && !S.name) { S.name = nick(); store.set('cards.name', S.name); }
  Q.busy = true; render();
  const to = Q.to, r = await api('/poison/send', { card: Q.c, note: Q.note, re: Q.re, ...(to ? { to: to.k } : {}) });
  Q.busy = false;
  if (!r || !r.id) { toast(t('giftFail')); return render(); }
  store.set('cards.gsent', '1');
  track(Q.re ? 'gift/return-created' : 'gift/created'); camp('created');
  pluck('send'); buzz('light');
  Q.re = ''; Q.to = null;
  // sent to one rival: it is already theirs, and Telegram tells them if it can. Otherwise the share window.
  if (to && r.to) { track(r.told ? 'gift/direct-told' : 'gift/direct-kept'); toast(t(r.told ? 'giftSentTo' : 'giftSentLater', { n: r.to })); giftsRefresh(); return void giftOpen(r.id); }
  giftOut(r.id, Q.note, r.prepared);
  giftsRefresh(); render();
}
// Hand a challenge to the phone's share window. What is counted, each on its own: the window was
// opened, the share was confirmed or cancelled, the link was copied. Only a confirmed share is a send.
function giftOut(id, note, prepared) {
  const link = giftLink(id), text = t('giftShare', { n: me().name, m: NOTES[S.lang][note] });
  try {
    if (prepared && tg && tg.shareMessage) { track('gift/share-open'); tg.shareMessage(prepared, (ok) => { track(ok ? 'gift/share-confirmed' : 'gift/share-cancelled'); if (ok) camp('shared'); }); }
    else if (tg && tg.openTelegramLink) { track('gift/share-open'); tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text)); }
    else if (navigator.share) { track('gift/share-open'); navigator.share({ text, url: link }).then(() => { track('gift/share-confirmed'); camp('shared'); }, () => track('gift/share-cancelled')); }
    else (navigator.clipboard ? navigator.clipboard.writeText(text + ' ' + link) : Promise.reject()).then(() => { toast(t('copied')); track('gift/copied'); }, () => { window.prompt(t('copy'), link); track('gift/copied'); });
  } catch (e) { window.prompt(t('copy'), link); track('gift/copied'); }
}
// the envelope: closed with a wax seal that beats, or opened with the card coming out
function envelope(o) {
  const ini = esc((o.from || '?').trim().slice(0, 1).toUpperCase() || '?');
  return `<div class="env ${o.open ? 'open' : 'closed'}${o.anim ? ' anim' : ''}${o.small ? ' small' : ''}"><div class="env-card">${o.card ? pzCard(o.card) : ''}</div><div class="env-body"></div><div class="env-flap"></div><div class="env-seal"><b>${ini}</b></div></div>`;
}
const sndKey = (g) => (g.c === 'p' ? (g.took ? 'sndPA' : 'sndPR') : g.took ? 'sndDA' : 'sndDR');
// my score with the person on the other side of an envelope, when we have met before
function vsBlock(g, other) {
  const v = g.vs; if (!v || v.w + v.l < 1) return '';
  const n = esc(shown(other)), line = v.run <= -2 ? t('vsRunL', { n, k: -v.run }) : v.run >= 2 ? t('vsRunW', { k: v.run }) : v.w === v.l ? t('vsLevel') : v.l - v.w === 1 ? t('vsBehind') : '';
  return `<div class="vsbox"><div><b>${n}</b><strong>${v.l}</strong></div><i>⚔</i><div><b>${t('vsYou')}</b><strong>${v.w}</strong></div></div>${line ? `<p class="vsline">${line}</p>` : ''}`;
}
function quickScreen() {
  const pick = (c) => `<button type="button" class="pzpile${Q.c === c ? ' on' : ''}" data-qc="${c}">${pzCard(c)}<b>${t(c === 'd' ? 'pzDiamond' : 'pzPoison')}</b></button>`;
  // seven lines at a time; "More" turns to the next seven
  const page = Q.page || 0, notes = NOTES[S.lang].map((m, i) => (Math.floor(i / 7) === page ? `<button type="button" class="chip${Q.note === i ? ' on' : ''}" data-qn="${i}">${esc(m)}</button>` : '')).join('') + `<button type="button" class="chip more" data-do="qmore">${t('giftMore')}</button>`;
  const what = (g) => t(g.c === 'd' ? 'pzDiamond' : 'pzPoison'), seen = seenGifts();
  const list = (Q.mine || []).filter((g) => g.mine);
  const mine = list.map((g) => `<li class="${g.done ? 'done' : ''}${g.done && !seen.includes(g.id) ? ' fresh' : ''}" data-do="qsee" data-id="${g.id}">${pzCard(g.c, { cls: 'sm' })}<span>${g.done ? t('giftGot', { n: esc(shown(g.by)), did: t(g.took ? 'pzTook' : 'pzBack'), c: what(g) }) : '«' + esc(NOTES[S.lang][g.note] || '') + '»'}</span><em>${!g.done ? t('giftWait') : (g.c === 'd') === g.took ? t('giftCaught') : '+2 · ' + t('giftFooled')}</em></li>`).join('');
  return `<section class="lobby shop quick">
    <h1>${t('giftTitle1')}</h1><p class="lead">${t('giftLead1')}</p>
    ${answeredBanner()}
    ${Q.to ? `<p class="forwho"><b>${t('giftFor', { n: esc(Q.to.name) })}</b><button type="button" class="link" data-do="qfree">${t('giftForAny')}</button></p>` : ''}
    <h3>${t('giftPick')}</h3><div class="pzpick">${pick('d')}${pick('p')}</div>
    <h3>${t('giftNote')}</h3><div class="chips notes">${notes}</div>
    ${needNick() ? `<input id="name" class="nick" type="text" maxlength="24" placeholder="${esc(t('giftNickPh', { n: nick() }))}" value="${esc(S.name)}" autocomplete="nickname" aria-label="${esc(t('giftNick'))}">` : ''}
    <div class="dock q"><button type="button" class="primary" data-do="qsend"${Q.busy ? ' disabled' : ''}>${t(Q.busy ? 'giftSending' : 'giftSend')}</button></div>
    ${mine ? `<h3>${t('giftMine')}</h3><ul class="hist gifts">${mine}</ul>` : ''}
    <button type="button" class="link" data-do="offback">${t('offBack')}</button>
  </section>`;
}
async function giftOpen(id) {
  Q.id = id; Q.gift = null; Q.fresh = false; S.view = 'gift'; render();
  const g = await api('/poison/see', { id });
  Q.gift = g && g.id ? g : { gone: true };
  if (g && g.id && !g.mine && !g.done && !seenGifts().includes('o:' + id)) { markSeen(['o:' + id]); track('gift/opened'); if (isNew) track('gift/opened-new'); }
  if (g && g.id && g.mine) { store.set('cards.gsent', '1'); if (g.done) markSeen([id]); }
  render();
}
async function giftAnswer(take) {
  if (Q.busy) return;
  Q.busy = true; render();
  const g = await api('/poison/answer', { id: Q.id, take });
  Q.busy = false;
  if (g && g.id) { Q.gift = g; Q.inbox = Q.inbox.filter((m) => m.id !== g.id); if (g.byMe) { Q.fresh = true; track(g.re ? 'gift/return-answered' : 'gift/answered'); if (isNew) track('gift/answered-new'); camp('answered'); } } else toast(t('giftFail'));
  render();
}
function giftScreen() {
  const g = Q.gift, tail = (extra = '') => `${extra}<button type="button" class="link" data-do="offback">${t('giftAll')}</button>`;
  if (!g) return `<section class="lobby center gift"><p class="lead">${t('giftLoad')}</p><div class="spin"></div></section>`;
  if (g.gone) return `<section class="lobby center gift"><p class="lead">${t('giftGone')}</p>${tail()}</section>`;
  const n = esc(shown(g.from)), note = `<p class="pznote">“${esc(NOTES[S.lang][g.note] || '')}”</p>`, by = esc(shown(g.by));
  if (!g.done) {
    if (g.mine) return `<section class="lobby center gift">${envelope({ from: g.from, small: true })}${pzCard(g.c, { cls: 'sm' })}${note}<p class="lead">${g.forName ? t('giftOwnFor', { n: esc(g.forName) }) : t('giftOwn')}</p>${tail(`<button type="button" class="primary" data-do="qlink">${t('giftLink')}</button><button type="button" class="secondary" data-do="quick">${t('giftNew')}</button>`)}</section>`;
    if (g.forName && !g.forMe) return `<section class="lobby center gift">${envelope({ from: g.from, small: true })}<p class="lead">${t('giftNotYours', { n: esc(g.forName) })}</p>${tail(`<button type="button" class="primary" data-do="quick">${t('giftNew')}</button>`)}</section>`;
    return `<section class="lobby center gift"><p class="brandline"><i>${PZ_ART.d}</i> ATUMAA · ${t('poison').toUpperCase()} <i>${PZ_ART.p}</i></p><h1>${t('giftFrom', { n })}</h1>${vsBlock(g, g.from)}${envelope({ from: g.from })}${note}<p class="lead">${t('giftInside')} <b>${t('giftTrust', { n })}</b></p>
      <div class="dock in"><button type="button" class="primary" data-do="qtake"${Q.busy ? ' disabled' : ''}>${t('pzAccept')}</button><button type="button" class="secondary" data-do="qreturn"${Q.busy ? ' disabled' : ''}>${t('pzReturn')}</button></div></section>`;
  }
  // an answered envelope: it opens once, with its sound, for whoever is looking at the answer for the first time
  const anim = Q.fresh; if (anim) { Q.fresh = false; setTimeout(() => { pluck(g.c); const read = (g.c === 'd') === g.took; buzz(g.byMe === read ? 'success' : 'error'); }, 620); }
  const read = (g.c === 'd') === g.took, env = envelope({ from: g.from, open: true, anim, card: g.c }), late = anim ? ' late' : '';
  if (g.byMe) return `<section class="lobby center gift ${read ? 'won' : 'lost'}">${env}<div class="reveal${late}"><h1>${t(read ? (g.c === 'd' ? 'giftWinDA' : 'giftWinPR') : g.c === 'd' ? 'giftLoseDR' : 'giftLosePA', { n })}</h1>${note}${vsBlock(g, g.from)}${tail(`<button type="button" class="primary" data-do="qback">${t(read ? 'giftAgainWon' : 'giftAgain')}</button><button type="button" class="secondary" data-do="qmatch">${g.k ? t('giftMatchWith', { n }) : t('giftMatch')}</button>`)}</div></section>`;
  if (g.mine) return `<section class="lobby center gift ${read ? 'lost' : 'won'}">${env}<div class="reveal${late}"><h1 class="snd">${t(sndKey(g))}</h1><p class="lead">${t(sndKey(g) + 's', { n: by })}</p>${note}${vsBlock(g, g.by)}${tail(`<button type="button" class="primary" data-do="qagain">${t(read ? 'sndAgainCaught' : 'sndAgain')}</button><button type="button" class="secondary" data-do="qmatch">${g.k ? t('giftMatchWith', { n: by }) : t('giftMatch')}</button>`)}</div></section>`;
  return `<section class="lobby center gift">${env}<p class="lead">${t('giftTaken', { n: by })}</p>${tail(`<button type="button" class="primary" data-do="quick">${t('giftNew')}</button>`)}</section>`;
}
// the lobby's notice that someone has answered
function answeredBanner() {
  const g = unseen()[0];
  const ans = g ? `<button type="button" class="answered" data-do="qsee" data-id="${g.id}"><i></i><span><b>${t(sndKey(g))}</b> ${t(sndKey(g) + 's', { n: esc(shown(g.by)) })}</span><em>${t('giftSee')} ›</em></button>` : '';
  // and what others are waiting for me to do: a sealed card, a seat at their table
  const inv = Q.inbox.slice(0, 3).map((m) => m.kind === 'g'
    ? `<button type="button" class="answered inv" data-do="qsee" data-id="${m.id}"><i></i><span><b>${t('inboxGift', { n: esc(shown(m.from)) })}</b> ${t('inboxGiftSub')}</span><em>${t('inboxOpen')} ›</em></button>`
    : `<button type="button" class="answered inv" data-do="inbt" data-id="${m.id}"><i></i><span><b>${t('inboxTable', { n: esc(shown(m.from)) })}</b> ${GAME_KEY[m.game] ? gameName(m.game) : ''}</span><em>${t('inboxSit')} ›</em></button>`).join('');
  return ans + inv;
}

/* ---------- My Rivals ---------- */
const RV = { list: null, vs: null };
const loadRivals = () => api('/rivals').then((r) => { if (r && r.rivals) { RV.list = r.rivals; if (S.view === 'rivals') render(); } });
// my record against the other person at this table: the server finds them by who they are, not by their name
const loadVs = (T) => api('/rivals', { t: T.id }).then((r) => { if (r && S.T && S.T.id === T.id) { RV.vs = { id: T.id, rec: r.vs || null }; if (S.T.phase === 'over') render(); } });
const rivalSum = (x) => Object.values(x.g).reduce((a, k) => [a[0] + k[0], a[1] + k[1], a[2] + k[2]], [0, 0, 0]);
function rivalsScreen() {
  const list = RV.list;
  const row = (x) => {
    const [w, l, d] = rivalSum(x);
    const games = Object.keys(x.g).map((g) => `<li><span>${g === 'gift' ? t('rivalsGift') : GAME_KEY[g] ? gameName(g) : esc(g)}</span><b>${x.g[g][0]} : ${x.g[g][1]}${x.g[g][2] ? ' · ' + t('rivalsDraws', { d: x.g[g][2] }) : ''}</b></li>`).join('');
    const status = x.run > 1 ? t('rivalsRunW', { k: x.run }) : x.run < -1 ? t('rivalsRunL', { k: -x.run }) : w === l && w ? t('rivalsLevel') : l - w === 1 ? t('rivalsBehind') : '';
    const best = Object.keys(x.g).filter((g) => g !== 'gift' && GAME_KEY[g]).sort((a, b) => (x.g[b][0] + x.g[b][1] + x.g[b][2]) - (x.g[a][0] + x.g[a][1] + x.g[a][2]))[0] || 'poison';
    const when = x.at ? t('rivalsLastAt', { d: new Date(x.at).toLocaleDateString(S.lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' }) }) : '';
    return `<div class="rival"><div class="vs"><b>${t('rivalsYou')}</b><strong class="${w > l ? 'up' : w < l ? 'down' : ''}">${w} : ${l}</strong><b>${esc(x.name)}</b></div><p class="note">${[status, d ? t('rivalsDraws', { d }) : '', when].filter(Boolean).join(' · ')}</p><ul>${games}</ul>
      <div class="acts"><button type="button" class="primary" data-do="rvquick" data-k="${x.k || ''}" data-n="${esc(x.name)}">${t('rivalsChallenge')}</button><button type="button" class="secondary" data-do="rvplay" data-g="${best}" data-k="${x.k || ''}" data-n="${esc(x.name)}">${t('rivalsPlay', { g: gameName(best) })}</button></div></div>`;
  };
  return `<section class="lobby shop rivals">
    <h1>${t('rivalsTitle')}</h1><p class="lead">${t('rivalsLead')}</p>
    ${!list ? '<div class="spin"></div>' : list.length ? list.map(row).join('') : `<p class="note">${t('rivalsNone')}</p>`}
    ${tg ? '' : `<p class="note small">${t('rivalsGuest')}</p>`}
    <button type="button" class="secondary" data-do="offback">${t('offBack')}</button>
  </section>`;
}

const EXTRA = { poker: BET, seka: BET, bridge: { opps: brOpps, centre: brCentre, status: brStatus, buttons: brButtons, hand: brHand }, chess: BD, checkers: BD, backgammon: BD, poison: PZ };

function overPanel(T) {
  const v = T.view, r = v.result, n = (i) => esc(nameOf(T, i));
  let line;
  const solo = ['21', 'poker', 'seka', 'poison'].includes(v.game), my = T.you % 2;
  let sub = '', big = '';
  if (isBoard(v.game)) { line = r.winner === null ? t('draw') : r.winner === T.you ? (r.left ? t('lastYou') : t('bdWin')) : r.left ? t('lastOne', { n: n(r.winner) }) : t('bdLose', { n: n(r.winner) }); sub = r.why === 'resign' && r.winner !== T.you ? '' : t('why' + r.why[0].toUpperCase() + r.why.slice(1)) || ''; }
  else if (v.game === 'bridge') line = r.left ? t('stopped') : r.team === null ? t('brDraw', { a: r.score[0], b: r.score[1] }) : r.team === my ? t('weWin', { a: r.score[my], b: r.score[1 - my] }) : t('theyWin', { n: n(1 - my) + ' & ' + n(3 - my), a: r.score[1 - my], b: r.score[my] });
  else if (v.game === 'poison' && !r.left && (r.winner !== null || r.shared)) ({ line, big, sub } = pzOver(T));
  else if (solo && r.winner === null) line = t('draw');
  else if (solo) line = r.winner === T.you ? (r.left ? t('lastYou') : t('youWin')) : r.left ? t('lastOne', { n: n(r.winner) }) : t('wins', { n: n(r.winner) });
  else if (r.left) line = r.winner === T.you ? t('lastYou') : t('lastOne', { n: n(r.winner) });
  else if (r.loser === null) line = t('draw');
  else if (v.game === 'durak') line = r.loser === T.you ? t('youDurak') : t('isDurak', { n: n(r.loser) });
  else line = r.loser === T.you ? t('youLeft') : t('isLeft', { n: n(r.loser) });
  const good = isBoard(v.game) ? r.winner === T.you : v.game === 'bridge' ? r.team === my : solo ? r.winner === T.you || !!(r.shared && r.tie.includes(T.you)) : r.left ? r.winner === T.you : r.loser !== T.you;
  const voted = T.again.includes(T.you), here = T.players.filter((p) => p.on !== false && !p.gone).length;
  // the score between the people at this table, and what the next game would mean
  const k = S.tally && S.tally.id === tallyId(T) ? S.tally : null, humans = !T.local;
  let score = '';
  if (k && k.games > 1) {
    score = T.players.length === 2 ? t('tallyTwo', { a: k.won, b: k.lost, n: n(1 - T.you) }) : t('tallyMany', { a: k.won, k: k.games });
    if (k.run > 1) score += ' · ' + t('streak', { k: k.run });
    else if (T.players.length === 2 && k.lost - k.won === 1) score += ' · ' + t('oneBehind');
    else if (T.players.length === 2 && k.lost === k.won) score += ' · ' + t('level');
  }
  const lostIt = outcome(T) < 0;
  // the Rivalry Book's line for a table of two people
  const foe = humans && T.players.length === 2 && RV.vs && RV.vs.id === T.id ? RV.vs.rec : null, fs = foe ? rivalSum(foe) : null;
  const allTime = fs && fs[0] + fs[1] > 1 && (!k || fs[0] !== k.won || fs[1] !== k.lost) ? `<p class="note">${t('rivalsAll', { a: fs[0], b: fs[1], n: n(1 - T.you) })}</p>` : '';
  return `<div class="over"><div class="panel"><p class="big">${v.game === 'poison' && !r.left ? `<i class="pzbig">${PZ_ART[good ? 'd' : 'p']}</i>` : good ? '🏆' : isBoard(v.game) ? (r.winner === null ? '🤝' : '♟\uFE0E') : '🃏'}</p><h2>${line}</h2>${big}${sub ? `<p class="note">${sub}</p>` : ''}${score ? `<p class="score">${score}</p>` : ''}${allTime}
    ${voted ? `<p class="note">${t('againWait', { a: T.again.length, b: here })}</p>` : `<button type="button" class="primary" data-do="again">${humans && lostIt ? t('revenge') : t('again')}</button>`}
    ${T.warm ? '' : SERVER || TRIAL ? `<button type="button" class="secondary" data-do="challenge">${t(humans ? 'challenge' : 'inviteThis')}</button>` : ''}
    <div class="row2"><button type="button" class="link" data-do="share" data-won="${good ? 1 : lostIt ? 0 : 2}">${t('shareResult')}</button><button type="button" class="link" data-do="home">${t('toLobby')}</button></div>
    ${homeOffer() && !T.warm ? `<button type="button" class="pill" data-do="addhome" data-from="over">${t('homeBtn')}</button>` : ''}</div></div>`;
}
// a finished game from my side: 1 won, -1 lost, 0 neither
function outcome(T) {
  const v = T.view, r = v.result, my = T.you % 2;
  if (v.game === 'bridge' && !r.left) return r.team === null ? 0 : r.team === my ? 1 : -1;
  if (isBoard(v.game) || ['21', 'poker', 'seka', 'poison'].includes(v.game) || r.left) return r.winner === T.you ? 1 : r.winner === null || r.winner === undefined ? 0 : -1;
  return r.loser === null ? 0 : r.loser === T.you ? -1 : 1;
}
// how I have done at this table so far (kept only while the table is open)
const tallyId = (T) => (T.local ? 'local:' + T.game : T.id);
function noteResult(T) {
  const v = T.view, r = v.result, key = tallyId(T) + ':' + v.seq;
  if (S.overKey === key || !r) return;
  S.overKey = key;
  if (!T.local && !T.trial && SERVER && T.players.length === 2) setTimeout(() => loadVs(T), 1500); // the server has written this game into the book by then
  if (T.game === 'poison' && !T.view.result.left) { const o = outcome(T), share = T.view.result.shared && T.view.result.tie.includes(T.you); pluck(o > 0 || share ? 'win' : 'lose'); buzz(o > 0 || share ? 'success' : 'error'); if (!T.local) track('poison/match-done'); }
  if (!S.tally || S.tally.id !== tallyId(T)) S.tally = { id: tallyId(T), games: 0, won: 0, lost: 0, run: 0 };
  const k = S.tally, res = outcome(T);
  k.games++;
  if (res > 0) { k.won++; k.run++; } else { k.run = 0; if (res < 0) k.lost++; }
}
// The end of a game is the moment to bring someone new in: a link that opens this very game.
function shareResult(won) {
  const g = S.T.game, name = gameName(g), text = t(won === 1 ? 'shareWon' : won === 0 ? 'shareLost' : 'sharePlayed', { g: name });
  const link = tg ? TG_APP + '?startapp=' + (g === '21' ? 'blackjack' : g) + '_share' : location.origin + location.pathname + '?game=' + g + '&c=share';
  track('share/result/' + g);
  try {
    if (tg && tg.openTelegramLink) return tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text));
    if (navigator.share) return void navigator.share({ text, url: link }).catch(() => {});
  } catch (e) { /* fall through to copying */ }
  (navigator.clipboard ? navigator.clipboard.writeText(text + ' ' + link) : Promise.reject()).then(() => toast(t('copied')), () => window.prompt(t('copy'), link));
}
// leave this table and open a fresh one for the same game, with the invitation ready
function challenge() {
  const g = S.T.game, n = S.T.local ? E.seatsFor(g)[0] : S.T.seats;
  track('challenge/' + g);
  leaveTable();
  S.game = g; S.seats = E.seatsFor(g).includes(n) ? n : E.seatsFor(g)[0]; settle();
  openTable();
}

// the rules of the game being played, a tap away for someone new to it
function helpPanel(T) {
  return `<div class="over help" data-do="help"><div class="panel"><h2>${t('rules')}: ${gameName(T.game)}</h2><ol class="rules">${t(RULES_KEY[T.game]).map((r) => `<li>${r}</li>`).join('')}</ol><button type="button" class="primary" data-do="help">${t('close')}</button></div></div>`;
}

function table(T) {
  const v = T.view, mine = v.turn === T.you && v.phase === 'play';
  const b = S.bubbles[T.you] && S.bubbles[T.you].until > Date.now() ? `<span class="bubble me">${esc(S.bubbles[T.you].text)}</span>` : '';
  const warm = T.warm && S.real ? `<button type="button" class="warm" data-do="unwarm">${t('warmBar', { k: S.real.T.players.length, s: S.real.T.seats })} <u>${t('warmBack')}</u></button>` : '';
  return `<section class="table${mine ? ' mine' : ''}${isBoard(v.game) ? ' bdt' : ''}">
    ${warm}${opponents(T)}${centre(T)}
    <div class="me">${b}<p class="status">${statusLine(T)}</p>${mine ? clock(T) : ''}<div class="btns">${buttons(T)}</div>${hand(T)}</div>
    ${T.phase === 'over' ? overPanel(T) : S.help ? helpPanel(T) : S.gifting ? giftPanel(T) : ''}
  </section>`;
}

// what just happened, said once
function announce(T) {
  const v = T.view, ev = v && v.ev;
  // Poison: a card has just been put in front of me
  if (v && v.game === 'poison' && v.phase === 'play') { const k = T.id + ':' + v.round + ':' + (v.sudden ? v.sudden.n : 0) + ':' + v.stage; if (S.pzAt !== k) { S.pzAt = k; if (v.stage === 'decide' && v.incoming && v.mine) { pluck('arrive'); buzz('medium'); } } }
  if (!ev || ev.seq === S.lastEv) return;
  S.lastEv = ev.seq;
  const me = ev.seat === T.you, n = nameOf(T, ev.seat);
  if (ev.t === 'sudden') { toast(t(ev.n > 1 ? 'pzSuddenMore' : 'pzSuddenToast', { n: ev.seats.map((i) => nameOf(T, i)).join(', ') })); pluck('beat'); buzz('warning'); }
  else if (ev.t === 'reveal' && v.game === 'poison' && v.phase === 'play') {
    // how the round went for me: stung by Poison, or a point my way, or nothing
    const mine = (v.last || []).filter((x) => x.from === T.you || x.to === T.you);
    if (mine.some((x) => x.to === T.you && x.c === 'p' && x.took)) { pluck('p'); buzz('error'); }
    else if (mine.some((x) => x.win === T.you)) { pluck('d'); buzz('success'); }
    else if (mine.length) buzz('light');
  }
  else if (ev.t === 'take') toast(me ? t('takesYou') : t('takes', { n }));
  else if (ev.t === 'beaten') toast(t('beaten'));
  else if (ev.t === 'bust') toast(me ? t('bustsYou') : t('busts', { n }));
  else if (ev.t === 'fold' && !me) toast(t('folds', { n }));
  else if (ev.t === 'raise' && !me) toast(ev.allin ? t('goesAllin', { n }) : t('raises', { n, a: ev.to }));
  else if (ev.t === 'nomove') toast(t(me ? 'noMoveYou' : 'noMove', { n, d: ev.dice.join('–') }));
  else if (ev.t === 'move' && ev.check && !me) toast(t('inCheck'));
  if (ev.t === 'bust' || ev.t === 'take' || (ev.t === 'move' && (ev.hit || ev.check))) buzz('medium');
}

function render() {
  const T = S.T;
  S.next = new Set();
  if (T && T.view && T.phase === 'over') noteResult(T);
  document.documentElement.lang = S.lang;
  $('btn-lang').textContent = S.lang === 'en' ? 'RU' : 'EN';
  $('bar-title').textContent = T ? gameName(T.game) : S.view === 'shop' ? t('shopTitle') : S.view === 'offline' ? t('offTitle') : S.view === 'rivals' ? t('rivalsTitle') : S.view === 'quick' || S.view === 'gift' ? t('giftTitle1') : t(S.kind === 'board' ? 'titleBoard' : S.kind === 'orig' ? 'titleOrig' : 'title');
  $('btn-back').hidden = !S.conn && !S.note && !S.view;
  $('chat-gift').hidden = !canGift(T); $('chat-gift').textContent = t('giftBtn');
  if (!T) S.gifting = false;
  paintLook();
  $('btn-chat').hidden = !(T && !T.local);
  $('btn-rules').hidden = !(T && T.view); $('btn-rules').textContent = t('rules');
  if (!(T && T.view)) S.help = false;
  $('chat-dot').hidden = !S.unread;
  $('chat-title').textContent = t('chat');
  $('chat-input').placeholder = t('say');
  $('main').innerHTML = S.askJoin ? joinAsk() : S.note ? notice() : !T && S.view === 'shop' ? shop() : !T && S.view === 'offline' ? offlineScreen() : !T && S.view === 'rivals' ? rivalsScreen() : !T && S.view === 'quick' ? quickScreen() : !T && S.view === 'gift' ? giftScreen() : !T ? lobby() : T.phase === 'lobby' ? room(T) : table(T);
  S.shown = S.next;
  if (T && T.view) {
    announce(T);
    if (T.phase !== 'over') S.overKey = '';
    const mine = T.view.turn === T.you && T.view.phase === 'play';
    if (mine && !S.wasTurn) buzz('light');
    S.wasTurn = mine;
    if (!mine) { S.raising = false; S.pick = -1; S.promo = null; }
    try { if (tg && tg.enableClosingConfirmation && !T.local) T.phase === 'play' ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation(); } catch (e) { /* ignore */ }
  }
}

/* ---------- taps ---------- */

$('main').addEventListener('click', (e) => {
  const el = e.target.closest('[data-game],[data-seats],[data-do],[data-act],[data-card],[data-bid],[data-level],[data-raise],[data-kind],[data-sq],[data-pt],[data-promo],[data-buy],[data-wear],[data-gift],[data-try],[data-pz],[data-qc],[data-qn],[data-wh]');
  if (!el || el.disabled) return;
  const d = el.dataset, T = S.T, v = T && T.view;
  if (d.game) { S.game = d.game; if (!E.seatsFor(S.game).includes(S.seats)) S.seats = E.seatsFor(S.game)[0]; return render(); }
  if (d.kind) { if (d.kind !== S.kind) { S.kind = d.kind; S.game = d.kind === 'board' ? 'chess' : d.kind === 'orig' ? 'poison' : '21'; S.rules = false; S.seats = E.seatsFor(S.game)[0]; } return render(); }
  if (d.seats) { S.seats = +d.seats; return render(); }
  if (d.do === 'resign') { if (v && v.phase === 'play' && window.confirm(t('resignAsk'))) S.conn.act({ t: 'resign' }); return; }
  if (d.do === 'rules') { S.rules = !S.rules; return render(); }
  if (d.do === 'shop') { S.view = 'shop'; track('shop/open'); loadAcct(); $('main').scrollTop = 0; return render(); }
  if (d.try) return watchAd(d.try);
  if (d.do === 'offline') { S.view = 'offline'; track('offline/open'); $('main').scrollTop = 0; render(); return void offCheck().then(() => { if (OFF.ready === false && canKeep() && navigator.onLine !== false) offSave(); }); }
  if (d.do === 'offback') { S.view = ''; return render(); }
  if (d.do === 'rivals') { S.view = 'rivals'; track('rivals/open'); $('main').scrollTop = 0; render(); return void loadRivals(); }
  if (d.do === 'quick') { track('gift/compose'); return void quickOpen(); }
  if (d.do === 'qsee') return void giftOpen(d.id);
  if (d.do === 'rvquick') { track('rivals/quick'); return void quickOpen('', { k: d.k, name: d.n }); }
  if (d.do === 'rvplay') { track('rivals/play'); S.view = ''; S.game = d.g; S.seats = 2; S.inviteTo = d.k ? { k: d.k, name: d.n } : null; settle(); return openTable(); }
  if (d.do === 'qfree') { Q.to = null; return render(); }
  if (d.do === 'qlink') return void (Q.gift && giftOut(Q.id, Q.gift.note, null));
  if (d.do === 'qagain') { track('gift/compose'); return void quickOpen('', Q.gift && Q.gift.k ? { k: Q.gift.k, name: Q.gift.by } : null); }
  if (d.do === 'inbt') { Q.inbox = Q.inbox.filter((m) => m.id !== d.id); api('/inbox/done', { id: d.id }); track('rivals/invite-accepted'); return joinTable(d.id); }
  if (d.wh) { S.pzW = S.pzW === +d.wh ? -1 : +d.wh; pluck('tick'); buzz('light'); return render(); }
  if (d.qc) { Q.c = d.qc; return render(); }
  if (d.qn) { Q.note = +d.qn; pluck('tick'); return render(); }
  if (d.do === 'qmore') { Q.page = ((Q.page || 0) + 1) % Math.ceil(NOTES.en.length / 7); Q.note = Q.page * 7; track('gift/more-notes', true); return render(); }
  if (d.do === 'qsend') return void quickSend();
  if (d.do === 'qtake' || d.do === 'qreturn') return void giftAnswer(d.do === 'qtake');
  if (d.do === 'qback') return void quickOpen(Q.id, Q.gift && Q.gift.k ? { k: Q.gift.k, name: Q.gift.from } : null);
  if (d.do === 'qmatch') { track('gift/match'); camp('match'); const g = Q.gift; S.inviteTo = g && g.k ? { k: g.k, name: g.byMe ? g.from : g.by } : null; if (S.inviteTo) track('gift/match-rival'); S.view = ''; S.game = 'poison'; S.seats = 2; settle(); return openTable(); }
  if (d.do === 'pzseal') { S.pzSeal = !S.pzSeal; if (S.pzSeal) { pluck('seal'); buzz('medium'); } return render(); }
  if (d.do === 'offsave') return offSave();
  if (d.do === 'offmusic') return offMusic();
  if (d.do === 'offdrop') return offDrop();
  if (d.do === 'offopen') { const url = 'https://atumaa.com/cards/?offline=1'; track('offline/browser'); try { if (tg && tg.openLink) return tg.openLink(url); } catch (e) { /* fall through */ } return void window.open(url, '_blank'); }
  if (d.do === 'addhome') return addHome(d.from || 'lobby');
  if (d.buy) return buy(d.buy === 'pass' ? { pass: true } : { item: d.buy });
  if (d.wear) { const [slot, item] = d.wear.split(':'); return wear(slot, item); }
  if (d.do === 'gift') { S.gifting = true; return render(); }
  if (d.do === 'ungift') { if (el.classList.contains('over') && e.target !== el) return; S.gifting = false; return render(); }
  if (d.gift) return buy({ item: d.gift, table: T.id });
  if (d.do === 'help') { if (el.classList.contains('over') && e.target !== el) return; S.help = false; return render(); }
  if (d.do === 'skip') { if (music.el && music.on) { music.bad = 0; musicNext(); toast(t('nowPlaying', { n: trackName() })); } return; }
  if (d.do === 'practice') return practice();
  if (d.do === 'join') { const id = S.askJoin; S.askJoin = null; return joinTable(id); }
  if (d.do === 'warm') return warmUp();
  if (d.do === 'unwarm') return endWarm();
  if (d.do === 'open') return openTable();
  if (d.do === 'home') return leaveTable();
  if (d.do === 'share') return shareResult(+d.won);
  if (d.do === 'challenge') return challenge();
  if (d.do === 'leave') return leaveTable();
  if (d.do === 'invite') return askInvite();
  if (d.do === 'copy') return copyLink();
  if (d.do === 'start') return S.conn.send({ t: 'start' });
  if (d.do === 'again') return S.conn.again();
  if (d.do === 'bot') return S.conn.send({ t: 'bot', name: BOTS[S.lang].find((b) => !T.players.some((p) => p.name === b)) || 'Bot' });
  if (d.do === 'raise' || d.do === 'noraise') { S.raising = d.do === 'raise'; return render(); }
  if (d.level) { S.bidLevel = +d.level; return render(); }
  if (!v || v.turn !== T.you) return;
  if (d.pz) { const seal = !!S.pzSeal && v.players[T.you].seal && !v.sudden, w = S.pzW >= 0 ? S.pzW : -1; S.pzSeal = false; S.pzW = -1; buzz('light'); pluck('send'); return S.conn.act({ t: 'offer', c: d.pz, seal, w }); }
  if (d.sq) return tapSquare(T, +d.sq);
  if (d.pt) return tapPoint(T, +d.pt);
  if (d.promo && S.promo) { const a = v.legal.find((x) => x.from === S.promo.from && x.to === S.promo.to && x.promo === d.promo); S.promo = null; S.pick = -1; return a ? S.conn.act(a) : render(); }
  if (d.raise) { S.raising = false; return S.conn.act({ t: 'raise', to: +d.raise }); }
  if (d.bid) return S.conn.act({ t: 'bid', b: d.bid });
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
$('main').addEventListener('input', (e) => { if (e.target.id === 'tname') { S.tname = e.target.value.trim().slice(0, 28); store.set('cards.tname', S.tname); } if (e.target.id === 'name') { S.name = e.target.value.trim().slice(0, 24); store.set('cards.name', S.name); } });
/* ---------- music: Project LA, the tracks of the space game ---------- */
const TRACKS = ['prelude', 'blue', 'snow', 'curtains', 'afterwords', 'marionettes', 'tothefuture', 'scarletrose', 'projectla',
  'eldorado', 'thestory', 'searchingfor', 'autumnmelody', 'whatfor', 'marionetteminus', 'inmydreams', 'doesgodlisten'];
const TRACK_NAME = { prelude: 'Prelude', blue: 'The Blue', snow: 'The Snow', curtains: 'The Curtains', afterwords: 'After Words', marionettes: 'The Dance of Marionettes', tothefuture: 'To the Future', scarletrose: 'The Scarlet Rose', projectla: 'Project LA',
  eldorado: 'Eldorado', thestory: 'The Story', searchingfor: 'Searching For', autumnmelody: 'Autumn Melody', whatfor: 'What For', marionetteminus: 'Marionette', inmydreams: 'In My Dreams', doesgodlisten: 'Does God Listen' };
const music = { on: store.get('cards.music') !== '0', el: null, i: 0, bad: 0, live: false };
const trackName = () => TRACK_NAME[TRACKS[music.i]] || '';
function musicNext() {
  music.live = false;
  const kept = navigator.onLine === false ? TRACKS.map((n, i) => i).filter((i) => OFF.saved.has(TRACKS[i]) && (i !== music.i || OFF.saved.size === 1)) : [];
  music.i = kept.length ? kept[Math.floor(Math.random() * kept.length)] : (music.i + 1 + Math.floor(Math.random() * (TRACKS.length - 1))) % TRACKS.length; music.el.src = '../music/' + TRACKS[music.i] + '.mp3'; musicPlay(); }
function musicPlay() {
  if (!music.on || document.hidden) return;
  if (!music.el) {
    const el = music.el = new Audio();
    el.volume = 0.22; el.preload = 'auto';
    el.addEventListener('ended', () => { music.bad = 0; musicNext(); });
    el.addEventListener('playing', () => { music.bad = 0; if (!music.live) { music.live = true; if (!S.T) render(); } });
    // a track that cannot be fetched (no connection, not kept yet): try another, but not for ever
    el.addEventListener('error', () => { if (++music.bad < TRACKS.length) setTimeout(() => { if (music.on) musicNext(); }, 1500); });
    el.src = '../music/' + TRACKS[0] + '.mp3';
  }
  const p = music.el.play();
  if (p && p.catch) p.catch(() => { /* waits for the first tap */ });
}
function musicPaint() { $('btn-music').classList.toggle('off', !music.on); $('btn-music').title = t('music'); }
$('btn-music').addEventListener('click', () => {
  music.on = !music.on; store.set('cards.music', music.on ? '1' : '0'); music.bad = 0;
  if (music.on) musicPlay(); else if (music.el) music.el.pause();
  musicPaint(); if (!S.T) render();
});
document.addEventListener('pointerdown', () => { if (!music.el) musicPlay(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!music.el) return; if (document.hidden) music.el.pause(); else musicPlay(); });
musicPaint();
if ('serviceWorker' in navigator && !window.ATUMAA_PORTAL) { try { navigator.serviceWorker.register('../sw.js'); } catch (e) { /* no offline copy */ } }

$('btn-lang').addEventListener('click', () => { S.lang = S.lang === 'en' ? 'ru' : 'en'; store.set('cards.lang', S.lang); renderChat(); render(); });
$('btn-back').addEventListener('click', () => {
  const T = S.T;
  if (S.view && !T && !S.note) { S.view = ''; return render(); }
  if (S.real) return endWarm(); // out of the warm-up, back to the waiting room
  if (T && !T.local && T.phase === 'play' && !window.confirm(t('leaveAsk'))) return;
  leaveTable();
});
// straight to the first screen from anywhere; a match in progress asks first
$('btn-home').hidden = !!window.ATUMAA_PORTAL;
$('btn-home').addEventListener('click', () => {
  const T = S.T;
  if (T && T.phase === 'play' && !window.confirm(t('leaveAsk'))) return;
  track('nav/home');
  try { if (T || S.conn) leaveTable(); } catch (e) { /* going anyway */ }
  location.href = '../?home=1' + location.hash;
});
$('btn-rules').addEventListener('click', () => { S.help = !S.help; render(); });
$('btn-chat').addEventListener('click', () => { $('chat').hidden = !$('chat').hidden; S.unread = false; $('chat-dot').hidden = true; renderChat(); });
$('chat-close').addEventListener('click', () => { $('chat').hidden = true; });
quickReactions();
$('chat-gift').addEventListener('click', () => { $('chat').hidden = true; S.gifting = true; render(); });
$('chat-quick').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { sendChat(e.target.textContent); $('chat').hidden = true; } });
$('chat-form').addEventListener('submit', (e) => { e.preventDefault(); sendChat($('chat-input').value); $('chat-input').value = ''; });

/* ---------- start ---------- */

loadTelegram().then(() => {
  if (SERVER && (tg || store.get('cards.pass') || (LOCALHOST && QS.get('as')))) loadAcct(); // what I own and wear
  if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && !store.get('cards.lang')) S.lang = (tg.initDataUnsafe.user.language_code || '').startsWith('ru') ? 'ru' : S.lang;
  if (landOn(startParam)) settle();
  const m = /^t-([a-z0-9]{6,16})$/.exec(startParam) || /^([a-z0-9]{6,16})$/.exec(QS.get('t') || '');
  const id = m ? m[1] : (TRIAL && P.savedHost()) || keptTable(); // no invitation, but a table of my own still open: back to it
  offCheck();
  const gm = /^g-([a-z0-9]{6,16})$/.exec(startParam) || /^([a-z0-9]{6,16})$/.exec(QS.get('g') || '');
  if (gm && SERVER) { S.game = 'poison'; settle(); return void giftOpen(gm[1]); }
  const qk = /^(quick|rivals)(?:_([a-z0-9-]{1,24}))?$/.exec(String(startParam).toLowerCase()), tag = (qk && qk[2]) || (/^[a-z0-9-]{1,24}$/i.test(QS.get('c') || '') && !QS.get('game') ? QS.get('c') : '');
  const wantQuick = QS.get('quick') || (qk && qk[1] === 'quick'), wantRivals = QS.get('rivals') || (qk && qk[1] === 'rivals');
  if (tag) campaign(tag, wantQuick ? 'quick' : wantRivals ? 'rivals' : 'arrive');
  if (SERVER && wantQuick) { S.game = 'poison'; settle(); track('gift/compose-home'); return void quickOpen(); }
  if (SERVER && wantRivals) { S.view = 'rivals'; loadRivals(); return render(); }
  giftsRefresh();
  if (QS.get('offline') && !m) { S.view = 'offline'; render(); return void offCheck().then(() => { if (OFF.ready === false && canKeep()) offSave(); }); }
  if (navigator.onLine === false && !m) return render(); // no connection: straight to the games against bots
  if (!(id && P.isTrialId(id) ? TRIAL : id && SERVER)) return render();
  if (m && SERVER && !P.isTrialId(id) && (tg || authString() || store.get('cards.pass'))) api('/inbox/done', { id }); // an invitation I have come to is no longer waiting
  if (m && !tg && !S.name && !QS.get('name')) { S.askJoin = id; return render(); }
  joinTable(id);
});
