import BrandLogoMark from './BrandLogoMark';
import Toast from './Toast';
import {
  CheckIcon,
  CloudIcon,
  GoogleIcon,
  RulerIcon,
  SofaIcon,
} from './Icons';

function renderBrandTitle(shopName) {
  const trimmed = String(shopName || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'sofa nirman' || trimmed.toLowerCase() === 'sofa craft') {
    return (
      <>
        Sofa <span className="auth-brand-accent">Nirman</span>
      </>
    );
  }
  return trimmed;
}

const LOGIN_HIGHLIGHTS = [
  {
    id: 'quotes',
    icon: SofaIcon,
    title: 'સોફા, બેડ અને પડદા કોટેશન',
    desc: 'ઝડપી અંદાજ, PDF અને WhatsApp શેર',
  },
  {
    id: 'material',
    icon: RulerIcon,
    title: 'મટિરિયલ અને કારીગર હિસાબ',
    desc: 'કાપડ, ફોમ અને લેબરની ચોક્કસ ગણતરી',
  },
  {
    id: 'cloud',
    icon: CloudIcon,
    title: 'ક્લાઉડ સિંક અને ઑફલાઇન સપોર્ટ',
    desc: 'દરેક ડિવાઇસમાં સુરક્ષિત અને તાજો ડેટા',
  },
];

export default function LoginPage({
  shopName = 'Sofa Nirman',
  authBusy = false,
  isFirebaseReady = true,
  onSignIn,
  toastMessage = '',
}) {
  return (
    <div className="auth-gate-wrap">
      <div className="auth-gate-shell">
        <section className="auth-brand-pane" aria-label="એપ્લિકેશન પરિચય">
          <div className="auth-brand-head">
            <div className="auth-gate-logo">
              <BrandLogoMark size={54} />
            </div>
            <div className="auth-brand-heading">
              <span className="auth-brand-kicker">SOFA · BED · MATTRESS · CURTAIN</span>
              <h1 className="auth-brand-title">{renderBrandTitle(shopName)}</h1>
            </div>
          </div>

          <p className="auth-brand-tagline">
            તમારા વર્કશોપ માટે સ્માર્ટ કોટેશન, મટિરિયલ ગણતરી અને ક્લાયન્ટ મેનેજમેન્ટ સિસ્ટમ.
          </p>

          <ul className="auth-feature-list">
            {LOGIN_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id} className="auth-feature-item">
                  <span className="auth-feature-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div className="auth-feature-copy">
                    <strong>{item.title}</strong>
                    <span>{item.desc}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <main className="auth-login-pane">
          <div className="auth-login-inner">
            <div className="auth-access-pill">
              <span className="auth-access-dot" aria-hidden="true" />
              <span>સુરક્ષિત Google એક્સેસ</span>
            </div>

            <h2 className="auth-login-title">એકાઉન્ટમાં લોગિન કરો</h2>
            <p className="auth-gate-sub">
              કોટેશન બનાવવા, PDF મોકલવા અને ક્લાઉડ પર સાચવવા માટે તમારા Google એકાઉન્ટથી આગળ વધો.
            </p>

            {!isFirebaseReady && (
              <div className="auth-config-alert" role="alert">
                Firebase લોગિન કોન્ફિગરેશન મળ્યું નથી. હોસ્ટિંગ (Netlify) ના Environment
                Variables માં <code>VITE_FIREBASE_*</code> વેરિએબલ્સ ઉમેરી ફરી Deploy કરો.
              </div>
            )}

            <button
              type="button"
              className={`auth-google-btn ${authBusy ? 'is-busy' : ''}`}
              disabled={authBusy || !isFirebaseReady}
              onClick={onSignIn}
            >
              <span className="auth-google-badge" aria-hidden="true">
                {authBusy ? (
                  <span className="auth-btn-spinner" />
                ) : (
                  <GoogleIcon size={18} />
                )}
              </span>
              <span className="auth-google-label">
                {authBusy ? 'લોગિન થઈ રહ્યું છે...' : 'Google થી લોગિન કરો'}
              </span>
            </button>

            <div className="auth-trust-list" aria-label="સુરક્ષા સુવિધાઓ">
              <div className="auth-trust-item">
                <CheckIcon size={15} className="auth-trust-check" />
                <span>રોલ આધારિત સુરક્ષા (Admin અને Staff એક્સેસ)</span>
              </div>
              <div className="auth-trust-item">
                <CheckIcon size={15} className="auth-trust-check" />
                <span>ઇન્ટરનેટ વગર પણ કામ કરે અને ઓનલાઇન થતાં આપમેળે સિંક થાય</span>
              </div>
            </div>

            <p className="auth-gate-note">
              તમારા બધા કોટેશન તમારા Google એકાઉન્ટમાં ખાનગી અને સુરક્ષિત રહે છે.
            </p>
          </div>
        </main>
      </div>

      <Toast message={toastMessage} />
    </div>
  );
}
