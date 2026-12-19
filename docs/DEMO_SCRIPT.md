# Sardi Saathi — Demo Video Script (2:45 max)

Format: Single browser window (plus quick mobile 360px resize toggle in DevTools). Record with Demo Director open in one tab or jump via its quick links.

## 0:00 – 0:20 · The person and the problem
- **Screen**: Tonight’s Quilt (`/`) at 360px mobile width, showing *"Tonight in Delhi: 6°C."* and the quilt blocks.
- **Voiceover**:
  > "It’s 10:30 PM on a 6°C winter night. A volunteer group has blankets in six garages and gurudwaras, and five shelters running short. The hard part isn’t making a list — it’s what happens when two volunteers grab the same bundle on patchy 4G, or a shelter’s need changes mid-route. This is **Sardi Saathi**: every blanket finds a cold night."

## 0:20 – 1:10 · The core flow
- **Screen**:
  1. Tap **Collection Points** (`/points`). Read a donor handwritten note (*"Smells faintly of Dettol"*).
  2. Tap **Hold for 90s**. Show the countdown thread shortening (*"Thread held for you: 1:27 left"*).
  3. Tap **Confirm claim**.
  4. Open **My Run** (`/run`). Point to the SVG **Yarn Map** and plain-word reasoning (*"Why this shelter? 18 blankets short, 6°C tonight, last delivery 2 days ago."*).
  5. Tap **Confirm pickup**. Mention the 4-digit shelter code from `/shelters` and the WhatsApp share link.
- **Voiceover**:
  > "No login wall — just a first name and thread colour. On a phone at night, Imran holds six blankets for 90 seconds so he can think, then confirms. Our explainable planner pairs him with the most urgent shelter using chill factor and time since last delivery. Every bundle stays tied to a real 4-digit code at drop-off."

## 1:10 – 2:10 · The hard part (Demo Director)
- **Screen**: Switch to wide layout, open **Demo Director** (`/demo`).
  1. Click **2. Ghost volunteer Meera grabs the bundle you are holding** -> show the warm conflict modal (*"Arrey, Meera got this one 4 seconds ago. Here are the next closest."*).
  2. Click **3. Race: 20 volunteers claim the same bundle at once** -> pause briefly on the green/red counter: **1 winner, 19 clean 409 rejections**.
  3. Click **4. Shelter cuts its need from 18 blankets to 6 mid-route** -> jump to **My Run** (`/run`), show the **"Need changed mid-route!"** banner, enter code `4821`, trigger the **split delivery** modal so 4/6 are delivered and 2 stay conserved for redirect.
  4. Click **5. Fast-forward 90 seconds** -> show frayed hold released.
  5. Click **6. Run ledger audit** -> jump to **Night Desk** (`/desk`) and show the stitched **"Ledger balanced"** stamp and collision counter.
- **Voiceover**:
  > "Every claim is a conditional write checking status and version. Here, Meera takes a bundle right before Imran confirms — instead of an error toast, he gets the three closest alternatives. When 20 volunteers race simultaneously, exactly one wins and 19 get clean 409 rejections. When a shelter cuts its need mid-route, the volunteer is alerted immediately and can split the delivery atomically so nothing is overfilled or lost. Expired holds automatically fray back to available. And the ledger audit confirms every single logged item is still accounted for."

## 2:10 – 2:40 · Where AWS fits ("Behind the stitches")
- **Screen**: From **Night Desk** (`/desk`), point to the **Served by DynamoDB** chip next to the ledger stamp, then click **Behind the stitches →** in the footer to open `/behind`.
  1. Show the inline Kantha SVG diagram (`Amplify -> API Gateway -> API Lambda -> DynamoDB`, and `EventBridge -> Sweeper Lambda -> DynamoDB`).
  2. Read out the live telemetry from `/api/health`: `Store: DynamoDB, ap-south-1`, Lambda memory (`256 MB`), and `Sweeper last ran ... seconds ago (rate(1 minute))`.
- **Voiceover**:
  > "Clicking Behind the stitches shows the live AWS stack in ap-south-1: Amplify Hosting, API Gateway with throttling, Node 22 arm64 Lambdas, a single-table DynamoDB store using conditional UpdateItem and TransactWriteItems, and an EventBridge 1-minute rule triggering the sweeper Lambda. The exact same Lambda handler runs offline with an atomic memory store for zero-cost dev and CI."

## 2:40 – 2:45 · Close
- **Screen**: Tonight’s Quilt (`/`) with freshly stitched teal patches.
- **Voiceover**:
  > "Sardi Saathi — by Team Vector. Every blanket finds a cold night."
