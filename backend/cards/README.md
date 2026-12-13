# Atumaa card table server

A Cloudflare Worker that seats friends at one table and runs the six card games for them (the host may seat bots). Each
table is one Durable Object: it holds the deck and every hand, checks every move against the
rules in `cards/engine.js` (the same file the page uses for practice), and sends each player
only their own cards. The free Cloudflare plan is enough.

Deployed at `https://atumaa-cards.atumaa.workers.dev` (`SERVER_URL` at the top of `cards/cards.js`).
If the server cannot be reached,
tables with friends are trial tables run by the initiator's own page (`cards/p2p.js`).

## Deploy

This worker imports the rules from `cards/engine.js`, so it is deployed with Cloudflare's
command-line tool rather than pasted into the dashboard. From this folder:

```
npx wrangler login
npx wrangler deploy
npx wrangler secret put BOT_TOKEN
```

1. `wrangler deploy` prints the worker's address, like `https://atumaa-cards.<your-name>.workers.dev`.
2. `BOT_TOKEN` is the token BotFather gave for `@atumaa_ai_bot`. It is used for two things: to
   check that a player really is who Telegram says, and to prepare the invitation card. It is
   stored as a secret and never reaches the page.
3. Put the worker's address in `SERVER_URL` in `cards/cards.js` and publish the site.
4. In BotFather, turn on inline mode for the bot (`/setinline`). Telegram asks for it before a
   bot may prepare a message for a player to share. If the card cannot be prepared, the page
   falls back to sharing a plain link, so invitations work either way.

## Try it on your own machine

```
npx wrangler dev --var DEV:1            # in backend/cards
python3 -m http.server 8000             # in the repository root
```

Open `http://localhost:8000/cards/?server=http://localhost:8787&as=anna&name=Anna`, open a
table, copy the link, and open it in a second window with `&as=boris&name=Boris`. `DEV=1` lets
in players without a Telegram signature; it must never be set on the deployed worker. The
`server`, `as`, `name` and `t` parameters are read only on `localhost`.

## What it does

- `POST /table { auth, game, seats }` opens a table and returns its id. The invitation link is
  `t.me/atumaa_ai_bot/play?startapp=t-<id>`.
- `POST /guest { pass? }` hands a guest pass to someone playing in a browser, outside Telegram:
  a made-up seat number signed by the server, good for a week. It says nothing about who the
  person is, only that it is the same browser, so a reload returns to the same seat. A guest's
  name is whatever they type.
- Opening tables and taking passes is limited to 20 a minute from one address.
- `GET /ws?table=<id>` is the table's WebSocket. The first message is `hello` with the player's
  Telegram launch data, which is checked against the bot token (signature, and no older than a day).
- The game starts when every seat is taken, or when the host starts it with two or more.
- A move has 40 seconds. After that the harmless move is played for the player (take the cards,
  or stand). Three in a row and the player is counted out, two if they are disconnected.
- A player who drops is held a seat and returns through the same invitation.
- An invitation nobody takes up closes after 30 minutes; a finished table after 15.
- Only pages on `https://atumaa.com` may talk to it (`ALLOW_ORIGIN` in `wrangler.toml`).
- Table talk is passed on to the players at the table and is not stored.
