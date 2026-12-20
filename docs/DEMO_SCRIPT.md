# Sardi Saathi — Demo Video Script (2:45 max)

Target runtime: **2 minutes 35 seconds** (under the 3:00 limit).  
Live URLs:
- Web: https://main.d2alsl49hxizoo.amplifyapp.com
- API: https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com

Setup tip: Keep Chrome DevTools Device Toolbar handy so you can record Segments 1–2 at **390×844** (mobile phone) and Segments 3–5 at **1280×720** (desktop).

---

## 0:00 – 0:20 · Segment 1 — The person & the problem (`390×844` mobile)
- **URL:** `https://main.d2alsl49hxizoo.amplifyapp.com/`
- **Click order:**
  1. Start on **Tonight's Quilt** (`/`).
  2. Hover/scroll slowly past the headline (*"Tonight in Delhi: 6°C."*), the 3 role entry pills (*I'm a volunteer / I run a shelter / I have donations*), and the **Yarn Map** with point bubbles and shelter badges.
- **Voiceover (read aloud):**
  > "It’s 10:30 PM on a 6°C winter night. Donated blankets sit in six neighbourhood collection points, and five shelters are short. Making a spreadsheet is easy — the hard part is what happens when two volunteers grab the same bundle on patchy 4G, or when a shelter’s need changes mid-route. This is **Sardi Saathi**: every blanket finds a cold night."

---

## 0:20 – 1:05 · Segment 2 — The volunteer flow (`390×844` mobile)
- **Click order:**
  1. Tap **Chalo, start a run** (opens `/points`).
  2. Read a handwritten donor note (*"Washed, folded in a rice sack. Smells faintly of Dettol."*).
  3. Tap **Hold for 90s** on the first blanket bundle → point to the ticking countdown bar (*"Thread held for you: 1:27 left"*).
  4. Tap **Confirm claim**.
  5. Tap **My Run** in the bottom thumb nav (`/run`). Point to the explainable reason (*"Why this shelter? ... short, 6°C tonight, last delivery..."*) and tap **Confirm pickup**.
  6. Tap **Shelters** in the bottom thumb nav (`/shelters`) and point to the 4-digit drop-off code (`4821`).
- **Voiceover (read aloud):**
  > "Volunteers join with just a first name and thread colour. Imran holds six blankets for 90 seconds while he checks his auto, then confirms a 40-minute pickup claim. Sardi Saathi explains why it picked Yamuna Bazar Night Shed — chill factor plus hours since last delivery — and ties every drop-off to a real 4-digit code shown by the shelter coordinator."

---

## 1:05 – 2:05 · Segment 3 — The hard part (`1280×720` desktop)
- **Switch viewport to `1280×720`**, open **Demo Director** (`/demo`).
- **Click order:**
  1. Click **1. Reset to a cold night** → click **Yes, reset cold night** in the confirm dialog.
  2. Click **2. Ghost volunteer Meera grabs the bundle you are holding** → pause 2 seconds on the warm conflict modal (*"Arrey, Meera got this one 4 seconds ago. Here are the next closest."*), then click **Got it, close**.
  3. Click **3. Race: 20 volunteers claim the same bundle at once** → pause 4 seconds on the large result card (**1 Winner**, **19 Clean 409 rejections**, latency in ms, and **Ledger balanced** stamp).
  4. Click **4. Shelter cuts its need from 18 blankets to 6 mid-route** → click **Open My Run** (`/run`).
  5. Show the **"Need changed mid-route!"** alert banner. Enter `4821` and click **Complete drop-off** → click **Split & deliver 6 (conserve 2)** in the modal.
- **Voiceover (read aloud):**
  > "Now for the hard part, running live against DynamoDB. When Meera grabs a bundle right before Imran confirms, DynamoDB’s conditional write catches it and shows the three closest alternatives instead of an error toast. When 20 volunteers race at the exact same millisecond, conditional versioning lets exactly one through and returns 19 clean 409 rejections — with the ledger still balanced. And when a shelter cuts its need mid-route, the volunteer sees an alert immediately and splits the delivery atomically: six delivered, two conserved for the next shelter."

---

## 2:05 – 2:35 · Segment 4 — Night Desk & Where AWS fits (`1280×720` desktop)
- **Click order:**
  1. Click **Night Desk** (`/desk`) in the top nav.
  2. Point to the **Served by DynamoDB** chip, the **Ledger balanced** stamp, **Collisions caught tonight**, and the live activity feed.
  3. Scroll to the footer and click **Behind the stitches →** (`/behind`).
  4. Point to the Kantha SVG architecture diagram and the live `/api/health` cards (`Store: DynamoDB, ap-south-1` and `Sweeper last ran ... seconds ago`).
- **Voiceover (read aloud):**
  > "On the Night Desk, the lead sees every collision caught and a live balanced ledger served by DynamoDB. Clicking Behind the stitches shows the AWS architecture: Amplify Hosting, API Gateway with throttling, Node 22 arm64 Lambdas, DynamoDB conditional writes and transactions, and an EventBridge rule sweeping expired holds every 60 seconds."

---

## 2:35 – 2:45 · Segment 5 — Close (`1280×720` desktop)
- **Click order:**
  1. Click **Board** (`/`) in the top nav to return to **Tonight's Quilt** with the freshly stitched teal patches.
- **Voiceover (read aloud):**
  > "Sardi Saathi, built by Team Vector for Winter Hacks. Every blanket finds a cold night."
