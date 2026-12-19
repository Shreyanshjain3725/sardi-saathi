import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { HealthInfo } from '@sardi-saathi/shared';
import { api } from '../api/client';

function formatAgo(iso: string | null, serverTime: string): string {
  if (!iso) return 'not yet recorded';
  const diffSec = Math.max(0, Math.round((Date.parse(serverTime) - Date.parse(iso)) / 1000));
  if (diffSec < 60) return `${diffSec} second${diffSec === 1 ? '' : 's'} ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
}

export const BehindTheStitches: React.FC = () => {
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = async () => {
    try {
      const res = await api.getHealth();
      if (res.ok) {
        setHealth(res.data);
        setError(null);
      } else {
        setError('Could not load live AWS health telemetry.');
      }
    } catch {
      setError('Could not reach /api/health.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
    const id = window.setInterval(loadHealth, 5000);
    return () => window.clearInterval(id);
  }, []);

  const isDynamo = health?.store === 'dynamodb';

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <span className={`chip ${isDynamo ? 'chip-delivered' : 'chip-held'}`}>
            {health ? (isDynamo ? 'Live on AWS' : 'Offline MemoryStore') : 'Checking...'}
          </span>
          <h1 style={{ fontSize: '1.85rem', marginTop: 6 }}>Behind the stitches</h1>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.94rem' }}>
            How Sardi Saathi keeps blankets accurate across flaky mobile networks using serverless AWS primitives.
          </p>
        </div>
        <div className="row-wrap">
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadHealth}>
            Refresh telemetry
          </button>
          <Link to="/desk" className="btn btn-marigold btn-sm">
            Back to Night Desk
          </Link>
        </div>
      </div>

      {loading && !health && (
        <div className="card-cloth" style={{ textAlign: 'center', padding: 24 }}>
          Reading live health from /api/health...
        </div>
      )}

      {error && (
        <div className="card-alert" role="alert">
          {error}
        </div>
      )}

      {/* Kantha-style inline SVG architecture diagram */}
      <section className="card-cloth stack-sm">
        <div className="row-between">
          <h2 style={{ fontSize: '1.2rem' }}>Live Architecture · Kantha Diagram</h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>
            Defined in <code>infra/template.yaml</code> (AWS SAM)
          </span>
        </div>

        <svg
          viewBox="0 0 760 300"
          role="img"
          aria-label="Sardi Saathi AWS architecture: Amplify to API Gateway to API Lambda to DynamoDB, and EventBridge to Sweeper Lambda to DynamoDB"
          style={{
            width: '100%',
            height: 'auto',
            borderRadius: 12,
            background: '#14172D',
            border: '1.5px dashed rgba(244,235,221,0.28)',
            display: 'block',
          }}
        >
          {/* Subtle woven backdrop */}
          {[1, 2, 3, 4, 5].map((i) => (
            <line
              key={`vx-${i}`}
              x1={(760 / 6) * i}
              y1={0}
              x2={(760 / 6) * i}
              y2={300}
              stroke="rgba(244,235,221,0.05)"
              strokeDasharray="4 6"
            />
          ))}

          {/* Running-stitch connectors: top request path */}
          <path d="M 155 82 H 210" stroke="#F2A93B" strokeWidth="3" strokeDasharray="7 5" className="yarn-route-line" />
          <path d="M 355 82 H 410" stroke="#F2A93B" strokeWidth="3" strokeDasharray="7 5" className="yarn-route-line" />
          <path d="M 555 82 H 600 V 126" stroke="#49A098" strokeWidth="3" strokeDasharray="7 5" className="yarn-route-line" />

          {/* Running-stitch connectors: bottom EventBridge sweeper path */}
          <path d="M 270 218 H 410" stroke="#E07A5F" strokeWidth="3" strokeDasharray="7 5" className="yarn-route-line" />
          <path d="M 555 218 H 600 V 176" stroke="#49A098" strokeWidth="3" strokeDasharray="7 5" className="yarn-route-line" />

          {/* Node: Amplify Hosting */}
          <g transform="translate(20, 44)">
            <rect width="135" height="76" rx="12" fill="#242A4F" stroke="#F4EBDD" strokeWidth="1.8" strokeDasharray="5 3" />
            <text x="67.5" y="30" textAnchor="middle" fill="#F2A93B" fontSize="13" fontWeight="700">AWS Amplify</text>
            <text x="67.5" y="48" textAnchor="middle" fill="#F4EBDD" fontSize="10.5">React + Vite PWA</text>
            <text x="67.5" y="63" textAnchor="middle" fill="#C2BCD0" fontSize="9.5">SPA deep-link rewrite</text>
          </g>

          {/* Node: API Gateway */}
          <g transform="translate(210, 44)">
            <rect width="145" height="76" rx="12" fill="#242A4F" stroke="#F4EBDD" strokeWidth="1.8" strokeDasharray="5 3" />
            <text x="72.5" y="30" textAnchor="middle" fill="#F2A93B" fontSize="13" fontWeight="700">API Gateway</text>
            <text x="72.5" y="48" textAnchor="middle" fill="#F4EBDD" fontSize="10.5">HTTP API v2 · CORS</text>
            <text x="72.5" y="63" textAnchor="middle" fill="#C2BCD0" fontSize="9.5">20 req/s · 40 burst</text>
          </g>

          {/* Node: API Lambda */}
          <g transform="translate(410, 44)">
            <rect width="145" height="76" rx="12" fill="#242A4F" stroke="#F2A93B" strokeWidth="2" strokeDasharray="5 3" />
            <text x="72.5" y="28" textAnchor="middle" fill="#F2A93B" fontSize="13" fontWeight="700">API Lambda</text>
            <text x="72.5" y="46" textAnchor="middle" fill="#F4EBDD" fontSize="10.5">Node 22 · arm64</text>
            <text x="72.5" y="62" textAnchor="middle" fill="#C2BCD0" fontSize="9.5">
              {health ? `${health.memorySizeMb} MB · 15s timeout` : '256 MB · 15s timeout'}
            </text>
          </g>

          {/* Node: EventBridge */}
          <g transform="translate(125, 180)">
            <rect width="145" height="76" rx="12" fill="#242A4F" stroke="#E07A5F" strokeWidth="1.8" strokeDasharray="5 3" />
            <text x="72.5" y="30" textAnchor="middle" fill="#E07A5F" fontSize="13" fontWeight="700">EventBridge</text>
            <text x="72.5" y="48" textAnchor="middle" fill="#F4EBDD" fontSize="10.5">rate(1 minute)</text>
            <text x="72.5" y="63" textAnchor="middle" fill="#C2BCD0" fontSize="9.5">Fray-hold schedule</text>
          </g>

          {/* Node: Sweeper Lambda */}
          <g transform="translate(410, 180)">
            <rect width="145" height="76" rx="12" fill="#242A4F" stroke="#E07A5F" strokeWidth="2" strokeDasharray="5 3" />
            <text x="72.5" y="28" textAnchor="middle" fill="#E07A5F" fontSize="13" fontWeight="700">Sweeper Lambda</text>
            <text x="72.5" y="46" textAnchor="middle" fill="#F4EBDD" fontSize="10.5">Node 22 · arm64</text>
            <text x="72.5" y="62" textAnchor="middle" fill="#C2BCD0" fontSize="9.5">Expires 90s / 40m locks</text>
          </g>

          {/* Node: DynamoDB Single Table */}
          <g transform="translate(590, 108)">
            <rect width="150" height="86" rx="14" fill="#1B3B38" stroke="#49A098" strokeWidth="2.4" strokeDasharray="6 3" />
            <text x="75" y="28" textAnchor="middle" fill="#9EE3DC" fontSize="13.5" fontWeight="700">
              {isDynamo ? 'DynamoDB' : 'Store Layer'}
            </text>
            <text x="75" y="46" textAnchor="middle" fill="#F4EBDD" fontSize="10.2">Single Table · PK / SK</text>
            <text x="75" y="61" textAnchor="middle" fill="#C2BCD0" fontSize="9.2">Conditional UpdateItem</text>
            <text x="75" y="75" textAnchor="middle" fill="#C2BCD0" fontSize="9.2">TransactWriteItems · TTL</text>
          </g>

          {/* Caption labels */}
          <text x="182" y="72" textAnchor="middle" fill="#F2A93B" fontSize="9">HTTPS</text>
          <text x="382" y="72" textAnchor="middle" fill="#F2A93B" fontSize="9">proxy</text>
          <text x="340" y="208" textAnchor="middle" fill="#E07A5F" fontSize="9">every 60s</text>
        </svg>
      </section>

      {/* Live telemetry readouts */}
      {health && (
        <section className="quilt-grid">
          <div className="card-cloth stack-sm">
            <span style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>Backing Store</span>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: '#9EE3DC' }}>
              Store: {isDynamo ? 'DynamoDB' : 'Memory'}, {health.region}
            </strong>
            <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
              Table: <code>{health.tableName}</code>
            </span>
          </div>

          <div className="card-cloth stack-sm">
            <span style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>Compute Runtime</span>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: 'var(--marigold)' }}>
              {health.functionName}
            </strong>
            <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
              Memory: {health.memorySizeMb} MB · Demo mode: {String(health.demoMode)}
            </span>
          </div>

          <div className="card-cloth stack-sm">
            <span style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>EventBridge Sweeper</span>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', color: 'var(--cream)' }}>
              Sweeper last ran {formatAgo(health.sweeper.lastRunAt, health.serverTime)}
            </strong>
            <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
              {health.sweeper.schedule} · Released {health.sweeper.lastReleasedCount} bundle(s) on last run
            </span>
          </div>
        </section>
      )}

      <section className="card-cream stack-sm">
        <h2 style={{ fontSize: '1.2rem' }}>Why each AWS piece is here</h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.92rem' }} className="stack-sm">
          <li><strong>DynamoDB Conditional Writes</strong>: Every hold/claim checks both <code>status</code> and <code>version = :expected</code>, guaranteeing 1 winner in a 20-way race.</li>
          <li><strong>DynamoDB TransactWriteItems</strong>: Drop-offs atomically update bundle, shelter needs, split child bundle, and activity log — zero overfills.</li>
          <li><strong>EventBridge + Sweeper Lambda</strong>: Releases stale 90s holds and 40m claims every minute even if no browser is open.</li>
          <li><strong>TTL Attributes</strong>: Activity events expire after 7 days; client <code>requestId</code> idempotency records expire after 24 hours.</li>
          <li><strong>Same Code Offline</strong>: A pluggable <code>Store</code> interface swaps DynamoDB for an atomic <code>MemoryStore</code> during local dev and Vitest CI runs.</li>
        </ul>
      </section>
    </div>
  );
};
