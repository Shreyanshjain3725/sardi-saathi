import React from 'react';
import {
  Bundle,
  CITY_CONFIG,
  CollectionPoint,
  Run,
  Shelter,
  totalShelterDelivered,
  totalShelterNeed,
} from '@sardi-saathi/shared';

interface Props {
  points: CollectionPoint[];
  shelters: Shelter[];
  bundles: Bundle[];
  activeRun?: Run | null;
  highlightShelterId?: string | null;
  onSelectShelter?: (id: string) => void;
}

/**
 * Stylised SVG Yarn Map — zero map tiles, zero API keys, works offline.
 * Collection points are balls of wool; shelters are small houses; routes are running-stitch yarn.
 */
export const YarnMap: React.FC<Props> = ({
  points,
  shelters,
  bundles,
  activeRun,
  highlightShelterId,
  onSelectShelter,
}) => {
  const W = 520;
  const H = 310;
  const PAD = 36;
  const { minLat, maxLat, minLng, maxLng } = CITY_CONFIG.bounds;

  const project = (lat: number, lng: number) => {
    const x = PAD + ((lng - minLng) / (maxLng - minLng)) * (W - PAD * 2);
    const y = PAD + (1 - (lat - minLat) / (maxLat - minLat)) * (H - PAD * 2);
    return { x, y };
  };

  const availByPoint = new Map<string, number>();
  for (const b of bundles) {
    if (b.status === 'AVAILABLE') {
      availByPoint.set(b.pointId, (availByPoint.get(b.pointId) || 0) + 1);
    }
  }

  const routePath =
    activeRun && activeRun.stops.length >= 2
      ? activeRun.stops
          .map((s, idx) => {
            const { x, y } = project(s.lat, s.lng);
            return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(' ')
      : activeRun && activeRun.stops.length === 1
      ? null
      : null;

  return (
    <div className="card-cloth" style={{ padding: 10 }}>
      <div className="row-between" style={{ padding: '0 6px 8px' }}>
        <h3 style={{ fontSize: '1.05rem', color: 'var(--cream)' }}>
          Yarn Map · {CITY_CONFIG.name}
        </h3>
        <div className="row-wrap" style={{ fontSize: '0.73rem', color: 'var(--chalk-muted)', gap: 10 }}>
          <span className="row" style={{ gap: 4 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#F2A93B', display: 'inline-block' }} />
            Point bubble = bundles waiting
          </span>
          <span className="row" style={{ gap: 4 }}>
            <span style={{ width: 9, height: 9, background: '#49A098', display: 'inline-block', borderRadius: 2 }} />
            Shelter badge = items short
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Stylised map of collection points, shelters, and active route"
        style={{
          width: '100%',
          height: 'auto',
          borderRadius: 10,
          background: '#14172D',
          border: '1.5px dashed rgba(244,235,221,0.22)',
          display: 'block',
        }}
      >
        {/* Soft woven grid lines */}
        {[1, 2, 3, 4].map((i) => (
          <line
            key={`gx-${i}`}
            x1={(W / 5) * i}
            y1={0}
            x2={(W / 5) * i}
            y2={H}
            stroke="rgba(244,235,221,0.06)"
            strokeDasharray="4 6"
          />
        ))}
        {[1, 2, 3].map((i) => (
          <line
            key={`gy-${i}`}
            x1={0}
            y1={(H / 4) * i}
            x2={W}
            y2={(H / 4) * i}
            stroke="rgba(244,235,221,0.06)"
            strokeDasharray="4 6"
          />
        ))}

        {/* Stylised Yamuna river ribbon */}
        <path
          id="yamuna-curve"
          d={`M ${W * 0.67} 0 C ${W * 0.64} ${H * 0.35}, ${W * 0.78} ${H * 0.52}, ${W * 0.85} ${H}`}
          fill="none"
          stroke="rgba(106,174,214,0.18)"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <text
          x={W * 0.68}
          y={28}
          fill="rgba(158, 227, 220, 0.55)"
          fontSize="9"
          fontStyle="italic"
          letterSpacing="1"
        >
          Yamuna
        </text>

        {/* Active route yarn running-stitch */}
        {routePath && activeRun && (
          <path
            d={routePath}
            fill="none"
            stroke={activeRun.threadColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            className="yarn-route-line"
          />
        )}

        {/* Collection points = balls of wool */}
        {points.map((pt) => {
          const { x, y } = project(pt.lat, pt.lng);
          const count = availByPoint.get(pt.id) || 0;
          return (
            <g key={pt.id} transform={`translate(${x}, ${y})`}>
              <circle r="10.5" fill="#F2A93B" fillOpacity={count > 0 ? 0.92 : 0.35} stroke="#1B1F3B" strokeWidth="2" />
              <path d="M -6 -3 C -1 -5, 4 -1, 7 3" stroke="#1B1F3B" strokeWidth="1.2" fill="none" strokeDasharray="2.5 1.8" />
              <text
                y="0.5"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#1B1F3B"
                fontSize="9.5"
                fontWeight="700"
              >
                {count}
              </text>
              <text
                y="21"
                textAnchor="middle"
                fill="#E8DAC3"
                fontSize="9.5"
                fontWeight="600"
              >
                {pt.area}
              </text>
            </g>
          );
        })}

        {/* Shelters = small stitched houses */}
        {shelters.map((sh) => {
          const { x, y } = project(sh.lat, sh.lng);
          const unmet = totalShelterNeed(sh);
          const done = totalShelterDelivered(sh);
          const pct = unmet + done > 0 ? done / (unmet + done) : 1;
          const isHl = highlightShelterId === sh.id;
          return (
            <g
              key={sh.id}
              transform={`translate(${x}, ${y})`}
              style={{ cursor: onSelectShelter ? 'pointer' : 'default' }}
              onClick={() => onSelectShelter?.(sh.id)}
            >
              {isHl && <circle r="21" fill="none" stroke="#F2A93B" strokeWidth="2" strokeDasharray="3 3" />}
              <path
                d="M -11 -1 L 0 -11 L 11 -1 L 11 10 L -11 10 Z"
                fill={pct > 0.65 ? '#2F6F6A' : unmet > 28 ? '#B5412F' : '#2D3461'}
                stroke="#F4EBDD"
                strokeWidth="1.8"
              />
              <text
                y="3"
                textAnchor="middle"
                fill="#F4EBDD"
                fontSize="8.5"
                fontWeight="700"
              >
                {unmet}
              </text>
              <text
                y={sh.id === 'sh-nizam' ? -15 : 22}
                textAnchor="middle"
                fill="#9EE3DC"
                fontSize="9.2"
                fontWeight="600"
              >
                {sh.id === 'sh-yamuna'
                  ? 'Kashmere Gt'
                  : sh.id === 'sh-anand'
                  ? 'Mayur Vihar'
                  : sh.area.split(' ')[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
