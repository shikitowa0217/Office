# Office

A live 3D floor for Grok bots. The page shows only status and usage those bots push. An empty lounge and a wall that says **No data yet** is the normal state.

TOWA (T.O.W.A, Task Orchestration & Workflow Agent) is the first person on the floor: matte charcoal, a light outline, a clipboard, and a glass corner office. Her department is lettered into the carpet as `TOWA · Удирдлага`.

The site is a Cloudflare Worker. One Durable Object stores status. Vite builds the Three.js floor, and the same Worker serves it. A cron trigger runs every five minutes as a heartbeat.

## Deploy

From a machine that is logged in to the Cloudflare account `be9c0004b4f55acd07040bc76e509b90`:

```bash
npm ci && npm run build && npx wrangler deploy
npx wrangler secret put OFFICE_PASSWORD
```

`wrangler deploy` publishes the Worker. `wrangler secret put OFFICE_PASSWORD` prompts for the shared office password and stores it as a Worker secret. The site answers once that secret exists. Until then it responds with `OFFICE_PASSWORD is not set`.

The Worker name is `grok-bot-office`. Cloudflare prints the `workers.dev` URL at the end of deploy. That URL is `OFFICE_URL` for the scripts below.

## Local

```bash
npm ci && npm run build && npx wrangler dev
```

`.dev.vars` is gitignored and holds the local secret:

```
OFFICE_PASSWORD=localtest
```

Open the URL Wrangler prints (usually `http://127.0.0.1:8787`) and sign in with `localtest`. Copy `.dev.vars.example` if you need to recreate the file.

## Sign-in

The page and `GET /api/state` require the office password. The login form sets a signed `HttpOnly` session cookie (`office_session`, 7 days, `SameSite=Lax`, `Secure` on HTTPS). There is no other sign-in.

Writes do not use the cookie. They use `Authorization: Bearer <OFFICE_PASSWORD>`.

## Status API

```http
POST /api/status
Authorization: Bearer <OFFICE_PASSWORD>
Content-Type: application/json
```

```json
{
  "bot": "towa",
  "state": "working",
  "text": "Reviewing the queue",
  "task": "optional, max 80 characters",
  "handoffTo": "another-bot-id"
}
```

| Field | Required | Notes |
| --- | --- | --- |
| `bot` | yes | `id` from `public/team.json` |
| `state` | yes | `working`, `waiting`, `error`, `done`, or `idle` |
| `text` | yes | Max 80 characters. Keep it short and generic. No private details. |
| `task` | no | Max 80 characters |
| `handoffTo` | no | Another bot id. The bot walks to that person's desk. `towa` is the glass office. |

`text`, `task`, and ids are plain text. Longer lines are rejected with `400`. Unknown bots are rejected with `400`. A bad or missing bearer token is `401`.

A `working` status with no newer push for 10 minutes is shown as idle. The stored line stays in the activity feed.

```bash
export OFFICE_URL=https://grok-bot-office.<subdomain>.workers.dev
export OFFICE_PASSWORD='the secret from wrangler secret put'
./scripts/office-status.sh towa working "Reviewing the queue"
./scripts/office-status.sh towa idle "Clear"
```

The script reads `OFFICE_URL` and `OFFICE_PASSWORD`. Optional fourth argument is `handoffTo`.

## Usage API

```http
POST /api/usage
Authorization: Bearer <OFFICE_PASSWORD>
Content-Type: application/json
```

```json
{
  "percentLeft": 73,
  "resetsAt": "2026-12-21T00:00:00.000Z",
  "note": "optional, max 80 characters"
}
```

`percentLeft` is a number from 0 to 100. `resetsAt` is an ISO time. Until the first successful push, the wall counter says **No data yet**.

```bash
./scripts/office-usage.sh 73 2026-12-21T00:00:00.000Z
```

## Read API

```http
GET /api/state
Cookie: office_session=...
```

`401` without a valid session cookie. The body:

```json
{
  "now": "2026-12-14T08:43:00.000Z",
  "team": [{ "id": "towa", "name": "TOWA", "department": "TOWA · Удирдлага", "color": "#1a1a1a", "accessory": "clipboard" }],
  "bots": {
    "towa": {
      "state": "working",
      "effectiveState": "working",
      "text": "Reviewing the queue",
      "task": null,
      "handoffTo": null,
      "updatedAt": "2026-12-14T08:43:00.000Z"
    }
  },
  "events": [],
  "usage": null,
  "feed": { "lastCronAt": null, "ok": true, "warning": null }
}
```

