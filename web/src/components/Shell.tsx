import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import {
  DeskIcon,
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
  const { state, offline, lang, setLang, t, identity, toast } = useApp();
  const [showIdModal, setShowIdModal] = useState(false);

  const activeRun = state?.runs.find(
    (r) => r.status === 'ACTIVE' && r.volunteerName.toLowerCase() === identity.name.toLowerCase()
  );
  const unreadAlerts = activeRun ? activeRun.alerts.filter((a) => !a.acknowledged).length : 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="topbar-brand" aria-label={t.appName}>
          <NeedleMark size={26} />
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
          {state?.demoMode !== false && <NavLink to="/demo">{t.navDemo}</NavLink>}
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
        <div className="row" style={{ gap: 10 }}>
          <Link to="/log" style={{ color: '#F2A93B', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <PlusStitchIcon size={14} /> {t.navLog}
          </Link>
          <Link to="/desk" style={{ color: '#C2BCD0', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <DeskIcon size={14} /> {t.navDesk}
          </Link>
          {state?.demoMode !== false && (
            <Link to="/demo" style={{ color: '#9EE3DC', fontWeight: 600 }}>
              {t.navDemo}
            </Link>
          )}
        </div>
      </div>

      {offline && (
        <div className="offline-banner" role="alert">
          <span>{t.offlineBanner}</span>
        </div>
      )}

      <main className="page-main">{children}</main>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            background: '#2F6F6A',
            color: '#fff',
            border: '2px dashed #9EE3DC',
            padding: '10px 16px',
            borderRadius: 12,
            fontWeight: 600,
            maxWidth: 'calc(100vw - 28px)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            textAlign: 'center',
          }}
        >
          {toast}
        </div>
      )}

      <nav className="bottom-nav" aria-label="Bottom navigation">
        <NavLink to="/" end>
          <QuiltIcon size={21} />
          <span>{t.navBoard}</span>
        </NavLink>
        <NavLink to="/points">
          <YarnBallIcon size={21} />
          <span>{t.navPoints}</span>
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
      </nav>

      {showIdModal && <IdentityModal onClose={() => setShowIdModal(false)} />}
      <ConflictModal />
    </div>
  );
};
