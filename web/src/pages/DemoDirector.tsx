import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuditReport, ConflictErrorPayload, RaceResult } from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';
import { CheckStitchIcon } from '../icons/Icons';

const STEP_CAPTIONS: Record<number, { title: string; caption: string }> = {
  1: {
    title: '1. Reset to a cold night',
    caption: 'Restores the 6°C Delhi night (28 sample bundles, 5 shelters) with a balanced ledger.',
  },
  2: {
    title: '2. Ghost volunteer Meera grabs the bundle you are holding',
    caption: 'Another volunteer wins the conditional write first. Instead of an error toast, the app offers the 3 closest alternatives.',
  },
  3: {
    title: '3. Race: 20 volunteers claim the same bundle at once',
    caption: '20 volunteers claim the same bundle at once. A DynamoDB conditional write lets exactly one through.',
  },
  4: {
    title: '4. Shelter cuts its need from 18 blankets to 6 mid-route',
    caption: 'A shelter cuts its need while blankets are en route. My Run raises a banner and splits the drop-off safely.',
  },
  5: {
    title: '5. Fast-forward 90 seconds',
    caption: 'Expires an unconfirmed hold and sweeps it back to available so blankets never stay stuck.',
  },
  6: {
    title: '6. Run ledger audit',
    caption: 'Checks every item ever logged across all statuses, including split child bundles, proving zero loss.',
  },
};

