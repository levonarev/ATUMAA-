# Atumaa — The Seventh Seat

A one-thumb sci-fi arcade puzzle for the browser, made for [atumaa.com](https://atumaa.com)
and set in the world of the feature *The Seventh Seat*.

The game is played with the same thumb gestures people use to scroll reels and shorts. Signals
rush down a lane toward the seat you are holding, and each is answered by a different gesture.
The whole world scrolls with every swipe, like a feed.

| Signal | Gesture (touch) | Keyboard / mouse |
| --- | --- | --- |
| Pulse | Swipe up | ↑ or W, scroll wheel, drag up |
| Echo | Swipe down | ↓ or S, scroll wheel back, drag down |
| Flare | Double-tap | Space, double-click |
| Lock | Press and hold | Hold Shift, hold mouse button |
| Gap (missing time) | Do nothing, let it pass | — |

The meter is time: a full bar is the 5 minutes 21 seconds each of the six is missing.

Play starts at once. A ten-second briefing, reached from How to play on the title screen, gives the premise from the trailer (November 2026, asteroid 1998 KY26 is
accelerating, it is sending a signal) and shows every gesture. Then seven seats, each a place
from the trailer that adds one complication on top of the last:

| Seat | World | When | Adds |
| --- | --- | --- | --- |
| I | The Listening Room | November 2026 | Pulse and Echo |
| II | First Contact | July 2031 | Flare |
| III | The Notebook | Three days later | Gaps of missing time |
| IV | Launch | 2032 | Lock |
| V | Day 212 | At 1998 KY26 | Bound signals (several gestures in a row) |
| VI | The Corridor | Inside | Mirrored signals (swipe the opposite way) |
| VII | The Seventh Seat | The chamber | Cloaked signals (revealed late) |

The first time a seat is reached (and never again automatically), a story card appears before the signals: the seat's own scenery,
the date and two or three lines of story. The text lives
in the `WORLDS` table at the top of `game.js`. Cards move on by themselves after seven seconds
(four and a half for Seats VIII–X, which come after the ending) or on a tap, and the current
seat's card can be reopened from the pause screen. A fall is not the end of a run: the seat can be
replayed up to three times, with the score put back to what it was at the start of that seat.
`?seat=8` (any number from 1 to 10) starts a run at that seat, and the title screen has a
link straight to the aiming seats.

After Seat VII the game continues in faster cycles. Story text is kept in the `WORLDS`, `INTRO`
and `ELEMENTS` tables at the top of `game.js`.

## Interval acts

Once per seat a golden signal comes down the lane. Any move opens it and the run pauses for a
short act. A signal you fail to touch simply fades, with no penalty. The three acts rotate:

- **Memory** (seats I, IV, VII): a wall of six screens. Tap one, see what it held, then watch
  the others open. Behind them: skip to the next seat, full time, a score bonus, a shield that
  forgives one mistake, and two empty screens.
- **The Metronome** (seats II, V): two ticks to listen, then six to tap along with. Points for
  every tick in time; five or more restores the time; six perfect ones add a shield.
- **The Heartbeat** (seats III, VI): a trace scrolls across a scope. One beat is wrong. Tap as
  it crosses the line for points and time back; an exact tap adds a shield. Tapping a true beat
  ends the act with nothing. From seat IV the wrong beat is subtler.

## Send a signal

From the title or end screen a player can tap six times in any rhythm. The five gaps between
the taps become a five-character code that seeds the run, sets the rhythm the signals fall in,
and draws the signal's own mark. After playing it, the player shares a link
(`?s=<code>&p=<score>`); whoever opens it gets the same run and a mark to beat. Nothing is
sent to a server: the whole signal lives in the link.

## The gamble, and the first four signals

A signal can be answered early and safely, or left to come close to the seat for about three
times the points. A faint gold band marks the close zone; a close answer sends a gold wave back
up the lane, adds a fifth to the note and is labelled "close". On a player's very first run the
first four signals teach this one at a time: swipe up; wait for the glow; your call; then a
silence to let pass.

## Transmissions (head to head)

Any signal run, daily or sent by a friend, is a transmission: thirteen signals, identical in
order and timing for everyone who opens the link, with no time meter, prizes or interval acts.
They are always played in the listening room.
The link carries the sender's result (`&p=<score>&r=<answered>`), so the recipient sees
"A friend answered 12 of 13" and the end screen compares the two and offers a rematch.

## Beyond the seventh seat: aiming

After the ending the game goes on to three more seats where signals come down separate lanes
and a move only counts in the lane it is made in. Where the thumb lands is the aim; on a
keyboard, ← → move the aim. A move in an empty lane costs a little signal, and a Gap is only
dangerous in its own lane. Speed and the mix of signals drop back when aiming is introduced.

| Seat | World | Adds |
| --- | --- | --- |
| VIII | Twin Suns | Two lanes, slow, simple signals |
| IX | The Field | Three lanes; bound and mirrored signals return |
| X | The Shore | Everything, and sometimes two signals at once |

After Seat X the last seat repeats in faster cycles.

## Sending a signal

After six taps the composer offers **Send my signal** (the rhythm goes out as it is, with no
score) and **Set a score to beat** (play it first). A friend's signal is heard once in the
rhythm it was tapped before it begins, and again when it ends. Someone who has never played
gets four practice signals first (swipe up, swipe down, double-tap, a silence); these sit
outside the numbered sequence, so both players still face the identical thirteen. The composer
is on the title screen from the first visit. The campaign best is only set by full campaign
runs, not by transmissions or by runs begun part-way with `?seat=N`.

## Daily streak and the board

- **Daily streak:** finishing today's transmission extends a streak kept on the device; missing
  a day resets it. It shows on the end screen and on the title button.
- **Board (not switched on):** the code for a shared board of today's transmission exists
  (`backend/` and a hidden panel on the end screen), but `BOARD_URL` in `game.js` is empty, so
  nothing is shown and nothing is sent. It has only been run against a local copy of the
  server. Do not describe the game as having a public board until the server is deployed and a
  name posted from one phone has been seen on another.

## The endings

Clearing Seat VII stops the action: the signal goes back, six seats answer one by one, and the
seventh answers with the last notes the player played. The Curtains is brought in for this
scene unless it has already been heard. Clearing Seat X has a close of its own, on the shore.
Both endings can be shared. Play continues from each.

## Today's signal and sharing

- **Today's signal:** one run a day, the same for everyone, made by hashing the date into a
  signal code. The best score for the day is kept on the device. Links carry the date (`?daily=2026-11-23`), so a shared result always opens the run it was
  played on. The day turns over at 00:00 UTC and the end screen shows that time on the player's clock.
- **Share this run:** every run ends with a share button. Where the phone supports it, it
  shares a 9:16 card (seat reached, score, clean percentage, the signal's mark) with a result
  line such as `ATUMAA IV · 96% clean · 12,340 · 3 signals short of The Corridor`; otherwise it
  shares or copies the text and link.
- **Link previews:** `og.png`, `manifest.webmanifest` and the app icons give shared links a
  proper card and let the game be added to a home screen.

## Analytics

GoatCounter (`atumaa.goatcounter.com`): no cookies, no personal data. Besides page views the
game reports events, all prefixed `event/`: `run/…` (campaign, daily, signal-own,
signal-friend), `first-move`, `seat/01`–`seat/10`, `fell/seat-NN`, `finished/…`,
`next/…` (replay-seat, play-seat-again, start-from-one, rematch), `signal/composed`,
`signal/sent`, `opened/…-link`, `share/…`, `ending/…`, `collection/open`, and
`played/1min`, `3min`, `7min`, `15min` as each mark of time spent playing is passed.
GoatCounter does not time sessions itself, so those four marks are how session length is read.

## Keeping a session going

- **Gentler first seats.** In Seats I–III the meter drains more slowly, mistakes and misses
  cost less and answers give more back. From Seat IV the game is as hard as before.
- **No dead ends.** After a fall the main button always leads on: replay the seat (three per
  run), then play that seat again with a fresh score. A fall never sends the player back to
  Seat I unless they choose it. The end screen also offers today's transmission and the
  composer, and says what the run added to the collection.
- **Progress that carries over.** The furthest seat reached is kept, and the title offers
  "Continue · Seat N". Tracks unlock as they are heard;
  the Music screen lists them and plays an unlocked track.

## Difficulty

Time now runs down by itself (about 90 seconds from full in Seat I, faster later). Every answer
gives a little back and each cleared seat gives a quarter. A missed signal costs less in the
first seats than later. A Gap appears once in Seat I so it is met early.

## Soundtrack

Music by Project LA, in `music/`: *Prelude*, *The Dance of Marionettes*, *The Curtains* and
*After Words*. A run starts with the track that suits its seat (Prelude for Seats I–III,
The Dance of Marionettes for IV–VI, The Curtains for VII, After Words for VIII–X). Tracks are
never looped: when one ends, the next unheard one begins, preferring the one that suits the
current seat, and the list only starts again after all nine have played. The music is kept
quiet (`MUSIC_LEVEL`), evened out between recordings (`trim`), and drops further while a Gap
leads, during the timing acts and on the end screen. The sounds the player makes are tuned
to each track's key. The synthesised loop remains only as a fallback.

## Feel and sound

- **Haptics:** every event has its own light vibration: touch, tap, swipe, each kind of hit, a
  wrong move, a missed signal, a streak, a seat cleared and the end of a run. Android browsers
  use the Vibration API. iOS Safari has no such API, so the game toggles a hidden switch control
  to get the system tick (iOS 17.4 or later; single ticks only). Toggle on the pause screen or with V.
- **Sound:** all synthesised in the browser: a different hit per signal, wrong-move and miss
  sounds, a tally at the end of each seat and a counting score at the end of a run. Toggle with
  the ♪ button or M.
- **Summaries:** each seat ends with accuracy and misses; the end screen lists answered,
  missed, wrong moves, accuracy and best streak.

## Run locally

It is a static site with no build step. Open `index.html`, or serve the folder:

```
python3 -m http.server 8000
```

## Files

- `index.html` — page, HUD and menus
- `style.css` — styling
- `game.js` — the whole game (canvas rendering, gestures, audio)
- `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png`, `og.png` — install and link-preview assets
- `music/` — the soundtrack
- `backend/` — the board server and how to deploy it (not served as part of the game)
- `cards/` — the card table (see Card table below); `backend/cards/` is its server
- `CNAME` — custom domain for GitHub Pages

## Pace, speed switch and starting over

- Seats I–V run below full speed (62%, 66%, 72%, 80%, 90%) so newcomers can read each signal;
  from Seat VI the pace is full. `EASY_PACE` and `pace()` in `game.js` hold the numbers.
- The » button in the top bar (or F, or the pause screen) switches to fast: every seat runs at
  115% of full speed and each answer scores 25% more. The choice is remembered. Transmissions
  ignore the switch and always run at one pace, so scores stay comparable.
- The ↺ button (or R, or the pause screen) asks before starting the run again from Seat I.
- Signals are drawn as small lit solids (`SOLIDS`, `drawSolid`): Pulse a pyramid pointing up,
  Echo a pyramid pointing down, Flare a gem, Lock a block. They grow as they near the seat.
- Waiting at the seat: a Lock that is already being held stays at the seat until the hold lands or
  the thumb lifts, and a bound chain that is being worked through waits up to `CHAIN_WAIT` (0.7 s)
  after each answered part. Without this, a chain containing a Lock could not be finished by
  a player who waited for the glow before starting it.

## Expert review pass

- **Nine tracks.** Five more Project LA pieces (The Blue, Snow, To the Future, Project LA, The Scarlet
  Rose) join the playlist and the collection. Each has a measured `trim` (loudness matched on its
  loud passages) and `tonic` (the key the game's own sounds are tuned to) in `TRACKS`.
  The portal build re-encodes the music at 80 kbps to stay under 20 MB.
- **Three depths of timing.** An answer is faint, clear or resonant by how far down the lane it
  landed; each has its own colour, rings and chime layer. Scoring is unchanged.
- **Sound check.** The first story card a new player sees plays a heartbeat and asks for sound.
- **Arriving from a link.** A shared signal opens on that challenge alone, with the score to beat;
  "Main menu" leaves it.
- **Seven days.** The title and the daily result show the last seven days of transmissions;
  a missed day can be tapped and played (it does not mend the streak).
- The countdown digits beside the Signal meter are gone: they read as a track length.
- The browser is asked to keep saved progress (`navigator.storage.persist`).

## Second review pass

- **One outcome per silence.** A Gap that is touched costs once, however many times it is touched, and passes as "Silence broken" with no points, streak or answered count.
- **The first card is playable.** A new player's first story card carries a Pulse; swiping it up (or scrolling, or ↑/W) starts the seat with the first lesson already done. A plain tap still continues with the whole lesson.
- **Invited friends** warm up with two moves and at most one retry instead of four, then their friend's rhythm starts. The sender's long and short gaps are spread wider in play (`0.62 + 0.76 × norm`). After a friend's signal, "Send a rhythm back" is the main button.
- **Mistakes say what was wanted** ("It wanted a swipe down"). Resonant answers light the landmark and play a short reply.
- **Collection** leads with the latest track found; locked tracks say which seat they wait in.
- **Daily** transmissions are numbered from 1 November 2026 (`dayNumber`). The seven-day row on the title sits behind "This week".
- **Counting** separates `first-move` from `first-answer`, and shares into asked / done / cancelled / copied; `challenge/completed`, `reply/compose`, `reply/sent`.
- Devices set to reduce motion get no screen shake or scroll kick.

## Stand-alone game and third review pass

- **No film material.** The game is its own thing: no photographs, no wording about a film. Story cards are drawn from each seat's scenery, the `story/` folder is gone, and the Collection became a Music screen.
- **Result grid.** A transmission ends with one square per signal (🟨 resonant, 🟩 answered, ⬜ silence respected, ⬛ missed). The share is plain text, `ATUMAA No. N  11/13` then the grid and the link, so it pastes anywhere.
- **Portal build starts playing.** On CrazyGames there are no story cards; the first run goes straight to the guided signals, and the "happy" moment fires when Seat I is cleared as well as at the ending.
- Covers in `crazygames/` are drawn from the game.

## Fourth review pass

- **How to play waits for the player.** Five pages, each looping until a tap, click, Space or →; ← goes back; the last one starts the game and the corner button reads "Start".
- **Slower opening.** `EASY_PACE` is now `[0.52, 0.58, 0.66, 0.76, 0.88]` for Seats I–V.
- **Legend.** The moves in play are listed at the left on wide screens and at the top of the pause panel everywhere.
- **Silence says "DON'T TOUCH"** under the front Gap through Seat III and in transmissions.
- **Replays are explained** under the replay button; the bonus round is labelled as one.

## Telegram Mini App

The same page runs as a Telegram Mini App; there is no separate build and no server.

- Detected from Telegram's launch parameters (`tgWebApp…` in the address). Only then is Telegram's script loaded.
- Calls `expand()` and `disableVerticalSwipes()` so a swipe down plays Echo instead of closing the app.
- Links are `TG_APP?startapp=…` (`TG_APP` is at the top of the Telegram section in `game.js`), with the signal packed as `k-v_k-v`, e.g. `s-a3f9c_p-nc_r-11` or `daily-2026-12-08_p-5k_r-9`.
- Share buttons open Telegram's chat picker; vibration uses Telegram's haptics.
- Counted as `tg/open`, `tg/open-from-link` and `tg/shared`.

BotFather setup: `/newapp` on the bot, web app address `https://atumaa.com/`, short name `play`.

The mini app is registered on `@atumaa_ai_bot` with the short name `play`, so links are `t.me/atumaa_ai_bot/play` (BotFather's confirmation message shows the exact link).

## Card table

The mini app opens on a first screen with two doors: **Card Games** and **Space Game** (the
`#hub` section at the top of `index.html`). A link that already points into one of the games
skips it; "‹ All games" in either game returns to it. The CrazyGames build drops it.

The card games live at `cards/`: a green-felt table for two to four people who are apart, or
for one person against bots. English and Russian, chosen from the player's language with a
switch in the corner. Music by Project LA (the space game's tracks) with a ♪ switch.

- **Durak.** Classic throw-in rules, 36 cards.
- **21.** No house: closest to 21 takes the round, 21 in two cards beats any other 21, first to
  five rounds. Points only, nothing is staked.
- **Bust (Перебор).** Made for this table. The attacker lays one to three cards and their sum
  is the attack (6–10 as written, jack 2, queen 3, king 4, ace 11; each card shows its points).
  The defender answers with no more cards than the attack has and needs a higher sum without
  passing 21; the bout ends by itself once the sum is higher. Short of it, the defender may take
  blind cards off the stock: over 21 and they pick everything up. An attack with a trump needs
  a trump in the answer, and a trump wins a tie. The last player holding cards loses.
- **Seka.** 36 cards, three each, one round of bets and a showdown. The best single suit
  counts (ace 11, pictures 10); two aces 22; three of a kind beat any sum, three sixes beat
  all; the seven of clubs is the joker. Rules in `cards/betting.js`.
- **Poker.** Texas hold'em, no limit, blinds 10/20 doubling every four hands. Everyone starts
  with 1,000 chips, which are only points. Also in `cards/betting.js`.
- **Bridge.** Contract bridge for four in two partnerships: auction, dummy, four deals with
  duplicate scoring, nobody vulnerable. An empty seat, or the seat of someone who leaves, is
  played by a bot. Rules in `cards/bridge.js`.

**Links for campaigns.** `?startapp=` (Telegram) or `cards/?game=` (web) can name `cards`, `board` or a game
(`blackjack`, `bust`, `poker`, `seka`, `durak`, `bridge`, `chess`, `checkers`, `backgammon`); the lobby opens
with it selected, whatever was played last. A campaign tag may follow an underscore
(`?startapp=backgammon_ig1`, on the web `cards/?game=backgammon&c=ig1`) and is counted as
`campaign/<tag>/<game>`. The result screen's "Share the result" sends such a link tagged `share`.

**Board games** (the third tile of the hub, `cards/?kind=board`, Telegram link `?startapp=board`) share the same
tables, invitations, bots and server; each is for two players. Rules and bots in `cards/boards.js`.

- **Chess** — full rules: castling, en passant, promotion, mate, stalemate, threefold repetition, the fifty-move
  rule, insufficient material. Colours are drawn by lot. 90 seconds a move at a friends' table.
- **Checkers** — Russian rules: men capture backwards, flying kings, compulsory capture carried to its end.
- **Backgammon** — standard rules without the doubling cube; the dice roll by themselves.

A player may resign at any time. The bots search a bounded number of positions (`tune()`): more in the browser,
few on the server, whose processor time is short.

**Counting.** The card table reports anonymous events to the same GoatCounter as the space game
(`track()` in `cards/cards.js`): tables opened, invitations opened / really sent / cancelled /
copied, guests sitting down, games started and finished, rematches, warm-ups, and a guest later
opening a table of their own. No names, cards or chat. Only a link carrying one of the space
game's own parameters skips the first screen, so advertising links (`?utm_…`) land on it.

**Bots.** "Play with bots" runs any game in the page alone, with no network. At a table with
friends the host can also "Seat a bot" in any empty seat.

**Offline.** `sw.js` keeps a copy of the first screen, the card games and the space game
(network first, the copy as a fallback), so games against bots open without a connection once
the site has been visited. Tables with friends need a connection, and Telegram itself needs one
to open the mini app.

**Play offline.** The lobby's "✈ Play offline" button opens a screen that confirms the games are saved on
the device (and fetches whatever is missing), explains the home-screen icon (or offers the browser's install
prompt), and can save all the music (about 50 MB, kept in its own cache `atumaa-music`, which a new version
of the pages does not clear). Inside Telegram it explains that a mini app cannot open without a connection
and opens `cards/?offline=1` in the browser. **The home-screen icon** is offered with one tap wherever the
platform allows it: the browser's install prompt on Android (lobby, offline screen and after a finished game),
Telegram's own `addToHomeScreen` inside the mini app (that icon opens Telegram, so it needs a connection),
and a three-step picture guide on an iPhone, where no button exists. With no connection the lobby shows only bot play, and music
plays from the saved tracks.

How a table with friends works: the initiator picks a game and the number of seats, the page
opens a table on the server and Telegram's chat picker sends an invitation card with a
"Join the table" button (`t.me/atumaa_ai_bot/play?startapp=t-<id>`). The front page forwards
such links to `cards/`. The card's picture is one per game and language (`cards/invite/<game>-<en|ru>.jpg`,
drawn by `node tools/make-invites.js`). The game starts when every seat is taken. The table has its own chat
and quick reactions.

- `cards/shop.js` — what can be bought and for how many Telegram Stars; read by the page and by the server.
- `cards/engine.js` (with `betting.js` and `bridge.js`) — the rules of the card games (`boards.js` holds chess, checkers and backgammon), with no page or network in it. The page
  runs it for practice against bots; the server runs the same file for real tables.
- `cards/cards.js`, `cards.css`, `index.html` — lobby, waiting room and table.
- `cards/p2p.js` — trial tables, the fallback when the table server cannot be reached. The initiator's page runs the game and the other players reach it
  through a free public MQTT relay (`broker.emqx.io`, with `broker.hivemq.com` as the second
  choice). Everything on the relay is encrypted with keys derived from the table's id, which
  travels only in the invitation link, and each player's cards are sealed with a key agreed
  between that player and the host. What a trial table cannot do: it stops if the initiator
  closes the game (reopening it within two hours picks the table up again); names are not
  checked by Telegram; the invitation is a plain link, not a card with a button; and the relay
  is a public service with no promises. A trial link also opens in an ordinary browser
  (`atumaa.com/cards/?t=<id>`).
- `backend/cards/` — the table server, deployed at `https://atumaa-cards.atumaa.workers.dev`
  (`SERVER_URL` in `cards/cards.js`). Telegram players are checked by their Telegram
  sign-in; browser players sit down with a guest pass the server hands out, so both can share
  a table. If the server cannot be reached, a trial table is used instead.
- While waiting for friends the host can warm up against bots; the real table takes over the
  moment its game begins.

## Challenge a friend

A run that began at Seat I can be sent as a challenge. The link carries the seat reached (`c`), the
points in base 36 (`q`) and, inside Telegram, the sender's first name as hex (`n`). The friend sees the
result on the title screen, plays from Seat I with a "Beat Anna: Seat V · 1,240" line under the seat
name for the whole run, gets a banner at the moment they pass it, and sees both results side by side at
the end with a "Send it back" button. Further seat wins; points break a tie. Runs that began at a later
seat are shared the ordinary way, so every challenge is like for like.

## Styles and the supporter pass (Telegram Stars)

Everything sold changes how a table looks and nothing in a game. Chips and points cannot be bought.

- **Styles** — card backs, table felts, board sets, avatar frames, reaction packs. Names and prices are in
  `cards/shop.js`, colours in `LOOKS` in `cards/cards.js`. A table is dressed by a gift first, then by its host,
  then by the viewer's own choice; frames and the supporter's star are each player's own.
- **Supporter pass** — a thirty-day Stars subscription: every style, a star by the name, tables that wait four
  times longer and carry the host's own name.
- **A gift for the table** — anyone at a table can pay to dress it for everyone while it is open.
- **Advertisements** — off until `ADS_BLOCK` in `cards/cards.js` holds an Adsgram block number. Shown only when
  a player asks: they tap ▶ on one style, watch, and the network reports it to `/ad/KEY`, which opens that one
  style for a day (the pass stays the only way to everything).

How a payment travels: the page asks `POST /shop/buy`, the server makes an invoice link with the bot,
`Telegram.WebApp.openInvoice` shows it, and Telegram reports the payment to `POST /tg` (the bot's webhook),
where the price is checked again and the purchase is written into the player's `Account` object.
Every payment is known by Telegram's own number, so it can be reported twice without harm; if it cannot be
written down, `/tg` answers with an error and Telegram sends it again. A gift that arrives after its table has
closed is refunded by itself and the buyer gets a message. The shop page lists the player's own purchases.
The bot also answers `/start`, `/terms` and `/paysupport` (set `SUPPORT_CONTACT` in `wrangler.toml`).

The owner's routes (`/admin/webhook`, `/admin/refund`, `/admin/account`) exist only while a secret
`ADMIN_KEY` is set on the worker; send it in the `x-admin-key` header.

## Atumaa Originals

The lobby has a third shelf, **Originals**, for games that exist only here: Bust and Poison
(`?kind=originals`, `?game=poison`, or `startapp=originals` / `startapp=poison` in Telegram).

Campaign links: `t.me/atumaa_ai_bot/play?startapp=quick_<tag>` (for example `quick_ig01`, `quick_tg01`, `quick_tt01`, `quick_creator01`) opens Quick Challenge and counts `campaign/<tag>/quick`, then `…/created`, `…/shared`, `…/answered` and `…/match` for the browser that arrived with it. On the web the same is `atumaa.com/c/?c=<tag>`; `/c/` (and `/c/ru/`) is The Secret Card's own address with its own preview picture, and `/c/?g=<id>` opens an envelope. A player's first visit is counted apart (`gift/opened-new`, `gift/answered-new`). The homepage shows one of two headlines for the featured game (`hub/ab-a-view|click`, `hub/ab-b-view|click`; `?ab=a|b` forces one).

Players see this game as **The Secret Card** (Russian «Тайная карта»), its two cards as the Diamond and the **Sting** («Жало»), and the one-move version as **Quick Challenge**. The code, links and routes keep the working name Poison, which is what the notes below use.

**Poison** (`cards/poison.js`, 2 to 4 players). Everyone holds four Diamonds and four Poisons and
plays six rounds. Each round everyone slides one card face down to another player, all at the
same time, and may add a **whisper** (one of eight one-tap lines the other reads before deciding).
Each then accepts or returns the card unseen. A right read scores 2 for the recipient (a Diamond
accepted, a Poison returned); a successful bluff scores 2 for the sender. Once a match a card may
carry the Golden Seal: it counts double and the recipient sees the seal. If the leaders are level
after six rounds, **sudden death** among everyone who is level: each sends one more envelope, whoever takes the most is ahead, and it repeats among those still level. After three such rounds the leaders share the victory. The result screen shows the level score and the deciding envelope.
The bots have characters a player can learn (Mila trusts, Oscar stings, Vera studies you).
The engine reports who may act now (`waiting`), so the server, the trial host and the bot table
let several seats choose at once without special cases elsewhere.

**Quick Poison** is Poison in one move, and the invitation is itself the move: choose a secret
card, choose a line, send the envelope. Whoever opens the link (`startapp=g-<id>`, or `?g=<id>` in
a browser) accepts or returns it and sees at once who read whom, then can send one back or open a
full match. It is featured on the home page (`cards/?quick=1`, `startapp=quick`). A browser guest
is asked for a name first and offered one. The sender's screen refreshes by itself, the lobby shows
a notice when someone has answered, and in Telegram the bot writes to the sender. Server routes:
`POST /poison/send`, `/poison/mine`, `/poison/see`, `/poison/answer`. An envelope lives for a week,
can be answered once, and never by its sender.

Counted separately (GoatCounter events under `cards/gift/`): `created`, `share-open`, `copied`,
`share-confirmed`, `share-cancelled`, `opened` (once per envelope and browser), `answered`,
`return-created`, `return-answered`; and `cards/poison/match-done` for a finished match between
people. Only `share-confirmed` means a message was really sent.

A challenge or a table can be sent to one rival in particular (from My Rivals, or "send one back" after an envelope): the server keeps an opaque key per rival, never shown as an account id, delivers it to that person only, tells them through the bot when they use Telegram, and lists it under "waiting for you" in the lobby and on the home page until they deal with it.

**My Rivals** keeps each player's record against everyone they have met: every finished game at a
friends' table and every answered envelope is written into both players' accounts (`POST /rivals`
reads it; with a table id it returns the record against the other person at that table, found by
identity, not by name). It shows in the lobby (⚔ Rivals, `cards/?rivals=1`) with a challenge and a
play button per rival, and as an all-time line on the result screen of a table of two. Only the
player sees their own book; no ids leave the server.

**The test bench** (`tools/originals-lab.mjs`, not shipped to the page) plays tens of thousands of
games of Poison, Heist and The Crown between programmed players and prints what the rules do:
dead choices, ties, runaway leads, luck against skill. Heist and The Crown exist only there so far.

    node tools/originals-lab.mjs          # or: poison | heist | crown
    node tools/make-invites.js            # redraws the invitation pictures, Poison and the gift included
