import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bundle,
  ITEM_META,
  NeedChangedPayload,
  formatCountdown,
} from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';
import { YarnMap } from '../components/YarnMap';
import { AlertIcon, CheckStitchIcon, ShareIcon } from '../icons/Icons';

export const MyRun: React.FC = () => {
  const { state, identity, serverNowMs, refresh, showToast, t } = useApp();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [codeError, setCodeError] = useState<string | null>(null);
  const [splitPrompt, setSplitPrompt] = useState<{
    bundle: Bundle;
    shelterId: string;
    payload: NeedChangedPayload;
    selectedRedirect: string;
  } | null>(null);

  if (!state) return <p style={{ color: 'var(--chalk-muted)' }}>Loading your run...</p>;

  const myRuns = state.runs.filter(
    (r) => r.volunteerName.toLowerCase() === identity.name.toLowerCase()
  );
  const activeRun = myRuns.find((r) => r.status === 'ACTIVE') || myRuns[myRuns.length - 1];

  const handlePickup = async (b: Bundle) => {
    setBusyKey(b.id);
    try {
      const res = await api.pickupBundle(b.id, {
        volunteerName: identity.name,
        expectedVersion: b.version,
      });
      await refresh();
      if (res.ok) showToast(`Picked up ${b.qty} ${ITEM_META[b.itemType].unitLabel}. Safe ride!`);
      else showToast('Could not confirm pickup. Refreshing state.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeliver = async (b: Bundle, shelterId: string, allowSplit = false, redirectShelterId?: string | null) => {
    if (!activeRun) return;
    const code = (codes[b.id] || '').trim();
    if (!/^\d{4}$/.test(code)) {
      setCodeError('Ask the shelter coordinator for the 4-digit delivery code.');
      return;
    }
    setCodeError(null);
    setBusyKey(b.id);
    try {
      const res = await api.deliverBundle(activeRun.id, {
        bundleId: b.id,
        shelterId,
        deliveryCode: code,
        allowSplit,
        redirectShelterId,
        volunteerName: identity.name,
      });
      await refresh();
      if (res.ok) {
        setSplitPrompt(null);
        if (allowSplit) {
          showToast('Split delivery saved! Delivered what they needed and kept the rest for redirect.');
        } else {
          showToast(`${b.qty} ${ITEM_META[b.itemType].hinglish} delivered. Shukriya, ${identity.name}!`);
        }
      } else if (res.status === 409) {
        const nc = res.data as NeedChangedPayload;
        if (nc.error === 'NEED_CHANGED') {
          setSplitPrompt({
            bundle: b,
            shelterId,
            payload: nc,
            selectedRedirect: nc.redirects[0]?.shelterId || '',
          });
        } else {
          setCodeError((res.data as { message?: string }).message || 'Delivery conflict.');
        }
      } else {
        setCodeError((res.data as { message?: string }).message || 'Wrong delivery code.');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleReplan = async (preferredShelterId?: string) => {
    if (!activeRun) return;
    setBusyKey('replan');
    try {
      const res = await api.replanRun(activeRun.id, preferredShelterId);
      await refresh();
      if (res.ok) showToast('Route re-planned around updated shelter needs.');
    } finally {
      setBusyKey(null);
    }
  };

  if (!activeRun) {
    return (
      <div className="card-cloth stack-md" style={{ textAlign: 'center', padding: 32 }}>
        <h1 style={{ fontSize: '1.6rem' }}>No active run yet</h1>
        <p style={{ color: 'var(--chalk-muted)' }}>
          Head to Collection Points, hold a bundle for 90s, and confirm to stitch your first route tonight.
        </p>
        <div>
          <Link to="/points" className="btn btn-marigold">
            Browse Collection Points
          </Link>
        </div>
      </div>
    );
  }

  const runBundles = state.bundles.filter((b) => activeRun.bundleIds.includes(b.id));
  const unreadAlerts = activeRun.alerts.filter((a) => !a.acknowledged);

  const shareText = [
    `Sardi Saathi run — ${activeRun.volunteerName} (${activeRun.vehicle})`,
    ...activeRun.stops.map((s) => `${s.order}. ${s.kind}: ${s.locationName} (${s.area}) ~${s.etaMinutes}m`),
    `${activeRun.totalDistanceKm.toFixed(1)} km total · via Sardi Saathi`,
  ].join('\n');
  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <div className="row" style={{ gap: 8 }}>
            <span className="thread-dot" style={{ backgroundColor: activeRun.threadColor, width: 14, height: 14 }} />
            <h1 style={{ fontSize: '1.7rem' }}>My Run · {activeRun.volunteerName}</h1>
          </div>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.9rem' }}>
            {activeRun.status} · {activeRun.totalDistanceKm.toFixed(1)} km · ~{activeRun.totalEtaMinutes} min ({activeRun.vehicle})
          </p>
        </div>
        <div className="row-wrap no-print">
          <a href={waUrl} target="_blank" rel="noreferrer" className="btn btn-teal btn-sm">
            <ShareIcon size={16} />
            {t.shareWhatsApp}
          </a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
            Print card
          </button>
        </div>
      </div>

      {/* Mid-route need changed alert banner */}
      {unreadAlerts.length > 0 && (
        <div className="card-alert stack-sm" role="alert">
          <div className="row" style={{ color: '#FFD58D' }}>
            <AlertIcon size={22} />
            <h2 style={{ fontSize: '1.15rem', color: '#FFEBE7' }}>Need changed mid-route!</h2>
          </div>
          {unreadAlerts.map((al) => (
            <p key={al.id} style={{ fontSize: '0.94rem' }}>{al.message}</p>
          ))}
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-marigold btn-sm"
              disabled={busyKey === 'replan'}
              onClick={() => handleReplan()}
            >
              {busyKey === 'replan' ? 'Re-planning...' : 'One-tap re-plan'}
            </button>
            <span style={{ fontSize: '0.8rem', color: '#FFD58D' }}>
              Or enter the shelter code below to split-deliver safely.
            </span>
          </div>
        </div>
      )}

      {/* Explainable reason */}
      <div className="card-cream">
        <strong style={{ fontSize: '0.88rem', color: 'var(--teal)' }}>Route reasoning</strong>
        <p style={{ marginTop: 4, fontWeight: 500 }}>{activeRun.primaryReason}</p>
      </div>

      <YarnMap
        points={state.collectionPoints}
        shelters={state.shelters}
        bundles={state.bundles}
        activeRun={activeRun}
      />

      {/* Ordered stops */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.3rem' }}>Ordered Stops</h2>
        {activeRun.stops.map((st) => (
          <div key={`${st.order}-${st.locationId}`} className="card-cloth stack-sm">
            <div className="row-between">
              <div className="row">
                <span
                  className="chip"
                  style={{
                    background: st.completed ? 'var(--teal)' : activeRun.threadColor,
                    color: st.completed ? '#fff' : '#1B1F3B',
                  }}
                >
                  {st.completed ? <CheckStitchIcon size={13} /> : st.order} · {st.kind}
                </span>
                <strong>{st.locationName}</strong>
              </div>
              <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
                {st.area} · ~{st.etaMinutes} min
              </span>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--chalk-muted)' }}>{st.reason}</p>
          </div>
        ))}
      </section>

      {/* Bundle actions */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.3rem' }}>Bundles on this run ({runBundles.length})</h2>
        {codeError && (
          <div className="card-alert" role="alert" style={{ padding: 10, fontSize: '0.9rem' }}>
            {codeError}
          </div>
        )}
        {runBundles.map((b) => {
          const destShelter = state.shelters.find((s) => s.id === b.destinationShelterId) || state.shelters[0];
          const srcPoint = state.collectionPoints.find((p) => p.id === b.pointId);

          return (
            <article key={b.id} className="card-cloth stack-sm">
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: '1.12rem' }}>
                    {b.qty} {ITEM_META[b.itemType].unitLabel}
                  </strong>
                  {b.parentId && (
                    <span className="chip chip-held" style={{ marginLeft: 8 }}>split remainder</span>
                  )}
                </div>
                <span className={`chip ${b.status === 'DELIVERED' ? 'chip-delivered' : b.status === 'PICKED_UP' ? 'chip-picked' : 'chip-claimed'}`}>
                  {b.status}
                </span>
              </div>

              <div className="donor-note">“{b.note}”</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)' }}>
                From: {srcPoint?.name || b.pointId} → To: <strong>{destShelter.name}</strong> ({destShelter.area})
              </div>

              {b.status === 'CLAIMED' && (
                <div className="stack-sm">
                  {b.claimExpiresAt && (
                    <div style={{ fontSize: '0.8rem', color: '#FFD58D' }}>
                      Pickup window left: {formatCountdown(b.claimExpiresAt, serverNowMs)}
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn-marigold btn-block"
                    disabled={busyKey === b.id}
                    onClick={() => handlePickup(b)}
                  >
                    {busyKey === b.id ? 'Confirming pickup...' : t.pickupBtn}
                  </button>
                </div>
              )}

              {b.status === 'PICKED_UP' && (
                <div className="stack-sm">
                  <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor={`code-${b.id}`}>
                        4-digit code from {destShelter.coordinatorName}
                      </label>
                      <input
                        id={`code-${b.id}`}
                        className="input"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="e.g. 4821"
                        value={codes[b.id] || ''}
                        onChange={(e) => setCodes((prev) => ({ ...prev, [b.id]: e.target.value }))}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-teal"
                      disabled={busyKey === b.id}
                      onClick={() => handleDeliver(b, destShelter.id, false)}
                    >
                      {busyKey === b.id ? 'Saving...' : t.dropOffBtn}
                    </button>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--chalk-muted)' }}>
                    Sample demo hint: {destShelter.name} code is <strong>{destShelter.deliveryCode}</strong> (shown on Shelters page).
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Split delivery confirmation modal */}
      {splitPrompt && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Split delivery option">
          <div className="card-cream modal-sheet stack-md">
            <div className="row" style={{ color: 'var(--madder)' }}>
              <AlertIcon size={24} />
              <h2 style={{ color: 'var(--madder)' }}>Shelter need changed</h2>
            </div>
            <p style={{ fontWeight: 500 }}>{splitPrompt.payload.message}</p>

            <div className="card-cloth" style={{ padding: 12, fontSize: '0.9rem' }}>
              <div>Carrying: <strong>{splitPrompt.payload.bundleQty}</strong> {ITEM_META[splitPrompt.payload.itemType].unitLabel}</div>
              <div>Deliver here: <strong style={{ color: '#9EE3DC' }}>{splitPrompt.payload.canDeliver}</strong></div>
              <div>Keep for redirect: <strong style={{ color: '#F2A93B' }}>{splitPrompt.payload.bundleQty - splitPrompt.payload.canDeliver}</strong></div>
            </div>

            {splitPrompt.payload.redirects.length > 0 && (
              <div className="field">
                <label htmlFor="redirect-shelter">Send remainder to:</label>
                <select
                  id="redirect-shelter"
                  className="select"
                  value={splitPrompt.selectedRedirect}
                  onChange={(e) =>
                    setSplitPrompt({ ...splitPrompt, selectedRedirect: e.target.value })
                  }
                >
                  {splitPrompt.payload.redirects.map((r) => (
                    <option key={r.shelterId} value={r.shelterId}>
                      {r.shelterName} — {r.reason}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              className="btn btn-teal btn-block"
              disabled={busyKey === splitPrompt.bundle.id}
              onClick={() =>
                handleDeliver(
                  splitPrompt.bundle,
                  splitPrompt.shelterId,
                  true,
                  splitPrompt.selectedRedirect || null
                )
              }
            >
              Split & deliver {splitPrompt.payload.canDeliver} (conserve {splitPrompt.payload.bundleQty - splitPrompt.payload.canDeliver})
            </button>
            <button
              type="button"
              className="btn btn-cream-ghost btn-block"
              onClick={() => setSplitPrompt(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
