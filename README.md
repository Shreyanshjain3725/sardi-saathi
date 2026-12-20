# Sardi Saathi

> Race-safe winter relief coordination built on AWS — every blanket finds a cold night.

**Live Web App:** https://main.d2alsl49hxizoo.amplifyapp.com  
**Live API:** https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com  
**GitHub Repo:** https://github.com/Shreyanshjain3725/sardi-saathi  
**Demo Video:** `https://youtu.be/<paste-demo-video-link>` *(under 3 min, recorded per [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md))*  
**Judge PIN for Shelters:** `2026` *(configured at deploy time via `CoordinatorPin`; no default PIN is stored in `infra/template.yaml`)*

---

It is 10:30 PM in Delhi and the thermometer has dipped to 6°C. At Rajesh uncle's garage in Karol Bagh, six washed blankets are tied up in an old rice sack. Across town, Yamuna Bazar Night Shed is eighteen blankets short. Two volunteers on patchy 4G tap the same bundle at the same second — and while one of them is halfway down Ring Road, eight walk-in blankets arrive at the shelter.

**Sardi Saathi** (सर्दी साथी — "winter companion") is Team Vector's build of the *Blanket Run* idea for **Winter Hacks** (WeMakeDevs x AWS Builder Center, Dec 2026). We built it for the messy part of winter relief: keeping stock honest when people move fast on cold nights.

Built by **Shreyansh Jain** and **Anvesha Chauhan** (Team Vector) · License: [MIT](LICENSE)

> **Sample data note:** All people, collection points, shelters, and quantities in the default dataset are fictional sample data for the demo.

---

## Screenshots (360px mobile & desktop)

| Tonight’s Quilt | Conflict screen (409) | Mid-route need change |
| --- | --- | --- |
| ![Tonight's Quilt at 360px](docs/screenshots/01-tonights-quilt.png) | ![Conflict modal with alternatives](docs/screenshots/02-conflict-screen.png) | ![My Run need-changed banner](docs/screenshots/03-my-run-need-changed.png) |

| Night Desk & Ledger Stamp | Demo Director 20-way race |
| --- | --- |
| ![Night Desk with Ledger balanced stamp](docs/screenshots/04-night-desk-ledger.png) | ![Demo Director 20-way race result](docs/screenshots/05-demo-race-result.png) |

---

## How it works on a cold night

1. **Tonight’s Quilt (`/`)** — Every shelter appears as a kantha quilt block made of small squares, one per unit of need. Delivered items stitch in with teal cloth, items in transit glow in the carrying volunteer's thread colour, and open needs show dashed running-stitch outlines above an offline-safe SVG **Yarn Map**.
2. **Collection Points (`/points`)** — Volunteers browse bundles with handwritten donor notes and wait times, place a **90-second soft hold** while checking space in their cycle, auto, or car, and tap **Confirm claim** to lock a 40-minute pickup window.
3. **My Run (`/run`)** — Ordered pickup and drop-off stops with plain-word urgency (*"18 blankets short, 6°C tonight, last delivery 48 hrs ago"*), pickup confirmation, a 4-digit shelter delivery code check, mid-route alert banners, one-tap re-planning, split delivery, and WhatsApp run sharing.
4. **Shelters (`/shelters`)** — Coordinators update needs with steppers (protected by `expectedNeedsVersion` and the coordinator PIN) and show the 4-digit code to volunteers at drop-off.
5. **Log a Donation (`/log`)** — Big-button quick-add form alongside a deterministic WhatsApp message parser.
6. **Night Desk (`/desk`)** — Live activity feed in plain human sentences, frayed-hold releases, collision counter, cold-night temperature slider, a **Served by DynamoDB** badge, and the stitched **Ledger balanced** audit table.
7. **Behind the stitches (`/behind`)** — Linked from the Night Desk footer; draws the AWS pipeline in Kantha SVG style alongside live readouts from `GET /api/health`.
8. **Demo Director (`/demo`)** — Six numbered buttons (`DEMO_MODE=true`) so judges and viewers can watch the entire story — including a live 20-way claim race — in one browser.

---

## Solving the hard part

- **Single-winner conditional writes:** Every transition (`AVAILABLE → HELD → CLAIMED → PICKED_UP → DELIVERED`) runs a DynamoDB conditional `UpdateItem` checking both `status` and `version`. If someone else got there first, the API returns HTTP `409` with who took it and the three closest alternative bundles — turning a race into *"Arrey, Meera got this one 4 seconds ago. Here are the next closest."*
- **Atomic split deliveries:** Drop-offs run inside `TransactWriteItems` across the bundle, shelter need counter, optional split child bundle, and event log. If a shelter's need drops below what a volunteer carries, `409 NEED_CHANGED` pauses the drop so the volunteer can deliver what fits and carry the remainder to the next urgent shelter.
- **Live need-change alerts:** Updating shelter needs checks `expectedNeedsVersion` and immediately flags active runs heading there so the volunteer sees a banner on their next 4-second poll.
- **Expired threads fray automatically:** Unconfirmed 90-second holds and 40-minute pickup windows return to `AVAILABLE` both lazily on reads and every minute via an EventBridge-scheduled sweeper Lambda.
- **Idempotent mobile retries:** Every mutating call sends a client `requestId` cached in DynamoDB (24h TTL) so flaky night-time connections never double-apply an action.
- **Conserved ledger (`GET /api/audit`):** Quantities are credited at donation time and never duplicated on splits, keeping `logged == available + held + claimed + inTransit + delivered + voided`.

All concurrency rules live behind a single `Store` interface (`api/src/store/types.ts`) with `DynamoStore` for AWS and an atomic `MemoryStore` for zero-AWS local development and testing.

---

## AWS architecture (`ap-south-1`)

Defined with AWS SAM in `infra/template.yaml` (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)):

- **AWS Amplify Hosting** — Serves the React + Vite frontend with an SPA deep-link rewrite rule.
- **Amazon API Gateway (HTTP API v2)** — Routes `/api/*` with CORS and cost-guard throttling (`20 req/s`, `40` burst).
- **AWS Lambda (Node.js 22, arm64, 256 MB, 15s timeout, 7-day logs)** — Runs the API handler and the 1-minute sweeper function.
- **Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, TTL)** — Conditional updates, `TransactWriteItems`, 7-day event TTL, and 24-hour idempotency TTL.
- **Amazon EventBridge (`rate(1 minute)`)** — Triggers the sweeper Lambda every minute.

---

## Run locally (no AWS account needed)

```bash
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- API (`MemoryStore` wrapping the same Lambda handler): `http://localhost:3001`

### Verification commands

```bash
npm run typecheck     # Strict TypeScript across shared, api, and web
npm test              # Vitest concurrency, expiry, split-delivery, and ledger suite
npm run test:race     # 20-way concurrent claim race against MemoryStore
```

Run the 20-way race against the live AWS API:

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

For post-hackathon lockdown, disabling `DEMO_MODE`, rotating `CoordinatorPin`, setting an AWS Budgets alert, or tearing down the stack, see [docs/AFTER_JUDGING.md](docs/AFTER_JUDGING.md).
