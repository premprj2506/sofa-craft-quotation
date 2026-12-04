import {
  HomeIcon,
  RulerIcon,
  CurtainIcon,
  QuotesIcon,
  SettingsIcon,
} from './Icons';

export default function Header({
  activeTab,
  onNavigate,
  totalQuotesCount = 0,
  shopName = 'સોફા એસ્ટિમેટ',
}) {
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
            <svg width="24" height="24" viewBox="0 0 64 64" aria-hidden="true">
              <rect x="14" y="14" width="36" height="17" rx="6" fill="#a7f3d0" />
              <rect x="13" y="33" width="38" height="12" rx="4" fill="#ffffff" />
              <rect x="8" y="25" width="9" height="20" rx="4.5" fill="#ffffff" />
              <rect x="47" y="25" width="9" height="20" rx="4.5" fill="#ffffff" />
              <rect x="14" y="46" width="5.5" height="5.5" rx="2" fill="#d1fae5" />
              <rect x="44.5" y="46" width="5.5" height="5.5" rx="2" fill="#d1fae5" />
            </svg>
          </div>
          <div className="header-title-box">
            <h1>{shopName}</h1>
            <span className="header-subtitle">Sofa & Curtain Craft</span>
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
            className={`nav-btn nav-btn-icon ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => onNavigate('settings')}
            title="સેટિંગ્સ અને દરો"
          >
            <SettingsIcon size={17} />
          </button>
        </nav>
      </div>
    </header>
  );
}
