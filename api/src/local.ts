import http from 'node:http';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { handler } from './handlers/api.js';

const PORT = Number(process.env.PORT || 3001);

const server = http.createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const rawBody = Buffer.concat(chunks).toString('utf8');
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  const event: APIGatewayProxyEventV2 = {
    version: '2.0',
    routeKey: `${req.method} ${url.pathname}`,
    rawPath: url.pathname,
    rawQueryString: url.search.replace(/^\?/, ''),
    headers: Object.fromEntries(
      Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v])
    ),
    requestContext: {
      accountId: 'local',
      apiId: 'local',
      domainName: 'localhost',
      domainPrefix: 'localhost',
      http: {
        method: req.method || 'GET',
        path: url.pathname,
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: req.headers['user-agent'] || 'local',
      },
      requestId: `local-${Date.now()}`,
      routeKey: `${req.method} ${url.pathname}`,
      stage: '$default',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
    },
    body: rawBody || undefined,
    isBase64Encoded: false,
  };

  const result = (await handler(event)) as APIGatewayProxyStructuredResultV2;
  const headers = result.headers || {};
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, String(v));
  }
  res.statusCode = result.statusCode || 200;
  res.end(result.body || '');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sardi Saathi API (memory store) listening at http://localhost:${PORT}`);
});
