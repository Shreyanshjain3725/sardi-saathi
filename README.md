# Sardi Saathi · सर्दी साथी

> **Every blanket finds a cold night.**  
> Race-safe winter relief coordination built on AWS for **Winter Hacks** (WeMakeDevs × AWS Builder Center) by **Team Vector** (Shreyansh Jain & Anvesha Chauhan).

| Live Web App | Live API | Demo Video | GitHub Repo |
| :--- | :--- | :--- | :--- |
| [main.d2alsl49hxizoo.amplifyapp.com](https://main.d2alsl49hxizoo.amplifyapp.com) | [jq9g62qbfk.execute-api.ap-south-1.amazonaws.com](https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com) | [Watch 2:25 Demo on YouTube](https://youtu.be/6h-U1S8dDdg) | [Shreyanshjain3725/sardi-saathi](https://github.com/Shreyanshjain3725/sardi-saathi) |

> **For judges testing `/shelters`:** Use Coordinator PIN **`2026`** (supplied at deploy time via `CoordinatorPin`; no default PIN is stored in `infra/template.yaml`).  
> **Sample data notice:** All names, collection points, shelters, and quantities in the default dataset are fictional sample data for the demo.

---

## The cold-night problem

It is 10:30 PM in Delhi and the thermometer has dipped to 6°C. At Rajesh uncle's garage in Karol Bagh, six washed blankets sit tied inside a rice sack. Across town, Yamuna Bazar Night Shed is eighteen blankets short.

Putting donations in a spreadsheet is easy. Keeping stock honest on a cold night is the hard part: two volunteers on patchy 4G tap the same bundle at the same second, or a shelter receives walk-in donations while a volunteer is already halfway down Ring Road.

**Sardi Saathi** ("winter companion") is our build of the *Blanket Run* idea. We designed it around a warm, hand-stitched **Kantha Night** aesthetic where every shelter is a quilt block completed one delivery at a time.

---

## Watch the demo

- **YouTube Walkthrough:** https://youtu.be/6h-U1S8dDdg
- **Script & timestamps:** [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)

---

## Screenshots

### Mobile volunteer flow (`360×780`)

| Tonight’s Quilt (`/`) | Conflict recovery (`409`) | Mid-route need change (`/run`) |
| :---: | :---: | :---: |
| ![Tonight's Quilt at 360px](docs/screenshots/01-tonights-quilt.png) | ![Conflict modal with 3 closest alternatives](docs/screenshots/02-conflict-screen.png) | ![My Run mid-route need-changed banner](docs/screenshots/03-my-run-need-changed.png) |

### Night Desk & Live 20-Way Concurrency Race

| Night Desk & Stitched Ledger (`/desk`) | Demo Director — 20-Way Race (`1280×720`) |
| :---: | :---: |
| ![Night Desk with Ledger balanced stamp](docs/screenshots/04-night-desk-ledger.png) | ![Demo Director 20-way race showing 1 winner and 19 rejections](docs/screenshots/05-demo-race-result.png) |

---

## How it works

1. **Tonight’s Quilt (`/`)** — Every shelter renders as a kantha quilt block made of small squares, one per unit of need. Delivered items stitch in with teal cloth, in-transit bundles outline in the carrying volunteer's thread colour, and unmet needs show dashed running-stitch outlines above an offline-safe SVG **Yarn Map**.
2. **Collection Points (`/points`)** — Volunteers browse bundles with handwritten donor notes (*"Washed, folded in a rice sack. Smells faintly of Dettol."*), place a **90-second soft hold** while checking space on their cycle, auto, or car, and tap **Confirm claim** to lock a 40-minute pickup window.
3. **My Run (`/run`)** — Ordered pickup and drop-off stops with plain-word urgency (*"Why this shelter? 18 blankets short, 6°C tonight, last delivery 2 days ago"*), pickup confirmation, a 4-digit shelter delivery code check, mid-route alert banners, one-tap re-planning, split delivery, WhatsApp sharing, and a print-ready run card.
4. **Shelters (`/shelters`)** — Coordinators adjust tonight's needs with steppers (guarded by `expectedNeedsVersion` and the coordinator PIN) and display the 4-digit code to volunteers at drop-off.
5. **Log a Donation (`/log`)** — Quick-add form built for 15-second entry alongside a deterministic WhatsApp message intake parser.
6. **Night Desk (`/desk`)** — Live activity feed in plain sentences, frayed-hold releases, collision counter, cold-night temperature slider, a **Served by DynamoDB** status chip, and the stitched **Ledger balanced** audit table.
7. **Behind the stitches (`/behind`)** — Linked from the Night Desk footer; draws the live AWS pipeline in Kantha SVG style alongside real-time telemetry from `GET /api/health`.
8. **Demo Director (`/demo`)** — Six numbered buttons (`DEMO_MODE=true`) so anyone can replay a ghost grab, a live 20-way parallel claim race, a mid-route shelter need drop, and a 90-second hold expiry in one browser.

---

## Solving the hard part

| Failure mode | How Sardi Saathi handles it | Where in code |
| :--- | :--- | :--- |
| Two volunteers claim the same bundle | Conditional `UpdateItem` checking `status` and `version = :expected`. Returns `409` with who got it + 3 nearest alternatives. | [dynamo.ts](api/src/store/dynamo.ts), [service.ts](api/src/domain/service.ts) |
| Shelter need drops mid-route | `TransactWriteItems` checks `needs[item] >= qty` atomically, returning `409 NEED_CHANGED` with `canDeliver` so the volunteer splits cleanly. | [service.ts](api/src/domain/service.ts) |
| Stale shelter update or missed alert | `PUT /api/shelters/:id/needs` enforces `expectedNeedsVersion` and appends alerts to every active run en route there. | [service.ts](api/src/domain/service.ts) |
| Volunteer closes tab during a 90s hold | Dual expiry ("the thread frayed"): lazy sweep on reads plus an EventBridge rule firing the sweeper Lambda every minute. | [sweeper.ts](api/src/handlers/sweeper.ts) |
| Flaky night-time 4G retries | Client sends `requestId` on every mutation; DynamoDB caches responses for 24h (`ttl`) so retries never double-apply. | [service.ts](api/src/domain/service.ts) |
| Lost or miscounted stock after splits | `GET /api/audit` verifies `logged == available + held + claimed + inTransit + delivered + voided`. | [ledger.ts](api/src/domain/ledger.ts) |

All concurrency logic runs behind a single `Store` interface ([types.ts](api/src/store/types.ts)) with `DynamoStore` on AWS and an atomic `MemoryStore` for zero-AWS local development and Vitest CI.

---

## AWS architecture (`ap-south-1`)

Defined cleanly with AWS SAM in [infra/template.yaml](infra/template.yaml) (full diagram in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)):

- **AWS Amplify Hosting** — Serves the React + Vite frontend with an SPA deep-link rewrite rule.
- **Amazon API Gateway (HTTP API v2)** — Routes `/api/*` with CORS and cost-guard throttling (`20 req/s` rate, `40` burst).
- **AWS Lambda (Node.js 22, arm64, 256 MB, 15s timeout, 7-day logs)** — Runs `ApiFunction` and `SweeperFunction`.
- **Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, TTL)** — Conditional updates, `TransactWriteItems`, 7-day activity event TTL, and 24-hour idempotency TTL.
- **Amazon EventBridge (`rate(1 minute)`)** — Triggers `SweeperFunction` every 60 seconds.

---

## Run locally (no AWS account required)

```bash
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- API (`MemoryStore` wrapping the exact Lambda handler): `http://localhost:3001`

### Verification & race suite

```bash
npm run typecheck     # Strict TypeScript across shared, api, and web
npm test              # Vitest concurrency, expiry, split-delivery, and ledger suite (7/7)
npm run test:race     # 20-way concurrent claim race against MemoryStore
```

Run the 20-way race against the live AWS API (latest proof saved in [docs/live-race-result.txt](docs/live-race-result.txt)):

```bash
npm run test:race -- https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com
```

---

## Deploy & post-judging

```powershell
# Authenticate AWS CLI for ap-south-1
aws login --region ap-south-1

# Deploy backend stack + frontend
.\scripts\deploy-all.ps1
```

For post-hackathon lockdown (`DemoMode=false`, PIN rotation), AWS Budgets setup, or full stack teardown, see [docs/AFTER_JUDGING.md](docs/AFTER_JUDGING.md).

---

**Team Vector** · Shreyansh Jain & Anvesha Chauhan · [MIT License](LICENSE)
