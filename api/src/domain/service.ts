import crypto from 'node:crypto';
import {
  ActivityEvent,
  ApiResult,
  Bundle,
  CLAIM_DURATION_MS,
  CITY_CONFIG,
  ConflictErrorPayload,
  HOLD_DURATION_MS,
  ITEM_META,
  ITEM_TYPES,
  ItemType,
  NeedChangedPayload,
  RaceResult,
  Run,
  StateSnapshot,
  THREAD_PALETTE,
  VehicleType,
  buildSeedData,
  emptyNeeds,
  haversineKm,
} from '@sardi-saathi/shared';
import { ConditionalConflictError, NotFoundError, Store, StoreData } from '../store/types.js';
import { computeAuditReport } from './ledger.js';
import { findNearestAlternatives, findRedirectShelters, planExplainableRun } from './planner.js';
import { parseDonationMessage } from './parser.js';

const EVENT_TTL_SECONDS = 7 * 24 * 60 * 60;
const IDEMP_TTL_SECONDS = 24 * 60 * 60;

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function nowEpochSec(nowMs: number): number {
  return Math.floor(nowMs / 1000);
}

function makeEvent(
  nowMs: number,
  partial: Omit<ActivityEvent, 'id' | 'createdAt' | 'ttl'>
): ActivityEvent {
  return {
    id: makeId('ev'),
    createdAt: new Date(nowMs).toISOString(),
    ttl: nowEpochSec(nowMs) + EVENT_TTL_SECONDS,
    ...partial,
  };
}

function isDemoMode(): boolean {
  return (process.env.DEMO_MODE ?? 'true').toLowerCase() === 'true';
}

function expectedCoordinatorPin(): string {
  const configured = process.env.COORDINATOR_PIN;
  if (configured && configured.trim().length > 0) return configured.trim();
  if ((process.env.STORE_MODE || 'memory').toLowerCase() === 'dynamo') {
    throw new Error('COORDINATOR_PIN must be configured in DynamoDB/AWS mode');
  }
  return '2026';
}

function pickThreadColor(name: string): { color: string; name: string } {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return THREAD_PALETTE[hash % THREAD_PALETTE.length];
}

export class SardiSaathiService {
  constructor(
    private readonly store: Store,
    private readonly clock: () => number = () => Date.now()
  ) {}

  async ensureSeeded(): Promise<void> {
    if (await this.store.hasSeedData()) return;
    await this.resetToSeed('system', true);
  }

  private async runIdempotent(
    requestId: string | undefined,
    fn: () => Promise<ApiResult>
  ): Promise<ApiResult> {
    if (requestId) {
      const cached = await this.store.getIdempotent(requestId);
      if (cached) {
        return { ...cached, replayed: true };
      }
    }
    const result = await fn();
    if (requestId && result.status < 500) {
      await this.store.saveIdempotent(
        requestId,
        result,
        nowEpochSec(this.clock()) + IDEMP_TTL_SECONDS
      );
    }
    return result;
  }

  /**
   * Sweep expired HELD (90s) and CLAIMED (40m) bundles back to AVAILABLE ("the thread frayed").
   * Called lazily on reads and every minute by the EventBridge sweeper Lambda.
   */
  async sweepExpired(source: 'lazy' | 'scheduled' = 'lazy'): Promise<{ released: number; bundleIds: string[] }> {
    await this.ensureSeeded();
    const nowMs = this.clock();
    const nowIso = new Date(nowMs).toISOString();
    const data = await this.store.readAll();
    const releasedIds: string[] = [];

    for (const b of data.bundles) {
      if (b.status === 'HELD' && b.holdExpiresAt && Date.parse(b.holdExpiresAt) <= nowMs) {
        try {
          await this.store.conditionalUpdateBundle(b.id, ['HELD'], b.version, {
            status: 'AVAILABLE',
            heldBy: null,
            heldAt: null,
            holdExpiresAt: null,
            updatedAt: nowIso,
          });
          await this.store.appendEvent(
            makeEvent(nowMs, {
              kind: 'HOLD_EXPIRED',
              message: `Thread frayed — ${b.heldBy || 'someone'}'s 90s hold on ${b.qty} ${ITEM_META[b.itemType].unitLabel} expired. Back on the board.`,
              actorName: b.heldBy || 'System',
              bundleId: b.id,
              pointId: b.pointId,
              itemType: b.itemType,
              qty: b.qty,
            })
          );
          releasedIds.push(b.id);
        } catch {
          // Concurrent confirm won the race; ignore cleanly.
        }
      } else if (b.status === 'CLAIMED' && b.claimExpiresAt && Date.parse(b.claimExpiresAt) <= nowMs) {
        try {
          await this.store.conditionalUpdateBundle(b.id, ['CLAIMED'], b.version, {
            status: 'AVAILABLE',
            claimedBy: null,
            claimedAt: null,
            claimExpiresAt: null,
            runId: null,
            destinationShelterId: null,
            updatedAt: nowIso,
          });
          await this.store.appendEvent(
            makeEvent(nowMs, {
              kind: 'CLAIM_EXPIRED',
              message: `Pickup window closed — ${b.claimedBy || 'volunteer'}'s claim on ${b.qty} ${ITEM_META[b.itemType].unitLabel} frayed back to available.`,
              actorName: b.claimedBy || 'System',
              bundleId: b.id,
              pointId: b.pointId,
              itemType: b.itemType,
              qty: b.qty,
            })
          );
          releasedIds.push(b.id);
        } catch {
          // Concurrent pickup won the race; ignore cleanly.
        }
      }
    }

    if (releasedIds.length > 0 || source === 'scheduled') {
      await this.store.updateMeta({
        lastSweptAt: nowIso,
        lastSweptReleasedCount: releasedIds.length,
        bumpFrayed: releasedIds.length,
      });
    }

    return { released: releasedIds.length, bundleIds: releasedIds };
  }

