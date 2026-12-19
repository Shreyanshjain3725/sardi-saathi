# Architecture & Product Decisions

## 1. Polling every 4 seconds instead of WebSockets
- **Choice**: `GET /api/state` polled every 4s from a small custom hook (`useLiveState`), returning a full snapshot, monotonic state version, and `serverTime`.
- **Why**: API Gateway WebSocket APIs require a connection table, connect/disconnect Lambdas, and careful reconnection handling on flaky mobile networks. On a cold night with 2G/3G drops, a plain GET poll naturally recovers, returns consistent server timestamps for hold countdowns, costs pennies on free tier, and keeps the backend to one HTTP API + one table.
- **Tradeoff**: Up to 4s lag for passive viewers (e.g., Night Desk). For active contention (two volunteers claiming the same bundle), correctness is enforced server-side by DynamoDB conditional writes — never by polling speed.

## 2. Single-table DynamoDB design with a pluggable Store interface
- **Choice**: One DynamoDB table (`PK`/`SK`, `PAY_PER_REQUEST`, TTL attribute `ttl`) for `CollectionPoint`, `Shelter`, `Bundle`, `Run`, `Volunteer`, `Event`, `Meta`, and `Idempotency`. Domain logic talks exclusively to a `Store` interface implemented by both `DynamoStore` and `MemoryStore`.
- **Why**: Atomic cross-entity `TransactWriteItems` (bundle update + optional split child + shelter need decrement + event log) works cleanly inside a single table. A faithful `MemoryStore` lets `npm run dev` and CI tests run with zero AWS credentials while enforcing identical version checks, conflict payloads, and transaction rollbacks.
- **Tradeoff**: Slightly more key-prefix conventions (`POINT#`, `SHELTER#`, `BUNDLE#`, `RUN#`, `VOL#`, `EVENT#`, `IDEMP#`, `META#`). Worth it for zero-cost scaling and strong consistency.

## 3. Lightweight identity + coordinator PIN instead of Cognito
- **Choice**: Volunteers enter a first name + group code and receive a thread colour. Coordinator actions (updating shelter needs, logging donations with override, resetting demo state) check a shared PIN from `COORDINATOR_PIN` (default `2026` in dev).
- **Why**: In a hackathon-night community relief drive, onboarding friction kills adoption ("know what to do within 10 seconds"). Cognito hosted UI and token refresh add complexity without proving the concurrency core.
- **Tradeoff**: Not hardened for hostile multi-tenant internet traffic. Future work: Cognito phone-OTP sign-in with per-shelter RBAC roles.

## 4. 90-second soft hold, 40-minute pickup claim
- **Choice**: `AVAILABLE -> HELD` lasts 90s; `HELD -> CLAIMED` lasts 40 minutes. Both expire lazily on read AND via a 1-minute EventBridge sweeper Lambda.
- **Why**: 90 seconds is enough time on a phone at night to read the donor note, check route space, and tap confirm — short enough that a dropped tab doesn't lock warm blankets away from others. 40 minutes covers a realistic cycle/auto pickup window across a city neighbourhood.
- **Tradeoff**: Slow typers might see a hold fray; the UI shows a prominent ticking countdown ("Thread held for you: 1:24 left") and makes re-holding one tap.

## 5. Optimistic concurrency on shelter needs with proactive run alerts
- **Choice**: `PUT /api/shelters/:id/needs` requires `expectedNeedsVersion`. When needs drop, every active run heading to that shelter gets an entry in `run.alerts[]` (plus `needsVersion` advances). Delivery transactions re-check current shelter needs atomically and return `409 NEED_CHANGED` with `canDeliver` so the volunteer can split-deliver without overfilling.
- **Why**: Real shelters get unexpected walk-in donations or lower headcounts mid-evening. Silently letting a volunteer drop 18 blankets where only 6 are needed wastes warmth that another shelter urgently needs.
- **Tradeoff**: Volunteers may have to split a bundle and make an extra stop. The UI handles this in one tap with pre-calculated redirect suggestions.

## 6. Deterministic message intake parser before Bedrock
- **Choice**: If enabled (P2), WhatsApp donation parsing runs a deterministic regex/dictionary parser first; optional Bedrock integration sits behind `ENABLE_BEDROCK=true` with automatic fallback.
- **Why**: Predictable, instant, zero-cost, offline-safe, and never fails a demo because of model throttling or IAM misconfiguration.

## 7. Plain CSS ("Kantha Night") and custom inline SVG over UI kits
- **Choice**: CSS custom properties, Google Fonts (`Fraunces`, `Hind`, `Caveat`), custom SVG icons, SVG wool-grain texture, and an SVG yarn map instead of Tailwind defaults, shadcn/MUI, or third-party map tiles.
- **Why**: Map tiles need API keys and fail offline; generic UI kits look indistinguishable from every other hackathon dashboard. Kantha running-stitch aesthetics directly reinforce the metaphor of stitching a quilt one delivery at a time.
