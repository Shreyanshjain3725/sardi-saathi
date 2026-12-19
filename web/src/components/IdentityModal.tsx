import React, { useState } from 'react';
import { THREAD_PALETTE, VEHICLE_CONFIG, VehicleType } from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';

export const IdentityModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { identity, setIdentity } = useApp();
  const [name, setName] = useState(identity.name);
  const [groupCode, setGroupCode] = useState(identity.groupCode);
  const [vehicle, setVehicle] = useState<VehicleType>(identity.vehicle);
  const [colorIdx, setColorIdx] = useState(
    Math.max(0, THREAD_PALETTE.findIndex((t) => t.color === identity.threadColor))
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim() || 'Imran';
    const picked = THREAD_PALETTE[colorIdx];
    setIdentity({
      name: cleaned,
      groupCode: groupCode.trim().toUpperCase() || 'DELHI-NIGHT',
      vehicle,
      threadColor: picked.color,
      threadName: picked.name,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Your volunteer thread">
      <form className="card-cream modal-sheet stack-md" onSubmit={handleSave}>
        <div>
          <h2>Your thread tonight</h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
            First name and thread colour only — no password needed on a cold night.
          </p>
        </div>

        <div className="field">
          <label htmlFor="vol-name">First name</label>
          <input
            id="vol-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={32}
            placeholder="e.g. Imran"
          />
        </div>

        <div className="field">
          <label htmlFor="vol-group">Group code</label>
          <input
            id="vol-group"
            className="input"
            value={groupCode}
            onChange={(e) => setGroupCode(e.target.value)}
            placeholder="DELHI-NIGHT"
          />
        </div>

        <div className="field">
          <label>Vehicle</label>
          <div className="row-wrap">
            {(['cycle', 'auto', 'car'] as VehicleType[]).map((v) => (
              <button
                key={v}
                type="button"
                className={`btn btn-sm ${vehicle === v ? 'btn-marigold' : 'btn-cream-ghost'}`}
                onClick={() => setVehicle(v)}
              >
                {VEHICLE_CONFIG[v].label} ({VEHICLE_CONFIG[v].capacityBundles} bundles)
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Your thread colour</label>
          <div className="row-wrap">
            {THREAD_PALETTE.map((p, idx) => (
              <button
                key={p.color}
                type="button"
                aria-label={p.name}
                onClick={() => setColorIdx(idx)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  backgroundColor: p.color,
                  border: idx === colorIdx ? '3px solid #23201C' : '2px solid transparent',
                  cursor: 'pointer',
                  boxShadow: idx === colorIdx ? '0 0 0 3px #F2A93B' : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
          <button type="button" className="btn btn-cream-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-marigold">
            Save thread
          </button>
        </div>
      </form>
    </div>
  );
};
