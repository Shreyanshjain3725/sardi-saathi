# Sardi Saathi — Build Plan

Team Vector (Shreyansh Jain, Anvesha Chauhan) · Winter Hacks (WeMakeDevs x AWS Builder Center)
Hard deadline: Sunday 20 Dec 2026, midnight IST.

## 1. Core Thesis
The heart of Sardi Saathi is keeping donated stock accurate under contention and changing shelter needs:
- Conditional-write state machine (`AVAILABLE -> HELD -> CLAIMED -> PICKED_UP -> DELIVERED`) with 90s soft holds and 40m pickup windows.
- `TransactWriteItems` on delivery with split-delivery conservation when a shelter's need drops mid-route.
- Optimistic locking on shelter needs (`expectedNeedsVersion`) that alerts en-route volunteers.
- Idempotent mutating calls via client `requestId`.
- Ledger invariant (`GET /api/audit`) proving every logged item is conserved across statuses.

## 2. Folder Structure
```
sardi-saathi/
├── shared/          # Shared TypeScript types, city config, urgency math, seed data
├── api/             # Domain logic, Store interface (memory + DynamoDB), Lambda handlers, local dev server
│   ├── src/
│   │   ├── store/   # types.ts, memory.ts, dynamo.ts, factory.ts
│   │   ├── domain/  # service.ts, planner.ts, ledger.ts, parser.ts, seed.ts
│   │   ├── handlers/# api.ts, sweeper.ts
│   │   └── local.ts # Zero-AWS HTTP server wrapping the exact Lambda handler
│   └── test/        # Vitest concurrency, expiry, split-delivery, ledger, idempotency tests
├── web/             # React 18 + Vite + TypeScript + plain CSS (Kantha Night design system)
│   └── src/
│       ├── i18n/    # English / Hindi strings (short, plain, marked for review)
│       ├── styles/  # kantha.css design tokens, paper/wool textures, stitch animations
│       ├── icons/   # Custom inline SVG icon set + wordmark + yarn map
│       ├── api/     # Typed client with requestId idempotency + 4s polling hook
│       ├── state/   # App context (volunteer identity, language, PIN, connectivity)
│       └── pages/   # QuiltBoard, CollectionPoints, MyRun, Shelters, LogDonation, NightDesk, DemoDirector
├── infra/           # AWS SAM template.yaml (ap-south-1) + samconfig.toml.example
├── scripts/         # deploy-api.sh, deploy-web.sh, cleanup.sh, race.ts
└── docs/            # PLAN.md, DECISIONS.md, ARCHITECTURE.md, DEMO_SCRIPT.md, SUBMISSION.md
```

## 3. Phases
1. **Scaffold & Shared Core**: monorepo workspaces (`shared`, `api`, `web`), gitignore, `.env.example`, types, Delhi sample city config, item metadata, urgency calculator, seed dataset.
2. **Backend Store & Domain Engine (P0 + P1)**: single `Store` interface with DynamoDB and atomic in-memory implementations; conditional transitions, hold/claim/pickup, split delivery transactions, shelter needs versioning & run alerts, lazy + scheduled expiry sweeper, idempotency cache, audit ledger, Demo Director endpoints, deterministic WhatsApp message parser.
3. **Tests & Race Harness**: Vitest suite covering all 8 concurrency/invariant rules + `npm run test:race` (20-way race against memory store and optional DynamoDB URL).
4. **Frontend — Kantha Night (P0)**: design tokens, Fraunces/Hind/Caveat fonts, wool-grain SVG noise, stitched needle-and-thread logo, mobile-first Night mode shell with 360px thumb nav, identity bar, Collection Points, Hold->Claim countdown + friendly 409 conflict screen, My Run (pickup + 4-digit code drop-off), Shelters (needs editor + code display + incoming runs), Log Donation quick-add.
5. **Frontend — Wow Features (P1)**: Tonight's Quilt home board with animated SVG stitch-in patches, Night Desk (wide two-column feed, frayed claims, collision counter, ledger audit stamp, cold-night slider), Yarn SVG Map with animated running-stitch route, Mid-route need change banner + one-tap re-plan + split delivery UI, Demo Director (`/demo`) with 6 numbered controls, Hindi/English toggle, WhatsApp share link, offline/retry banner.
6. **AWS Infra & Scripts**: SAM `template.yaml` (HTTP API, API Lambda, Sweeper Lambda, DynamoDB PAY_PER_REQUEST with TTL, EventBridge 1-min schedule, ap-south-1), esbuild packaging, `deploy-api.sh`, `deploy-web.sh`, `cleanup.sh`. Check AWS credentials and deploy if configured.
7. **Browser QA**: Click through full story at 360x780 and 1280x800, verify Demo Director 20-way race, conflict screen, mid-route need change, split delivery, ledger balanced. Fix issues found.
8. **Docs & Final Polish**: README, ARCHITECTURE (Mermaid), DEMO_SCRIPT (2:45), SUBMISSION (150 words), DECISIONS.

## 4. Risks & Mitigations
- **DynamoDB conditional vs memory parity**: Keep all concurrency rules behind the `Store` interface with explicit version checks and transaction semantics so tests exercise identical error shapes (`409` with current holder + 3 nearest alternatives, `NEED_CHANGED` with `canDeliver`).
- **Windows shell quirks**: Use Node scripts alongside `.sh` deploy scripts where helpful; keep `npm run dev` purely cross-platform via Node/Vite.
- **AWS credentials / SAM CLI availability**: If `aws` or `sam` is not logged in or installed, prepare the complete tested SAM template and exact deploy commands so the user can deploy immediately after authenticating.
- **Scope creep before midnight**: Cut P2 extras before touching any P0/P1 or Demo Director feature. Do deterministic message intake parser as a lightweight bonus only after P0/P1 are rock solid.
