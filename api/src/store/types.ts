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
} from '@sardi-saathi/shared';

export class ConditionalConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConditionalConflictError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export interface StoreData {
  meta: SystemMeta;
  loggedTotals: Record<ItemType, number>;
  collectionPoints: CollectionPoint[];
  shelters: Shelter[];
  bundles: Bundle[];
  runs: Run[];
  volunteers: Volunteer[];
  events: ActivityEvent[];
}

export interface DeliverTransactionInput {
  bundleId: string;
  expectedBundleVersion: number;
  expectedBundleStatus: BundleStatus;
  shelterId: string;
  deliverQty: number;
  actorName: string;
  actorColor?: string;
  nowIso: string;
  runId: string | null;
  splitChild?: Bundle;
  events: ActivityEvent[];
  redirectShelterId?: string | null;
  metaBump?: { stateVersionDelta?: number };
}

export interface DeliverTransactionResult {
  deliveredBundle: Bundle;
  splitChild?: Bundle;
  updatedShelter: Shelter;
}

export interface Store {
  readonly kind: 'memory' | 'dynamo';
  hasSeedData(): Promise<boolean>;
  replaceAll(data: StoreData): Promise<void>;
  readAll(): Promise<StoreData>;

  getBundle(id: string): Promise<Bundle | null>;
  getShelter(id: string): Promise<Shelter | null>;
  getRun(id: string): Promise<Run | null>;
  getMeta(): Promise<SystemMeta>;

  /**
   * Conditional bundle update checking status and version.
   * Throws ConditionalConflictError on mismatch.
   */
  conditionalUpdateBundle(
    id: string,
    expectedStatuses: BundleStatus[],
    expectedVersion: number,
    patch: Partial<Bundle>
  ): Promise<Bundle>;

  /**
   * Add a newly logged donation bundle and atomically increment loggedTotals[itemType].
   */
  logNewBundle(bundle: Bundle, event: ActivityEvent): Promise<Bundle>;

  /**
   * Conditional shelter needs update checking needsVersion.
   */
  conditionalUpdateShelterNeeds(
    id: string,
    expectedNeedsVersion: number,
    needs: Record<ItemType, number>,
    event: ActivityEvent
  ): Promise<Shelter>;

  /**
   * Atomic delivery transaction:
   * - verifies bundle status & version
   * - verifies shelter.needs[itemType] >= deliverQty
   * - decrements shelter need & increments deliveredTonight & updates lastDeliveredAt
   * - updates bundle to DELIVERED (with deliverQty) and optionally puts splitChild
   * - writes event log entries
   */
  transactDeliver(input: DeliverTransactionInput): Promise<DeliverTransactionResult>;

  putRun(run: Run): Promise<void>;
  putVolunteer(volunteer: Volunteer): Promise<void>;
  appendEvent(event: ActivityEvent): Promise<void>;
  updateMeta(patch: Partial<SystemMeta> & { bumpCollisions?: number; bumpFrayed?: number }): Promise<SystemMeta>;

  getIdempotent(requestId: string): Promise<ApiResult | null>;
  saveIdempotent(requestId: string, result: ApiResult, ttlEpochSec: number): Promise<void>;
}
