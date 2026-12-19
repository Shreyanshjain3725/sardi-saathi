import { describe, expect, it } from 'vitest';
import {
  AuditReport,
  Bundle,
  ConflictErrorPayload,
  NeedChangedPayload,
  Run,
  Shelter,
  StateSnapshot,
} from '@sardi-saathi/shared';
import { MemoryStore } from '../src/store/memory.js';
import { SardiSaathiService } from '../src/domain/service.js';
import { parseDonationMessage } from '../src/domain/parser.js';

function createTestHarness() {
  let fakeNow = Date.parse('2026-12-20T16:00:00.000Z');
  const store = new MemoryStore();
  const service = new SardiSaathiService(store, () => fakeNow);
  return {
    store,
    service,
    now: () => fakeNow,
    advanceMs: (ms: number) => {
      fakeNow += ms;
    },
  };
}

describe('Sardi Saathi concurrency and invariants', () => {
  it('Rule 1: concurrent claim race yields exactly ONE winner and 19 clean 409 conflicts with alternatives', async () => {
    const { service } = createTestHarness();
    await service.resetToSeed('test', true);

    const state = (await service.getState()).body as StateSnapshot;
    const target = state.bundles.find((b) => b.itemType === 'blanket')!;

    const racers = Array.from({ length: 20 }, (_, i) => `Volunteer${i + 1}`);
    const results = await Promise.all(
      racers.map((name) =>
        service.claimBundle({
          bundleId: target.id,
          volunteerName: name,
          expectedVersion: target.version,
          requestId: `race-req-${name}`,
        })
      )
    );

    const winners = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);

    expect(winners).toHaveLength(1);
    expect(conflicts).toHaveLength(19);

    const sampleConflict = conflicts[0].body as ConflictErrorPayload;
    expect(sampleConflict.error).toBe('CONFLICT');
    expect(sampleConflict.alternatives.length).toBeGreaterThan(0);
    expect(sampleConflict.alternatives.length).toBeLessThanOrEqual(3);
    expect(sampleConflict.message).toMatch(/got|claimed/);
  });

  it('Rule 2 & 4: mid-route need drop returns NEED_CHANGED and split delivery conserves quantity', async () => {
    const { service } = createTestHarness();
    await service.resetToSeed('test', true);

    const initial = (await service.getState()).body as StateSnapshot;
    const shelter = initial.shelters[0]; // Yamuna Bazar, needs 18 blankets
    const bundle = initial.bundles.find((b) => b.itemType === 'blanket' && b.qty === 6)!;

    // Hold -> Claim -> Pickup
    const hold = await service.holdBundle({ bundleId: bundle.id, volunteerName: 'Imran' });
    expect(hold.status).toBe(200);

    const claim = await service.claimBundle({
      bundleId: bundle.id,
      volunteerName: 'Imran',
      destinationShelterId: shelter.id,
    });
    expect(claim.status).toBe(200);
    const run = (claim.body as { run: Run }).run;

    const pickup = await service.pickupBundle({ bundleId: bundle.id, volunteerName: 'Imran' });
    expect(pickup.status).toBe(200);

    // Shelter drops blanket need from 18 to 4 mid-route
    const needUpdate = await service.updateShelterNeeds({
      shelterId: shelter.id,
      needs: { blanket: 4 },
      expectedNeedsVersion: shelter.needsVersion,
      skipPinCheck: true,
    });
    expect(needUpdate.status).toBe(200);
    expect((needUpdate.body as { alertedRunIds: string[] }).alertedRunIds).toContain(run.id);

    // First delivery attempt without allowSplit returns 409 NEED_CHANGED
    const blocked = await service.deliverBundle({
      runId: run.id,
      bundleId: bundle.id,
      shelterId: shelter.id,
      deliveryCode: shelter.deliveryCode,
      allowSplit: false,
      volunteerName: 'Imran',
    });
    expect(blocked.status).toBe(409);
    const nc = blocked.body as NeedChangedPayload;
    expect(nc.error).toBe('NEED_CHANGED');
    expect(nc.canDeliver).toBe(4);
    expect(nc.redirects.length).toBeGreaterThan(0);

    // Split delivery succeeds: 4 delivered, 2 kept PICKED_UP in child bundle
    const splitRes = await service.deliverBundle({
      runId: run.id,
      bundleId: bundle.id,
      shelterId: shelter.id,
      deliveryCode: shelter.deliveryCode,
      allowSplit: true,
      volunteerName: 'Imran',
    });
    expect(splitRes.status).toBe(200);
    const splitBody = splitRes.body as {
      deliveredBundle: Bundle;
      splitChild: Bundle;
      updatedShelter: Shelter;
    };
    expect(splitBody.deliveredBundle.qty).toBe(4);
    expect(splitBody.deliveredBundle.status).toBe('DELIVERED');
    expect(splitBody.splitChild.qty).toBe(2);
    expect(splitBody.splitChild.status).toBe('PICKED_UP');
    expect(splitBody.splitChild.parentId).toBe(bundle.id);
    expect(splitBody.updatedShelter.needs.blanket).toBe(0);

    // Audit proves quantity is conserved
    const audit = (await service.getAudit()).body as AuditReport;
    expect(audit.balanced).toBe(true);
    expect(audit.splitChildCount).toBe(1);
  });

  it('Rule 3: shelter needs update enforces expectedNeedsVersion', async () => {
    const { service } = createTestHarness();
    await service.resetToSeed('test', true);
    const shelter = ((await service.getState()).body as StateSnapshot).shelters[0];

    const ok = await service.updateShelterNeeds({
      shelterId: shelter.id,
      needs: { blanket: 12 },
      expectedNeedsVersion: shelter.needsVersion,
      skipPinCheck: true,
    });
    expect(ok.status).toBe(200);

    const stale = await service.updateShelterNeeds({
      shelterId: shelter.id,
      needs: { blanket: 5 },
      expectedNeedsVersion: shelter.needsVersion, // stale!
      skipPinCheck: true,
    });
    expect(stale.status).toBe(409);
  });

  it('Rule 6: expired 90s hold and 40m claim fray back to AVAILABLE', async () => {
    const { service, advanceMs } = createTestHarness();
    await service.resetToSeed('test', true);
    const b1 = ((await service.getState()).body as StateSnapshot).bundles[0];

    await service.holdBundle({ bundleId: b1.id, volunteerName: 'Meera' });
    advanceMs(91 * 1000);
    const sweep1 = await service.sweepExpired('scheduled');
    expect(sweep1.released).toBe(1);

    const afterHold = ((await service.getState()).body as StateSnapshot).bundles.find((b) => b.id === b1.id)!;
    expect(afterHold.status).toBe('AVAILABLE');

    await service.claimBundle({ bundleId: b1.id, volunteerName: 'Rohan' });
    advanceMs(41 * 60 * 1000);
    const afterClaim = ((await service.getState()).body as StateSnapshot).bundles.find((b) => b.id === b1.id)!;
    expect(afterClaim.status).toBe('AVAILABLE');
  });

  it('Rule 7: idempotent requestId replays original result without double-applying', async () => {
    const { service } = createTestHarness();
    await service.resetToSeed('test', true);

    const r1 = await service.logDonation({
      requestId: 'idem-log-001',
      pointId: 'cp-karol',
      itemType: 'blanket',
      qty: 5,
      note: 'Retry test bundle',
    });
    const r2 = await service.logDonation({
      requestId: 'idem-log-001',
      pointId: 'cp-karol',
      itemType: 'blanket',
      qty: 5,
      note: 'Retry test bundle',
    });

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r2.replayed).toBe(true);
    expect((r1.body as { bundle: Bundle }).bundle.id).toBe((r2.body as { bundle: Bundle }).bundle.id);

    const audit = (await service.getAudit()).body as AuditReport;
    expect(audit.balanced).toBe(true);
    expect(audit.bundleCount).toBe(29); // 28 seed + 1 logged (not 2)
  });

  it('Rule 5: ledger remains strictly balanced after a random sequence of operations', async () => {
    const { service } = createTestHarness();
    await service.resetToSeed('test', true);

    // Log 3 new bundles
    await service.logDonation({ pointId: 'cp-karol', itemType: 'sweater', qty: 4 });
    await service.logDonation({ pointId: 'cp-saket', itemType: 'razai', qty: 2 });
    await service.logDonation({ pointId: 'cp-lajpat', itemType: 'blanket', qty: 3 });

    const s1 = (await service.getState()).body as StateSnapshot;
    const bA = s1.bundles.find((b) => b.itemType === 'blanket' && b.status === 'AVAILABLE')!;
    const bB = s1.bundles.find((b) => b.itemType === 'sweater' && b.status === 'AVAILABLE')!;

    await service.holdBundle({ bundleId: bB.id, volunteerName: 'Kavita' });
    const cA = await service.claimBundle({ bundleId: bA.id, volunteerName: 'Imran', destinationShelterId: s1.shelters[0].id });
    const run = (cA.body as { run: Run }).run;
    await service.pickupBundle({ bundleId: bA.id, volunteerName: 'Imran' });
    await service.deliverBundle({
      runId: run.id,
      bundleId: bA.id,
      shelterId: s1.shelters[0].id,
      deliveryCode: s1.shelters[0].deliveryCode,
      allowSplit: true,
    });

    const audit = (await service.getAudit()).body as AuditReport;
    expect(audit.balanced).toBe(true);
    expect(audit.totalLogged).toBe(audit.totalAccounted);
    expect(audit.discrepancies).toHaveLength(0);
  });

  it('P2 parser: extracts quantities, item types, and collection point from WhatsApp text', async () => {
    const { service } = createTestHarness();
    await service.resetToSeed('test', true);
    const points = ((await service.getState()).body as StateSnapshot).collectionPoints;
    const items = parseDonationMessage(
      '5 blankets and 2 kids jackets at Karol Bagh, washed and ready after 6',
      points
    );
    expect(items.length).toBe(2);
    expect(items.find((i) => i.itemType === 'blanket')?.qty).toBe(5);
    expect(items.find((i) => i.itemType === 'kids_jacket')?.qty).toBe(2);
    expect(items[0].pointId).toBe('cp-karol');
  });
});
