import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import {
  DeskIcon,
  MoreDotsIcon,
  NeedleMark,
  PlusStitchIcon,
  QuiltIcon,
  RouteIcon,
  ShelterIcon,
  YarnBallIcon,
} from '../icons/Icons';
import { IdentityModal } from './IdentityModal';
import { ConflictModal } from './ConflictModal';

export const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, health, offline, lang, setLang, t, identity, toast } = useApp();
  const [showIdModal, setShowIdModal] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const location = useLocation();

  const activeRun = state?.runs.find(
    (r) => r.status === 'ACTIVE' && r.volunteerName.toLowerCase() === identity.name.toLowerCase()
  );
  const unreadAlerts = activeRun ? activeRun.alerts.filter((a) => !a.acknowledged).length : 0;
  const demoEnabled = health?.demoMode === true;
  const moreActive = ['/points', '/log', '/desk', '/demo', '/behind'].includes(location.pathname);

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="topbar-brand" aria-label={t.appName}>
          <NeedleMark size={25} />
          <span className="wordmark">{t.appName}</span>
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          <NavLink to="/" end>{t.navBoard}</NavLink>
          <NavLink to="/points">{t.navPoints}</NavLink>
          <NavLink to="/run">
            {t.navRun}{unreadAlerts > 0 ? ` (${unreadAlerts})` : ''}
          </NavLink>
          <NavLink to="/shelters">{t.navShelters}</NavLink>
          <NavLink to="/log">{t.navLog}</NavLink>
          <NavLink to="/desk">{t.navDesk}</NavLink>
          {demoEnabled && <NavLink to="/demo">{t.navDemo}</NavLink>}
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="lang-toggle"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            aria-label="Toggle language"
          >
            {lang === 'en' ? 'हिं' : 'EN'}
          </button>
          <button
            type="button"
            className="thread-pill"
            onClick={() => setShowIdModal(true)}
            aria-label={`Volunteer profile: ${identity.name}`}
          >
            <span className="thread-dot" style={{ backgroundColor: identity.threadColor }} />
            <span>{identity.name}</span>
          </button>
        </div>
      </header>

      <div className="status-ribbon">
        <span>{t.sampleBanner}</span>
        {demoEnabled && (
          <span
            className="demo-mode-label"
            title={t.demoModeTooltip}
            aria-label={`${t.demoModePill}: ${t.demoModeTooltip}`}
          >
            {t.demoModePill}
          </span>
        )}
      </div>

      {offline && (
        <div className="offline-banner" role="alert">
          <span>{t.offlineBanner}</span>
        </div>
      )}

      <main className="page-main">{children}</main>

      {toast && (
        <div role="status" className="toast-banner">
          {toast}
        </div>
      )}

      <nav className="bottom-nav" aria-label="Bottom navigation">
        <NavLink to="/" end>
          <QuiltIcon size={21} />
          <span>{t.navBoard}</span>
        </NavLink>
        <NavLink to="/run">
          <RouteIcon size={21} />
          <span>{t.navRun}</span>
          {unreadAlerts > 0 && <span className="nav-badge">{unreadAlerts}</span>}
        </NavLink>
        <NavLink to="/shelters">
          <ShelterIcon size={21} />
          <span>{t.navShelters}</span>
        </NavLink>
        <button
          type="button"
          className={moreActive || showMoreSheet ? 'active' : ''}
          onClick={() => setShowMoreSheet(true)}
          aria-expanded={showMoreSheet}
          aria-label="More pages"
        >
          <MoreDotsIcon size={21} />
          <span>{t.navMore}</span>
        </button>
      </nav>

      {showMoreSheet && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="More pages"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            className="card-cloth modal-sheet stack-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row-between">
              <h2 style={{ fontSize: '1.2rem' }}>More places</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowMoreSheet(false)}>
                Close
              </button>
            </div>
            <Link to="/points" className="btn btn-marigold btn-block" onClick={() => setShowMoreSheet(false)}>
              <YarnBallIcon size={18} />
              Collection Points ({t.navPoints})
            </Link>
            <Link to="/log" className="btn btn-ghost btn-block" onClick={() => setShowMoreSheet(false)}>
              <PlusStitchIcon size={18} />
              Log a donation
            </Link>
            <Link to="/desk" className="btn btn-ghost btn-block" onClick={() => setShowMoreSheet(false)}>
              <DeskIcon size={18} />
              {t.navDesk}
            </Link>
            {demoEnabled && (
              <Link to="/demo" className="btn btn-ghost btn-block" onClick={() => setShowMoreSheet(false)}>
                {t.demoDirectorJudges}
              </Link>
            )}
            <Link to="/behind" className="btn btn-ghost btn-block" onClick={() => setShowMoreSheet(false)}>
              {t.behindTheStitches}
            </Link>
          </div>
        </div>
      )}

      {showIdModal && <IdentityModal onClose={() => setShowIdModal(false)} />}
      <ConflictModal />
    </div>
  );
};
