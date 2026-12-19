import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bundle,
  ConflictErrorPayload,
  HOLD_DURATION_MS,
  ITEM_META,
  ITEM_TYPES,
  ItemType,
  formatCountdown,
  formatWaitingSince,
} from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';
import { ClockIcon, PlusStitchIcon } from '../icons/Icons';

export const CollectionPoints: React.FC = () => {
  const { state, serverNowMs, identity, refresh, setConflict, showToast, t } = useApp();
  const [filterItem, setFilterItem] = useState<ItemType | 'all'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [targetShelterId, setTargetShelterId] = useState<string>('');

  if (!state) return <p style={{ color: 'var(--chalk-muted)' }}>Loading collection points...</p>;

  const handleHold = async (bundle: Bundle) => {
    setBusyId(bundle.id);
    try {
      const res = await api.holdBundle(bundle.id, {
        volunteerName: identity.name,
        threadColor: identity.threadColor,
        expectedVersion: bundle.version,
      });
      await refresh();
      if (res.ok) {
        showToast(`Thread held for you: 90s on ${bundle.qty} ${ITEM_META[bundle.itemType].unitLabel}.`);
      } else if (res.status === 409) {
        setConflict(res.data as ConflictErrorPayload);
      } else {
        showToast('Could not hold right now — no signal? Please retry.');
      }
    } catch {
      showToast('No signal — hold is NOT confirmed yet.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRelease = async (bundle: Bundle) => {
    setBusyId(bundle.id);
    try {
      await api.releaseHold(bundle.id, { volunteerName: identity.name });
      await refresh();
      showToast('Hold released back to the board.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaim = async (bundle: Bundle) => {
    setBusyId(bundle.id);
    try {
      const res = await api.claimBundle(bundle.id, {
        volunteerName: identity.name,
        vehicle: identity.vehicle,
        threadColor: identity.threadColor,
        destinationShelterId: targetShelterId || undefined,
        expectedVersion: bundle.version,
      });
      await refresh();
      if (res.ok) {
        showToast(`Chalo ${identity.name}! Claim confirmed — 40 min to pick up.`);
      } else if (res.status === 409) {
        setConflict(res.data as ConflictErrorPayload);
      } else {
        showToast('Claim not confirmed yet. Check signal and retry.');
      }
    } catch {
      showToast('No signal — your claim is NOT confirmed yet.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleBundles = state.bundles.filter(
    (b) =>
      b.status !== 'DELIVERED' &&
      b.status !== 'VOIDED' &&
      (filterItem === 'all' || b.itemType === filterItem)
  );

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Collection Points</h1>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.92rem' }}>
            Hold a bundle for 90 seconds while you check your bag, then confirm to add it to your run.
          </p>
        </div>
        <Link to="/log" className="btn btn-marigold btn-sm">
          <PlusStitchIcon size={16} />
          {t.logDonationCta}
        </Link>
      </div>

      {/* Filters & preferred shelter */}
      <div className="card-cloth stack-sm">
        <div className="row-wrap">
          <button
            type="button"
            className={`btn btn-sm ${filterItem === 'all' ? 'btn-marigold' : 'btn-ghost'}`}
            onClick={() => setFilterItem('all')}
          >
            {t.allItems}
          </button>
          {ITEM_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`btn btn-sm ${filterItem === type ? 'btn-marigold' : 'btn-ghost'}`}
              onClick={() => setFilterItem(type)}
            >
              {ITEM_META[type].labelShort}
            </button>
          ))}
        </div>
        <div className="field" style={{ maxWidth: 340 }}>
          <label htmlFor="pref-shelter">Destination shelter (optional)</label>
          <select
            id="pref-shelter"
            className="select"
            value={targetShelterId}
            onChange={(e) => setTargetShelterId(e.target.value)}
          >
            <option value="">Auto-pick most urgent shelter</option>
            {state.shelters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.area})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Points list */}
      <div className="stack-lg">
        {state.collectionPoints.map((pt) => {
          const ptBundles = visibleBundles.filter((b) => b.pointId === pt.id);
          if (filterItem !== 'all' && ptBundles.length === 0) return null;

          return (
            <section key={pt.id} className="stack-sm">
              <div className="row-between">
                <div>
                  <h2 style={{ fontSize: '1.3rem', color: 'var(--cream)' }}>
                    {pt.name} <span style={{ color: 'var(--chalk-muted)', fontWeight: 400, fontSize: '0.95rem' }}>· {pt.area}</span>
                  </h2>
                  <p style={{ fontSize: '0.84rem', color: 'var(--chalk-muted)' }}>
                    Keeper: {pt.keeperName} · {pt.addressNote} · open till {pt.openUntil}
                  </p>
                </div>
                <span className="chip chip-available">
                  {ptBundles.filter((b) => b.status === 'AVAILABLE').length} {t.openCount}
                </span>
              </div>

              {ptBundles.length === 0 ? (
                <div className="card-cloth" style={{ color: 'var(--chalk-muted)', fontSize: '0.9rem' }}>
                  Every bundle here is already delivered or on a run. Shukriya!
                </div>
              ) : (
                <div className="quilt-grid">
                  {ptBundles.map((b) => {
                    const heldByMe = b.status === 'HELD' && b.heldBy === identity.name;
                    const claimedByMe =
                      (b.status === 'CLAIMED' || b.status === 'PICKED_UP') &&
                      (b.claimedBy === identity.name || b.pickedUpBy === identity.name);
                    const holdPct =
                      b.status === 'HELD' && b.holdExpiresAt
                        ? Math.max(0, Math.min(100, ((Date.parse(b.holdExpiresAt) - serverNowMs) / HOLD_DURATION_MS) * 100))
                        : 0;

                    return (
                      <article key={b.id} className="card-cloth stack-sm">
                        <div className="row-between">
                          <div>
                            <strong style={{ fontSize: '1.12rem', color: 'var(--cream)' }}>
                              {b.qty} {ITEM_META[b.itemType].unitLabel}
                            </strong>
                            <span style={{ marginLeft: 6, fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
                              ({ITEM_META[b.itemType].hinglish})
                            </span>
                          </div>
                          {b.status === 'AVAILABLE' && <span className="chip chip-available">{t.available}</span>}
                          {b.status === 'HELD' && (
                            <span className="chip chip-held">
                              <ClockIcon size={13} />
                              {b.holdExpiresAt ? formatCountdown(b.holdExpiresAt, serverNowMs) : 'held'}
                            </span>
                          )}
                          {b.status === 'CLAIMED' && <span className="chip chip-claimed">Claimed by {b.claimedBy}</span>}
                          {b.status === 'PICKED_UP' && <span className="chip chip-picked">Picked up by {b.pickedUpBy}</span>}
                        </div>

                        <div className="donor-note">“{b.note}”</div>

                        <div className="row-between" style={{ fontSize: '0.78rem', color: 'var(--chalk-muted)' }}>
                          <span>{formatWaitingSince(b.createdAt, serverNowMs)}</span>
                          <span>v{b.version}</span>
                        </div>

                        {b.status === 'HELD' && b.holdExpiresAt && (
                          <div className="stack-sm" style={{ gap: 5 }}>
                            <div style={{ fontSize: '0.82rem', color: '#FFD58D', fontWeight: 600 }}>
                              {heldByMe
                                ? `${t.threadHeldFor}: ${formatCountdown(b.holdExpiresAt, serverNowMs)} left`
                                : `${b.heldBy} is holding this (${formatCountdown(b.holdExpiresAt, serverNowMs)} left)`}
                            </div>
                            <div className="thread-timer-track">
                              <div className="thread-timer-fill" style={{ width: `${holdPct}%` }} />
                            </div>
                          </div>
                        )}

                        {b.status === 'AVAILABLE' && (
                          <button
                            type="button"
                            className="btn btn-marigold btn-block"
                            disabled={busyId === b.id}
                            onClick={() => handleHold(b)}
                          >
                            {busyId === b.id ? t.holdingBtn : t.holdBtn}
                          </button>
                        )}

                        {heldByMe && (
                          <div className="row" style={{ gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-teal"
                              style={{ flex: 1 }}
                              disabled={busyId === b.id}
                              onClick={() => handleClaim(b)}
                            >
                              {busyId === b.id ? 'Confirming...' : t.confirmClaimBtn}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={busyId === b.id}
                              onClick={() => handleRelease(b)}
                            >
                              {t.releaseBtn}
                            </button>
                          </div>
                        )}

                        {claimedByMe && (
                          <Link to="/run" className="btn btn-ghost btn-sm btn-block">
                            Open in My Run
                          </Link>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
