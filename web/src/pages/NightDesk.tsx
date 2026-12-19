import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AuditReport,
  HealthInfo,
  ITEM_META,
  computeShelterUrgency,
  getChillFactor,
} from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';
import { CheckStitchIcon } from '../icons/Icons';

export const NightDesk: React.FC = () => {
  const { state, serverNowMs, refresh, showToast, t } = useApp();
  const [audit, setAudit] = useState<AuditReport | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [tempDraft, setTempDraft] = useState<number | null>(null);

  const loadAudit = async () => {
    const res = await api.getAudit();
    if (res.ok) setAudit(res.data);
  };

  useEffect(() => {
    loadAudit();
  }, [state?.meta.stateVersion]);

  useEffect(() => {
    api.getHealth().then((res) => {
      if (res.ok) setHealth(res.data);
    }).catch(() => {});
  }, []);

  if (!state) return <p style={{ color: 'var(--chalk-muted)' }}>Opening Night Desk...</p>;

  const tempValue = tempDraft ?? state.meta.tonightLowC;
  const frayedEvents = state.events.filter(
    (e) => e.kind === 'HOLD_EXPIRED' || e.kind === 'CLAIM_EXPIRED'
  );

  const applyTemp = async (val: number) => {
    setTempDraft(val);
    const res = await api.setTemp(val);
    if (res.ok) {
      await refresh();
      showToast(`Tonight's low updated to ${val}°C (chill factor ${getChillFactor(val).toFixed(1)}×).`);
    }
  };

  const runSweep = async () => {
    const res = await api.sweep();
    await refresh();
    await loadAudit();
    if (res.ok) {
      showToast(`Sweeper checked holds: ${res.data.released} frayed bundle(s) released.`);
    }
  };

  const rankedShelters = state.shelters
    .map((sh) => ({
      sh,
      urgency: computeShelterUrgency(sh, tempValue, 3, serverNowMs),
    }))
    .sort((a, b) => b.urgency.score - a.urgency.score);

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: '1.8rem' }}>Night Desk</h1>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.92rem' }}>
            Live coordination view for the group lead — ledger integrity, collisions, and cold-night urgency.
          </p>
        </div>

        <div className="row-wrap" style={{ alignItems: 'center' }}>
          {health?.store === 'dynamodb' ? (
            <span className="chip chip-delivered">{t.servedByDynamo}</span>
          ) : health ? (
            <span className="chip chip-held">{t.localMemoryStore}</span>
          ) : null}
          <div
            className={`ledger-stamp ${state.ledgerSummary.balanced ? '' : 'broken'}`}
            role="status"
          >
            <CheckStitchIcon size={20} />
            <span>
              {t.ledgerBalanced}: {state.ledgerSummary.totalAccounted} {t.itemsAccountedFor}
            </span>
          </div>
        </div>
      </div>

      {/* KPI row */}
      <div className="quilt-grid">
        <div className="card-cloth stack-sm">
          <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>Collisions caught tonight</span>
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', color: 'var(--marigold)' }}>
            {state.meta.collisionsCaught}
          </strong>
          <span style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>
            Zero double-claims via conditional writes
          </span>
        </div>

        <div className="card-cloth stack-sm">
          <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>Frayed holds released</span>
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', color: '#9EE3DC' }}>
            {state.meta.frayedCount}
          </strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={runSweep}>
            Run sweeper now
          </button>
        </div>

        <div className="card-cloth stack-sm">
          <label htmlFor="temp-slider" style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
            Cold-night slider: tonight’s low <strong style={{ color: '#F2A93B' }}>{tempValue}°C</strong> (chill {getChillFactor(tempValue).toFixed(1)}×)
          </label>
          <input
            id="temp-slider"
            type="range"
            min={0}
            max={16}
            value={tempValue}
            onChange={(e) => setTempDraft(Number(e.target.value))}
            onMouseUp={() => applyTemp(tempValue)}
            onTouchEnd={() => applyTemp(tempValue)}
            style={{ width: '100%', accentColor: '#F2A93B', minHeight: 34 }}
          />
          <button type="button" className="btn btn-marigold btn-sm" onClick={() => applyTemp(tempValue)}>
            Apply {tempValue}°C to urgency
          </button>
        </div>
      </div>

      {/* Wide two-column layout */}
      <div className="two-col-desk">
        <div className="stack-md">
          {/* Live Activity Feed */}
          <section className="card-cloth stack-sm">
            <h2 style={{ fontSize: '1.25rem' }}>Live activity feed</h2>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="stack-sm">
              {state.events.slice(0, 18).map((ev) => (
                <li
                  key={ev.id}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 8,
                    background: 'var(--indigo-deep)',
                    borderLeft: `3px solid ${
                      ev.kind === 'CONFLICT_CAUGHT' || ev.kind === 'NEED_CHANGED_BLOCK'
                        ? '#B5412F'
                        : ev.kind === 'BUNDLE_DELIVERED'
                        ? '#49A098'
                        : ev.actorColor || '#F2A93B'
                    }`,
                    fontSize: '0.9rem',
                  }}
                >
                  <div>{ev.message}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--chalk-muted)', marginTop: 2 }}>
                    {new Date(ev.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {ev.kind}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="stack-md">
          {/* Urgency ranking */}
          <section className="card-cloth stack-sm">
            <h2 style={{ fontSize: '1.25rem' }}>Shelter urgency at {tempValue}°C</h2>
            {rankedShelters.map(({ sh, urgency }, idx) => (
              <div
                key={sh.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px dashed var(--stitch-line)',
                  background: 'var(--indigo-deep)',
                }}
              >
                <div className="row-between">
                  <strong>
                    {idx + 1}. {sh.name}
                  </strong>
                  <span className="chip chip-held">score {urgency.score}</span>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>{urgency.reason}</div>
              </div>
            ))}
          </section>

          {/* Frayed claims */}
          <section className="card-cloth stack-sm">
            <h2 style={{ fontSize: '1.2rem' }}>Frayed holds & claims</h2>
            {frayedEvents.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: 'var(--chalk-muted)' }}>
                No threads frayed yet tonight. (Try fast-forwarding in Demo Director.)
              </p>
            ) : (
              frayedEvents.slice(0, 6).map((ev) => (
                <div key={ev.id} style={{ fontSize: '0.86rem', color: '#FFD58D' }}>
                  • {ev.message}
                </div>
              ))
            )}
          </section>

          {/* Ledger Audit Table */}
          {audit && (
            <section className="card-cream stack-sm">
              <div className="row-between">
                <h2 style={{ fontSize: '1.2rem' }}>Ledger Audit</h2>
                <span className="chip chip-delivered">
                  {audit.balanced ? 'balanced: true' : 'UNBALANCED'}
                </span>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1.5px dashed var(--stitch-cream)', textAlign: 'left' }}>
                      <th style={{ padding: '4px 6px' }}>Item</th>
                      <th style={{ padding: '4px 6px' }}>Logged</th>
                      <th style={{ padding: '4px 6px' }}>Avail</th>
                      <th style={{ padding: '4px 6px' }}>Hold/Claim</th>
                      <th style={{ padding: '4px 6px' }}>Transit</th>
                      <th style={{ padding: '4px 6px' }}>Deliv</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.byType.map((row) => (
                      <tr key={row.itemType} style={{ borderBottom: '1px solid rgba(35,32,28,0.1)' }}>
                        <td style={{ padding: '5px 6px', fontWeight: 600 }}>{ITEM_META[row.itemType].labelShort}</td>
                        <td style={{ padding: '5px 6px' }}>{row.logged}</td>
                        <td style={{ padding: '5px 6px' }}>{row.available}</td>
                        <td style={{ padding: '5px 6px' }}>{row.held + row.claimed}</td>
                        <td style={{ padding: '5px 6px' }}>{row.inTransit}</td>
                        <td style={{ padding: '5px 6px' }}>{row.delivered}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                Total logged: <strong>{audit.totalLogged}</strong> · Total accounted: <strong>{audit.totalAccounted}</strong> · Split children: <strong>{audit.splitChildCount}</strong>
              </div>
            </section>
          )}
        </div>
      </div>

      <footer
        className="card-cloth row-between"
        style={{ padding: '12px 16px', fontSize: '0.86rem', color: 'var(--chalk-muted)' }}
      >
        <span>
          {health?.store === 'dynamodb'
            ? `Running on AWS DynamoDB (${health.region}) · EventBridge 1-min sweeper`
            : 'Running in offline MemoryStore mode — same Lambda handlers as AWS'}
        </span>
        <Link to="/behind" style={{ color: 'var(--marigold)', fontWeight: 700 }}>
          {t.behindTheStitches} →
        </Link>
      </footer>
    </div>
  );
};
