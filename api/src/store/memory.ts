import {
  ActivityEvent,
  ApiResult,
  Bundle,
  BundleStatus,
  CollectionPoint,
  ItemType,
  Run,
  Shelter,
  SystemMeta,
  Volunteer,
  emptyNeeds,
} from '@sardi-saathi/shared';
import {
  ConditionalConflictError,
  DeliverTransactionInput,
  DeliverTransactionResult,
  NotFoundError,
  Store,
  StoreData,
} from './types.js';

function clone<T>(v: T): T {
  return structuredClone(v);
}

/**
 * In-memory Store mirroring DynamoDB conditional UpdateItem and TransactWriteItems semantics.
 * All methods execute their check-and-mutate step synchronously inside a single event-loop turn,
 * so Promise.all races behave identically to DynamoDB optimistic concurrency.
 */
export class MemoryStore implements Store {
  readonly kind = 'memory' as const;

  private meta: SystemMeta | null = null;
  private loggedTotals: Record<ItemType, number> = emptyNeeds();
  private collectionPoints = new Map<string, CollectionPoint>();
  private shelters = new Map<string, Shelter>();
  private bundles = new Map<string, Bundle>();
  private runs = new Map<string, Run>();
  private volunteers = new Map<string, Volunteer>();
  private events: ActivityEvent[] = [];
  private idempotency = new Map<string, { result: ApiResult; expiresAt: number }>();

  async hasSeedData(): Promise<boolean> {
    return this.meta !== null && this.collectionPoints.size > 0;
  }

  async replaceAll(data: StoreData): Promise<void> {
    this.meta = clone(data.meta);
    this.loggedTotals = clone(data.loggedTotals);
    this.collectionPoints = new Map(data.collectionPoints.map((p) => [p.id, clone(p)]));
    this.shelters = new Map(data.shelters.map((s) => [s.id, clone(s)]));
    this.bundles = new Map(data.bundles.map((b) => [b.id, clone(b)]));
    this.runs = new Map(data.runs.map((r) => [r.id, clone(r)]));
    this.volunteers = new Map(data.volunteers.map((v) => [v.id, clone(v)]));
    this.events = clone(data.events);
    this.idempotency.clear();
  }

  async readAll(): Promise<StoreData> {
    if (!this.meta) throw new NotFoundError('Store not initialized');
    return {
      meta: clone(this.meta),
      loggedTotals: clone(this.loggedTotals),
      collectionPoints: Array.from(this.collectionPoints.values()).map(clone),
      shelters: Array.from(this.shelters.values()).map(clone),
      bundles: Array.from(this.bundles.values()).map(clone),
      runs: Array.from(this.runs.values()).map(clone),
      volunteers: Array.from(this.volunteers.values()).map(clone),
      events: this.events.slice(-120).map(clone),
    };
  }

  async getBundle(id: string): Promise<Bundle | null> {
    const b = this.bundles.get(id);
    return b ? clone(b) : null;
  }

  async getShelter(id: string): Promise<Shelter | null> {
    const s = this.shelters.get(id);
    return s ? clone(s) : null;
  }

  async getRun(id: string): Promise<Run | null> {
    const r = this.runs.get(id);
    return r ? clone(r) : null;
  }

  async getMeta(): Promise<SystemMeta> {
    if (!this.meta) throw new NotFoundError('Store not initialized');
    return clone(this.meta);
  }

  async conditionalUpdateBundle(
    id: string,
    expectedStatuses: BundleStatus[],
    expectedVersion: number,
    patch: Partial<Bundle>
  ): Promise<Bundle> {
    const current = this.bundles.get(id);
    if (!current) throw new NotFoundError(`Bundle ${id} not found`);

    if (!expectedStatuses.includes(current.status) || current.version !== expectedVersion) {
      throw new ConditionalConflictError(
        `Bundle ${id} condition failed (expected status in [${expectedStatuses.join(',')}] v${expectedVersion}, found ${current.status} v${current.version})`
      );
    }

    const updated: Bundle = {
      ...current,
      ...clone(patch),
      id: current.id,
      version: current.version + 1,
    };
    this.bundles.set(id, updated);
    if (this.meta) this.meta.stateVersion += 1;
    return clone(updated);
  }

  async logNewBundle(bundle: Bundle, event: ActivityEvent): Promise<Bundle> {
    this.bundles.set(bundle.id, clone(bundle));
    this.loggedTotals[bundle.itemType] = (this.loggedTotals[bundle.itemType] || 0) + bundle.qty;
    this.events.push(clone(event));
    if (this.events.length > 400) this.events = this.events.slice(-250);
    if (this.meta) this.meta.stateVersion += 1;
    return clone(bundle);
  }