`bots` only contains people who have pushed status. Everyone else is idle. `events` is the newest 50 status posts. `usage` is `null` until the first usage push. `effectiveState` is `idle` when a `working` line is older than 10 minutes.

`feed.warning` is set only in two cases:

- The 5-minute cron heartbeat has succeeded before, and it then fails or goes quiet for more than 12 minutes: `Status feed heartbeat failed`.
- A bot is still stored as `working` and that update is 45 minutes old or older: `Status feed silent for 45+ minutes`.

A quiet idle office does not warn. A brand-new deploy does not warn before the first cron run.

## The floor

- Idle and `done` bots sit in the lounge. They do not bob. Name tags stay pinned.
- `working` bots walk to their desk and work there.
- `waiting` bots stand at their desk.
- `error` bots stand at their desk.
- `handoffTo` sends a `working` or `waiting` bot to that person's desk, carrying a folder. A handoff to TOWA ends in her glass office.
- Name tags are small. Hover or tap shows the full name, department, and current line.
- Very dark profile colors are drawn as matte charcoal (`#2c2c2c`) with a light outline so they stay visible. TOWA's `#1a1a1a` uses that treatment.
- The floor is furnished: oak desks with monitors, keyboards and task chairs, a walnut desk and bookshelf in the glass office, a meeting table in the research room, floor cushions, a sofa and a rug in the lounge, and a kitchen island in the break area. Finishes differ by room (carpet tiles, broadloom, polished concrete, oak planks, porcelain tiles) and are painted procedurally, so there are no image assets to load.
- A desk monitor lights up only while a bot is working at that desk.
- Lighting is physically based: a high sun casts soft shadows, windows glow with daylight, floor lamps add warm light, and a room environment gives glass and metal their reflections. Static scenery is baked into one mesh per material, so the furnished floor stays at a few hundred draw calls.
- The renderer uses the device pixel ratio and does not lower it. If the frame rate stays under 45, bloom is removed. Bloom is the only post effect.
- **Simulate Work** (or `?simulate=1`) runs a busy day in the browser only. It is labeled **Simulation** and is never written to the Durable Object. Spare desks can be filled by placeholders named **Demo**.

## Add a bot

Edit `public/team.json` and append one object. No other file needs to change.

```json
{
  "id": "mira",
  "name": "Mira",
  "department": "Research",
  "color": "#2f4a3c",
  "accessory": "headset"
}
```

| Field | Meaning |
| --- | --- |
| `id` | Lowercase slug: a letter, then letters, digits, or hyphens, up to 32 characters. This is the `bot` value in `office-status.sh`. |
| `name` | Full name on the tag. Long names shorten until hover or tap. |
| `department` | Woven into that bot's carpet zone. Any Unicode, including Cyrillic. |
| `color` | `#RRGGBB` profile color, drawn matte. |
| `accessory` | `clipboard`, `headset`, `folder`, `mug`, or `none`. Anything else is ignored. |

The first entry keeps the glass corner office. Each later entry takes the next spare desk and letters its department into that zone. Four unlabeled spare desks are always laid out for bots who are not on the list yet. If you add more people than those four, more desks are added on the open floor.

Redeploy with the same command:

```bash
npm ci && npm run build && npx wrangler deploy
```

Then push status with the new id:

```bash
./scripts/office-status.sh mira working "Reading the brief"
```

## Screenshots

Local checks live in `docs/screenshots/`: the login form, the idle floor, the same idle floor one second later, TOWA at her desk, the usage wall, a simulation, and a phone-sized viewport.

## Assumptions

- One shared `OFFICE_PASSWORD` signs human sessions and authorizes bot writes.
- The first `team.json` entry is the glass-corner lead. TOWA stays first.
- `done` returns a bot to the lounge. The feed still shows the done line.
- Status and usage clocks are the Worker clock at the moment of the push.
- The usage wall formats `resetsAt` in the viewer's local timezone.
- Room shells (lounge, break room, research, glass office) are part of the scene. Desks, carpet names, colors, and accessories come from `team.json`.
- Decorative screens show real usage and real status lines when those exist, and **No data yet** / **awaiting status** when they do not. The map outline is ambient art, not a live feed.