export const DemoDirector: React.FC = () => {
  const { state, health, identity, refresh, setConflict, showToast } = useApp();
  const [busyStep, setBusyStep] = useState<number | null>(null);
  const [activeCaption, setActiveCaption] = useState<number | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);
  const [raceAudit, setRaceAudit] = useState<AuditReport | null>(null);
  const [auditResult, setAuditResult] = useState<AuditReport | null>(null);
  const [stepLog, setStepLog] = useState<string[]>([]);

  const pushLog = (msg: string) => setStepLog((prev) => [msg, ...prev].slice(0, 8));

  const runStep = async (step: number, fn: () => Promise<void>) => {
    setBusyStep(step);
    setActiveCaption(step);
    try {
      await fn();
      await refresh();
    } finally {
      setBusyStep(null);
    }
  };

  const handleConfirmedReset = async () => {
    setConfirmResetOpen(false);
    await runStep(1, async () => {
      setRaceResult(null);
      setRaceAudit(null);
      setAuditResult(null);
      const res = await api.reset();
      if (res.ok) {
        const auditRes = await api.getAudit();
        if (auditRes.ok) setAuditResult(auditRes.data);
        showToast('Reset complete — 28 sample bundles seeded and ledger balanced.');
        pushLog('1. Reset complete — 28 fresh sample bundles seeded, ledger balanced.');
      }
    });
  };

  const demoAllowed = health ? health.demoMode : state?.demoMode !== false;

  if (!demoAllowed) {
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
      <div className="row-between">
        <div>
          <span className="chip chip-held">DEMO_MODE=true</span>
          <h1 style={{ fontSize: '1.85rem', marginTop: 6 }}>Demo Director</h1>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.94rem' }}>
            One-browser control panel for the 2:45 walkthrough. Click 1 through 6 in order.
          </p>
        </div>
        <Link to="/behind" className="btn btn-ghost btn-sm">
          Behind the stitches →
        </Link>
      </div>

      {/* Live caption strip for video viewers */}
      {activeCaption && (
        <div
          role="status"
          className="card-cream"
          style={{
            padding: '12px 16px',
            borderLeft: '6px solid var(--marigold)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {STEP_CAPTIONS[activeCaption].title}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink)', marginTop: 2 }}>
              {STEP_CAPTIONS[activeCaption].caption}
            </div>
          </div>
        </div>
      )}

      <div className="two-col-desk">
        <div className="stack-sm">
          {/* Step 1 (with confirmation) */}
          <button
            type="button"
            className="card-cloth btn-block"
            style={{ textAlign: 'left', cursor: 'pointer', borderColor: 'var(--marigold)' }}
            disabled={busyStep !== null}
            onClick={() => setConfirmResetOpen(true)}
          >
            <strong style={{ color: 'var(--marigold)', fontSize: '1.04rem' }}>
              {STEP_CAPTIONS[1].title}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)', marginTop: 4 }}>
              {STEP_CAPTIONS[1].caption}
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
            <strong style={{ color: 'var(--cream)', fontSize: '1.04rem' }}>
              {STEP_CAPTIONS[2].title}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)', marginTop: 4 }}>
              {STEP_CAPTIONS[2].caption}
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
                  const auditRes = await api.getAudit();
                  if (auditRes.ok) setRaceAudit(auditRes.data);
                  showToast(`Race finished: ${res.data.winners} winner, ${res.data.conflicts} clean 409 rejections.`);
                  pushLog(`3. 20-way race on ${res.data.bundleId}: ${res.data.winners} winner (${res.data.winnerName}), ${res.data.conflicts} conflicts (${res.data.durationMs}ms).`);
                }
              })
            }
          >
            <strong style={{ color: 'var(--cream)', fontSize: '1.04rem' }}>
              {STEP_CAPTIONS[3].title}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)', marginTop: 4 }}>
              {STEP_CAPTIONS[3].caption}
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
            <strong style={{ color: 'var(--cream)', fontSize: '1.04rem' }}>
              {STEP_CAPTIONS[4].title}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)', marginTop: 4 }}>
              {STEP_CAPTIONS[4].caption}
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
            <strong style={{ color: 'var(--cream)', fontSize: '1.04rem' }}>
              {STEP_CAPTIONS[5].title}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)', marginTop: 4 }}>
              {STEP_CAPTIONS[5].caption}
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
            <strong style={{ color: '#9EE3DC', fontSize: '1.04rem' }}>
              {STEP_CAPTIONS[6].title}
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)', marginTop: 4 }}>
              {STEP_CAPTIONS[6].caption}
            </div>
          </button>
        </div>

        {/* Live output pane — sized for crisp 1280x720 recording */}
        <div className="stack-md">
          {raceResult && (
            <div className="card-cream stack-md" role="status" style={{ padding: 20 }}>
              <div className="row-between">
                <h2 style={{ fontSize: '1.45rem' }}>20-way race result</h2>
                <span className="chip chip-cream" style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  {raceResult.durationMs} ms
                </span>
              </div>
              <div className="row" style={{ gap: 12 }}>
                <div style={{ flex: 1, padding: '16px 12px', borderRadius: 12, background: '#2F6F6A', color: '#fff', textAlign: 'center' }}>
                  <div style={{ fontSize: '3rem', lineHeight: 1, fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                    {raceResult.winners}
                  </div>
                  <div style={{ fontSize: '0.96rem', fontWeight: 600, marginTop: 6 }}>
                    Winner ({raceResult.winnerName})
                  </div>
                </div>
                <div style={{ flex: 1, padding: '16px 12px', borderRadius: 12, background: '#B5412F', color: '#fff', textAlign: 'center' }}>
                  <div style={{ fontSize: '3rem', lineHeight: 1, fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                    {raceResult.conflicts}
                  </div>
                  <div style={{ fontSize: '0.96rem', fontWeight: 600, marginTop: 6 }}>
                    Clean 409 rejections
                  </div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 5 }}>
                {Array.from({ length: raceResult.attempts }).map((_, idx) => (
                  <div
                    key={idx}
                    title={idx === 0 ? 'Winner (200)' : 'Conflict (409)'}
                    style={{
                      height: 26,
                      borderRadius: 5,
                      background: idx === 0 ? '#2F6F6A' : '#B5412F',
                    }}
                  />
                ))}
              </div>
              <div className="row-between" style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                <span>
                  Bundle <code>{raceResult.bundleId}</code> · Other errors: <strong>{raceResult.otherErrors}</strong>
                </span>
                {raceAudit && (
                  <span
                    className={`ledger-stamp ${raceAudit.balanced ? '' : 'broken'}`}
                    style={{ padding: '5px 10px', fontSize: '0.88rem', transform: 'none' }}
                  >
                    <CheckStitchIcon size={16} />
                    Ledger balanced ({raceAudit.totalAccounted} items)
                  </span>
                )}
              </div>
            </div>
          )}

          {auditResult && (
            <div className="card-success stack-sm">
              <div className="row">
                <CheckStitchIcon size={22} />
                <h2 style={{ fontSize: '1.3rem' }}>
                  Ledger balanced: {String(auditResult.balanced)}
                </h2>
              </div>
              <p style={{ fontSize: '0.96rem' }}>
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

      {/* Confirmation dialog before resetting sample data */}
      {confirmResetOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm demo reset">
          <div className="card-cream modal-sheet stack-md">
            <h2 style={{ fontSize: '1.35rem' }}>Reset sample data?</h2>
            <p style={{ fontSize: '0.98rem', color: 'var(--ink)' }}>
              <strong>This resets sample data for everyone</strong> currently viewing the live board — clearing active runs and restoring all 28 seed bundles at 6°C.
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-cream-ghost" onClick={() => setConfirmResetOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-marigold" onClick={handleConfirmedReset}>
                Yes, reset cold night
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
