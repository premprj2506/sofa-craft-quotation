import { SERVICES } from '../../constants/services';
import { getStatusMeta } from '../../constants/orderStatus';
import {
  normalizeQuotationSummaries,
  computeReceivablesSummary,
} from '../../utils/calculations';
import { fmt, fmtCurtain } from '../../utils/formatters';
import {
  ServiceIcon,
  ArrowRightIcon,
  RulerIcon,
  CurtainIcon,
  QuotesIcon,
} from '../common/Icons';

export default function ServiceGrid({
  onSelectService,
  onNavigate,
  totalQuotesCount = 0,
  shopName = 'Sofa Craft',
  quotations = [],
  curtainQuotations = [],
  onViewQuote,
  onViewCurtainQuote,
}) {
  const sofaServices = SERVICES.filter((s) => !s.isCurtains && !s.isMaterial);
  const specializedTools = SERVICES.filter((s) => s.isCurtains || s.isMaterial);

  const allSummaries = normalizeQuotationSummaries(quotations, curtainQuotations);
  const receivables = computeReceivablesSummary(allSummaries);
  const recentQuotes = allSummaries.slice(0, 3);

  const handleOpenRecent = (item) => {
    if (item._kind === 'curtain') {
      if (onViewCurtainQuote) onViewCurtainQuote(item);
    } else if (onViewQuote) {
      onViewQuote(item);
    }
  };

  return (
    <div className="home-container">
      {/* Compact Dashboard Header + Quick Actions */}
      <section className="hero-banner dash-hero">
        <div className="hero-content">
          <span className="hero-eyebrow">{shopName} · Studio</span>
          <h2 className="page-title">નવું ક્વોટેશન અને ડેશબોર્ડ</h2>
          <p className="hero-creator">Created by Prem Prajapati (નરેશભાઈ)</p>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onSelectService('material')}
          >
            <RulerIcon size={17} />
            <span>મટિરિયલ ગણતરી</span>
          </button>

          <button
            type="button"
            className="btn btn-outline dash-btn-curtain"
            onClick={() => onSelectService('curtains')}
          >
            <CurtainIcon size={17} />
            <span>+ પડદા</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('quotes')}
          >
            <QuotesIcon size={17} />
            <span>સેવ કરેલા ({totalQuotesCount})</span>
          </button>
        </div>
      </section>

      {/* Live Business Summary KPIs */}
      {allSummaries.length > 0 && (
        <section
          className="dash-kpi-grid"
          onClick={() => onNavigate('quotes')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onNavigate('quotes');
          }}
          title="બધા કોટેશન અને બાકી હિસાબ જુઓ"
        >
          <div className="dash-kpi-card">
            <span className="dash-kpi-label">કુલ બિલ ({allSummaries.length})</span>
            <strong className="dash-kpi-val">₹{fmt(receivables.total)}</strong>
          </div>
          <div className="dash-kpi-card paid">
            <span className="dash-kpi-label">મળેલ એડવાન્સ</span>
            <strong className="dash-kpi-val">₹{fmt(receivables.advance)}</strong>
          </div>
          <div
            className={`dash-kpi-card ${
              receivables.balance > 0 ? 'due' : 'settled'
            }`}
          >
            <span className="dash-kpi-label">કુલ બાકી ઉઘરાણી</span>
            <strong className="dash-kpi-val">₹{fmt(receivables.balance)}</strong>
          </div>
        </section>
      )}

      {/* Category 1: Smart Calculators & Curtains */}
      <section className="home-section">
        <div className="section-heading">
          <h3>સ્માર્ટ કેલ્ક્યુલેટર અને પડદા</h3>
          <span>માપ પ્રમાણે ઝડપી ગણતરી</span>
        </div>

        <div className="featured-grid">
          {specializedTools.map((s) => (
            <div
              key={s.id}
              className={`service-card featured ${
                s.isCurtains ? 'curtains' : ''
              } ${s.isMaterial ? 'material' : ''}`}
              onClick={() => onSelectService(s.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectService(s.id);
              }}
            >
              <div className="featured-top">
                <div className="service-icon">
                  <ServiceIcon id={s.id} size={22} />
                </div>
                <span className="service-sub-pill">{s.sub}</span>
              </div>
              <h3>{s.label}</h3>
              <p>{s.desc}</p>
              <div className="service-footer">
                <span className="service-cta">ખોલો</span>
                <span className="service-arrow">
                  <ArrowRightIcon size={17} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Category 2: Compact Quick Service Tiles */}
      <section className="home-section">
        <div className="section-heading">
          <h3>સોફા, બેડ અને ગાદલા કોટેશન</h3>
          <span>ગ્રાહક માટે બિલ / PDF બનાવો</span>
        </div>

        <div className="services-grid compact-tiles">
          {sofaServices.map((s) => (
            <div
              key={s.id}
              className={`service-card tile ${s.isMattress ? 'mattress' : ''}`}
              onClick={() => onSelectService(s.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectService(s.id);
              }}
            >
              <div className="featured-top">
                <div className="service-icon">
                  <ServiceIcon id={s.id} size={20} />
                </div>
                <span className="service-sub-pill">{s.sub}</span>
              </div>
              <h3>{s.label}</h3>
              <p>{s.desc}</p>
              <div className="service-footer">
                <span className="service-cta">બિલ બનાવો</span>
                <span className="service-arrow">
                  <ArrowRightIcon size={16} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Quotations Quick Access */}
      {recentQuotes.length > 0 && (
        <section className="home-section">
          <div className="section-heading">
            <h3>તાજેતરના કોટેશન</h3>
            <button
              type="button"
              className="dash-link-btn"
              onClick={() => onNavigate('quotes')}
            >
              બધા જુઓ ({allSummaries.length}) →
            </button>
          </div>

          <div className="dash-recent-list">
            {recentQuotes.map((q) => {
              const statusMeta = getStatusMeta(q._status);
              const amtStr =
                q._kind === 'curtain' ? fmtCurtain(q._amount) : fmt(q._amount);
              return (
                <div
                  key={`${q._kind}-${q.id}`}
                  className="dash-recent-item"
                  onClick={() => handleOpenRecent(q)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleOpenRecent(q);
                  }}
                >
                  <div className="dash-recent-main">
                    <div className="dash-recent-title">
                      <strong>{q._name}</strong>
                      <span className={`status-pill ${statusMeta.cls}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                    <div className="dash-recent-sub">
                      {q._service}
                      {q._date ? ` · ${q._date}` : ''}
                    </div>
                  </div>
                  <div className="dash-recent-right">
                    <strong className="dash-recent-amt">₹{amtStr}</strong>
                    {q._balance > 0 && (
                      <span className="dash-recent-due">
                        બાકી: ₹{fmt(q._balance)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
