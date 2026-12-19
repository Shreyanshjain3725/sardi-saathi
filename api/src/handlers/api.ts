import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getStore } from '../store/factory.js';
import { SardiSaathiService } from '../domain/service.js';

const CORS_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
  'access-control-allow-headers': 'content-type,authorization,x-request-id',
  'cache-control': 'no-store',
};

function respond(statusCode: number, body: unknown, extraHeaders?: Record<string, string>): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, ...extraHeaders },
    body: JSON.stringify(body),
  };
}

function parseBody(event: APIGatewayProxyEventV2): Record<string, unknown> {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function createApiHandler(service = new SardiSaathiService(getStore())) {
  return async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
    const method = (event.requestContext?.http?.method || 'GET').toUpperCase();
    const rawPath = event.rawPath || '/';
    const path = rawPath.replace(/\/+$/, '') || '/';

    if (method === 'OPTIONS') {
      return { statusCode: 204, headers: CORS_HEADERS, body: '' };
    }

    const body = method === 'GET' ? {} : parseBody(event);
    const headerReqId = event.headers?.['x-request-id'] || event.headers?.['X-Request-Id'];
    const requestId = (body.requestId as string | undefined) || headerReqId;

    try {
      // GET /api/health
      if (method === 'GET' && path === '/api/health') {
        return respond(200, { ok: true, service: 'sardi-saathi-api', store: getStore().kind });
      }

      // GET /api/state
      if (method === 'GET' && path === '/api/state') {
        const res = await service.getState();
        return respond(res.status, res.body);
      }

      // GET /api/audit
      if (method === 'GET' && path === '/api/audit') {
        const res = await service.getAudit();
        return respond(res.status, res.body);
      }

      // POST /api/bundles
      if (method === 'POST' && path === '/api/bundles') {
        const res = await service.logDonation({
          requestId,
          pointId: String(body.pointId || ''),
          itemType: body.itemType as Parameters<typeof service.logDonation>[0]['itemType'],
          qty: Number(body.qty),
          note: body.note ? String(body.note) : undefined,
          actorName: body.actorName ? String(body.actorName) : undefined,
        });
        return respond(res.status, res.body, res.replayed ? { 'x-idempotent-replay': 'true' } : undefined);
      }

      // POST /api/bundles/parse (P2 message intake)
      if (method === 'POST' && path === '/api/bundles/parse') {
        const res = await service.parseMessage(String(body.text || ''));
        return respond(res.status, res.body);
      }

      // Bundle transitions
      const bundleMatch = path.match(/^\/api\/bundles\/([^/]+)\/(hold|release|claim|pickup)$/);
      if (method === 'POST' && bundleMatch) {
        const [, bundleId, action] = bundleMatch;
        const volunteerName = String(body.volunteerName || 'Volunteer');
        const expectedVersion =
          body.expectedVersion !== undefined ? Number(body.expectedVersion) : undefined;
        let res;
        if (action === 'hold') {
          res = await service.holdBundle({
            bundleId,
            volunteerName,
            threadColor: body.threadColor ? String(body.threadColor) : undefined,
            expectedVersion,
            requestId,
          });
        } else if (action === 'release') {
          res = await service.releaseHold({ bundleId, volunteerName, requestId });
        } else if (action === 'claim') {
          res = await service.claimBundle({
            bundleId,
            volunteerName,
            vehicle: body.vehicle as 'cycle' | 'auto' | 'car' | undefined,
            destinationShelterId: body.destinationShelterId
              ? String(body.destinationShelterId)
              : undefined,
            threadColor: body.threadColor ? String(body.threadColor) : undefined,
            expectedVersion,
            requestId,
          });
        } else {
          res = await service.pickupBundle({
            bundleId,
            volunteerName,
            expectedVersion,
            requestId,
          });
        }
        return respond(res.status, res.body, res.replayed ? { 'x-idempotent-replay': 'true' } : undefined);
      }

      // POST /api/runs/plan
      if (method === 'POST' && path === '/api/runs/plan') {
        const res = await service.planRun({
          startLat: body.startLat !== undefined ? Number(body.startLat) : undefined,
          startLng: body.startLng !== undefined ? Number(body.startLng) : undefined,
          vehicle: body.vehicle as 'cycle' | 'auto' | 'car' | undefined,
          preferredShelterId: body.preferredShelterId ? String(body.preferredShelterId) : null,
          bundleIds: Array.isArray(body.bundleIds) ? (body.bundleIds as string[]) : undefined,
          volunteerName: body.volunteerName ? String(body.volunteerName) : undefined,
          requestId,
        });
        return respond(res.status, res.body);
      }

      // POST /api/runs/:id/deliver
      const deliverMatch = path.match(/^\/api\/runs\/([^/]+)\/deliver$/);
      if (method === 'POST' && deliverMatch) {
        const runId = deliverMatch[1];
        const res = await service.deliverBundle({
          runId,
          bundleId: String(body.bundleId || ''),
          shelterId: String(body.shelterId || ''),
          deliveryCode: String(body.deliveryCode || ''),
          allowSplit: Boolean(body.allowSplit),
          redirectShelterId: body.redirectShelterId ? String(body.redirectShelterId) : null,
          volunteerName: body.volunteerName ? String(body.volunteerName) : undefined,
          requestId,
        });
        return respond(res.status, res.body, res.replayed ? { 'x-idempotent-replay': 'true' } : undefined);
      }

      // POST /api/runs/:id/replan
      const replanMatch = path.match(/^\/api\/runs\/([^/]+)\/replan$/);
      if (method === 'POST' && replanMatch) {
        const res = await service.replanRun({
          runId: replanMatch[1],
          preferredShelterId: body.preferredShelterId ? String(body.preferredShelterId) : null,
          requestId,
        });
        return respond(res.status, res.body);
      }

      // PUT /api/shelters/:id/needs
      const shelterMatch = path.match(/^\/api\/shelters\/([^/]+)\/needs$/);
      if (method === 'PUT' && shelterMatch) {
        const res = await service.updateShelterNeeds({
          shelterId: shelterMatch[1],
          needs: (body.needs as Record<string, number>) || {},
          expectedNeedsVersion: Number(body.expectedNeedsVersion),
          pin: body.pin !== undefined ? String(body.pin) : undefined,
          actorName: body.actorName ? String(body.actorName) : undefined,
          requestId,
        });
        return respond(res.status, res.body, res.replayed ? { 'x-idempotent-replay': 'true' } : undefined);
      }

      // POST /api/admin/temp
      if (method === 'POST' && path === '/api/admin/temp') {
        const res = await service.setTonightTemp({
          tonightLowC: Number(body.tonightLowC),
          requestId,
        });
        return respond(res.status, res.body);
      }

      // POST /api/admin/sweep
      if (method === 'POST' && path === '/api/admin/sweep') {
        const sweep = await service.sweepExpired('scheduled');
        return respond(200, sweep);
      }

      // POST /api/admin/reset
      if (method === 'POST' && path === '/api/admin/reset') {
        const res = await service.resetToSeed(
          String(body.actorName || 'Night Desk'),
          body.pin === undefined, // allows effortless local demo reset when no PIN passed; supply pin in locked envs
          body.pin !== undefined ? String(body.pin) : undefined
        );
        return respond(res.status, res.body);
      }

      // Demo Director endpoints (only when DEMO_MODE=true)
      if (method === 'POST' && path === '/api/demo/ghost-grab') {
        const res = await service.demoGhostGrab(
          body.bundleId ? String(body.bundleId) : undefined,
          body.actorName ? String(body.actorName) : 'Meera'
        );
        return respond(res.status, res.body);
      }

      if (method === 'POST' && path === '/api/demo/race') {
        const res = await service.demoRace(
          body.bundleId ? String(body.bundleId) : undefined,
          body.count ? Number(body.count) : 20
        );
        return respond(res.status, res.body);
      }

      if (method === 'POST' && path === '/api/demo/cut-need') {
        const res = await service.demoCutNeed(
          body.volunteerName ? String(body.volunteerName) : 'Imran'
        );
        return respond(res.status, res.body);
      }

      if (method === 'POST' && path === '/api/demo/fast-forward') {
        const res = await service.demoFastForward(
          body.seconds ? Number(body.seconds) : 90
        );
        return respond(res.status, res.body);
      }

      return respond(404, { error: 'NOT_FOUND', message: `Route not found: ${method} ${path}` });
    } catch (err) {
      console.error('Unhandled API error:', err);
      return respond(500, {
        error: 'INTERNAL_ERROR',
        message: 'Something frayed on the server. Please try again in a second.',
      });
    }
  };
}

export const handler = createApiHandler();
