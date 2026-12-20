# Sardi Saathi — Submission Details

**Project name:** Sardi Saathi (सर्दी साथी)  
**Tagline:** Every blanket finds a cold night.  
**Team:** Vector (Shreyansh Jain, Anvesha Chauhan)  
**License:** MIT  
**Hackathon:** Winter Hacks (WeMakeDevs x AWS Builder Center) — our build of the *Blanket Run* idea.

## Short Description (~150 words)
On a freezing winter night, volunteer groups often lose warmth to coordination mistakes: two volunteers head across town for the same pile of blankets, or a shelter gets walk-in donations right before a drop-off arrives.

**Sardi Saathi** solves that hard part first. Volunteers on 360px phones see live stock across collection points, place a 90-second soft hold while checking their bag, confirm a 40-minute claim, and follow an explainable route mapped on an offline-safe SVG yarn map. Under the hood, DynamoDB conditional writes guarantee a single winner even when 20 volunteers race for one bundle, offering the three closest alternatives instead of cryptic error toasts. Atomic transactions power split deliveries when a shelter's need drops mid-route, EventBridge sweeps expired holds every minute, a `/behind` view exposes live AWS telemetry, and a Night Desk audit proves every logged item stays accounted for.

## Tech Stack
- Frontend: React 18, TypeScript, Vite, React Router, plain CSS custom properties (Kantha Night design system), custom inline SVG icons, Yarn Map & architecture diagram, Hindi/English toggle, 4-second live state polling.
- Backend: Node.js 22 (arm64), TypeScript, esbuild, pluggable `Store` interface (`DynamoStore` + offline `MemoryStore`).
- Testing: Vitest concurrency/invariant test suite + standalone 20-way race script.

## AWS Services Used
- AWS Lambda (API handler + Sweeper function, Node.js 22 arm64, 256 MB, 15s timeout, 7-day log retention)
- Amazon API Gateway (HTTP API v2 with CORS & 20 req/s rate / 40 burst throttling)
- Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, conditional writes, `TransactWriteItems`, TTL)
- Amazon EventBridge (1-minute schedule rule for hold/claim expiry)
- AWS Amplify Hosting (frontend deployment with SPA deep-link rewrite; S3 fallback in `scripts/deploy-web.ps1`)
- AWS SAM (open-source infrastructure-as-code in `infra/template.yaml`, region `ap-south-1`)

## Links
- GitHub Repository: https://github.com/Shreyanshjain3725/sardi-saathi
- Live Web URL: https://main.d2alsl49hxizoo.amplifyapp.com
- Live API URL: https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com
- Demo Video (under 3 min): `https://youtu.be/<paste-demo-video-link>`
