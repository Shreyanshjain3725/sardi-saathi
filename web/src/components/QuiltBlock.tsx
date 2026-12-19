import React from 'react';
import {
  Bundle,
  Run,
  Shelter,
  computeShelterUrgency,
  formatLastDelivered,
  totalShelterDelivered,
  totalShelterNeed,
} from '@sardi-saathi/shared';

interface Props {
  shelter: Shelter;
  bundles: Bundle[];
  runs: Run[];
  tonightLowC: number;
  serverNowMs: number;
  onClick?: () => void;
}

/**
 * Each shelter is a kantha quilt block made of small squares (one per unit of need/delivery).
 * Delivered = filled teal patch with stitch draw-in; In transit = outlined in carrying volunteer's thread colour;
 * Unmet = dashed running-stitch outline.
 */
export const QuiltBlock: React.FC<Props> = ({
  shelter,
  bundles,
  runs,
  tonightLowC,
  serverNowMs,
  onClick,
}) => {
  const delivered = totalShelterDelivered(shelter);
  const unmet = totalShelterNeed(shelter);
  const total = delivered + unmet;

  const incomingBundles = bundles.filter(
    (b) =>
      b.destinationShelterId === shelter.id &&
      (b.status === 'CLAIMED' || b.status === 'PICKED_UP')
  );
  const inTransitQty = incomingBundles.reduce((s, b) => s + b.qty, 0);
  const carrierColor =
    runs.find((r) => incomingBundles.some((b) => b.runId === r.id))?.threadColor || '#F2A93B';

  const urgency = computeShelterUrgency(shelter, tonightLowC, 3, serverNowMs);

  // Cap rendered squares at 48 so cards stay crisp on 360px phones; each square scales cleanly
  const MAX_SQUARES = 48;
  const scale = total > MAX_SQUARES ? total / MAX_SQUARES : 1;
  const squareCount = Math.min(MAX_SQUARES, Math.max(1, total));
  const deliveredSq = Math.round(delivered / scale);
  const transitSq = Math.min(squareCount - deliveredSq, Math.round(inTransitQty / scale));

  return (
    <article
      className="card-cloth stack-sm"
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      onClick={onClick}
    >
      <div className="row-between">
        <div>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--cream)' }}>{shelter.name}</h3>
          <div style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
            {shelter.area} · last delivery {formatLastDelivered(shelter.lastDeliveredAt, serverNowMs)}
          </div>
        </div>
        <span className={`chip ${unmet > 30 ? 'chip-danger' : 'chip-available'}`}>
          {unmet} short
        </span>
      </div>

      <div className="patch-grid" aria-label={`${delivered} delivered, ${inTransitQty} in transit, ${Math.max(0, unmet - inTransitQty)} still needed`}>
        {Array.from({ length: squareCount }).map((_, idx) => {
          const isDelivered = idx < deliveredSq;
          const isTransit = !isDelivered && idx < deliveredSq + transitSq;
          return (
            <svg
              key={idx}
              viewBox="0 0 18 18"
              className={`patch-svg ${isDelivered ? 'patch-delivered' : ''}`}
              aria-hidden="true"
            >
              {isDelivered ? (
                <>
                  <rect x="1" y="1" width="16" height="16" rx="2.5" fill="#2F6F6A" />
                  <path d="M1 9 H17 M9 1 V17" stroke="rgba(244,235,221,0.18)" strokeWidth="1" />
                  <rect
                    className="patch-stitch"
                    x="2.2"
                    y="2.2"
                    width="13.6"
                    height="13.6"
                    rx="1.8"
                    fill="none"
                    stroke="#F4EBDD"
                    strokeOpacity="0.65"
                    strokeWidth="1"
                    strokeDasharray="2.5 2"
                  />
                </>
              ) : isTransit ? (
                <rect
                  x="1.5"
                  y="1.5"
                  width="15"
                  height="15"
                  rx="2.5"
                  fill={carrierColor}
                  fillOpacity="0.22"
                  stroke={carrierColor}
                  strokeWidth="2"
                  strokeDasharray="3 2"
                />
              ) : (
                <rect
                  x="1.5"
                  y="1.5"
                  width="15"
                  height="15"
                  rx="2.5"
                  fill="none"
                  stroke="rgba(244,235,221,0.3)"
                  strokeWidth="1.3"
                  strokeDasharray="2.5 2.5"
                />
              )}
            </svg>
          );
        })}
      </div>

      <div className="row-between" style={{ fontSize: '0.8rem', color: 'var(--chalk-muted)' }}>
        <span>
          <strong style={{ color: '#9EE3DC' }}>{delivered}</strong>/{total} stitched
          {inTransitQty > 0 && (
            <> · <strong style={{ color: carrierColor }}>{inTransitQty}</strong> on the way</>
          )}
        </span>
        {scale > 1 && <span style={{ fontSize: '0.72rem' }}>1 sq ≈ {scale.toFixed(1)} units</span>}
      </div>

      <div style={{ fontSize: '0.8rem', color: '#FFD58D' }}>
        {urgency.reason}
      </div>
    </article>
  );
};
