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

async function runLiveRace(apiUrl: string) {
  const base = apiUrl.replace(/\/+$/, '');
  const stateRes = await fetch(`${base}/api/state`);
  const state = (await stateRes.json()) as { bundles: Array<{ id: string; status: string; version: number }> };
  const target = state.bundles.find((b) => b.status === 'AVAILABLE');
  if (!target) throw new Error('No AVAILABLE bundle found on live API. Reset first.');

  const attempts = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      fetch(`${base}/api/bundles/${target.id}/claim`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          volunteerName: `Racer${i + 1}`,
          expectedVersion: target.version,
          requestId: `live-race-${Date.now()}-${i}`,
        }),
      }).then((r) => r.status)
    )
  );
  const winners = attempts.filter((s) => s === 200).length;
  const conflicts = attempts.filter((s) => s === 409).length;
  console.log(`\n[Live API ${base}] 20-way race on ${target.id}: winners=${winners}, conflicts=${conflicts}`);
  if (winners !== 1) process.exit(1);
}

const liveUrl = process.env.API_URL || process.argv[2];
runMemoryRace()
  .then(() => (liveUrl ? runLiveRace(liveUrl) : undefined))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
