# Sardi Saathi

**Every blanket finds a cold night.**

It is 10:30 PM on a 6°C Delhi night. Rajesh uncle’s garage in Karol Bagh has six washed blankets sitting in a rice sack. Across town, Yamuna Bazar Night Shed is eighteen blankets short. Two volunteers on patchy 4G both tap the same bundle at the same time — and halfway to the shelter, the coordinator learns that eight walk-in blankets just arrived.

**Sardi Saathi** (सर्दी साथी — "winter companion") is Team Vector’s build of the *Blanket Run* idea for **Winter Hacks** (WeMakeDevs x AWS Builder Center, Dec 2026). It turns scattered donations into accurate, race-free night deliveries.

Team Vector: **Shreyansh Jain** and **Anvesha Chauhan**.

> Note: All names, collection points, shelters, and quantities in the default dataset are **sample data** created for the hackathon demo.

---

## How it works

1. **Tonight’s Quilt (`/`)** — Home screen where every shelter is a kantha quilt block made of small squares (one per unit of need). Delivered patches fill in with stitched teal fabric, in-transit bundles outline in the carrying volunteer’s thread colour, and unmet needs show dashed running-stitch outlines. Includes an offline-safe SVG **Yarn Map** with animated route lines.
2. **Collection Points (`/points`)** — Browse donations with handwritten donor notes and wait times. Tap **Hold for 90s** to place a soft lock while checking your bag, then **Confirm claim** to lock it into your run for 40 minutes.
3. **My Run (`/run`)** — Ordered pickup and drop-off stops with plain-word urgency reasoning (*"Why this shelter? 18 blankets short, 6°C tonight, last delivery 48 hrs ago."*), pickup confirmation, 4-digit shelter delivery code check, mid-route need-change alert banner, one-tap re-plan, split delivery modal, WhatsApp share link, and printable run card.
4. **Shelters (`/shelters`)** — Coordinator needs editor with steppers, optimistic version locking (`expectedNeedsVersion`), incoming runs view, and the 4-digit delivery code to show volunteers at drop-off.
5. **Log a Donation (`/log`)** — Big-button quick-add form (works in under 15 seconds) plus a deterministic WhatsApp message intake parser.
6. **Night Desk (`/desk`)** — Wide two-column lead console with live human-sentence activity feed, frayed holds list, collisions caught counter, cold-night temperature slider, and the stitched **Ledger balanced** audit table.
7. **Demo Director (`/demo`)** — Six numbered buttons (enabled when `DEMO_MODE=true`) that let you record the entire story — including a live 20-way parallel claim race — from one browser.

---

## The hard part (and how we solved it)

Keeping stock accurate when two volunteers reach for the same bundle or a shelter’s needs drop mid-route is the entire point of Sardi Saathi:

- **Single-winner conditional writes**: Every bundle transition (`AVAILABLE -> HELD -> CLAIMED -> PICKED_UP -> DELIVERED`) runs a DynamoDB conditional `UpdateItem` checking both `status` and `version = :expected`. On conflict, the API returns HTTP `409` with who got it and the 3 nearest alternative bundles of the same item type. The UI shows a warm recovery screen (*"Arrey, Meera got this one 4 seconds ago. Here are the next closest."*), never a cryptic error toast.
- **Atomic delivery & split-delivery conservation**: Drop-offs use `TransactWriteItems` across the bundle, shelter need counter, optional split child bundle, and activity event log. If a shelter’s need dropped from 18 to 4 while a volunteer carried 6 blankets, the API returns `409 NEED_CHANGED` with `canDeliver: 4` and redirect options. Confirming a split delivers 4 and keeps 2 as a child `PICKED_UP` bundle redirected to the next most urgent shelter.
- **Optimistic shelter needs + proactive alerts**: Updating needs requires `expectedNeedsVersion`. Any drop flags every active run en route to that shelter (`run.alerts[]`) so volunteers see a banner on their next 4-second poll.
- **Dual expiry ("the thread frayed")**: Expired 90-second holds and 40-minute unpicked claims return to `AVAILABLE` both lazily on reads and every minute via an EventBridge-scheduled sweeper Lambda.
- **Idempotency**: Every mutating request includes a client `requestId` cached in DynamoDB (24h TTL) so flaky mobile retries return the original result without double-applying.
- **Ledger invariant (`GET /api/audit`)**: Total logged quantities per item type are tracked strictly at donation time and never on split children, proving `logged == available + held + claimed + inTransit + delivered + voided`.

All concurrency-critical operations sit behind one `Store` interface (`api/src/store/types.ts`) with two implementations: `DynamoStore` for AWS and `MemoryStore` for zero-AWS local development and testing.

---

## AWS services used

- **AWS Lambda (Node.js 22, arm64)** — API handler and 1-minute sweeper function, bundled with esbuild.
- **Amazon API Gateway (HTTP API v2)** — Low-latency CORS-enabled REST endpoints.
- **Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, TTL)** — Conditional updates, `TransactWriteItems`, 7-day event TTL, 24-hour idempotency TTL.
- **Amazon EventBridge Scheduler Rule (`rate(1 minute)`)** — Triggers the sweeper Lambda to fray expired holds and claims.
- **AWS Amplify Hosting** — Static frontend hosting (S3 fallback documented in `scripts/deploy-web.sh`).
- **AWS SAM (open source)** — Infrastructure-as-code definition in `infra/template.yaml`.

Region: `ap-south-1` (Mumbai). Designed to stay within free tier / near-zero cost.

---

## Run locally (no AWS account required)

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- API (local wrapper invoking the exact Lambda handler with `MemoryStore`): `http://localhost:3001`
- Coordinator PIN (dev default): `2026`
- Demo Director: `http://localhost:5173/demo`

### Tests & 20-way race check

```bash
npm test              # Vitest suite (races, expiry, NEED_CHANGED, split delivery, idempotency, ledger, parser)
npm run test:race     # Standalone 20-way concurrent claim race against MemoryStore
```

To run the race script against a deployed AWS API:

```bash
npm run test:race -- https://<api-id>.execute-api.ap-south-1.amazonaws.com
```

---

## Deploy to AWS

```bash
# 1. Configure AWS CLI credentials for ap-south-1
aws configure

# 2. Build and deploy API, DynamoDB table, and EventBridge sweeper via SAM
bash scripts/deploy-api.sh

# 3. Build and package frontend for Amplify Hosting (or S3 fallback)
bash scripts/deploy-web.sh https://<api-id>.execute-api.ap-south-1.amazonaws.com

# Cleanup when finished
bash scripts/cleanup.sh
```

---

## Honest limitations

- Lightweight identity (first name + thread colour + shared coordinator PIN) instead of Amazon Cognito phone-OTP auth.
- Polling every 4 seconds instead of WebSockets (see `docs/DECISIONS.md`).
- Manual cold-night temperature slider by default (live weather fetch can be layered in with a 30-minute DynamoDB cache).
- Haversine straight-line distance estimates rather than live traffic routing.
- Sample Hindi strings in `web/src/i18n/strings.ts` are marked for native-speaker review before public use.
- All demo data is fictional and labelled as sample data in the interface.
