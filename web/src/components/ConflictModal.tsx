import React, { useState } from 'react';
import { ITEM_META } from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';
import { AlertIcon } from '../icons/Icons';

export const ConflictModal: React.FC = () => {
  const { conflict, setConflict, identity, refresh, showToast } = useApp();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!conflict) return null;

  const holdAlternative = async (bundleId: string, expectedVersion: number) => {
    setBusyId(bundleId);
    try {
      const res = await api.holdBundle(bundleId, {
        volunteerName: identity.name,
        threadColor: identity.threadColor,
        expectedVersion,
      });
      await refresh();
      if (res.ok) {
        setConflict(null);
        showToast('Thread held for 90s on the alternative bundle.');
      } else if (res.status === 409) {
        setConflict(res.data as typeof conflict);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Bundle already taken">
      <div className="card-cream modal-sheet stack-md">
        <div className="row" style={{ color: 'var(--madder)' }}>
          <AlertIcon size={24} />
          <h2 style={{ color: 'var(--madder)', fontSize: '1.35rem' }}>Already stitched!</h2>
        </div>

        <p style={{ fontSize: '1.02rem', fontWeight: 500, color: 'var(--ink)' }}>
          {conflict.message}
        </p>

        <div className="row" style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
          {conflict.holderColor && (
            <span className="thread-dot" style={{ backgroundColor: conflict.holderColor }} />
          )}
          <span>
            Status now: <strong>{conflict.currentStatus}</strong> · version v{conflict.currentVersion}
          </span>
        </div>

        {conflict.alternatives.length > 0 ? (
          <div className="stack-sm">
            <h3 style={{ fontSize: '1rem' }}>Next closest bundles</h3>
            {conflict.alternatives.map((alt) => (
              <div
                key={alt.bundle.id}
                style={{
                  border: '1.5px dashed var(--stitch-cream)',
                  borderRadius: 10,
                  padding: 12,
                  background: '#FFF9EF',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div className="row-between">
                  <strong>
                    {alt.bundle.qty} {ITEM_META[alt.bundle.itemType].unitLabel}
                  </strong>
                  <span className="chip chip-cream">{alt.distanceKm.toFixed(1)} km away</span>
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  {alt.pointName} · {alt.area}
                </div>
                <div style={{ fontFamily: 'var(--font-note)', fontSize: '1.1rem', color: 'var(--ink)' }}>
                  “{alt.bundle.note}”
                </div>
                <button
                  type="button"
                  className="btn btn-marigold btn-sm"
                  disabled={busyId === alt.bundle.id}
                  onClick={() => holdAlternative(alt.bundle.id, alt.bundle.version)}
                >
                  {busyId === alt.bundle.id ? 'Holding your thread...' : 'Hold this one instead (90s)'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
            No other bundles of this type are open right now. Check the Collection Points board for other warm items.
          </p>
        )}

        <button type="button" className="btn btn-cream-ghost btn-block" onClick={() => setConflict(null)}>
          Got it, close
        </button>
      </div>
    </div>
  );
};
