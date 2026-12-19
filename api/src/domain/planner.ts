import {
  AlternativeBundle,
  Bundle,
  CollectionPoint,
  ITEM_META,
  ItemType,
  RedirectOption,
  RunStop,
  Shelter,
  VEHICLE_CONFIG,
  VehicleType,
  computeShelterUrgency,
  estimateMinutes,
  haversineKm,
} from '@sardi-saathi/shared';

export function findNearestAlternatives(
  target: Bundle,
  allBundles: Bundle[],
  points: CollectionPoint[],
  limit = 3
): AlternativeBundle[] {
  const pointMap = new Map(points.map((p) => [p.id, p]));
  const origin = pointMap.get(target.pointId);

  return allBundles
    .filter((b) => b.id !== target.id && b.status === 'AVAILABLE' && b.itemType === target.itemType)
    .map((b) => {
      const pt = pointMap.get(b.pointId);
      const distanceKm =
        origin && pt ? haversineKm(origin.lat, origin.lng, pt.lat, pt.lng) : 0;
      return {
        bundle: b,
        pointName: pt?.name ?? 'Collection Point',
        area: pt?.area ?? '',
        distanceKm,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm || b.bundle.qty - a.bundle.qty)
    .slice(0, limit);
}

export function findRedirectShelters(
  excludeShelterId: string,
  itemType: ItemType,
  shelters: Shelter[],
  tonightLowC: number,
  nowMs: number,
  limit = 3
): RedirectOption[] {
  const origin = shelters.find((s) => s.id === excludeShelterId);
  return shelters
    .filter((s) => s.id !== excludeShelterId && (s.needs[itemType] ?? 0) > 0)
    .map((s) => {
      const distanceKm = origin ? haversineKm(origin.lat, origin.lng, s.lat, s.lng) : 0;
      const urgency = computeShelterUrgency(s, tonightLowC, distanceKm, nowMs);
      return {
        shelterId: s.id,
        shelterName: s.name,
        area: s.area,
        neededQty: s.needs[itemType],
        distanceKm,
        score: urgency.score,
        reason: `${s.needs[itemType]} ${ITEM_META[itemType].unitLabel} needed · ${distanceKm.toFixed(1)} km away`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _s, ...rest }) => rest);
}

export interface PlanInput {
  startLat: number;
  startLng: number;
  vehicle: VehicleType;
  preferredShelterId?: string | null;
  bundleIds?: string[];
  actorName: string;
  tonightLowC: number;
  nowMs: number;
  points: CollectionPoint[];
  shelters: Shelter[];
  bundles: Bundle[];
}

export interface PlanOutput {
  selectedBundleIds: string[];
  destinationShelterId: string;
  stops: RunStop[];
  totalDistanceKm: number;
  totalEtaMinutes: number;
  primaryReason: string;
  shelterRanking: Array<{
    shelterId: string;
    shelterName: string;
    score: number;
    reason: string;
    distanceKm: number;
  }>;
}

export function planExplainableRun(input: PlanInput): PlanOutput {
  const capacity = VEHICLE_CONFIG[input.vehicle].capacityBundles;
  const pointMap = new Map(input.points.map((p) => [p.id, p]));

  const rankedShelters = input.shelters
    .map((s) => {
      const distanceKm = haversineKm(input.startLat, input.startLng, s.lat, s.lng);
      const u = computeShelterUrgency(s, input.tonightLowC, distanceKm, input.nowMs);
      return { shelter: s, distanceKm, ...u };
    })
    .sort((a, b) => {
      if (input.preferredShelterId) {
        if (a.shelter.id === input.preferredShelterId) return -1;
        if (b.shelter.id === input.preferredShelterId) return 1;
      }
      return b.score - a.score;
    });

  const primary = rankedShelters[0];
  const destShelter = primary.shelter;

  // Pick bundles: either caller-specified (held/claimed/picked_up by actor) or best matching available ones
  let chosen: Bundle[] = [];
  if (input.bundleIds && input.bundleIds.length > 0) {
    const idSet = new Set(input.bundleIds);
    chosen = input.bundles.filter((b) => idSet.has(b.id) && b.status !== 'DELIVERED' && b.status !== 'VOIDED');
  } else {
    const candidates = input.bundles
      .filter((b) => b.status === 'AVAILABLE' && (destShelter.needs[b.itemType] ?? 0) > 0)
      .sort((a, b) => {
        const pa = pointMap.get(a.pointId);
        const pb = pointMap.get(b.pointId);
        const da = pa ? haversineKm(input.startLat, input.startLng, pa.lat, pa.lng) : 99;
        const db = pb ? haversineKm(input.startLat, input.startLng, pb.lat, pb.lng) : 99;
        return da - db || b.qty - a.qty;
      });
    chosen = candidates.slice(0, capacity);
  }

  // Group pickup stops by collection point (nearest-first greedy from start)
  const pickupGroups = new Map<string, Bundle[]>();
  for (const b of chosen) {
    if (b.status === 'PICKED_UP') continue; // already on board
    const list = pickupGroups.get(b.pointId) || [];
    list.push(b);
    pickupGroups.set(b.pointId, list);
  }

  const remainingPoints = Array.from(pickupGroups.entries()).map(([pointId, list]) => ({
    point: pointMap.get(pointId)!,
    bundles: list,
  })).filter((g) => Boolean(g.point));

  const stops: RunStop[] = [];
  let curLat = input.startLat;
  let curLng = input.startLng;
  let totalDistanceKm = 0;
  let totalEtaMinutes = 0;
  let order = 1;

  while (remainingPoints.length > 0) {
    remainingPoints.sort(
      (a, b) =>
        haversineKm(curLat, curLng, a.point.lat, a.point.lng) -
        haversineKm(curLat, curLng, b.point.lat, b.point.lng)
    );
    const next = remainingPoints.shift()!;
    const dist = haversineKm(curLat, curLng, next.point.lat, next.point.lng);
    const mins = estimateMinutes(dist, input.vehicle);
    totalDistanceKm += dist;
    totalEtaMinutes += mins;

    const itemSummary = next.bundles
      .map((b) => `${b.qty} ${ITEM_META[b.itemType].unitLabel}`)
      .join(', ');

    stops.push({
      order: order++,
      kind: 'PICKUP',
      locationId: next.point.id,
      locationName: next.point.name,
      area: next.point.area,
      lat: next.point.lat,
      lng: next.point.lng,
      bundleIds: next.bundles.map((b) => b.id),
      etaMinutes: totalEtaMinutes,
      distanceKm: Math.round(dist * 100) / 100,
      reason: `Pick up ${itemSummary} (${next.point.addressNote})`,
      completed: false,
    });
    curLat = next.point.lat;
    curLng = next.point.lng;
  }

  // Drop stop(s)
  const dropGroups = new Map<string, Bundle[]>();
  for (const b of chosen) {
    const targetId = b.destinationShelterId || destShelter.id;
    const list = dropGroups.get(targetId) || [];
    list.push(b);
    dropGroups.set(targetId, list);
  }
  if (dropGroups.size === 0) {
    dropGroups.set(destShelter.id, []);
  }

  for (const [sid, list] of dropGroups.entries()) {
    const sh = input.shelters.find((s) => s.id === sid) || destShelter;
    const dist = haversineKm(curLat, curLng, sh.lat, sh.lng);
    const mins = estimateMinutes(dist, input.vehicle);
    totalDistanceKm += dist;
    totalEtaMinutes += mins;
    const u = computeShelterUrgency(sh, input.tonightLowC, dist, input.nowMs);
    stops.push({
      order: order++,
      kind: 'DROP',
      locationId: sh.id,
      locationName: sh.name,
      area: sh.area,
      lat: sh.lat,
      lng: sh.lng,
      bundleIds: list.map((b) => b.id),
      etaMinutes: totalEtaMinutes,
      distanceKm: Math.round(dist * 100) / 100,
      reason: `Why this shelter? ${u.reason}.`,
      completed: false,
    });
    curLat = sh.lat;
    curLng = sh.lng;
  }

  return {
    selectedBundleIds: chosen.map((b) => b.id),
    destinationShelterId: destShelter.id,
    stops,
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    totalEtaMinutes,
    primaryReason: `Why this shelter? ${primary.reason}.`,
    shelterRanking: rankedShelters.map((r) => ({
      shelterId: r.shelter.id,
      shelterName: r.shelter.name,
      score: r.score,
      reason: r.reason,
      distanceKm: r.distanceKm,
    })),
  };
}
