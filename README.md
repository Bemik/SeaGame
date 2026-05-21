# ⚓ Seafight — Discord Activity

A mini 2D naval combat game that runs natively inside Discord as an Activity.

## Project structure

```
seafight-discord/
├── client/               # Vite + Vanilla JS frontend
│   ├── src/
│   │   ├── main.js       # Discord SDK bootstrap & auth
│   │   └── game.js       # Full game engine (Canvas 2D)
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── server/               # Express token-exchange server
│   ├── index.js
│   └── package.json
├── .env.example          # Env var template
├── .gitignore
└── package.json          # Root scripts (runs both together)
```

---

## One-time Discord setup (5 minutes)

1. Go to https://discord.com/developers/applications
2. Click **New Application** → give it a name (e.g. "Seafight")
3. On the left sidebar → **OAuth2** → copy your **Client ID** and **Client Secret**
4. On the left sidebar → **Activities** → enable the Activities feature
5. Set your **Root URL** to your hosted URL (see Deployment below)
   - For local dev use: `https://<your-cloudflare-tunnel>.trycloudflare.com`

---

## Local development

### 1. Install dependencies

```bash
# Root tooling
npm install

# Client deps (Discord SDK + Vite)
cd client && npm install && cd ..

# Server deps (Express + dotenv)
cd server && npm install && cd ..
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and fill in:
```
VITE_DISCORD_CLIENT_ID=123456789012345678
DISCORD_CLIENT_SECRET=abc123...
PORT=3001
```

### 3. Expose localhost to Discord

Discord Activities require HTTPS. Use Cloudflare Tunnel (free):

```bash
npx cloudflared tunnel --url http://localhost:5173
```

Copy the `https://xxxx.trycloudflare.com` URL and paste it into your
Discord app's **Activities → URL Mappings** as the root.

### 4. Start the dev servers

```bash
npm run dev
```

This starts both:
- `http://localhost:5173` — Vite (game client)
- `http://localhost:3001` — Express (token exchange)

### 5. Launch the Activity in Discord

In any voice channel → click the rocket 🚀 icon → find your app → launch it.

---

## How the auth flow works

```
Discord client
  │
  │  1. SDK.authorize() → short-lived code
  ▼
Express /api/token
  │  2. POST code + client_secret → Discord OAuth2
  ▼
Discord API
  │  3. Returns access_token
  ▼
Express → client
  │  4. SDK.authenticate(access_token)
  ▼
Game launches ✓
```

The client secret **never** leaves the server. The client only ever sees the access token.

---

## Deployment (production)

### Option A — Railway (recommended, free tier)

1. Push this repo to GitHub
2. Go to https://railway.app → New Project → Deploy from GitHub
3. Add environment variables in the Railway dashboard
4. Railway gives you a public URL → set that as your Discord Activity root URL

### Option B — Render

1. Create a **Web Service** for the server (`server/index.js`)
2. Create a **Static Site** for the client (`cd client && npm run build`, publish `client/dist/`)
3. Set the static site URL as your Activity root

### Option C — Fly.io / VPS

Build the client first:
```bash
cd client && npm run build
```
Then serve `client/dist/` as static files from your Express server and deploy as a single service.

---

## Game controls

| Key | Action |
|-----|--------|
| `←` `→` | Steer ship |
| `↑` `↓` | Speed up / slow down |
| `A` `D` | Rotate cannon aim |
| `Space` | Fire! |

---

## Gameplay

- Destroy enemy ships to earn points (100 per small, 200 per big × wave multiplier)
- Survive waves — each wave brings more and faster enemies
- Clearing a wave fully restores 18 HP
- The game ends when your hull reaches 0

---

## Extending the game

Some ideas if you want to go further:

- **Multiplayer** — add a WebSocket server (Socket.io) and sync player positions
- **Leaderboard** — store high scores per Discord server using a database
- **Power-ups** — drop crates from sunk enemies (speed boost, rapid fire, shield)
- **Map borders** — replace wraparound with island obstacles
- **Sound** — Web Audio API for cannon shots and explosions