  async getHealth(): Promise<ApiResult> {
    await this.ensureSeeded();
    const meta = await this.store.getMeta();
    const storeType = this.store.kind === 'dynamo' ? 'dynamodb' : 'memory';
    return {
      status: 200,
      body: {
        ok: true,
        service: 'sardi-saathi-api',
        store: storeType,
        region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'local',
        tableName: process.env.TABLE_NAME || 'in-memory',
        functionName: process.env.AWS_LAMBDA_FUNCTION_NAME || 'local-node-server',
        memorySizeMb: Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE || 0) || Math.round(process.memoryUsage().rss / (1024 * 1024)),
        demoMode: isDemoMode(),
        sweeper: {
          lastRunAt: meta.lastSweptAt,
          lastReleasedCount: meta.lastSweptReleasedCount ?? 0,
          schedule: 'rate(1 minute)',
        },
        serverTime: new Date(this.clock()).toISOString(),
      },
    };
  }

  async getState(): Promise<ApiResult<StateSnapshot>> {
    await this.sweepExpired('lazy');
    const nowMs = this.clock();
    const nowIso = new Date(nowMs).toISOString();
    const data = await this.store.readAll();
    const audit = computeAuditReport(data.bundles, data.loggedTotals, nowIso);

    return {
      status: 200,
      body: {
        meta: data.meta,
        serverTime: nowIso,
        demoMode: isDemoMode(),
        collectionPoints: data.collectionPoints,
        shelters: data.shelters,
        bundles: data.bundles,
        runs: data.runs,
        volunteers: data.volunteers,
        events: [...data.events].reverse().slice(0, 60),
        ledgerSummary: {
          totalLogged: audit.totalLogged,
          totalAccounted: audit.totalAccounted,
          balanced: audit.balanced,
        },
      },
    };
  }

  async getAudit(): Promise<ApiResult> {
    await this.sweepExpired('lazy');
    const data = await this.store.readAll();
    const report = computeAuditReport(data.bundles, data.loggedTotals, new Date(this.clock()).toISOString());
    return { status: 200, body: report };
  }

  async logDonation(input: {
    requestId?: string;
    pointId: string;
    itemType: ItemType;
    qty: number;
    note?: string;
    actorName?: string;
  }): Promise<ApiResult> {
    await this.ensureSeeded();
    return this.runIdempotent(input.requestId, async () => {
      if (!ITEM_TYPES.includes(input.itemType)) {
        return { status: 400, body: { error: 'BAD_REQUEST', message: 'Unknown item type.' } };
      }
      const qty = Math.floor(Number(input.qty));
      if (!Number.isFinite(qty) || qty < 1 || qty > 100) {
        return { status: 400, body: { error: 'BAD_REQUEST', message: 'Quantity must be between 1 and 100.' } };
      }

      const data = await this.store.readAll();
      const point = data.collectionPoints.find((p) => p.id === input.pointId);
      if (!point) {
        return { status: 404, body: { error: 'NOT_FOUND', message: 'Collection point not found.' } };
      }

      const nowMs = this.clock();
      const nowIso = new Date(nowMs).toISOString();
      const actor = (input.actorName || point.keeperName).trim().slice(0, 40);
      const bundle: Bundle = {
        id: makeId('b'),
        pointId: point.id,
        itemType: input.itemType,
        qty,
        note: (input.note || 'Freshly dropped off tonight.').trim().slice(0, 180),
        status: 'AVAILABLE',
        version: 1,
        heldBy: null,
        heldAt: null,
        holdExpiresAt: null,
        claimedBy: null,
        claimedAt: null,
        claimExpiresAt: null,
        pickedUpBy: null,
        pickedUpAt: null,
        deliveredBy: null,
        deliveredAt: null,
        runId: null,
        destinationShelterId: null,
        parentId: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const event = makeEvent(nowMs, {
        kind: 'DONATION_LOGGED',
        message: `${actor} logged ${qty} ${ITEM_META[bundle.itemType].hinglish} at ${point.name} (${point.area}).`,
        actorName: actor,
        bundleId: bundle.id,
        pointId: point.id,
        itemType: bundle.itemType,
        qty,
      });

      const saved = await this.store.logNewBundle(bundle, event);
      return { status: 201, body: { bundle: saved, event } };
    });
  }

  private async buildConflictPayload(
    bundleId: string,
    nowMs: number,
    customActor?: string
  ): Promise<ConflictErrorPayload> {
    const data = await this.store.readAll();
    const current = data.bundles.find((b) => b.id === bundleId);
    if (!current) {
      return {
        error: 'CONFLICT',
        message: 'That bundle is no longer available.',
        holderName: customActor || 'Another volunteer',
        secondsAgo: 1,
        currentStatus: 'VOIDED',
        currentVersion: 0,
        alternatives: [],
      };
    }

    const holderName =
      current.claimedBy ||
      current.heldBy ||
      current.pickedUpBy ||
      current.deliveredBy ||
      customActor ||
      'Another volunteer';
    const holderVol = data.volunteers.find((v) => v.name.toLowerCase() === holderName.toLowerCase());
    const heldTimeIso = current.claimedAt || current.heldAt || current.pickedUpAt || current.updatedAt;
    const secondsAgo = Math.max(1, Math.round((nowMs - Date.parse(heldTimeIso)) / 1000));
    const alternatives = findNearestAlternatives(current, data.bundles, data.collectionPoints, 3);

    const statusVerb =
      current.status === 'DELIVERED'
        ? 'already delivered'
        : current.status === 'PICKED_UP'
        ? 'picked up'
        : current.status === 'CLAIMED'
        ? 'claimed'
        : 'got';

    return {
      error: 'CONFLICT',
      message: `Arrey, ${holderName} ${statusVerb} this one ${secondsAgo} second${secondsAgo === 1 ? '' : 's'} ago. Here are the next closest.`,
      holderName,
      holderColor: holderVol?.threadColor,
      secondsAgo,
      currentStatus: current.status,
      currentVersion: current.version,
      alternatives,
    };
  }

  async holdBundle(input: {
    bundleId: string;
    volunteerName: string;
    threadColor?: string;
    expectedVersion?: number;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.sweepExpired('lazy');
    return this.runIdempotent(input.requestId, async () => {
      const nowMs = this.clock();
      const nowIso = new Date(nowMs).toISOString();
      const actor = input.volunteerName.trim().slice(0, 40) || 'Volunteer';

      const current = await this.store.getBundle(input.bundleId);
      if (!current) {
        return { status: 404, body: { error: 'NOT_FOUND', message: 'Bundle not found.' } };
      }

      // Same volunteer already holding it? Return gently with current expiry.
      if (current.status === 'HELD' && current.heldBy === actor && current.holdExpiresAt && Date.parse(current.holdExpiresAt) > nowMs) {
        return { status: 200, body: { bundle: current } };
      }

      const expectedVer = input.expectedVersion ?? current.version;
      const holdExpiresAt = new Date(nowMs + HOLD_DURATION_MS).toISOString();

      try {
        const updated = await this.store.conditionalUpdateBundle(
          input.bundleId,
          ['AVAILABLE'],
          expectedVer,
          {
            status: 'HELD',
            heldBy: actor,
            heldAt: nowIso,
            holdExpiresAt,
            updatedAt: nowIso,
          }
        );

        const volColor = input.threadColor || pickThreadColor(actor).color;
        await this.store.appendEvent(
          makeEvent(nowMs, {
            kind: 'HOLD_CREATED',
            message: `${actor} is holding ${updated.qty} ${ITEM_META[updated.itemType].unitLabel} for 90 seconds.`,
            actorName: actor,
            actorColor: volColor,
            bundleId: updated.id,
            pointId: updated.pointId,
            itemType: updated.itemType,
            qty: updated.qty,
          })
        );

        return { status: 200, body: { bundle: updated } };
      } catch (err) {
        if (err instanceof ConditionalConflictError) {
          await this.store.updateMeta({ bumpCollisions: 1 });
          const conflict = await this.buildConflictPayload(input.bundleId, nowMs);
          await this.store.appendEvent(
            makeEvent(nowMs, {
              kind: 'CONFLICT_CAUGHT',
              message: `Collision caught: ${actor} and ${conflict.holderName} both reached for the same bundle. ${conflict.holderName} kept the thread.`,
              actorName: actor,
              bundleId: input.bundleId,
              itemType: current.itemType,
              qty: current.qty,
            })
          );
          return { status: 409, body: conflict };
        }
        throw err;
      }
    });
  }

  async releaseHold(input: {
    bundleId: string;
    volunteerName: string;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.ensureSeeded();
    return this.runIdempotent(input.requestId, async () => {
      const current = await this.store.getBundle(input.bundleId);
      if (!current) return { status: 404, body: { error: 'NOT_FOUND', message: 'Bundle not found.' } };
      if (current.status !== 'HELD' || current.heldBy !== input.volunteerName) {
        return { status: 409, body: await this.buildConflictPayload(input.bundleId, this.clock()) };
      }
      const nowIso = new Date(this.clock()).toISOString();
      const updated = await this.store.conditionalUpdateBundle(current.id, ['HELD'], current.version, {
        status: 'AVAILABLE',
        heldBy: null,
        heldAt: null,
        holdExpiresAt: null,
        updatedAt: nowIso,
      });
      return { status: 200, body: { bundle: updated } };
    });
  }

  async claimBundle(input: {
    bundleId: string;
    volunteerName: string;
    vehicle?: VehicleType;
    destinationShelterId?: string;
    expectedVersion?: number;
    threadColor?: string;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.sweepExpired('lazy');
    return this.runIdempotent(input.requestId, async () => {
      const nowMs = this.clock();
      const nowIso = new Date(nowMs).toISOString();
      const actor = input.volunteerName.trim().slice(0, 40) || 'Volunteer';
      const vehicle: VehicleType = input.vehicle || 'auto';

      const data = await this.store.readAll();
      const current = data.bundles.find((b) => b.id === input.bundleId);
      if (!current) {
        return { status: 404, body: { error: 'NOT_FOUND', message: 'Bundle not found.' } };
      }

      // Check ownership when HELD
      if (current.status === 'HELD' && current.heldBy && current.heldBy !== actor) {
        await this.store.updateMeta({ bumpCollisions: 1 });
        const conflict = await this.buildConflictPayload(input.bundleId, nowMs);
        await this.store.appendEvent(
          makeEvent(nowMs, {
            kind: 'CONFLICT_CAUGHT',
            message: `Collision caught: ${actor} tried to claim while ${conflict.holderName} held the thread.`,
            actorName: actor,
            bundleId: current.id,
            itemType: current.itemType,
            qty: current.qty,
          })
        );
        return { status: 409, body: conflict };
      }

      if (current.status !== 'HELD' && current.status !== 'AVAILABLE') {
        await this.store.updateMeta({ bumpCollisions: 1 });
        const conflict = await this.buildConflictPayload(input.bundleId, nowMs);
        await this.store.appendEvent(
          makeEvent(nowMs, {
            kind: 'CONFLICT_CAUGHT',
            message: `Collision caught: ${actor} reached for a bundle ${conflict.holderName} already claimed.`,
            actorName: actor,
            bundleId: current.id,
            itemType: current.itemType,
            qty: current.qty,
          })
        );
        return { status: 409, body: conflict };
      }

      const expectedVer = input.expectedVersion ?? current.version;
      const claimExpiresAt = new Date(nowMs + CLAIM_DURATION_MS).toISOString();

      // Ensure volunteer profile exists
      let volunteer = data.volunteers.find((v) => v.name.toLowerCase() === actor.toLowerCase());
      if (!volunteer) {
        const picked = pickThreadColor(actor);
        volunteer = {
          id: `vol-${actor.toLowerCase().replace(/[^a-z0-9]/g, '') || makeId('v')}`,
          name: actor,
          threadColor: input.threadColor || picked.color,
          threadName: picked.name,
          vehicle,
          groupCode: process.env.VOLUNTEER_GROUP_CODE || 'DELHI-NIGHT',
          deliveriesTonight: 0,
        };
        await this.store.putVolunteer(volunteer);
      }

      // Attach to active run for this volunteer, or plan a fresh one
      const existingRun = data.runs.find(
        (r) => r.status === 'ACTIVE' && r.volunteerName.toLowerCase() === actor.toLowerCase()
      );
      const runId = existingRun ? existingRun.id : makeId('run');
      const fallbackShelterId =
        input.destinationShelterId ||
        existingRun?.stops.find((s) => s.kind === 'DROP')?.locationId ||
        planExplainableRun({
          startLat: CITY_CONFIG.centerLat,
          startLng: CITY_CONFIG.centerLng,
          vehicle,
          actorName: actor,
          tonightLowC: data.meta.tonightLowC,
          nowMs,
          points: data.collectionPoints,
          shelters: data.shelters,
          bundles: [current],
        }).destinationShelterId;

      try {
        const updated = await this.store.conditionalUpdateBundle(
          input.bundleId,
          ['AVAILABLE', 'HELD'],
          expectedVer,
          {
            status: 'CLAIMED',
            heldBy: null,
            heldAt: null,
            holdExpiresAt: null,
            claimedBy: actor,
            claimedAt: nowIso,
            claimExpiresAt,
            runId,
            destinationShelterId: fallbackShelterId,
            updatedAt: nowIso,
          }
        );

        // Rebuild run stops cleanly
        const refreshed = await this.store.readAll();
        const runBundleIds = existingRun
          ? Array.from(new Set([...existingRun.bundleIds, updated.id]))
          : [updated.id];

        const plan = planExplainableRun({
          startLat: CITY_CONFIG.centerLat,
          startLng: CITY_CONFIG.centerLng,
          vehicle: existingRun?.vehicle || vehicle,
          preferredShelterId: fallbackShelterId,
          bundleIds: runBundleIds,
          actorName: actor,
          tonightLowC: refreshed.meta.tonightLowC,
          nowMs,
          points: refreshed.collectionPoints,
          shelters: refreshed.shelters,
          bundles: refreshed.bundles,
        });

        const run: Run = {
          id: runId,
          volunteerId: volunteer.id,
          volunteerName: actor,
          threadColor: volunteer.threadColor,
          vehicle: existingRun?.vehicle || vehicle,
          status: 'ACTIVE',
          bundleIds: runBundleIds,
          stops: plan.stops,
          alerts: existingRun?.alerts || [],
          primaryReason: plan.primaryReason,
          totalDistanceKm: plan.totalDistanceKm,
          totalEtaMinutes: plan.totalEtaMinutes,
          version: (existingRun?.version ?? 0) + 1,
          createdAt: existingRun?.createdAt || nowIso,
          updatedAt: nowIso,
        };
        await this.store.putRun(run);

        const shelterName =
          refreshed.shelters.find((s) => s.id === fallbackShelterId)?.name || 'shelter';
        await this.store.appendEvent(
          makeEvent(nowMs, {
            kind: 'CLAIM_CONFIRMED',
            message: `${actor} claimed ${updated.qty} ${ITEM_META[updated.itemType].hinglish} for ${shelterName}. 40 min to pick up.`,
            actorName: actor,
            actorColor: volunteer.threadColor,
            bundleId: updated.id,
            pointId: updated.pointId,
            shelterId: fallbackShelterId,
            runId: run.id,
            itemType: updated.itemType,
            qty: updated.qty,
          })
        );

        return { status: 200, body: { bundle: updated, run } };
      } catch (err) {
        if (err instanceof ConditionalConflictError) {
          await this.store.updateMeta({ bumpCollisions: 1 });
          const conflict = await this.buildConflictPayload(input.bundleId, nowMs);
          await this.store.appendEvent(
            makeEvent(nowMs, {
              kind: 'CONFLICT_CAUGHT',
              message: `Collision caught: ${actor} lost the race to ${conflict.holderName}.`,
              actorName: actor,
              bundleId: input.bundleId,
              itemType: current.itemType,
              qty: current.qty,
            })
          );
          return { status: 409, body: conflict };
        }
        throw err;
      }
    });
  }

  async pickupBundle(input: {
    bundleId: string;
    volunteerName: string;
    expectedVersion?: number;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.sweepExpired('lazy');
    return this.runIdempotent(input.requestId, async () => {
      const nowMs = this.clock();
      const nowIso = new Date(nowMs).toISOString();
      const actor = input.volunteerName.trim().slice(0, 40) || 'Volunteer';

      const current = await this.store.getBundle(input.bundleId);
      if (!current) return { status: 404, body: { error: 'NOT_FOUND', message: 'Bundle not found.' } };

      if (current.status !== 'CLAIMED' || current.claimedBy !== actor) {
        return { status: 409, body: await this.buildConflictPayload(input.bundleId, nowMs) };
      }

      try {
        const updated = await this.store.conditionalUpdateBundle(
          current.id,
          ['CLAIMED'],
          input.expectedVersion ?? current.version,
          {
            status: 'PICKED_UP',
            pickedUpBy: actor,
            pickedUpAt: nowIso,
            claimExpiresAt: null,
            updatedAt: nowIso,
          }
        );

        await this.store.appendEvent(
          makeEvent(nowMs, {
            kind: 'BUNDLE_PICKED_UP',
            message: `${actor} picked up ${updated.qty} ${ITEM_META[updated.itemType].unitLabel} and is on the way.`,
            actorName: actor,
            bundleId: updated.id,
            runId: updated.runId ?? undefined,
            shelterId: updated.destinationShelterId ?? undefined,
            itemType: updated.itemType,
            qty: updated.qty,
          })
        );

        if (updated.runId) {
          const run = await this.store.getRun(updated.runId);
          if (run) {
            const data = await this.store.readAll();
            const runBundles = data.bundles.filter((b) => run.bundleIds.includes(b.id));
            const updatedStops = run.stops.map((st) => {
              if (st.kind === 'PICKUP' && st.bundleIds.includes(updated.id)) {
                const allPicked = st.bundleIds.every((bid) => {
                  const found = runBundles.find((rb) => rb.id === bid);
                  return found && (found.status === 'PICKED_UP' || found.status === 'DELIVERED');
                });
                return { ...st, completed: allPicked };
              }
              return st;
            });
            await this.store.putRun({
              ...run,
              stops: updatedStops,
              version: run.version + 1,
              updatedAt: nowIso,
            });
          }
        }

        return { status: 200, body: { bundle: updated } };
      } catch (err) {
        if (err instanceof ConditionalConflictError) {
          return { status: 409, body: await this.buildConflictPayload(input.bundleId, nowMs) };
        }
        throw err;
      }
    });
  }

  async planRun(input: {
    startLat?: number;
    startLng?: number;
    vehicle?: VehicleType;
    preferredShelterId?: string | null;
    bundleIds?: string[];
    volunteerName?: string;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.sweepExpired('lazy');
    return this.runIdempotent(input.requestId, async () => {
      const data = await this.store.readAll();
      const nowMs = this.clock();
      const plan = planExplainableRun({
        startLat: input.startLat ?? CITY_CONFIG.centerLat,
        startLng: input.startLng ?? CITY_CONFIG.centerLng,
        vehicle: input.vehicle ?? 'auto',
        preferredShelterId: input.preferredShelterId,
        bundleIds: input.bundleIds,
        actorName: input.volunteerName || 'Volunteer',
        tonightLowC: data.meta.tonightLowC,
        nowMs,
        points: data.collectionPoints,
        shelters: data.shelters,
        bundles: data.bundles,
      });
      return { status: 200, body: plan };
    });
  }

  async updateShelterNeeds(input: {
    shelterId: string;
    needs: Partial<Record<ItemType, number>>;
    expectedNeedsVersion: number;
    pin?: string;
    actorName?: string;
    skipPinCheck?: boolean;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.ensureSeeded();
    return this.runIdempotent(input.requestId, async () => {
      if (!input.skipPinCheck && input.pin !== expectedCoordinatorPin()) {
        return {
          status: 403,
          body: {
            error: 'BAD_PIN',
            message: 'Enter the coordinator PIN to change shelter needs.',
          },
        };
      }

      const data = await this.store.readAll();
      const shelter = data.shelters.find((s) => s.id === input.shelterId);
      if (!shelter) {
        return { status: 404, body: { error: 'NOT_FOUND', message: 'Shelter not found.' } };
      }

      const nextNeeds = { ...shelter.needs };
      const dropped: Array<{ itemType: ItemType; prev: number; next: number }> = [];
      for (const itemType of ITEM_TYPES) {
        if (input.needs[itemType] === undefined) continue;
        const val = Math.max(0, Math.min(200, Math.floor(Number(input.needs[itemType]))));
        if (val < nextNeeds[itemType]) {
          dropped.push({ itemType, prev: nextNeeds[itemType], next: val });
        }
        nextNeeds[itemType] = val;
      }

      const nowMs = this.clock();
      const actor = input.actorName || shelter.coordinatorName;
      const summary = dropped.length
        ? `${shelter.name} lowered ${dropped.map((d) => `${ITEM_META[d.itemType].unitLabel} from ${d.prev} to ${d.next}`).join(', ')}.`
        : `${shelter.name} updated tonight's needs.`;

      const event = makeEvent(nowMs, {
        kind: 'NEED_UPDATED',
        message: summary,
        actorName: actor,
        shelterId: shelter.id,
        itemType: dropped[0]?.itemType,
        qty: dropped[0]?.next,
      });

      try {
        const updatedShelter = await this.store.conditionalUpdateShelterNeeds(
          shelter.id,
          input.expectedNeedsVersion,
          nextNeeds,
          event
        );

        // Alert every active run en route to this shelter
        const alertedRunIds: string[] = [];
        for (const run of data.runs) {
          if (run.status !== 'ACTIVE') continue;
          const headingHere =
            run.stops.some((st) => st.kind === 'DROP' && st.locationId === shelter.id) ||
            data.bundles.some(
              (b) => run.bundleIds.includes(b.id) && b.destinationShelterId === shelter.id && b.status !== 'DELIVERED'
            );
          if (!headingHere) continue;

          const newAlerts = [...run.alerts];
          if (dropped.length > 0) {
            for (const d of dropped) {
              newAlerts.push({
                id: makeId('al'),
                shelterId: shelter.id,
                shelterName: shelter.name,
                itemType: d.itemType,
                previousNeed: d.prev,
                newNeed: d.next,
                message: `Need changed: ${shelter.name} now needs ${d.next} ${ITEM_META[d.itemType].unitLabel} (down from ${d.prev}).`,
                createdAt: new Date(nowMs).toISOString(),
                acknowledged: false,
              });
            }
          } else {
            newAlerts.push({
              id: makeId('al'),
              shelterId: shelter.id,
              shelterName: shelter.name,
              itemType: 'blanket',
              previousNeed: shelter.needs.blanket,
              newNeed: nextNeeds.blanket,
              message: `${shelter.name} updated its needs list for tonight.`,
              createdAt: new Date(nowMs).toISOString(),
              acknowledged: false,
            });
          }

          await this.store.putRun({
            ...run,
            alerts: newAlerts,
            version: run.version + 1,
            updatedAt: new Date(nowMs).toISOString(),
          });
          alertedRunIds.push(run.id);
        }

        return { status: 200, body: { shelter: updatedShelter, alertedRunIds } };
      } catch (err) {
        if (err instanceof ConditionalConflictError) {
          return {
            status: 409,
            body: {
              error: 'VERSION_MISMATCH',
              message: `${shelter.name}'s needs were just updated by someone else. Refreshing now.`,
              currentNeedsVersion: shelter.needsVersion,
            },
          };
        }
        throw err;
      }
    });
  }

  async deliverBundle(input: {
    runId: string;
    bundleId: string;
    shelterId: string;
    deliveryCode: string;
    allowSplit?: boolean;
    redirectShelterId?: string | null;
    volunteerName?: string;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.ensureSeeded();
    return this.runIdempotent(input.requestId, async () => {
      const nowMs = this.clock();
      const nowIso = new Date(nowMs).toISOString();

      const data = await this.store.readAll();
      const bundle = data.bundles.find((b) => b.id === input.bundleId);
      const shelter = data.shelters.find((s) => s.id === input.shelterId);
      const run = data.runs.find((r) => r.id === input.runId);

      if (!bundle) return { status: 404, body: { error: 'NOT_FOUND', message: 'Bundle not found.' } };
      if (!shelter) return { status: 404, body: { error: 'NOT_FOUND', message: 'Shelter not found.' } };

      if (bundle.status !== 'PICKED_UP') {
        return {
          status: 409,
          body: {
            error: 'INVALID_STATUS',
            message: `Bundle must be picked up before drop-off (currently ${bundle.status}).`,
          },
        };
      }

      if (String(input.deliveryCode).trim() !== shelter.deliveryCode) {
        return {
          status: 403,
          body: {
            error: 'BAD_CODE',
            message: `That 4-digit code doesn't match ${shelter.coordinatorName}'s code at ${shelter.name}.`,
          },
        };
      }

      const actor = input.volunteerName || bundle.pickedUpBy || run?.volunteerName || 'Volunteer';
      const currentNeed = shelter.needs[bundle.itemType] ?? 0;

      // Check if shelter need dropped below what the bundle carries
      if (currentNeed < bundle.qty && !input.allowSplit) {
        const redirects = findRedirectShelters(
          shelter.id,
          bundle.itemType,
          data.shelters,
          data.meta.tonightLowC,
          nowMs,
          3
        );
        const payload: NeedChangedPayload = {
          error: 'NEED_CHANGED',
          message:
            currentNeed > 0
              ? `${shelter.name} now only needs ${currentNeed} ${ITEM_META[bundle.itemType].unitLabel}. Deliver ${currentNeed} here and redirect ${bundle.qty - currentNeed}?`
              : `${shelter.name} no longer needs ${ITEM_META[bundle.itemType].unitLabel}. Redirect all ${bundle.qty} to another shelter?`,
          shelterId: shelter.id,
          shelterName: shelter.name,
          itemType: bundle.itemType,
          bundleQty: bundle.qty,
          canDeliver: currentNeed,
          currentNeed,
          needsVersion: shelter.needsVersion,
          redirects,
        };
        await this.store.appendEvent(
          makeEvent(nowMs, {
            kind: 'NEED_CHANGED_BLOCK',
            message: `Prevented overfill at ${shelter.name}: ${actor} brought ${bundle.qty} ${ITEM_META[bundle.itemType].unitLabel}, need is now ${currentNeed}.`,
            actorName: actor,
            bundleId: bundle.id,
            shelterId: shelter.id,
            runId: run?.id,
            itemType: bundle.itemType,
            qty: bundle.qty,
          })
        );
        return { status: 409, body: payload };
      }

      const deliverQty = currentNeed < bundle.qty ? currentNeed : bundle.qty;
      const remainderQty = bundle.qty - deliverQty;

      // Pure redirect when shelter needs 0
      if (deliverQty === 0) {
        const redirects = findRedirectShelters(
          shelter.id,
          bundle.itemType,
          data.shelters,
          data.meta.tonightLowC,
          nowMs,
          1
        );
        const nextShelterId = input.redirectShelterId || redirects[0]?.shelterId || null;
        const redirected = await this.store.conditionalUpdateBundle(
          bundle.id,
          ['PICKED_UP'],
          bundle.version,
          { destinationShelterId: nextShelterId, updatedAt: nowIso }
        );
        return { status: 200, body: { redirected: true, bundle: redirected, redirectShelterId: nextShelterId } };
      }

      let splitChild: Bundle | undefined;
      let redirectShelterId = input.redirectShelterId || null;
      if (remainderQty > 0) {
        if (!redirectShelterId) {
          const redirects = findRedirectShelters(
            shelter.id,
            bundle.itemType,
            data.shelters,
            data.meta.tonightLowC,
            nowMs,
            1
          );
          redirectShelterId = redirects[0]?.shelterId ?? null;
        }
        splitChild = {
          ...bundle,
          id: makeId('b'),
          qty: remainderQty,
          status: 'PICKED_UP',
          version: 1,
          parentId: bundle.id,
          destinationShelterId: redirectShelterId,
          note: `Split remainder from ${bundle.id} (${remainderQty} kept on board after ${shelter.name} cut need).`,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      }

      const vol = data.volunteers.find((v) => v.name.toLowerCase() === actor.toLowerCase());
      const events: ActivityEvent[] = [
        makeEvent(nowMs, {
          kind: 'BUNDLE_DELIVERED',
          message: `${deliverQty} ${ITEM_META[bundle.itemType].hinglish} delivered to ${shelter.name}. Shukriya, ${actor}!`,
          actorName: actor,
          actorColor: vol?.threadColor,
          bundleId: bundle.id,
          shelterId: shelter.id,
          runId: run?.id,
          itemType: bundle.itemType,
          qty: deliverQty,
        }),
      ];

      if (splitChild) {
        const nextName =
          data.shelters.find((s) => s.id === redirectShelterId)?.name || 'next urgent shelter';
        events.push(
          makeEvent(nowMs, {
            kind: 'BUNDLE_SPLIT',
            message: `Bundle split: ${deliverQty} delivered to ${shelter.name}, ${remainderQty} redirected to ${nextName}. Quantity conserved.`,
            actorName: actor,
            actorColor: vol?.threadColor,
            bundleId: splitChild.id,
            shelterId: redirectShelterId ?? undefined,
            runId: run?.id,
            itemType: bundle.itemType,
            qty: remainderQty,
          })
        );
      }

      try {
        const result = await this.store.transactDeliver({
          bundleId: bundle.id,
          expectedBundleVersion: bundle.version,
          expectedBundleStatus: 'PICKED_UP',
          shelterId: shelter.id,
          deliverQty,
          actorName: actor,
          actorColor: vol?.threadColor,
          nowIso,
          runId: run?.id ?? null,
          splitChild,
          events,
          redirectShelterId,
        });

        if (vol) {
          await this.store.putVolunteer({
            ...vol,
            deliveriesTonight: vol.deliveriesTonight + 1,
          });
        }

        // Update run stops and bundleIds
        if (run) {
          const fresh = await this.store.readAll();
          const nextBundleIds = splitChild
            ? [...run.bundleIds, splitChild.id]
            : [...run.bundleIds];
          const runBundles = fresh.bundles.filter((b) => nextBundleIds.includes(b.id));
          const allDone = runBundles.every((b) => b.status === 'DELIVERED' || b.status === 'VOIDED');

          const plan = planExplainableRun({
            startLat: shelter.lat,
            startLng: shelter.lng,
            vehicle: run.vehicle,
            preferredShelterId: redirectShelterId || shelter.id,
            bundleIds: nextBundleIds,
            actorName: run.volunteerName,
            tonightLowC: fresh.meta.tonightLowC,
            nowMs,
            points: fresh.collectionPoints,
            shelters: fresh.shelters,
            bundles: fresh.bundles,
          });

          const nextStops = allDone
            ? run.stops.map((s) => ({ ...s, completed: true }))
            : plan.stops;

          await this.store.putRun({
            ...run,
            bundleIds: nextBundleIds,
            stops: nextStops,
            status: allDone ? 'COMPLETED' : 'ACTIVE',
            alerts: run.alerts.map((a) =>
              a.shelterId === shelter.id ? { ...a, acknowledged: true } : a
            ),
            primaryReason: plan.primaryReason,
            totalDistanceKm: plan.totalDistanceKm,
            totalEtaMinutes: plan.totalEtaMinutes,
            version: run.version + 1,
            updatedAt: nowIso,
          });

          if (allDone) {
            await this.store.appendEvent(
              makeEvent(nowMs, {
                kind: 'RUN_COMPLETED',
                message: `${actor} stitched their entire run for tonight.`,
                actorName: actor,
                actorColor: vol?.threadColor,
                runId: run.id,
              })
            );
          }
        }

        return { status: 200, body: result };
      } catch (err) {
        if (err instanceof ConditionalConflictError) {
          const freshShelter = await this.store.getShelter(shelter.id);
          const freshNeed = freshShelter?.needs[bundle.itemType] ?? 0;
          const redirects = findRedirectShelters(
            shelter.id,
            bundle.itemType,
            data.shelters,
            data.meta.tonightLowC,
            nowMs,
            3
          );
          const payload: NeedChangedPayload = {
            error: 'NEED_CHANGED',
            message: `${shelter.name}'s need shifted during drop-off. It now needs ${freshNeed} ${ITEM_META[bundle.itemType].unitLabel}.`,
            shelterId: shelter.id,
            shelterName: shelter.name,
            itemType: bundle.itemType,
            bundleQty: bundle.qty,
            canDeliver: freshNeed,
            currentNeed: freshNeed,
            needsVersion: freshShelter?.needsVersion ?? shelter.needsVersion,
            redirects,
          };
          return { status: 409, body: payload };
        }
        throw err;
      }
    });
  }

  async replanRun(input: {
    runId: string;
    preferredShelterId?: string | null;
    requestId?: string;
  }): Promise<ApiResult> {
    await this.ensureSeeded();
    return this.runIdempotent(input.requestId, async () => {
      const data = await this.store.readAll();
      const run = data.runs.find((r) => r.id === input.runId);
      if (!run) return { status: 404, body: { error: 'NOT_FOUND', message: 'Run not found.' } };
      const nowMs = this.clock();

      // Re-assign active bundles to the best urgent shelter (or preferred)
      const activeBundles = data.bundles.filter(
        (b) => run.bundleIds.includes(b.id) && (b.status === 'CLAIMED' || b.status === 'PICKED_UP')
      );
      const startPt = run.stops.find((s) => s.completed) || {
        lat: CITY_CONFIG.centerLat,
        lng: CITY_CONFIG.centerLng,
      };
      const ranked = data.shelters
        .map((s) => ({
          shelter: s,
          dist: haversineKm(startPt.lat, startPt.lng, s.lat, s.lng),
        }))
        .sort((a, b) => {
          if (input.preferredShelterId) {
            if (a.shelter.id === input.preferredShelterId) return -1;
            if (b.shelter.id === input.preferredShelterId) return 1;
          }
          const needA = activeBundles.reduce((sum, bd) => sum + (a.shelter.needs[bd.itemType] ?? 0), 0);
          const needB = activeBundles.reduce((sum, bd) => sum + (b.shelter.needs[bd.itemType] ?? 0), 0);
          return needB - needA || a.dist - b.dist;
        });
      const dest = ranked[0].shelter;

      for (const b of activeBundles) {
        await this.store.conditionalUpdateBundle(b.id, [b.status], b.version, {
          destinationShelterId: dest.id,
          updatedAt: new Date(nowMs).toISOString(),
        });
      }

      const fresh = await this.store.readAll();
      const plan = planExplainableRun({
        startLat: startPt.lat,
        startLng: startPt.lng,
        vehicle: run.vehicle,
        preferredShelterId: dest.id,
        bundleIds: run.bundleIds,
        actorName: run.volunteerName,
        tonightLowC: fresh.meta.tonightLowC,
        nowMs,
        points: fresh.collectionPoints,
        shelters: fresh.shelters,
        bundles: fresh.bundles,
      });

      const updatedRun: Run = {
        ...run,
        stops: plan.stops,
        alerts: run.alerts.map((a) => ({ ...a, acknowledged: true })),
        primaryReason: plan.primaryReason,
        totalDistanceKm: plan.totalDistanceKm,
        totalEtaMinutes: plan.totalEtaMinutes,
        version: run.version + 1,
        updatedAt: new Date(nowMs).toISOString(),
      };
      await this.store.putRun(updatedRun);
      await this.store.appendEvent(
        makeEvent(nowMs, {
          kind: 'RUN_PLANNED',
          message: `${run.volunteerName} re-planned their run toward ${dest.name} (${dest.area}).`,
          actorName: run.volunteerName,
          actorColor: run.threadColor,
          runId: run.id,
          shelterId: dest.id,
        })
      );

      return { status: 200, body: { run: updatedRun } };
    });
  }

  async setTonightTemp(input: { tonightLowC: number; requestId?: string }): Promise<ApiResult> {
    await this.ensureSeeded();
    return this.runIdempotent(input.requestId, async () => {
      const temp = Math.max(-2, Math.min(20, Math.round(Number(input.tonightLowC))));
      const nowMs = this.clock();
      const meta = await this.store.updateMeta({
        tonightLowC: temp,
        weatherSource: 'manual',
        weatherUpdatedAt: new Date(nowMs).toISOString(),
      });
      await this.store.appendEvent(
        makeEvent(nowMs, {
          kind: 'TEMP_UPDATED',
          message: `Tonight's low set to ${temp}°C — shelter urgency recalculated live.`,
          actorName: 'Night Desk',
        })
      );
      return { status: 200, body: { meta } };
    });
  }

  async parseMessage(text: string): Promise<ApiResult> {
    await this.ensureSeeded();
    const data = await this.store.readAll();
    const items = parseDonationMessage(text, data.collectionPoints);
    return {
      status: 200,
      body: {
        parser: process.env.ENABLE_BEDROCK === 'true' ? 'deterministic-fallback' : 'deterministic',
        items,
      },
    };
  }

  async resetToSeed(actorName = 'Night Desk', skipAuth = false, pin?: string): Promise<ApiResult> {
    if (!skipAuth && pin !== undefined && pin !== expectedCoordinatorPin()) {
      return { status: 403, body: { error: 'BAD_PIN', message: 'Coordinator PIN required to reset.' } };
    }
    const nowMs = this.clock();
    const nowIso = new Date(nowMs).toISOString();
    const seed = buildSeedData(nowMs);
    const loggedTotals = emptyNeeds();
    for (const b of seed.bundles) {
      loggedTotals[b.itemType] += b.qty;
    }

    const storeData: StoreData = {
      meta: {
        stateVersion: 1,
        tonightLowC: CITY_CONFIG.defaultTonightLowC,
        cityName: CITY_CONFIG.name,
        collisionsCaught: 0,
        frayedCount: 0,
        lastSweptAt: nowIso,
        lastSweptReleasedCount: 0,
        lastResetAt: nowIso,
        weatherSource: 'manual',
        weatherUpdatedAt: nowIso,
      },
      loggedTotals,
      collectionPoints: seed.collectionPoints,
      shelters: seed.shelters,
      bundles: seed.bundles,
      runs: [],
      volunteers: seed.volunteers,
      events: [
        makeEvent(nowMs, {
          kind: 'RESET',
          message: `Cold night started in ${CITY_CONFIG.name} (${CITY_CONFIG.defaultTonightLowC}°C). ${seed.bundles.length} bundles ready across ${seed.collectionPoints.length} points.`,
          actorName,
        }),
      ],
    };

    await this.store.replaceAll(storeData);
    return { status: 200, body: { ok: true, bundleCount: seed.bundles.length, meta: storeData.meta } };
  }

  // ---- Demo Director actions (only allowed when DEMO_MODE=true) ----

  private guardDemo(): ApiResult | null {
    if (!isDemoMode()) {
      return { status: 403, body: { error: 'DEMO_DISABLED', message: 'Demo Director is disabled.' } };
    }
    return null;
  }

  async demoGhostGrab(bundleId?: string, actorName = 'Meera'): Promise<ApiResult> {
    const blocked = this.guardDemo();
    if (blocked) return blocked;
    await this.ensureSeeded();

    const data = await this.store.readAll();
    const target =
      (bundleId && data.bundles.find((b) => b.id === bundleId)) ||
      data.bundles.find((b) => b.status === 'HELD') ||
      data.bundles.find((b) => b.status === 'AVAILABLE' && b.itemType === 'blanket');

    if (!target) {
      return { status: 404, body: { error: 'NOT_FOUND', message: 'No bundle left to grab. Reset demo first.' } };
    }

    const nowMs = this.clock();
    const nowIso = new Date(nowMs).toISOString();
    const victim = target.heldBy || 'Imran';

    // Simulate Meera winning the conditional update out from under the viewer
    const updated = await this.store.conditionalUpdateBundle(
      target.id,
      [target.status],
      target.version,
      {
        status: 'CLAIMED',
        heldBy: null,
        heldAt: null,
        holdExpiresAt: null,
        claimedBy: actorName,
        claimedAt: nowIso,
        claimExpiresAt: new Date(nowMs + CLAIM_DURATION_MS).toISOString(),
        updatedAt: nowIso,
      }
    );

    await this.store.updateMeta({ bumpCollisions: 1 });
    const conflict = await this.buildConflictPayload(updated.id, nowMs, actorName);
    conflict.secondsAgo = 4;
    conflict.message = `Arrey, ${actorName} got this one 4 seconds ago. Here are the next closest.`;

    await this.store.appendEvent(
      makeEvent(nowMs, {
        kind: 'CONFLICT_CAUGHT',
        message: `Demo Director: ${actorName} grabbed ${updated.qty} ${ITEM_META[updated.itemType].unitLabel} before ${victim} confirmed. Alternatives shown.`,
        actorName: actorName,
        actorColor: '#3FA796',
        bundleId: updated.id,
        itemType: updated.itemType,
        qty: updated.qty,
      })
    );

    return { status: 200, body: { bundle: updated, conflict } };
  }

  async demoRace(bundleId?: string, count = 20): Promise<ApiResult<RaceResult>> {
    const blocked = this.guardDemo();
    if (blocked) return blocked as ApiResult<RaceResult>;
    await this.ensureSeeded();

    const data = await this.store.readAll();
    const target =
      (bundleId && data.bundles.find((b) => b.id === bundleId && b.status === 'AVAILABLE')) ||
      data.bundles.find((b) => b.status === 'AVAILABLE');

    if (!target) {
      return {
        status: 404,
        body: {
          bundleId: bundleId || '',
          attempts: 0,
          winners: 0,
          conflicts: 0,
          otherErrors: 1,
          winnerName: null,
          durationMs: 0,
          sampleConflictMessage: 'No AVAILABLE bundle found. Reset to a cold night first.',
        },
      };
    }

    const racers = [
      'Aarav', 'Meera', 'Imran', 'Kavita', 'Rohan', 'Zoya', 'Vikram', 'Neha',
      'Farhan', 'Priya', 'Arjun', 'Divya', 'Sameer', 'Ananya', 'Kabir', 'Pooja',
      'Nikhil', 'Sana', 'Dev', 'Tara', 'Karan', 'Ritu', 'Aditya', 'Simran',
    ].slice(0, Math.min(24, Math.max(2, count)));

    const started = performance.now();
    const results = await Promise.all(
      racers.map((name) =>
        this.claimBundle({
          bundleId: target.id,
          volunteerName: name,
          expectedVersion: target.version,
          requestId: `race-${Date.now()}-${name}`,
        })
      )
    );
    const durationMs = Math.round(performance.now() - started);

    let winners = 0;
    let conflicts = 0;
    let otherErrors = 0;
    let winnerName: string | null = null;
    let sampleConflictMessage: string | null = null;

    results.forEach((r, idx) => {
      if (r.status === 200) {
        winners += 1;
        winnerName = racers[idx];
      } else if (r.status === 409) {
        conflicts += 1;
        if (!sampleConflictMessage) {
          sampleConflictMessage = (r.body as ConflictErrorPayload).message;
        }
      } else {
        otherErrors += 1;
      }
    });

    return {
      status: 200,
      body: {
        bundleId: target.id,
        attempts: racers.length,
        winners,
        conflicts,
        otherErrors,
        winnerName,
        durationMs,
        sampleConflictMessage,
      },
    };
  }

  async demoCutNeed(volunteerName = 'Imran'): Promise<ApiResult> {
    const blocked = this.guardDemo();
    if (blocked) return blocked;
    await this.ensureSeeded();

    const data = await this.store.readAll();
    const shelter = data.shelters.find((s) => s.id === 'sh-yamuna') || data.shelters[0]; // Yamuna Bazar Night Shed (starts at 18 blankets)
    let activeRun = data.runs.find((r) => r.status === 'ACTIVE');
    let pickedBundle = data.bundles.find((b) => b.status === 'PICKED_UP' && b.itemType === 'blanket');

    // If no volunteer is currently en route with a blanket bundle, stage one cleanly so Demo Director works in 1 click.
    if (!pickedBundle) {
      const candidate =
        data.bundles.find((b) => b.status === 'AVAILABLE' && b.itemType === 'blanket' && b.qty >= 6) ||
        data.bundles.find((b) => b.status === 'AVAILABLE' && b.itemType === 'blanket');
      if (candidate) {
        const claimRes = await this.claimBundle({
          bundleId: candidate.id,
          volunteerName,
          vehicle: 'auto',
          destinationShelterId: shelter.id,
        });
        if (claimRes.status === 200) {
          const claimedBundle = (claimRes.body as { bundle: Bundle; run: Run }).bundle;
          activeRun = (claimRes.body as { bundle: Bundle; run: Run }).run;
          const pickRes = await this.pickupBundle({
            bundleId: claimedBundle.id,
            volunteerName,
          });
          if (pickRes.status === 200) {
            pickedBundle = (pickRes.body as { bundle: Bundle }).bundle;
          }
        }
      }
    }

    // Set Yamuna's blanket need to 6 (or bundle.qty - 2 if smaller) so split delivery triggers visibly.
    const latestShelter = (await this.store.getShelter(shelter.id)) || shelter;
    const cutTarget =
      pickedBundle && pickedBundle.qty >= 4 ? Math.min(6, Math.max(2, pickedBundle.qty - 2)) : 6;

    const updateRes = await this.updateShelterNeeds({
      shelterId: latestShelter.id,
      needs: { blanket: cutTarget },
      expectedNeedsVersion: latestShelter.needsVersion,
      actorName: latestShelter.coordinatorName,
      skipPinCheck: true,
    });

    return {
      status: updateRes.status,
      body: {
        ...(updateRes.body as Record<string, unknown>),
        stagedBundleId: pickedBundle?.id ?? null,
        stagedRunId: activeRun?.id ?? null,
        newBlanketNeed: cutTarget,
      },
    };
  }

  async demoFastForward(seconds = 90): Promise<ApiResult> {
    const blocked = this.guardDemo();
    if (blocked) return blocked;
    await this.ensureSeeded();

    const data = await this.store.readAll();
    const held = data.bundles.filter((b) => b.status === 'HELD');
    const pastIso = new Date(this.clock() - 5000).toISOString();

    let targetBundleId: string | null = null;
    if (held.length === 0) {
      // Create a quick hold and immediately expire it so the viewer sees the fray clearly.
      const avail = data.bundles.find((b) => b.status === 'AVAILABLE');
      if (avail) {
        await this.holdBundle({ bundleId: avail.id, volunteerName: 'Rohan' });
        const fresh = await this.store.getBundle(avail.id);
        if (fresh) {
          await this.store.conditionalUpdateBundle(fresh.id, ['HELD'], fresh.version, {
            holdExpiresAt: pastIso,
          });
          targetBundleId = fresh.id;
        }
      }
    } else {
      for (const b of held) {
        await this.store.conditionalUpdateBundle(b.id, ['HELD'], b.version, {
          holdExpiresAt: pastIso,
        });
        targetBundleId = b.id;
      }
    }

    const sweep = await this.sweepExpired('scheduled');
    return {
      status: 200,
      body: {
        fastForwardedSeconds: seconds,
        released: sweep.released,
        bundleIds: sweep.bundleIds.length ? sweep.bundleIds : targetBundleId ? [targetBundleId] : [],
      },
    };
  }
}

export { NotFoundError };
