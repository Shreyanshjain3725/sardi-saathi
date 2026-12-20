import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { totalShelterDelivered, totalShelterNeed } from '@sardi-saathi/shared';
import { useApp } from '../state/AppContext';
import { QuiltBlock } from '../components/QuiltBlock';
import { YarnMap } from '../components/YarnMap';
import { PlusStitchIcon, RouteIcon } from '../icons/Icons';

export const QuiltBoard: React.FC = () => {
  const { state, loading, t, serverNowMs, identity } = useApp();
  const navigate = useNavigate();

  if (loading && !state) {
    return (
      <div className="card-cloth" style={{ textAlign: 'center', padding: 32 }}>
        <p style={{ color: 'var(--chalk-muted)' }}>Stitching tonight’s quilt...</p>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="card-alert stack-sm">
        <h2>Cannot reach Sardi Saathi API</h2>
        <p>Check that the local server is running on port 3001, then refresh.</p>
      </div>
    );
  }

  const deliveredTotal = state.shelters.reduce((s, sh) => s + totalShelterDelivered(sh), 0);
  const needTotal = state.shelters.reduce((s, sh) => s + totalShelterNeed(sh), 0);
  const grandTotal = deliveredTotal + needTotal;
  const pct = grandTotal > 0 ? Math.round((deliveredTotal / grandTotal) * 100) : 0;
  const availableBundles = state.bundles.filter((b) => b.status === 'AVAILABLE').length;
  const activeRun = state.runs.find(
    (r) => r.status === 'ACTIVE' && r.volunteerName.toLowerCase() === identity.name.toLowerCase()
  );

  return (
    <div className="stack-lg">
      <section className="quilt-headline">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h1>
            {t.quiltTitlePrefix}: {state.meta.tonightLowC}°C.
          </h1>
          <span className="chip chip-held">
            {availableBundles} {t.bundlesWaiting}
          </span>
        </div>
        <p className="sub" style={{ fontSize: '1.08rem', color: 'var(--cream)' }}>
          <strong>{deliveredTotal}</strong> of <strong>{grandTotal}</strong> {t.patchesStitched} ({pct}%).{' '}
          <span style={{ color: 'var(--chalk-muted)' }}>{t.tagline}</span>
        </p>
        <p style={{ color: 'var(--chalk-muted)', fontSize: '0.93rem' }}>
          {t.homeExplain}
        </p>

        <div className="quilt-progress-bar" aria-label={`Overall progress: ${pct}%`}>
          <div className="quilt-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <nav className="role-strip" aria-label="Quick role entry points" style={{ marginTop: 4 }}>
          <a href="#quilt-blocks" className="role-pill">
            <span>{t.roleVolunteer}</span>
            <span className="role-dest">→ {t.navBoard}</span>
          </a>
          <Link to="/shelters" className="role-pill">
            <span>{t.roleShelter}</span>
            <span className="role-dest">→ {t.navShelters}</span>
          </Link>
          <Link to="/log" className="role-pill">
            <span>{t.roleDonor}</span>
            <span className="role-dest">→ {t.navLog}</span>
          </Link>
        </nav>

        <div className="row-wrap" style={{ marginTop: 4 }}>
          <Link to="/points" className="btn btn-marigold">
            <RouteIcon size={18} />
            {activeRun ? t.viewMyRun : t.startRunCta}
          </Link>
          <Link to="/log" className="btn btn-ghost">
            <PlusStitchIcon size={18} />
            {t.logDonationCta}
          </Link>
          {state.demoMode && (
            <Link to="/demo" className="btn btn-ghost">
              {t.demoDirectorJudges}
            </Link>
          )}
        </div>
      </section>

      <YarnMap
        points={state.collectionPoints}
        shelters={state.shelters}
        bundles={state.bundles}
        activeRun={activeRun}
        onSelectShelter={() => navigate('/shelters')}
      />

      <section id="quilt-blocks" className="stack-sm">
        <div className="row-between">
          <h2 style={{ fontSize: '1.35rem' }}>{t.shelterQuiltBlocks}</h2>
          <span style={{ fontSize: '0.82rem', color: 'var(--chalk-muted)' }}>
            Dashed = needed · Coloured = en route · Filled = delivered
          </span>
        </div>
        <div className="quilt-grid">
          {state.shelters.map((sh) => (
            <QuiltBlock
              key={sh.id}
              shelter={sh}
              bundles={state.bundles}
              runs={state.runs}
              tonightLowC={state.meta.tonightLowC}
              serverNowMs={serverNowMs}
              onClick={() => navigate('/shelters')}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
