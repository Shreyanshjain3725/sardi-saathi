import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuditReport, ConflictErrorPayload, RaceResult } from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';
import { CheckStitchIcon } from '../icons/Icons';

export const DemoDirector: React.FC = () => {
  const { state, identity, refresh, setConflict, showToast } = useApp();
  const [busyStep, setBusyStep] = useState<number | null>(null);
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);
  const [auditResult, setAuditResult] = useState<AuditReport | null>(null);
  const [stepLog, setStepLog] = useState<string[]>([]);

  const pushLog = (msg: string) => setStepLog((prev) => [msg, ...prev].slice(0, 8));

  const runStep = async (step: number, fn: () => Promise<void>) => {
    setBusyStep(step);
    try {
      await fn();
      await refresh();
    } finally {
      setBusyStep(null);
    }
  };

  if (state && !state.demoMode) {
    return (
      <div className="card-cloth stack-sm">
        <h1>Demo Director is turned off</h1>
        <p style={{ color: 'var(--chalk-muted)' }}>
          Set <code>DEMO_MODE=true</code> on the API to enable the recording control panel.
        </p>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div>
        <span className="chip chip-held">DEMO_MODE=true</span>
        <h1 style={{ fontSize: '1.85rem', marginTop: 6 }}>Demo Director</h1>
        <p style={{ color: 'var(--chalk-muted)', fontSize: '0.94rem' }}>
          One-browser control panel for recording the under-3-minute Winter Hacks video. Click 1 through 6 in order.
        </p>
      </div>

      <div className="two-col-desk">
        <div className="stack-sm">
          {/* Step 1 */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer', borderColor: 'var(--marigold)' }}
            disabled={busyStep !== null}
            onClick={() =>
              runStep(1, async () => {
                setRaceResult(null);
                setAuditResult(null);
                const res = await api.reset();
                if (res.ok) {
                  showToast('Reset to a cold Delhi night (6°C, 28 bundles).');
                  pushLog('1. Reset complete — 28 fresh sample bundles seeded.');
                }
              })
            }
          >
            <strong style={{ color: 'var(--marigold)', fontSize: '1.05rem' }}>
              1. Reset to a cold night
            </strong>
            <div style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)', marginTop: 3 }}>
              Clears runs/alerts and restores all 6 collection points, 5 shelters, and 28 bundles.
            </div>
          </button>

          {/* Step 2 */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            disabled={busyStep !== null}
            onClick={() =>
              runStep(2, async () => {
                const res = await api.demoGhostGrab();
                if (res.ok) {
                  const data = res.data as { conflict: ConflictErrorPayload };
                  setConflict(data.conflict);
                  pushLog(`2. Ghost volunteer Meera grabbed the bundle — conflict modal opened with ${data.conflict.alternatives.length} alternatives.`);
                }
              })
            }
          >
            <strong style={{ color: 'var(--cream)', fontSize: '1.05rem' }}>
              2. Ghost volunteer Meera grabs the bundle you are holding
            </strong>
            <div style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)', marginTop: 3 }}>
              Opens the warm “Arrey, Meera got this one...” conflict screen with 3 nearest alternatives.
            </div>
          </button>

          {/* Step 3 */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            disabled={busyStep !== null}
            onClick={() =>
              runStep(3, async () => {
                const res = await api.demoRace(undefined, 20);
                if (res.ok) {
                  setRaceResult(res.data);
                  showToast(`Race finished: ${res.data.winners} winner, ${res.data.conflicts} clean 409 rejections.`);
                  pushLog(`3. 20-way race on ${res.data.bundleId}: ${res.data.winners} winner (${res.data.winnerName}), ${res.data.conflicts} conflicts (${res.data.durationMs}ms).`);
                }
              })
            }
          >
            <strong style={{ color: 'var(--cream)', fontSize: '1.05rem' }}>
              3. Race: 20 volunteers claim the same bundle at once
            </strong>
            <div style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)', marginTop: 3 }}>
              Fires 20 parallel conditional-write claims. Proves exactly 1 winner and 19 clean 409 rejections.
            </div>
          </button>

          {/* Step 4 */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            disabled={busyStep !== null}
            onClick={() =>
              runStep(4, async () => {
                const res = await api.demoCutNeed(identity.name);
                if (res.ok) {
                  const data = res.data as { newBlanketNeed?: number };
                  showToast(`Yamuna Bazar cut blanket need to ${data.newBlanketNeed}. Open My Run!`);
                  pushLog(`4. Mid-route need cut to ${data.newBlanketNeed} blankets. Open My Run to see the banner & split delivery (code 4821).`);
                }
              })
            }
          >
            <strong style={{ color: 'var(--cream)', fontSize: '1.05rem' }}>
              4. Shelter cuts its need from 18 blankets to 6 mid-route
            </strong>
            <div style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)', marginTop: 3 }}>
              Stages {identity.name} en route if needed, drops need, and flags the active run with an alert banner.
            </div>
          </button>

          {/* Step 5 */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            disabled={busyStep !== null}
            onClick={() =>
              runStep(5, async () => {
                const res = await api.demoFastForward(90);
                if (res.ok) {
                  showToast(`Fast-forwarded 90s — ${res.data.released} frayed hold(s) released back to available.`);
                  pushLog(`5. Fast-forwarded 90s: ${res.data.released} expired hold(s) swept back to AVAILABLE.`);
                }
              })
            }
          >
            <strong style={{ color: 'var(--cream)', fontSize: '1.05rem' }}>
              5. Fast-forward 90 seconds
            </strong>
            <div style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)', marginTop: 3 }}>
              Expires held bundles and runs the sweeper so the thread frays back to available.
            </div>
          </button>

          {/* Step 6 */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer', borderColor: 'var(--teal-bright)' }}
            disabled={busyStep !== null}
            onClick={() =>
              runStep(6, async () => {
                const res = await api.getAudit();
                if (res.ok) {
                  setAuditResult(res.data);
                  showToast(`Ledger balanced: ${res.data.balanced} (${res.data.totalAccounted} items).`);
                  pushLog(`6. Ledger audit: balanced=${res.data.balanced} (${res.data.totalLogged} logged = ${res.data.totalAccounted} accounted).`);
                }
              })
            }
          >
            <strong style={{ color: '#9EE3DC', fontSize: '1.05rem' }}>
              6. Run ledger audit
            </strong>
            <div style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)', marginTop: 3 }}>
              Checks conservation across every item type and status, including split children.
            </div>
          </button>
        </div>

        {/* Live output pane */}
        <div className="stack-md">
          {raceResult && (
            <div className="card-cream stack-sm" role="status">
              <h2 style={{ fontSize: '1.25rem' }}>20-way race result</h2>
              <div className="row" style={{ gap: 10 }}>
                <div style={{ flex: 1, padding: 12, borderRadius: 10, background: '#2F6F6A', color: '#fff', textAlign: 'center' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                    {raceResult.winners}
                  </div>
                  <div style={{ fontSize: '0.82rem' }}>Winner ({raceResult.winnerName})</div>
                </div>
                <div style={{ flex: 1, padding: 12, borderRadius: 10, background: '#B5412F', color: '#fff', textAlign: 'center' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                    {raceResult.conflicts}
                  </div>
                  <div style={{ fontSize: '0.82rem' }}>Clean 409 rejections</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 4 }}>
                {Array.from({ length: raceResult.attempts }).map((_, idx) => (
                  <div
                    key={idx}
                    title={idx === 0 ? 'Winner (200)' : 'Conflict (409)'}
                    style={{
                      height: 22,
                      borderRadius: 4,
                      background: idx === 0 ? '#2F6F6A' : '#B5412F',
                    }}
                  />
                ))}
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                Completed in {raceResult.durationMs}ms · Bundle: <code>{raceResult.bundleId}</code> · Other errors: {raceResult.otherErrors}
              </p>
            </div>
          )}

          {auditResult && (
            <div className="card-success stack-sm">
              <div className="row">
                <CheckStitchIcon size={22} />
                <h2 style={{ fontSize: '1.25rem' }}>
                  Ledger balanced: {String(auditResult.balanced)}
                </h2>
              </div>
              <p>
                {auditResult.totalLogged} items logged = {auditResult.totalAccounted} accounted for across{' '}
                {auditResult.bundleCount} bundles ({auditResult.splitChildCount} split child bundle(s)).
              </p>
            </div>
          )}

          <div className="card-cloth stack-sm">
            <h3 style={{ fontSize: '1.05rem' }}>Quick jumps</h3>
            <div className="row-wrap">
              <Link to="/run" className="btn btn-marigold btn-sm">Open My Run</Link>
              <Link to="/points" className="btn btn-ghost btn-sm">Collection Points</Link>
              <Link to="/desk" className="btn btn-ghost btn-sm">Night Desk</Link>
              <Link to="/" className="btn btn-ghost btn-sm">Tonight’s Quilt</Link>
            </div>
          </div>

          <div className="card-cloth stack-sm">
            <h3 style={{ fontSize: '1.05rem' }}>Director log</h3>
            {stepLog.length === 0 ? (
              <p style={{ fontSize: '0.86rem', color: 'var(--chalk-muted)' }}>
                Click any numbered action on the left to begin the demo sequence.
              </p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18 }} className="stack-sm">
                {stepLog.map((line, i) => (
                  <li key={i} style={{ fontSize: '0.86rem', color: 'var(--cream)' }}>
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
