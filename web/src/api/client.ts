import type {
  AuditReport,
  HealthInfo,
  ItemType,
  ParsedDonationItem,
  RaceResult,
  StateSnapshot,
  VehicleType,
} from '@sardi-saathi/shared';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function makeRequestId(prefix = 'req'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data: T;
}

async function request<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(options.headers || {}),
    },
  });
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    data = {} as T;
  }
  return { ok: res.ok, status: res.status, data };
}

export const api = {
  getHealth: () => request<HealthInfo>('/api/health'),
  getState: () => request<StateSnapshot>('/api/state'),
  getAudit: () => request<AuditReport>('/api/audit'),

  logDonation: (payload: {
    pointId: string;
    itemType: ItemType;
    qty: number;
    note?: string;
    actorName?: string;
    requestId?: string;
  }) =>
    request('/api/bundles', {
      method: 'POST',
      body: JSON.stringify({ ...payload, requestId: payload.requestId || makeRequestId('log') }),
    }),

  parseMessage: (text: string) =>
    request<{ parser: string; items: ParsedDonationItem[] }>('/api/bundles/parse', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  holdBundle: (bundleId: string, payload: { volunteerName: string; threadColor?: string; expectedVersion?: number; requestId?: string }) =>
    request(`/api/bundles/${bundleId}/hold`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, requestId: payload.requestId || makeRequestId('hold') }),
    }),

  releaseHold: (bundleId: string, payload: { volunteerName: string }) =>
    request(`/api/bundles/${bundleId}/release`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, requestId: makeRequestId('rel') }),
    }),

  claimBundle: (
    bundleId: string,
    payload: {
      volunteerName: string;
      vehicle: VehicleType;
      threadColor?: string;
      destinationShelterId?: string;
      expectedVersion?: number;
      requestId?: string;
    }
  ) =>
    request(`/api/bundles/${bundleId}/claim`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, requestId: payload.requestId || makeRequestId('claim') }),
    }),

  pickupBundle: (bundleId: string, payload: { volunteerName: string; expectedVersion?: number }) =>
    request(`/api/bundles/${bundleId}/pickup`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, requestId: makeRequestId('pick') }),
    }),

  deliverBundle: (
    runId: string,
    payload: {
      bundleId: string;
      shelterId: string;
      deliveryCode: string;
      allowSplit?: boolean;
      redirectShelterId?: string | null;
      volunteerName?: string;
      requestId?: string;
    }
  ) =>
    request(`/api/runs/${runId}/deliver`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, requestId: payload.requestId || makeRequestId('deliv') }),
    }),

  replanRun: (runId: string, preferredShelterId?: string | null) =>
    request(`/api/runs/${runId}/replan`, {
      method: 'POST',
      body: JSON.stringify({ preferredShelterId, requestId: makeRequestId('replan') }),
    }),

  updateShelterNeeds: (
    shelterId: string,
    payload: {
      needs: Partial<Record<ItemType, number>>;
      expectedNeedsVersion: number;
      pin: string;
      actorName?: string;
    }
  ) =>
    request(`/api/shelters/${shelterId}/needs`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, requestId: makeRequestId('need') }),
    }),

  setTemp: (tonightLowC: number) =>
    request('/api/admin/temp', {
      method: 'POST',
      body: JSON.stringify({ tonightLowC, requestId: makeRequestId('temp') }),
    }),

  sweep: () => request<{ released: number; bundleIds: string[] }>('/api/admin/sweep', { method: 'POST' }),

  reset: () => request('/api/admin/reset', { method: 'POST', body: JSON.stringify({ actorName: 'Night Desk' }) }),

  demoGhostGrab: (bundleId?: string) =>
    request('/api/demo/ghost-grab', { method: 'POST', body: JSON.stringify({ bundleId, actorName: 'Meera' }) }),

  demoRace: (bundleId?: string, count = 20) =>
    request<RaceResult>('/api/demo/race', { method: 'POST', body: JSON.stringify({ bundleId, count }) }),

  demoCutNeed: (volunteerName: string) =>
    request('/api/demo/cut-need', { method: 'POST', body: JSON.stringify({ volunteerName }) }),

  demoFastForward: (seconds = 90) =>
    request<{ fastForwardedSeconds: number; released: number; bundleIds: string[] }>('/api/demo/fast-forward', {
      method: 'POST',
      body: JSON.stringify({ seconds }),
    }),
};
