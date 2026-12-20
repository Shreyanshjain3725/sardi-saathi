<div align="center">

# Sardi Saathi · सर्दी साथी

**Every blanket finds a cold night.**

Race-safe winter relief coordination built on AWS for **Winter Hacks** (WeMakeDevs × AWS Builder Center)  
by **Team Vector** — Shreyansh Jain & Anvesha Chauhan

<br />

| Live Web App | Live API | Demo Video | GitHub Repo |
| :---: | :---: | :---: | :---: |
| [main.d2alsl49hxizoo.amplifyapp.com](https://main.d2alsl49hxizoo.amplifyapp.com) | [jq9g62qbfk.execute-api.ap-south-1.amazonaws.com](https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com) | [Watch 2:25 Demo on YouTube](https://youtu.be/6h-U1S8dDdg) | [Shreyanshjain3725/sardi-saathi](https://github.com/Shreyanshjain3725/sardi-saathi) |

</div>

> [!NOTE]
> **Testing `/shelters`?** Use Coordinator PIN **`2026`** (passed at deploy time via `CoordinatorPin` — no default PIN is stored in [infra/template.yaml](infra/template.yaml)).  
> **Sample data:** All names, collection points, shelters, and quantities in the default dataset are fictional demo data.

---

## Why we built this

It is 10:30 PM in Delhi and the temperature has dropped to 6°C. At Rajesh uncle's garage in Karol Bagh, six washed blankets sit tied inside a rice sack. Across town, Yamuna Bazar Night Shed is eighteen blankets short.

Putting donations into a spreadsheet is easy. Keeping the numbers honest on a cold night is where things fall apart: two volunteers on patchy 4G tap the same bundle at the same second, or a shelter gets walk-in donations while someone is already halfway down Ring Road.

**Sardi Saathi** ("winter companion") is our take on the *Blanket Run* idea. Instead of a sterile dashboard, we built it around a warm, hand-stitched **Kantha Night** look — every shelter is a quilt block filled in one real delivery at a time.

---

## Watch the demo

- **YouTube walkthrough:** https://youtu.be/6h-U1S8dDdg
- **Script & timestamps:** [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)

---

## A look inside

### Mobile volunteer flow (`360×780`)

| Tonight’s Quilt (`/`) | Conflict recovery (`409`) | Mid-route need change (`/run`) |
| :---: | :---: | :---: |
| ![Tonight's Quilt at 360px](docs/screenshots/01-tonights-quilt.png) | ![Conflict modal with 3 closest alternatives](docs/screenshots/02-conflict-screen.png) | ![My Run mid-route need-changed banner](docs/screenshots/03-my-run-need-changed.png) |
| *Every shelter shown as a quilt block, one square per unit of need.* | *When someone beats you to a bundle, you get the 3 closest alternatives.* | *If a shelter's need drops mid-route, an alert lets you split cleanly.* |

### Night Desk & 20-way race (`1280×720`)

| Night Desk & Stitched Ledger (`/desk`) | Demo Director — 20-Way Race (`/demo`) |
| :---: | :---: |
| ![Night Desk with Ledger balanced stamp](docs/screenshots/04-night-desk-ledger.png) | ![Demo Director 20-way race showing 1 winner and 19 rejections](docs/screenshots/05-demo-race-result.png) |
| *Plain-English activity feed, collision counter, and the balanced ledger stamp.* | *Twenty parallel claim attempts on one bundle: 1 winner, 19 clean `409`s.* |

---

## Walk through the app

| Screen | Route | What happens there |
| :--- | :--- | :--- |
| **Tonight’s Quilt** | `/` | Every shelter renders as a kantha quilt block made of small squares — one per unit of need. Delivered items stitch in with teal cloth, in-transit bundles outline in the volunteer's thread colour, and unmet needs sit as dashed running stitches above an offline-safe SVG **Yarn Map**. |
| **Collection Points** | `/points` | Browse bundles complete with handwritten donor notes (*"Washed, folded in a rice sack. Smells faintly of Dettol."*). Put a **90-second soft hold** on a bundle while checking space on your cycle, auto, or car, then tap **Confirm claim** to lock a 40-minute pickup window. |
| **My Run** | `/run` | Ordered pickup and drop-off stops with plain-word urgency (*"Why this shelter? 18 blankets short, 6°C tonight, last delivery 2 days ago"*). Includes pickup confirmation, a 4-digit shelter delivery code check, mid-route alert banners, one-tap re-planning, split delivery, WhatsApp sharing, and a print-ready run card. |
| **Shelters** | `/shelters` | Coordinators update tonight's needs with steppers (guarded by `expectedNeedsVersion` and the coordinator PIN) and show the 4-digit code to volunteers at drop-off. |
| **Log a Donation** | `/log` | A quick-add form built for 15-second entry, paired with a deterministic WhatsApp message intake parser. |
| **Night Desk** | `/desk` | Live activity feed written in plain sentences, frayed-hold releases, collision counter, a cold-night temperature slider, the **Served by DynamoDB** status chip, and the stitched **Ledger balanced** audit table. |
| **Behind the stitches** | `/behind` | Linked from the Night Desk footer. Draws the live AWS pipeline in Kantha SVG style alongside real-time telemetry from `GET /api/health`. |
| **Demo Director** | `/demo` | Six numbered buttons (`DEMO_MODE=true`) so anyone can replay a ghost grab, a live 20-way parallel claim race, a mid-route shelter need drop, and a 90-second hold expiry right from one browser. |

---

## The hard part: keeping stock honest

Most apps break when two people act at once or a network blinks halfway through a request. Here is how Sardi Saathi handles those nights:

| What goes wrong | How we handle it | Where in code |
| :--- | :--- | :--- |
| Two volunteers claim the same bundle | Conditional `UpdateItem` checks `status` and `version = :expected`. Losers get a `409` saying who got it, plus the 3 nearest alternatives. | [dynamo.ts](api/src/store/dynamo.ts), [service.ts](api/src/domain/service.ts) |
| A shelter's need drops mid-route | `TransactWriteItems` checks `needs[item] >= qty` atomically, returning `409 NEED_CHANGED` with `canDeliver` so the volunteer can split the drop cleanly. | [service.ts](api/src/domain/service.ts) |
| Stale shelter update or missed alert | `PUT /api/shelters/:id/needs` enforces `expectedNeedsVersion` and appends alerts to every active run headed to that shelter. | [service.ts](api/src/domain/service.ts) |
| Someone closes their tab during a 90s hold | Dual expiry ("the thread frayed"): lazy sweep on reads plus an EventBridge rule running the sweeper Lambda every minute. | [sweeper.ts](api/src/handlers/sweeper.ts) |
| Flaky night-time 4G retries | Every mutation carries a client `requestId`; DynamoDB caches the response for 24 hours (`ttl`) so retries never double-apply. | [service.ts](api/src/domain/service.ts) |
| Lost or miscounted stock after splits | `GET /api/audit` checks that `logged == available + held + claimed + inTransit + delivered + voided`. | [ledger.ts](api/src/domain/ledger.ts) |

All concurrency rules sit behind a single `Store` interface ([types.ts](api/src/store/types.ts)) — backed by `DynamoStore` on AWS and an atomic `MemoryStore` for zero-AWS local development and Vitest CI.

<details>
<summary><strong>Latest live DynamoDB 20-way race result</strong> (from <a href="docs/live-race-result.txt">docs/live-race-result.txt</a>)</summary>

```json
{
  "bundleId": "b-102",
  "attempts": 20,
  "winners": 1,
  "conflicts": 19,
  "otherErrors": 0,
  "winnerName": "Aarav",
  "durationMs": 6201,
  "sampleConflictMessage": "Arrey, Aarav claimed this one 1 second ago. Here are the next closest."
}
```

- **MemoryStore:** `winners=1`, `conflicts=19`, `otherErrors=0`, ledger balanced `true` (`23 ms`)
- **Live AWS HTTP burst & DynamoDB `/api/demo/race`:** `winners=1`, `conflicts=19`, `otherErrors=0`, ledger balanced `true` (`152/152`)

</details>

---

## AWS architecture (`ap-south-1`)

The entire backend stack is defined with AWS SAM in [infra/template.yaml](infra/template.yaml) (full write-up and key layout in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

```mermaid
flowchart LR
  Web["React + Vite Web App\n(Kantha Night UI)"] --> Amplify["AWS Amplify Hosting"]
  Web -- "JSON + requestId" --> HttpApi["API Gateway\nHTTP API v2"]
  HttpApi --> ApiLambda["ApiFunction\nLambda · Node.js 22 · arm64"]
  ApiLambda --> DDB[("DynamoDB\nSingle table · PAY_PER_REQUEST · TTL")]
  EB["EventBridge\nrate(1 minute)"] --> SweepLambda["SweeperFunction\nLambda · Node.js 22 · arm64"]
  SweepLambda --> DDB
```

| Service | Role in Sardi Saathi |
| :--- | :--- |
| **AWS Amplify Hosting** | Serves the React + Vite frontend with an SPA deep-link rewrite rule. |
| **Amazon API Gateway (HTTP API v2)** | Routes `/api/*` with CORS and cost-guard throttling (`20 req/s` rate, `40` burst). |
| **AWS Lambda** | `ApiFunction` and `SweeperFunction` on Node.js 22 (`arm64`, 256 MB, 15s timeout, 7-day logs). |
| **Amazon DynamoDB** | Single table (`PAY_PER_REQUEST`, TTL) for conditional updates, `TransactWriteItems`, 7-day activity event TTL, and 24-hour idempotency TTL. |
| **Amazon EventBridge** | `rate(1 minute)` schedule firing `SweeperFunction` every 60 seconds. |

---

## Run it locally (no AWS account required)

```bash
npm install
npm run dev
```

| Service | Local URL |
| :--- | :--- |
| Web UI | `http://localhost:5173` |
| API (`MemoryStore` wrapping the exact Lambda handler) | `http://localhost:3001` |

### Checks & race suite

```bash
npm run typecheck     # Strict TypeScript across shared, api, and web
npm test              # Vitest concurrency, expiry, split-delivery, and ledger suite (7/7)
npm run test:race     # 20-way concurrent claim race against MemoryStore
```

Want to fire the 20-way race against the live AWS API? (Latest saved output lives in [docs/live-race-result.txt](docs/live-race-result.txt).)

```bash
npm run test:race -- https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com
```

---

## Deploy & after judging

```powershell
# Authenticate AWS CLI for ap-south-1
aws login --region ap-south-1

# Deploy backend stack + frontend
.\scripts\deploy-all.ps1
```

For post-hackathon lockdown (`DemoMode=false`, PIN rotation), AWS Budgets setup, or full stack teardown, see [docs/AFTER_JUDGING.md](docs/AFTER_JUDGING.md).

---

<div align="center">

**Team Vector** · Shreyansh Jain & Anvesha Chauhan · [MIT License](LICENSE)

*Every blanket finds a cold night.*

</div>
