export type ItemType =
  | 'blanket'
  | 'razai'
  | 'jacket'
  | 'kids_jacket'
  | 'sweater'
  | 'cap_socks';

export type BundleStatus =
  | 'AVAILABLE'
  | 'HELD'
  | 'CLAIMED'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'VOIDED';

export type VehicleType = 'cycle' | 'auto' | 'car';

export interface ItemMeta {
  type: ItemType;
  label: string;
  labelShort: string;
  hinglish: string;
  hindi: string;
  unitLabel: string;
}

export const ITEM_TYPES: ItemType[] = [
  'blanket',
  'razai',
  'jacket',
  'kids_jacket',
  'sweater',
  'cap_socks',
];

export const ITEM_META: Record<ItemType, ItemMeta> = {
  blanket: {
    type: 'blanket',
    label: 'Blanket',
    labelShort: 'Blankets',
    hinglish: 'kambal',
    hindi: 'कंबल',
    unitLabel: 'blankets',
  },
  razai: {
    type: 'razai',
    label: 'Quilt (Razai)',
    labelShort: 'Quilts',
    hinglish: 'razai',
    hindi: 'रज़ाई',
    unitLabel: 'quilts',
  },
  jacket: {
    type: 'jacket',
    label: 'Adult Jacket',
    labelShort: 'Jackets',
    hinglish: 'jacket',
    hindi: 'जैकेट',
    unitLabel: 'jackets',
  },
  kids_jacket: {
    type: 'kids_jacket',
    label: 'Kids Jacket',
    labelShort: 'Kids jackets',
    hinglish: 'bacchon ki jacket',
    hindi: 'बच्चों की जैकेट',
    unitLabel: 'kids jackets',
  },
  sweater: {
    type: 'sweater',
    label: 'Sweater',
    labelShort: 'Sweaters',
    hinglish: 'sweater',
    hindi: 'स्वेटर',
    unitLabel: 'sweaters',
  },
  cap_socks: {
    type: 'cap_socks',
    label: 'Cap & Socks Set',
    labelShort: 'Cap-socks',
    hinglish: 'topi-moze',
    hindi: 'टोपी-मोज़े',
    unitLabel: 'sets',
  },
};

export interface VehicleConfig {
  type: VehicleType;
  label: string;
  capacityBundles: number;
  speedKmh: number;
}

export const VEHICLE_CONFIG: Record<VehicleType, VehicleConfig> = {
  cycle: { type: 'cycle', label: 'Cycle', capacityBundles: 3, speedKmh: 10 },
  auto: { type: 'auto', label: 'Auto', capacityBundles: 8, speedKmh: 18 },
  car: { type: 'car', label: 'Car', capacityBundles: 14, speedKmh: 20 },
};

export const HOLD_DURATION_MS = 90 * 1000; // 90 seconds soft lock
export const CLAIM_DURATION_MS = 40 * 60 * 1000; // 40 minutes to pick up

export interface CollectionPoint {
  id: string;
  name: string;
  area: string;
  keeperName: string;
  kind: 'garage' | 'gurudwara' | 'school' | 'campus' | 'rwa' | 'boutique';
  addressNote: string;
  openUntil: string;
  lat: number;
  lng: number;
  sampleData: true;
}

export interface Shelter {
  id: string;
  name: string;
  area: string;
  coordinatorName: string;
  capacityPeople: number;
  needs: Record<ItemType, number>;
  deliveredTonight: Record<ItemType, number>;
  needsVersion: number;
  lastDeliveredAt: string | null;
  deliveryCode: string;
  lat: number;
  lng: number;
  notes: string;
  sampleData: true;
}

export interface Bundle {
  id: string;
  pointId: string;
  itemType: ItemType;
  qty: number;
  note: string;
  status: BundleStatus;
  version: number;
  heldBy: string | null;
  heldAt: string | null;
  holdExpiresAt: string | null;
  claimedBy: string | null;
  claimedAt: string | null;
  claimExpiresAt: string | null;
  pickedUpBy: string | null;
  pickedUpAt: string | null;
  deliveredBy: string | null;
  deliveredAt: string | null;
  runId: string | null;
  destinationShelterId: string | null;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  loggedQtyOriginal?: number; // only used for lineage notes; ledger tracks net qty per active/delivered bundle
}

export interface RunStop {
  order: number;
  kind: 'PICKUP' | 'DROP';
  locationId: string;
  locationName: string;
  area: string;
  lat: number;
  lng: number;
  bundleIds: string[];
  etaMinutes: number;
  distanceKm: number;
  reason: string;
  completed: boolean;
}

export interface RunAlert {
  id: string;
  shelterId: string;
  shelterName: string;
  itemType: ItemType;
  previousNeed: number;
  newNeed: number;
  message: string;
  createdAt: string;
  acknowledged: boolean;
}

