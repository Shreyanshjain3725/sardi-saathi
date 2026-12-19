import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ITEM_META, ITEM_TYPES, ItemType, ParsedDonationItem } from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { api } from '../api/client';

export const LogDonation: React.FC = () => {
  const { state, refresh, showToast } = useApp();
  const navigate = useNavigate();

  const [pointId, setPointId] = useState('cp-karol');
  const [itemType, setItemType] = useState<ItemType>('blanket');
  const [qty, setQty] = useState(5);
  const [note, setNote] = useState('');
  const [keeperName, setKeeperName] = useState('');
  const [busy, setBusy] = useState(false);

  // P2: deterministic WhatsApp message intake
  const [rawMsg, setRawMsg] = useState('');
  const [parsed, setParsed] = useState<ParsedDonationItem[] | null>(null);

  if (!state) return <p style={{ color: 'var(--chalk-muted)' }}>Loading...</p>;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.logDonation({
        pointId,
        itemType,
        qty,
        note: note.trim() || 'Clean, packed and ready tonight.',
        actorName: keeperName.trim() || undefined,
      });
      await refresh();
      if (res.ok) {
        showToast(`Logged ${qty} ${ITEM_META[itemType].hinglish}. Thank you!`);
        navigate('/points');
      } else {
        showToast('Could not log donation. Check fields and retry.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleParse = async () => {
    if (!rawMsg.trim()) return;
    const res = await api.parseMessage(rawMsg);
    if (res.ok) setParsed(res.data.items);
  };

  const confirmParsed = async (item: ParsedDonationItem) => {
    setBusy(true);
    try {
      await api.logDonation({
        pointId: item.pointId || pointId,
        itemType: item.itemType,
        qty: item.qty,
        note: item.note,
      });
      await refresh();
      showToast(`Added ${item.qty} ${ITEM_META[item.itemType].unitLabel} from message.`);
      setParsed((prev) => prev?.filter((p) => p !== item) || null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="two-col-desk">
      <form className="card-cloth stack-md" onSubmit={handleSubmit}>
        <div>
          <h1 style={{ fontSize: '1.65rem' }}>Log a donation</h1>
          <p style={{ color: 'var(--chalk-muted)', fontSize: '0.9rem' }}>
            Quick-add a bundle in 15 seconds. It shows up live on every volunteer’s board.
          </p>
        </div>

        <div className="field">
          <label htmlFor="log-point">Collection point</label>
          <select
            id="log-point"
            className="select"
            value={pointId}
            onChange={(e) => setPointId(e.target.value)}
          >
            {state.collectionPoints.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.area})
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>What arrived?</label>
          <div className="item-picker-grid">
            {ITEM_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className={`item-pick-btn ${itemType === type ? 'selected' : ''}`}
                onClick={() => setItemType(type)}
              >
                <span>{ITEM_META[type].label}</span>
                <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>{ITEM_META[type].hinglish}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Quantity ({ITEM_META[itemType].unitLabel})</label>
          <div className="row-wrap">
            {[2, 4, 5, 6, 8, 10].map((n) => (
              <button
                key={n}
                type="button"
                className={`btn btn-sm ${qty === n ? 'btn-marigold' : 'btn-ghost'}`}
                onClick={() => setQty(n)}
              >
                {n}
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={100}
              className="input"
              aria-label="Custom quantity"
              style={{ width: 88 }}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="log-note">Donor note (human voice)</label>
          <textarea
            id="log-note"
            className="textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Washed, folded in a rice sack. Smells faintly of Dettol."
          />
        </div>

        <div className="field">
          <label htmlFor="log-keeper">Logged by (optional)</label>
          <input
            id="log-keeper"
            className="input"
            value={keeperName}
            onChange={(e) => setKeeperName(e.target.value)}
            placeholder="e.g. Rajesh uncle"
          />
        </div>

        <button type="submit" className="btn btn-marigold btn-block" disabled={busy}>
          {busy ? 'Adding bundle...' : `Add ${qty} ${ITEM_META[itemType].unitLabel} to board`}
        </button>
      </form>

      {/* P2 WhatsApp Message Intake */}
      <aside className="card-cream stack-md">
        <div>
          <span className="chip chip-cream">Message intake</span>
          <h2 style={{ fontSize: '1.25rem', marginTop: 6 }}>Paste a WhatsApp message</h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
            Deterministic parser pulls items, counts, and collection point so you just confirm.
          </p>
        </div>

        <div className="field">
          <label htmlFor="wa-text">Forwarded message</label>
          <textarea
            id="wa-text"
            className="textarea"
            value={rawMsg}
            onChange={(e) => setRawMsg(e.target.value)}
            placeholder="5 blankets and 2 kids jackets at Karol Bagh, washed and ready after 6"
          />
        </div>

        <div className="row-wrap">
          <button type="button" className="btn btn-teal btn-sm" onClick={handleParse}>
            Parse message
          </button>
          <button
            type="button"
            className="btn btn-cream-ghost btn-sm"
            onClick={() =>
              setRawMsg('5 blankets and 2 kids jackets at Karol Bagh, washed and ready after 6')
            }
          >
            Try example
          </button>
        </div>

        {parsed && (
          <div className="stack-sm">
            {parsed.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                Could not spot item counts. Try e.g. “5 blankets at Saket”.
              </p>
            ) : (
              parsed.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    border: '1.5px dashed var(--stitch-cream)',
                    borderRadius: 10,
                    padding: 10,
                    background: '#FFF9EF',
                  }}
                  className="stack-sm"
                >
                  <div className="row-between">
                    <strong>
                      {item.qty} {ITEM_META[item.itemType].label}
                    </strong>
                    <span className="chip chip-cream">{item.pointNameGuess || 'Pick point'}</span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Note: {item.note}</div>
                  <button
                    type="button"
                    className="btn btn-marigold btn-sm"
                    disabled={busy}
                    onClick={() => confirmParsed(item)}
                  >
                    Confirm & add
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