  async conditionalUpdateShelterNeeds(
    id: string,
    expectedNeedsVersion: number,
    needs: Record<ItemType, number>,
    event: ActivityEvent
  ): Promise<Shelter> {
    const current = this.shelters.get(id);
    if (!current) throw new NotFoundError(`Shelter ${id} not found`);
    if (current.needsVersion !== expectedNeedsVersion) {
      throw new ConditionalConflictError(
        `Shelter ${id} needsVersion mismatch (expected ${expectedNeedsVersion}, found ${current.needsVersion})`
      );
    }
    const updated: Shelter = {
      ...current,
      needs: clone(needs),
      needsVersion: current.needsVersion + 1,
    };
    this.shelters.set(id, updated);
    this.events.push(clone(event));
    if (this.meta) this.meta.stateVersion += 1;
    return clone(updated);
  }

  async transactDeliver(input: DeliverTransactionInput): Promise<DeliverTransactionResult> {
    const bundle = this.bundles.get(input.bundleId);
    if (!bundle) throw new NotFoundError(`Bundle ${input.bundleId} not found`);
    const shelter = this.shelters.get(input.shelterId);
    if (!shelter) throw new NotFoundError(`Shelter ${input.shelterId} not found`);

    // Check conditions before applying any mutation (all-or-nothing)
    if (bundle.status !== input.expectedBundleStatus || bundle.version !== input.expectedBundleVersion) {
      throw new ConditionalConflictError(`Bundle ${input.bundleId} changed state before delivery`);
    }
    const currentNeed = shelter.needs[bundle.itemType] ?? 0;
    if (currentNeed < input.deliverQty) {
      throw new ConditionalConflictError(
        `Shelter ${shelter.id} need for ${bundle.itemType} dropped to ${currentNeed} (cannot deliver ${input.deliverQty})`
      );
    }

    // Apply atomically
    const deliveredBundle: Bundle = {
      ...bundle,
      qty: input.deliverQty,
      status: 'DELIVERED',
      deliveredBy: input.actorName,
      deliveredAt: input.nowIso,
      destinationShelterId: shelter.id,
      updatedAt: input.nowIso,
      version: bundle.version + 1,
    };

    const updatedShelter: Shelter = {
      ...shelter,
      needs: {
        ...shelter.needs,
        [bundle.itemType]: currentNeed - input.deliverQty,
      },
      deliveredTonight: {
        ...shelter.deliveredTonight,
        [bundle.itemType]: (shelter.deliveredTonight[bundle.itemType] ?? 0) + input.deliverQty,
      },
      needsVersion: shelter.needsVersion + 1,
      lastDeliveredAt: input.nowIso,
    };

    this.bundles.set(deliveredBundle.id, deliveredBundle);
    this.shelters.set(updatedShelter.id, updatedShelter);
    if (input.splitChild) {
      this.bundles.set(input.splitChild.id, clone(input.splitChild));
    }
    for (const ev of input.events) {
      this.events.push(clone(ev));
    }
    if (this.events.length > 400) this.events = this.events.slice(-250);
    if (this.meta) this.meta.stateVersion += 1;

    return {
      deliveredBundle: clone(deliveredBundle),
      splitChild: input.splitChild ? clone(input.splitChild) : undefined,
      updatedShelter: clone(updatedShelter),
    };
  }

  async putRun(run: Run): Promise<void> {
    this.runs.set(run.id, clone(run));
    if (this.meta) this.meta.stateVersion += 1;
  }

  async putVolunteer(volunteer: Volunteer): Promise<void> {
    this.volunteers.set(volunteer.id, clone(volunteer));
    if (this.meta) this.meta.stateVersion += 1;
  }

  async appendEvent(event: ActivityEvent): Promise<void> {
    this.events.push(clone(event));
    if (this.events.length > 400) this.events = this.events.slice(-250);
    if (this.meta) this.meta.stateVersion += 1;
  }

  async updateMeta(
    patch: Partial<SystemMeta> & { bumpCollisions?: number; bumpFrayed?: number }
  ): Promise<SystemMeta> {
    if (!this.meta) throw new NotFoundError('Store not initialized');
    const { bumpCollisions, bumpFrayed, ...rest } = patch;
    this.meta = {
      ...this.meta,
      ...rest,
      collisionsCaught: this.meta.collisionsCaught + (bumpCollisions ?? 0),
      frayedCount: this.meta.frayedCount + (bumpFrayed ?? 0),
      stateVersion: this.meta.stateVersion + 1,
    };
    return clone(this.meta);
  }

  async getIdempotent(requestId: string): Promise<ApiResult | null> {
    const entry = this.idempotency.get(requestId);
    if (!entry) return null;
    if (Date.now() / 1000 > entry.expiresAt) {
      this.idempotency.delete(requestId);
      return null;
    }
    return clone(entry.result);
  }

  async saveIdempotent(requestId: string, result: ApiResult, ttlEpochSec: number): Promise<void> {
    this.idempotency.set(requestId, { result: clone(result), expiresAt: ttlEpochSec });
  }
}