export interface Run {
  id: string;
  volunteerId: string;
  volunteerName: string;
  threadColor: string;
  vehicle: VehicleType;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  bundleIds: string[];
  stops: RunStop[];
  alerts: RunAlert[];
  primaryReason: string;
  totalDistanceKm: number;
  totalEtaMinutes: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Volunteer {
  id: string;
  name: string;
  threadColor: string;
  threadName: string;
  vehicle: VehicleType;
  groupCode: string;
  deliveriesTonight: number;
  sampleData?: boolean;
}

export type EventKind =
  | 'DONATION_LOGGED'
  | 'HOLD_CREATED'
  | 'HOLD_EXPIRED'
  | 'CLAIM_CONFIRMED'
  | 'CLAIM_EXPIRED'
  | 'BUNDLE_PICKED_UP'
  | 'BUNDLE_DELIVERED'
  | 'BUNDLE_SPLIT'
  | 'CONFLICT_CAUGHT'
  | 'NEED_UPDATED'
  | 'NEED_CHANGED_BLOCK'
  | 'RUN_PLANNED'
  | 'RUN_COMPLETED'
  | 'TEMP_UPDATED'
  | 'RESET';

export interface ActivityEvent {
  id: string;
  kind: EventKind;
  message: string;
  actorName: string;
  actorColor?: string;
  bundleId?: string;
  shelterId?: string;
  pointId?: string;
  runId?: string;
  itemType?: ItemType;
  qty?: number;
  createdAt: string;
  ttl?: number;
}

export interface SystemMeta {
  stateVersion: number;
  tonightLowC: number;
  cityName: string;
  collisionsCaught: number;
  frayedCount: number;
  lastSweptAt: string | null;
  lastSweptReleasedCount?: number;
  lastResetAt: string;
  weatherSource: 'manual' | 'open-meteo';
  weatherUpdatedAt: string | null;
}

export interface HealthInfo {
  ok: boolean;
  service: string;
  store: 'dynamodb' | 'memory';
  region: string;
  tableName: string;
  functionName: string;
  memorySizeMb: number;
  demoMode: boolean;
  sweeper: {
    lastRunAt: string | null;
    lastReleasedCount: number;
    schedule: string;
  };
  serverTime: string;
}

export interface StateSnapshot {
  meta: SystemMeta;
  serverTime: string;
  demoMode: boolean;
  collectionPoints: CollectionPoint[];
  shelters: Shelter[];
  bundles: Bundle[];
  runs: Run[];
  volunteers: Volunteer[];
  events: ActivityEvent[];
  ledgerSummary: {
    totalLogged: number;
    totalAccounted: number;
    balanced: boolean;
  };
}

export interface LedgerByType {
  itemType: ItemType;
  logged: number;
  available: number;
  held: number;
  claimed: number;
  inTransit: number;
  delivered: number;
  voided: number;
  accounted: number;
  balanced: boolean;
}

export interface AuditReport {
  generatedAt: string;
  totalLogged: number;
  totalAccounted: number;
  balanced: boolean;
  byType: LedgerByType[];
  discrepancies: string[];
  bundleCount: number;
  splitChildCount: number;
}

export interface AlternativeBundle {
  bundle: Bundle;
  pointName: string;
  area: string;
  distanceKm: number;
}

export interface ConflictErrorPayload {
  error: 'CONFLICT';
  message: string;
  holderName: string;
  holderColor?: string;
  secondsAgo: number;
  currentStatus: BundleStatus;
  currentVersion: number;
  alternatives: AlternativeBundle[];
}

export interface RedirectOption {
  shelterId: string;
  shelterName: string;
  area: string;
  neededQty: number;
  distanceKm: number;
  reason: string;
}

export interface NeedChangedPayload {
  error: 'NEED_CHANGED';
  message: string;
  shelterId: string;
  shelterName: string;
  itemType: ItemType;
  bundleQty: number;
  canDeliver: number;
  currentNeed: number;
  needsVersion: number;
  redirects: RedirectOption[];
}

export interface ApiResult<T = unknown> {
  status: number;
  body: T;
  replayed?: boolean;
}

export interface ParsedDonationItem {
  itemType: ItemType;
  qty: number;
  pointId: string | null;
  pointNameGuess: string | null;
  note: string;
  confidence: 'high' | 'medium';
}

export interface RaceResult {
  bundleId: string;
  attempts: number;
  winners: number;
  conflicts: number;
  otherErrors: number;
  winnerName: string | null;
  durationMs: number;
  sampleConflictMessage: string | null;
}

export const THREAD_PALETTE = [
  { name: 'Marigold', color: '#F2A93B' },
  { name: 'Teal', color: '#3FA796' },
  { name: 'Coral', color: '#E07A5F' },
  { name: 'Sky', color: '#6AAED6' },
  { name: 'Rose', color: '#D47B9A' },
  { name: 'Moss', color: '#90BE6D' },
];
