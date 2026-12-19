# Sardi Saathi

> Race-safe winter relief coordination built on AWS — every blanket finds a cold night.

It is 10:30 PM on a 6°C Delhi night. Rajesh uncle’s garage in Karol Bagh has six washed blankets sitting in a rice sack. Across town, Yamuna Bazar Night Shed is eighteen blankets short. Two volunteers on patchy 4G both tap the same bundle at the same time — and halfway to the shelter, the coordinator learns that eight walk-in blankets just arrived.

**Sardi Saathi** (सर्दी साथी — "winter companion") is Team Vector’s build of the *Blanket Run* idea for **Winter Hacks** (WeMakeDevs x AWS Builder Center, Dec 2026). It turns scattered donations into accurate, race-free night deliveries.

Team Vector: **Shreyansh Jain** and **Anvesha Chauhan**.  
License: [MIT](LICENSE)

> **Sample data notice:** All names, collection points, shelters, and quantities in the default dataset are fictional **sample data** created for the hackathon demo.

---

## Screenshots (360px mobile & desktop)

| Tonight’s Quilt | Conflict screen (409) | Mid-route need change |
| --- | --- | --- |
| ![Tonight's Quilt at 360px](docs/screenshots/01-tonights-quilt.png) | ![Conflict modal with alternatives](docs/screenshots/02-conflict-screen.png) | ![My Run need-changed banner](docs/screenshots/03-my-run-need-changed.png) |

| Night Desk & Ledger Stamp | Demo Director 20-way race |
| --- | --- |
| ![Night Desk with Ledger balanced stamp](docs/screenshots/04-night-desk-ledger.png) | ![Demo Director 20-way race result](docs/screenshots/05-demo-race-result.png) |

---

## Live links (update after deploy)

- **Live Web App:** `https://<branch>.<amplify-domain>` (deploy with `scripts/deploy-all.ps1`)
- **Live API:** `https://<api-id>.execute-api.ap-south-1.amazonaws.com`
- **GitHub Repo:** https://github.com/Shreyanshjain3725/sardi-saathi
- **Demo Video:** `https://youtu.be/<video-id>`
- **Coordinator PIN note:** For judges testing shelter needs edits, supply/share the demo PIN configured at deploy time via `CoordinatorPin` (local dev default in `.env.example` is `2026`). No default production PIN is stored in `infra/template.yaml`.

---

## How it works

1. **Tonight’s Quilt (`/`)** — Every shelter is a kantha quilt block made of small squares (one per unit of need). Delivered patches fill in with stitched teal fabric, in-transit bundles outline in the carrying volunteer’s thread colour, and unmet needs show dashed running-stitch outlines. Includes an offline-safe SVG **Yarn Map** with animated route lines.
2. **Collection Points (`/points`)** — Browse donations with handwritten donor notes and wait times. Tap **Hold for 90s** to place a soft lock while checking your bag, then **Confirm claim** to lock it into your run for 40 minutes.
3. **My Run (`/run`)** — Ordered pickup and drop-off stops with plain-word urgency reasoning (*"Why this shelter? 18 blankets short, 6°C tonight, last delivery 48 hrs ago."*), pickup confirmation, 4-digit shelter delivery code check, mid-route need-change alert banner, one-tap re-plan, split delivery modal, WhatsApp share link, and printable run card.
4. **Shelters (`/shelters`)** — Coordinator needs editor with steppers, optimistic version locking (`expectedNeedsVersion`), incoming runs view, and the 4-digit delivery code to show volunteers at drop-off.
5. **Log a Donation (`/log`)** — Big-button quick-add form plus a deterministic WhatsApp message intake parser.
6. **Night Desk (`/desk`)** — Wide two-column lead console with live human-sentence activity feed, frayed holds list, collisions caught counter, cold-night temperature slider, **Served by DynamoDB** status chip, and the stitched **Ledger balanced** audit table.
7. **Behind the stitches (`/behind`)** — Linked from the Night Desk footer; renders a Kantha-style inline SVG architecture diagram with live telemetry from `GET /api/health` (store, region, Lambda memory, EventBridge sweeper last run).
8. **Demo Director (`/demo`)** — Six numbered buttons (`DEMO_MODE=true`) to record the entire story — including a live 20-way parallel claim race — from one browser.

---

## The hard part (and how we solved it)

Keeping stock accurate when two volunteers reach for the same bundle or a shelter’s needs drop mid-route is the heart of Sardi Saathi:

- **Single-winner conditional writes**: Every bundle transition (`AVAILABLE -> HELD -> CLAIMED -> PICKED_UP -> DELIVERED`) runs a DynamoDB conditional `UpdateItem` checking both `status` and `version = :expected`. Conflicts return HTTP `409` with who got it and 3 nearest alternative bundles of the same item type, shown as a warm recovery modal (*"Arrey, Meera got this one 4 seconds ago. Here are the next closest."*).
- **Atomic delivery & split-delivery conservation**: Drop-offs use `TransactWriteItems` across the bundle, shelter need counter, optional split child bundle, and activity log. If a shelter’s need dropped from 18 to 6 while carrying 8 blankets, the API returns `409 NEED_CHANGED` with `canDeliver: 6` and redirect options. Confirming a split delivers 6 and keeps 2 as a child `PICKED_UP` bundle redirected to the next most urgent shelter.
- **Optimistic shelter needs + proactive alerts**: Updating needs requires `expectedNeedsVersion`. Any drop flags every active run en route to that shelter (`run.alerts[]`) so volunteers see a banner on their next 4-second poll.
- **Dual expiry ("the thread frayed")**: Expired 90-second holds and 40-minute unpicked claims return to `AVAILABLE` both lazily on reads and every minute via an EventBridge-scheduled sweeper Lambda.
- **Idempotency**: Every mutating request carries a client `requestId` cached in DynamoDB (24h TTL) so flaky mobile retries never double-apply.
- **Ledger invariant (`GET /api/audit`)**: Total logged quantities per item type are incremented strictly when donated (never on splits), proving `logged == available + held + claimed + inTransit + delivered + voided`.

All concurrency-critical operations sit behind one `Store` interface (`api/src/store/types.ts`) with `DynamoStore` (AWS) and `MemoryStore` (local dev & Vitest).

---

## AWS services used

- **AWS Lambda (Node.js 22, arm64, 256 MB, 15s timeout, 7-day log retention)** — API handler and 1-minute sweeper function, bundled with esbuild.
- **Amazon API Gateway (HTTP API v2)** — CORS-enabled endpoints with throttling (`20 req/s` rate, `40` burst) for cost protection.
- **Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, TTL)** — Conditional updates, `TransactWriteItems`, 7-day event TTL, 24-hour idempotency TTL.
- **Amazon EventBridge Rule (`rate(1 minute)`)** — Triggers the sweeper Lambda to fray expired holds and claims.
- **AWS Amplify Hosting** — Static frontend hosting with SPA rewrite rule (S3 static website fallback included in `scripts/deploy-web.ps1`).
- **AWS SAM (open source)** — Infrastructure-as-code in `infra/template.yaml` (region `ap-south-1`).

