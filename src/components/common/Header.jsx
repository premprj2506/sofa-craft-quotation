import { useEffect, useRef, useState } from 'react';
import {
  HomeIcon,
  RulerIcon,
  CurtainIcon,
  QuotesIcon,
  SettingsIcon,
  GoogleIcon,
  CloudIcon,
  SmartphoneIcon,
  HelpCircleIcon,
} from './Icons';
import BrandLogoMark from './BrandLogoMark';

function renderBrandTitle(shopName) {
  const trimmed = String(shopName || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'sofa nirman' || trimmed.toLowerCase() === 'sofa craft') {
    return (
      <>
        Sofa <span className="header-brand-accent">Nirman</span>
      </>
    );
  }
  return trimmed;
}

export default function Header({
  activeTab,
  onNavigate,
  totalQuotesCount = 0,
  shopName = 'સોફા એસ્ટિમેટ',
  user = null,
  isAdmin = false,
  cloudSync = null,
  authBusy = false,
  onSignIn,
  onSignOut,
  onSyncNow,
  canInstallPwa = false,
  onInstallPwa,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handlePointerDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const syncStatus = cloudSync?.status || 'local';
  const hasPendingWrites = Boolean(cloudSync?.hasPendingWrites);
  const syncVisualClass =
    syncStatus === 'offline'
      ? 'offline'
      : hasPendingWrites && syncStatus !== 'error' && syncStatus !== 'syncing'
      ? 'pending'
      : syncStatus;
  const userInitial = String(user?.displayName || user?.email || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <header className="header no-print">
      <div className="header-inner">
        <button
          type="button"
          className="header-brand"
          onClick={() => onNavigate('home')}
          title="હોમ પેજ પર જાઓ"
        >
          <div className="header-logo">
            <BrandLogoMark size={42} />
          </div>
          <div className="header-title-box">
            <h1>{renderBrandTitle(shopName)}</h1>
            <span className="header-subtitle">SOFA · BED · MATTRESS · CURTAIN</span>
          </div>
        </button>

        <nav className="header-nav">
          <button
            type="button"
            className={`nav-btn ${
              activeTab === 'home' ||
              activeTab === 'form' ||
              activeTab === 'summary'
                ? 'active'
                : ''
            }`}
            onClick={() => onNavigate('home')}
          >
            <HomeIcon size={16} />
            <span>હોમ</span>
          </button>

          <button
            type="button"
            className={`nav-btn ${
              activeTab === 'material' || activeTab === 'bedMaterial' ? 'active' : ''
            }`}
            onClick={() => onNavigate('material')}
          >
            <RulerIcon size={16} />
            <span>મટિરિયલ</span>
          </button>

          <button
            type="button"
            className={`nav-btn ${activeTab === 'curtains' ? 'active' : ''}`}
            onClick={() => onNavigate('curtains')}
          >
            <CurtainIcon size={16} />
            <span>પડદા</span>
          </button>

          <button
            type="button"
            className={`nav-btn ${
              activeTab === 'quotes' || activeTab === 'view' || activeTab === 'viewCurtain'
                ? 'active'
                : ''
            }`}
            onClick={() => onNavigate('quotes')}
          >
            <QuotesIcon size={16} />
            <span>કોટેશન</span>
            {totalQuotesCount > 0 && (
              <span className="nav-count-badge">{totalQuotesCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`nav-btn nav-btn-icon ${activeTab === 'help' ? 'active' : ''}`}
            onClick={() => onNavigate('help')}
            title="મદદ અને ગાઈડ"
            aria-label="મદદ અને ગાઈડ"
          >
            <HelpCircleIcon size={17} />
          </button>

          {isAdmin && (
            <button
              type="button"
              className={`nav-btn nav-btn-icon ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => onNavigate('settings')}
              title="સેટિંગ્સ અને દરો (Admin)"
            >
              <SettingsIcon size={17} />
            </button>
          )}
        </nav>

        {user ? (
          <div className="header-auth-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className={`header-auth-pill signed-in ${syncVisualClass}`}
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              title={`${user.email || 'Google Account'} (${isAdmin ? 'Admin' : 'User'})${hasPendingWrites ? ' · સ્થાનિક ફેરફાર સિંક થવાના બાકી છે' : ''}`}
            >
              <span className={`sync-dot ${syncVisualClass}`} aria-hidden="true" />
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  className="header-auth-avatar"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="header-auth-initial">{userInitial}</span>
              )}
              <span className="header-auth-label">
                {syncStatus === 'syncing'
                  ? 'સિંક...'
                  : syncStatus === 'offline'
                  ? hasPendingWrites
                    ? 'ઓફલાઇન (સિંક બાકી)'
                    : 'ઓફલાઇન'
                  : syncStatus === 'error'
                  ? 'સિંક ભૂલ'
                  : hasPendingWrites
                  ? 'સિંક બાકી...'
                  : isAdmin
                  ? 'Admin ✓'
                  : 'સિંક ✓'}
              </span>
            </button>

            {menuOpen && (
              <div className="header-user-menu" role="menu">
                <div className="header-user-menu-head">
                  <div className="header-user-menu-name">
                    <strong>{user.displayName || 'Google યુઝર'}</strong>
                    <span className={`role-badge ${isAdmin ? 'admin' : 'user'}`}>
                      {isAdmin ? 'Admin' : 'User'}
                    </span>
                  </div>
                  <div className="header-user-menu-email">{user.email}</div>
                </div>

                {onSyncNow && (
                  <button
                    type="button"
                    className="header-user-menu-item"
                    disabled={syncStatus === 'syncing'}
                    onClick={() => {
                      setMenuOpen(false);
                      onSyncNow();
                    }}
                  >
                    <CloudIcon size={15} />
                    <span>
                      {syncStatus === 'syncing' ? 'સિંક ચાલુ...' : 'હમણાં સિંક કરો'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  className="header-user-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate('help');
                  }}
                >
                  <HelpCircleIcon size={15} />
                  <span>એપ મદદ અને ગાઈડ</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    className="header-user-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('settings');
                    }}
                  >
                    <SettingsIcon size={15} />
                    <span>સેટિંગ્સ અને રોલ મેનેજમેન્ટ</span>
                  </button>
                )}

                {canInstallPwa && onInstallPwa && (
                  <button
                    type="button"
                    className="header-user-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onInstallPwa();
                    }}
                  >
                    <SmartphoneIcon size={15} />
                    <span>ફોનમાં એપ ઇન્સ્ટોલ કરો</span>
                  </button>
                )}

                {onSignOut && (
                  <button
                    type="button"
                    className="header-user-menu-item danger"
                    disabled={authBusy}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                  >
                    <span>લોગઆઉટ</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          onSignIn && (
            <button
              type="button"
              className="header-auth-pill"
              disabled={authBusy}
              onClick={onSignIn}
              title="ક્લાઉડ બેકઅપ માટે Google થી લોગિન કરો"
            >
              <GoogleIcon size={14} />
              <span>{authBusy ? 'લોગિન...' : 'લોગિન'}</span>
            </button>
          )
        )}
      </div>
    </header>
  );
}
