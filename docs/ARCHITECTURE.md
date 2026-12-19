# Sardi Saathi — Architecture

Sardi Saathi uses a serverless, zero-idle-cost AWS architecture in `ap-south-1` defined with AWS SAM (`infra/template.yaml`).

```mermaid
flowchart LR
  subgraph Client["Volunteer & Desk Browsers (360px mobile + desktop)"]
    Web["React 18 + Vite PWA\n(Kantha Night UI)"]
  end

  Amplify["AWS Amplify Hosting\n(static build)"]
  HttpApi["API Gateway\nHTTP API v2"]
  ApiLambda["API Lambda\nNode.js 22 · arm64"]
  SweepLambda["Sweeper Lambda\nNode.js 22 · arm64"]
  EB["EventBridge Rule\nrate(1 minute)"]
  DDB[("DynamoDB Single Table\nPK / SK · On-Demand\nTTL: ttl")]

  Web -- "Static assets" --> Amplify
  Web -- "JSON + requestId\n4s GET /api/state poll" --> HttpApi
  HttpApi --> ApiLambda
  ApiLambda -- "UpdateItem (version check)\nTransactWriteItems (delivery)\nIdempotency cache" --> DDB
  EB -- "Every 1 min" --> SweepLambda
  SweepLambda -- "Expire 90s holds &\n40m claims" --> DDB
```

## AWS services mapping

| Service | What it does in Sardi Saathi | Why we chose it |
| --- | --- | --- |
| AWS Amplify Hosting | Serves the built React + Vite frontend over HTTPS. | Fast manual zip deploys, zero server upkeep, global CDN. |
| Amazon API Gateway (HTTP API v2) | Routes `/api/*` requests with CORS to the API Lambda. | Cheaper and lower-latency than REST API v1 for JSON microservices. |
| AWS Lambda (`sardi-saathi-api`, Node 22 arm64) | Runs all domain rules, conditional writes, urgency scoring, run planning, and ledger audit. | Zero cost when idle; esbuild bundle starts quickly on arm64. |
| AWS Lambda (`sardi-saathi-sweeper`, Node 22 arm64) | Releases expired 90s holds and 40m claims back to `AVAILABLE`. | Ensures stale threads fray even if no volunteer is actively polling. |
| Amazon EventBridge (`rate(1 minute)`) | Fires the sweeper Lambda once every minute. | Decoupled managed cron with zero extra infrastructure. |
| Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, TTL) | Stores points, shelters, bundles, runs, volunteers, events, ledger totals, and idempotency records. | Supports atomic `TransactWriteItems` and strong conditional writes at near-zero hackathon cost. |
| AWS SAM (open source) | Defines the entire backend stack in `infra/template.yaml`. | Repeatable single-command deploy and teardown (`sam deploy` / `sam delete`). |

## Live health & "Behind the stitches" (`/behind`)

To make the AWS stack directly visible during demos and judging, `GET /api/health` returns:
- `store` (`"dynamodb"` or `"memory"`)
- `region`, `tableName`, `functionName`, `memorySizeMb`, `demoMode`
- `sweeper`: `{ lastRunAt, lastReleasedCount, schedule }` (written to `META#SYSTEM` on every scheduled sweep)
- `serverTime`

The `/behind` page (linked from the Night Desk footer) renders a Kantha-style inline SVG diagram and live values from `/api/health`. On the Night Desk, a small **Served by DynamoDB** chip appears next to the ledger stamp whenever the live store is DynamoDB.

## Single-table key layout

| Entity | PK | SK | Notes |
| --- | --- | --- | --- |
| System Meta | `META#SYSTEM` | `META#SYSTEM` | `stateVersion`, `tonightLowC`, `collisionsCaught`, `frayedCount` |
| Ledger Totals | `LEDGER#TOTALS` | `LEDGER#TOTALS` | Cumulative logged units per item type (never bumped on splits) |
| Collection Point | `POINT#<id>` | `POINT#<id>` | Seeded donation points |
| Shelter | `SHELTER#<id>` | `SHELTER#<id>` | `needs`, `deliveredTonight`, `needsVersion`, `deliveryCode` |
| Bundle | `BUNDLE#<id>` | `BUNDLE#<id>` | `status`, `version`, `heldBy`, `holdExpiresAt`, `parentId` |
| Run | `RUN#<id>` | `RUN#<id>` | Ordered stops, `alerts[]`, `threadColor` |
| Volunteer | `VOL#<id>` | `VOL#<id>` | First name, thread colour, vehicle |
| Activity Event | `EVENT#<iso>#<id>` | `EVENT#<id>` | Human-readable log (`ttl`: 7 days) |
| Idempotency Key | `IDEMP#<requestId>` | `IDEMP#<requestId>` | Cached API response (`ttl`: 24 hours) |

## Concurrency model

1. **Bundle transition**: `ConditionExpression: attribute_exists(PK) AND #ver = :expectedVer AND #st IN (...)`.
2. **Shelter needs update**: `ConditionExpression: attribute_exists(PK) AND needsVersion = :expected`.
3. **Delivery transaction**: `TransactWriteItems` checks bundle status/version AND `shelter.needs.#item >= :deliverQty`, atomically updates bundle + shelter + optional split child + events.
4. **Offline parity**: `MemoryStore` implements the exact same `Store` interface and throws `ConditionalConflictError` synchronously on mismatch, allowing tests and `npm run dev` to reproduce real contention without AWS credentials.