---

## Run locally (no AWS account required)

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- API (local wrapper invoking the exact Lambda handler with `MemoryStore`): `http://localhost:3001`
- Demo Director: `http://localhost:5173/demo`
- Behind the stitches: `http://localhost:5173/behind`

### Tests & 20-way race check

```bash
npm run typecheck     # Strict TypeScript across shared, api, web
npm test              # Vitest suite (races, expiry, NEED_CHANGED, split delivery, idempotency, ledger, parser)
npm run test:race     # Standalone 20-way concurrent claim race against MemoryStore
```

Against a deployed AWS API:

```bash
npm run test:race -- https://<api-id>.execute-api.ap-south-1.amazonaws.com
```

---

## Deploy to AWS (Windows PowerShell)

```powershell
# 1. Configure AWS CLI credentials for ap-south-1
aws configure

# 2. Deploy API stack + build & deploy frontend (Amplify Hosting with S3 fallback)
.\scripts\deploy-all.ps1

# Cleanup when finished
.\scripts\cleanup.ps1
```

Bash scripts (`scripts/deploy-api.sh`, `scripts/deploy-web.sh`, `scripts/cleanup.sh`) are also included.

---

## Honest limitations

- Lightweight identity (first name + thread colour + shared coordinator PIN) instead of Amazon Cognito phone-OTP auth.
- Polling every 4 seconds instead of WebSockets (tradeoff documented in `docs/DECISIONS.md`).
- Manual cold-night temperature slider by default (Open-Meteo weather caching is deferred P2).
- Haversine straight-line distance estimates rather than live traffic routing.
- Several Hindi strings in `web/src/i18n/strings.ts` are marked `// review:` for native-speaker proofreading before public rollout.
- All default data is fictional and clearly labelled as sample data in the UI.
