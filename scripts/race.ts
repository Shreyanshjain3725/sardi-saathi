import { MemoryStore } from '../api/src/store/memory.js';
import { SardiSaathiService } from '../api/src/domain/service.js';

async function runMemoryRace() {
  const store = new MemoryStore();
  const service = new SardiSaathiService(store);
  await service.resetToSeed('race-cli', true);

  const res = await service.demoRace(undefined, 20);
  console.log('\n[MemoryStore] 20-way concurrent claim race:');
  console.log(JSON.stringify(res.body, null, 2));

  if (res.body.winners !== 1 || res.body.conflicts !== 19) {
    console.error('RACE INVARIANT FAILED!');
    process.exit(1);
  }
  const audit = await service.getAudit();
  console.log('[MemoryStore] Ledger balanced:', (audit.body as { balanced: boolean }).balanced);
}

async function claimWithTransientRetry(
  base: string,
  bundleId: string,
  volunteerName: string,
  expectedVersion: number,
  requestId: string
): Promise<{ firstStatus: number; finalStatus: number }> {
  const url = `${base}/api/bundles/${bundleId}/claim`;
  const body = JSON.stringify({ volunteerName, expectedVersion, requestId });
  const init: RequestInit = {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  };

  const first = await fetch(url, init);
  let status = first.status;
  // New AWS accounts start with 10 concurrent Lambda executions, returning 503 for 11-20.
  // Retrying with the exact same idempotent requestId verifies all 20 callers get 200 or 409.
  for (let attempt = 0; attempt < 3 && (status === 429 || status === 503); attempt++) {
    await new Promise((r) => setTimeout(r, 250 + attempt * 250));
    const retry = await fetch(url, init);
    status = retry.status;
  }
  return { firstStatus: first.status, finalStatus: status };
}

async function runLiveRace(apiUrl: string) {
  const base = apiUrl.replace(/\/+$/, '');
  const stateRes = await fetch(`${base}/api/state`);
  const state = (await stateRes.json()) as {
    bundles: Array<{ id: string; status: string; version: number }>;
  };
  const target = state.bundles.find((b) => b.status === 'AVAILABLE');
  if (!target) throw new Error('No AVAILABLE bundle found on live API. Reset first.');

  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      claimWithTransientRetry(
        base,
        target.id,
        `Racer${i + 1}`,
        target.version,
        `live-race-${Date.now()}-${i}`
      )
    )
  );

  const winners = results.filter((r) => r.finalStatus === 200).length;
  const conflicts = results.filter((r) => r.finalStatus === 409).length;
  const throttledInitial = results.filter((r) => r.firstStatus === 503 || r.firstStatus === 429).length;
  console.log(
    `\n[Live API HTTP burst ${base}] 20-way race on ${target.id}: winners=${winners}, conflicts=${conflicts}` +
      (throttledInitial > 0 ? ` (initial 503/429 from AWS account 10-concurrency cap retried with same requestId: ${throttledInitial})` : '')
  );

  const demoRes = await fetch(`${base}/api/demo/race`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ count: 20 }),
  });
  if (demoRes.ok) {
    const demoBody = await demoRes.json();
    console.log('[Live DynamoDB /api/demo/race] 20 parallel conditional writes:');
    console.log(JSON.stringify(demoBody, null, 2));
  }

  const auditRes = await fetch(`${base}/api/audit`);
  const auditBody = (await auditRes.json()) as { balanced: boolean; totalLogged: number; totalAccounted: number };
  console.log(`[Live DynamoDB Audit] balanced=${auditBody.balanced} (${auditBody.totalLogged}/${auditBody.totalAccounted})`);

  if (winners !== 1 || conflicts !== 19 || !auditBody.balanced) {
    process.exit(1);
  }
}

const liveUrl = process.env.API_URL || process.argv[2];
runMemoryRace()
  .then(() => (liveUrl ? runLiveRace(liveUrl) : undefined))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
