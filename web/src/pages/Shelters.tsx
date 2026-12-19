import React, { useState } from 'react';
import {
  ITEM_META,
  ITEM_TYPES,
  ItemType,
  Shelter,
  formatLastDelivered,
} from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';

export const Shelters: React.FC = () => {
  const { state, serverNowMs, refresh, showToast, t } = useApp();
  const [pin, setPin] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Record<ItemType, number>>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  if (!state) return <p style={{ color: 'var(--chalk-muted)' }}>Loading shelters...</p>;

  const getDraft = (sh: Shelter): Record<ItemType, number> => drafts[sh.id] || sh.needs;

  const stepNeed = (sh: Shelter, type: ItemType, delta: number) => {
    const current = getDraft(sh);
    setDrafts({
      ...drafts,
      [sh.id]: {
        ...current,
        [type]: Math.max(0, (current[type] ?? 0) + delta),
      },
    });
  };

  const saveNeeds = async (sh: Shelter) => {
    setSavingId(sh.id);
    try {
      const next = getDraft(sh);
      const res = await api.updateShelterNeeds(sh.id, {
        needs: next,
        expectedNeedsVersion: sh.needsVersion,
        pin,
        actorName: sh.coordinatorName,
      });
      await refresh();
      if (res.ok) {
        const alerted = (res.data as { alertedRunIds?: string[] }).alertedRunIds || [];
        showToast(
          alerted.length > 0
            ? `Saved! Alerted ${alerted.length} en-route run(s).`
            : `${sh.name} needs updated (v${sh.needsVersion + 1}).`
        );
        setDrafts((prev) => {
          const copy = { ...prev };
          delete copy[sh.id];
          return copy;
        });
      } else {
        showToast((res.data as { message?: string }).message || 'Could not update needs.');
      }
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Shelters</h1>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.92rem' }}>
            Coordinators update tonight’s needs with optimistic locking and show the 4-digit code at drop-off.
          </p>
        </div>
        <div className="field" style={{ width: 170 }}>
          <label htmlFor="coord-pin">Coordinator PIN</label>
          <input
            id="coord-pin"
            className="input"
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter PIN"
          />
        </div>
      </div>

      <div className="stack-lg">
        {state.shelters.map((sh) => {
          const draft = getDraft(sh);
          const hasChanges = Boolean(drafts[sh.id]);
          const incoming = state.bundles.filter(
            (b) =>
              b.destinationShelterId === sh.id &&
              (b.status === 'CLAIMED' || b.status === 'PICKED_UP')
          );

          return (
            <article key={sh.id} className="card-cream stack-md">
              <div className="row-between">
                <div>
                  <h2 style={{ fontSize: '1.35rem' }}>{sh.name}</h2>
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                    {sh.area} · {sh.coordinatorName} · last delivery {formatLastDelivered(sh.lastDeliveredAt, serverNowMs)} · v{sh.needsVersion}
                  </p>
                </div>
                <div style={{ minWidth: 155 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)', textAlign: 'center', marginBottom: 3 }}>
                    Show this code to volunteer
                  </div>
                  <div className="code-display">{sh.deliveryCode}</div>
                </div>
              </div>

              <p style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>{sh.notes}</p>

              {/* Needs editor with steppers */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                  gap: 10,
                }}
              >
                {ITEM_TYPES.map((type) => (
                  <div
                    key={type}
                    className="row-between"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1.5px dashed var(--stitch-cream)',
                      background: '#FFF9EF',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ITEM_META[type].label}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--teal)' }}>
                        {sh.deliveredTonight[type]} delivered
                      </div>
                    </div>
                    <div className="stepper">
                      <button type="button" aria-label={`Decrease ${ITEM_META[type].label}`} onClick={() => stepNeed(sh, type, -1)}>
                        −
                      </button>
                      <span>{draft[type]}</span>
                      <button type="button" aria-label={`Increase ${ITEM_META[type].label}`} onClick={() => stepNeed(sh, type, 1)}>
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="row-between">
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                  {incoming.length > 0
                    ? `Incoming: ${incoming.map((b) => `${b.qty} ${ITEM_META[b.itemType].unitLabel} (${b.pickedUpBy || b.claimedBy})`).join(', ')}`
                    : 'No incoming deliveries yet tonight.'}
                </div>
                <button
                  type="button"
                  className="btn btn-teal btn-sm"
                  disabled={!hasChanges || savingId === sh.id}
                  onClick={() => saveNeeds(sh)}
                >
                  {savingId === sh.id ? 'Saving...' : t.saveNeeds}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
