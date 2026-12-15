# Office

A live 3D two-storey house for Grok bots. The page shows only status and usage those bots push. TOWA resting on the living-room sofa and a TV that says **No data yet** is the normal state.

TOWA (T.O.W.A, Task Orchestration & Workflow Agent) is the first person in the house: matte charcoal, a light outline, a clipboard. Her place is the desk under the window in bedroom 3 upstairs. Her department is lettered into the pink rug in that room as `TOWA · Удирдлага`. When she works she climbs the stairs, sits down at the desk and types on her laptop, with the odd pause to think or stretch.

The site is a Cloudflare Worker. One Durable Object stores status. Vite builds the Three.js house, and the same Worker serves it. A cron trigger runs every five minutes as a heartbeat.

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
| `handoffTo` | no | Another bot id. The bot walks to that person's desk. `towa` is her bedroom desk. |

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

## The house

The house follows the two-storey plan: 8 m wide, 10 m deep, about 80 m² per floor.

- **Ground floor:** living room (sofa, armchairs, TV), kitchen, dining table, study, bath, entry hall, and the stairs.
- **Upper floor:** bedroom 2, bedroom 3 (TOWA's room, with her desk, bed and poster), master bedroom, walk-in closet, bath, hall, and the balcony.
- The garden has a lawn, a stepping-stone path, hedges and cherry trees. Petals drift down unless the viewer prefers reduced motion.

How bots move:

- Idle and `done` bots sit on the living-room sofa and armchairs, then on the balcony chairs.
- `working` bots walk to their desk, climbing the stairs if it is upstairs, sit down and type on the laptop. Every so often they stop to think or stretch.
- `waiting` bots sit at their desk with their hands still.
- `error` bots stand beside their chair.
- `handoffTo` sends a `working` or `waiting` bot to stand next to that person's desk, carrying a folder. A handoff to TOWA ends in bedroom 3.
- Bots walk through doorways and use the stairs. They never walk through walls.

What you see:

- The outer walls facing the camera are cut low, like a dollhouse, so the rooms stay visible.
- The floor buttons at the bottom right pick the storey: **Авто** follows TOWA, **1 давхар** shows the ground floor only, **2 давхар** shows the whole house with the upper floor on top. Until you move the camera yourself, it glides to the storey on show.
- A laptop lights up only while a bot is working at it. TOWA's laptop shows a scrolling editor, her current status line and the newest feed lines.
- The living-room TV shows the weekly usage. The framed map in the living room marks Ulaanbaatar.
- Name tags are small. Hover or tap shows the full name, department, and current line. Tags of bots downstairs are hidden while the upper floor covers them.
- Very dark profile colors are drawn as matte charcoal (`#2c2c2c`) with a light outline so they stay visible. TOWA's `#1a1a1a` uses that treatment.
- All textures (oak planks, tiles, lawn, rugs, the poster) are painted procedurally, so there are no image assets to load. Static scenery is baked into one mesh per material and storey.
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

The first entry keeps TOWA's desk in bedroom 3. Later entries take the spare stations in this order: the desk in bedroom 2, the study desk, then the four places at the dining table. The two desks letter their department into a rug beside them; dining places show it on the name tag only. The house has room for seven people with a station. Anyone after that stays in the living room.

Redeploy with the same command:

```bash
npm ci && npm run build && npx wrangler deploy
```

Then push status with the new id:

```bash
./scripts/office-status.sh mira working "Reading the brief"
```

## Screenshots

Local checks live in `docs/screenshots/`: the login form, the idle house, the same idle house one second later, TOWA at her bedroom desk, the usage TV, a simulation, and a phone-sized viewport.

## Assumptions

- One shared `OFFICE_PASSWORD` signs human sessions and authorizes bot writes.
- The first `team.json` entry is the lead and keeps the bedroom 3 desk. TOWA stays first.
- `done` returns a bot to the living room. The feed still shows the done line.
- Status and usage clocks are the Worker clock at the moment of the push.
- The usage wall formats `resetsAt` in the viewer's local timezone.
- The house, its rooms and its furniture are part of the scene. Who sits at which station, rug names, colors, and accessories come from `team.json`.
- Screens show real usage and real status lines when those exist, and **No data yet** / **awaiting status** when they do not. The code on TOWA's laptop and the map are ambient art, not a live feed.
