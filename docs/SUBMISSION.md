# Sardi Saathi — Submission Details

**Project name:** Sardi Saathi (सर्दी साथी)  
**Tagline:** Every blanket finds a cold night.  
**Team:** Vector (Shreyansh Jain, Anvesha Chauhan)  
**Hackathon:** Winter Hacks (WeMakeDevs x AWS Builder Center) — our build of the *Blanket Run* idea.

## Short Description (~150 words)
On a freezing winter night, volunteer groups often lose warmth to coordination mistakes: two volunteers drive across town for the same pile of blankets, or a shelter receives extra donations right before a drop-off arrives.

**Sardi Saathi** solves that hard part first. Volunteers on 360px phones see live stock across collection points, place a 90-second soft hold while checking their bag, confirm a 40-minute claim, and follow an explainable route mapped on a stylised offline-safe SVG yarn map. Under the hood, DynamoDB conditional writes guarantee exactly one winner even when 20 volunteers race for the same bundle, returning friendly alternatives instead of raw errors. Atomic transactions power split deliveries when a shelter's needs drop mid-route, EventBridge sweeps expired holds every minute, and a Night Desk ledger audit proves every logged item stays conserved. Designed with a warm, hand-stitched "Kantha Night" interface, Sardi Saathi turns scattered donations into reliable winter relief.

## Tech Stack
- Frontend: React 18, TypeScript, Vite, React Router, plain CSS custom properties (Kantha Night design system), custom inline SVG icons & Yarn Map, Hindi/English toggle, 4-second live state polling.
- Backend: Node.js 22 (arm64), TypeScript, esbuild, pluggable `Store` interface (`DynamoStore` + offline `MemoryStore`).
- Testing: Vitest concurrency/invariant test suite + standalone 20-way race script.

## AWS Services Used
- AWS Lambda (API handler + Sweeper function, Node.js 22 arm64)
- Amazon API Gateway (HTTP API v2 with CORS)
- Amazon DynamoDB (Single table, `PAY_PER_REQUEST`, conditional writes, `TransactWriteItems`, TTL)
- Amazon EventBridge (1-minute schedule rule for hold/claim expiry)
- AWS Amplify Hosting (frontend deployment; S3 fallback documented)
- AWS SAM (open-source infrastructure-as-code in `infra/template.yaml`)

## Links (replace before final submission)
- GitHub Repository: `https://github.com/<your-handle>/sardi-saathi`
- Live URL: `https://<your-amplify-or-s3-url>`
- API URL: `https://<api-id>.execute-api.ap-south-1.amazonaws.com`
- Demo Video (under 3 min): `https://youtu.be/<video-id>`
