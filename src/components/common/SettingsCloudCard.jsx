import { CloudIcon, GoogleIcon } from './Icons';

export default function SettingsCloudCard({
  user,
  cloudSync,
  authBusy,
  totalQuotesCount = 0,
  onSyncNow,
  onSignOut,
  onSignIn,
}) {
  const syncStatus = cloudSync?.status || 'synced';
  const hasPendingWrites = Boolean(cloudSync?.hasPendingWrites);
  const syncVisualClass =
    syncStatus === 'offline'
      ? 'offline'
      : hasPendingWrites && syncStatus !== 'error' && syncStatus !== 'syncing'
      ? 'pending'
      : syncStatus;

  return (
    <div className="form-card settings-card-modern">
      <div className="settings-card-header">
        <div>
          <div
            className="form-section-title"
            style={{
              marginBottom: 0,
              borderBottom: 'none',
              paddingBottom: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <CloudIcon size={16} />
            <span>ક્લાઉડ સિંક અને બેકઅપ (Google)</span>
          </div>
          <p className="settings-card-sub">
            તમારા બધા કોટેશન અને દરો કાયમ માટે ક્લાઉડમાં સુરક્ષિત રહેશે (ઓફલાઇન સપોર્ટ સાથે)
          </p>
        </div>
        {user && (
          <span className={`cloud-sync-pill ${syncVisualClass}`}>
            <span className={`sync-dot ${syncVisualClass}`} aria-hidden="true" />
            <span>
              {syncStatus === 'syncing'
                ? 'સિંક ચાલુ...'
                : syncStatus === 'offline'
                ? hasPendingWrites
                  ? 'ઓફલાઇન (સિંક બાકી · સેવ સુરક્ષિત)'
                  : 'ઓફલાઇન (સેવ સુરક્ષિત)'
                : syncStatus === 'error'
                ? 'સિંક ભૂલ'
                : hasPendingWrites
                ? 'ક્લાઉડ અપલોડ બાકી...'
                : 'સિંક ચાલુ ✓'}
            </span>
          </span>
        )}
      </div>

      {user ? (
        <div>
          <div className="cloud-user-row">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt=""
                className="cloud-user-avatar"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="cloud-user-initial">
                {String(user.displayName || user.email || 'U')
                  .trim()
                  .charAt(0)
                  .toUpperCase()}
              </span>
            )}
            <div className="cloud-user-meta">
              <strong>{user.displayName || 'Google એકાઉન્ટ'}</strong>
              <span>
                {user.email} · કુલ {totalQuotesCount} કોટેશન સિંક
              </span>
            </div>
          </div>
          <div className="cloud-sync-actions">
            {onSyncNow && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '7px 14px', fontSize: '12.5px' }}
                disabled={cloudSync?.status === 'syncing'}
                onClick={onSyncNow}
              >
                <CloudIcon size={15} />
                <span>
                  {cloudSync?.status === 'syncing' ? 'સિંક ચાલુ...' : 'હમણાં સિંક કરો'}
                </span>
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                className="btn btn-danger"
                style={{ padding: '7px 14px', fontSize: '12.5px' }}
                disabled={authBusy}
                onClick={onSignOut}
              >
                <span>લોગઆઉટ</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '12.5px', color: 'var(--text2)' }}>
            હજી લોગિન નથી — હાલ ડેટા ફક્ત આ બ્રાઉઝરમાં સેવ છે.
          </span>
          {onSignIn && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '8px 14px', fontSize: '13px' }}
              disabled={authBusy}
              onClick={onSignIn}
            >
              <GoogleIcon size={15} />
              <span>{authBusy ? 'લોગિન ચાલુ...' : 'Google થી લોગિન કરો'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
