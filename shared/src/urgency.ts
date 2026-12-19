import {
  ITEM_META,
  ItemType,
  Shelter,
  VehicleType,
  VEHICLE_CONFIG,
} from './types.js';

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function estimateMinutes(distanceKm: number, vehicle: VehicleType): number {
  const speed = VEHICLE_CONFIG[vehicle].speedKmh;
  return Math.max(3, Math.round((distanceKm / speed) * 60));
}

export function getChillFactor(tonightLowC: number): number {
  if (tonightLowC <= 5) return 2.0;
  if (tonightLowC <= 10) return 1.5;
  return 1.0;
}

export function hoursSince(iso: string | null, nowMs: number): number {
  if (!iso) return 72; // never delivered yet tonight/recently
  const diffMs = Math.max(0, nowMs - Date.parse(iso));
  return diffMs / (1000 * 60 * 60);
}

export function formatLastDelivered(iso: string | null, nowMs: number): string {
  if (!iso) return 'not delivered recently';
  const hrs = hoursSince(iso, nowMs);
  if (hrs < 1) {
    const mins = Math.max(1, Math.round(hrs * 60));
    return `${mins} min ago`;
  }
  if (hrs < 24) {
    const rounded = Math.round(hrs);
    return `${rounded} hr${rounded === 1 ? '' : 's'} ago`;
  }
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function totalShelterNeed(shelter: Shelter): number {
  return Object.values(shelter.needs).reduce((sum, n) => sum + Math.max(0, n), 0);
}

export function totalShelterDelivered(shelter: Shelter): number {
  return Object.values(shelter.deliveredTonight).reduce((sum, n) => sum + Math.max(0, n), 0);
}

export function computeShelterUrgency(
  shelter: Shelter,
  tonightLowC: number,
  distanceKm: number,
  nowMs: number
): { score: number; unmetUnits: number; chillFactor: number; hoursAgo: number; reason: string } {
  const unmetUnits = totalShelterNeed(shelter);
  const chillFactor = getChillFactor(tonightLowC);
  const hoursAgo = Math.round(hoursSince(shelter.lastDeliveredAt, nowMs));
  const distancePenalty = distanceKm * 1.4;
  const score =
    unmetUnits <= 0
      ? -100
      : Math.round((unmetUnits * chillFactor + 0.5 * hoursAgo - distancePenalty) * 10) / 10;

  const topNeedEntry = (Object.entries(shelter.needs) as [ItemType, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])[0];

  const needPhrase = topNeedEntry
    ? `${topNeedEntry[1]} ${ITEM_META[topNeedEntry[0]].unitLabel} short`
    : 'no unmet needs';
  const lastPhrase = formatLastDelivered(shelter.lastDeliveredAt, nowMs);
  const reason =
    unmetUnits > 0
      ? `${needPhrase}, ${tonightLowC}°C tonight, last delivery ${lastPhrase}`
      : `Fully stitched for tonight (${lastPhrase})`;

  return { score, unmetUnits, chillFactor, hoursAgo, reason };
}

export function formatWaitingSince(iso: string, nowMs: number): string {
  const mins = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m waiting`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m waiting` : `${hrs}h waiting`;
}

export function formatCountdown(expiresAtIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.ceil((Date.parse(expiresAtIso) - nowMs) / 1000));
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
