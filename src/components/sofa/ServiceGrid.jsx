import { useMemo } from 'react';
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
  QuotesIcon,
  SparklesIcon,
  GoogleIcon,
} from '../common/Icons';

export default function ServiceGrid({
  onSelectService,
  onNavigate,
  totalQuotesCount = 0,
  shopName = 'Sofa Nirman',
  quotations = [],
  curtainQuotations = [],
  onViewQuote,
  onViewCurtainQuote,
  user = null,
  authBusy = false,
  onSignIn,
}) {
  const materialTools = SERVICES.filter((s) => s.isMaterial || s.isBedMaterial);
  const quoteServices = SERVICES.filter((s) => !s.isMaterial && !s.isBedMaterial);

  const allSummaries = useMemo(
    () => normalizeQuotationSummaries(quotations, curtainQuotations),
    [quotations, curtainQuotations]
  );
  const receivables = useMemo(
    () => computeReceivablesSummary(allSummaries),
    [allSummaries]
  );
  const recentQuotes = useMemo(() => allSummaries.slice(0, 3), [allSummaries]);

  const handleOpenRecent = (item) => {
    if (item._kind === 'curtain') {
      if (onViewCurtainQuote) onViewCurtainQuote(item);
    } else if (onViewQuote) {
      onViewQuote(item);
    }
  };

  return (
    <div className="home-container">
      {/* Compact Craft Studio Hero */}
      <section className="studio-hero compact-hero">
        <div className="studio-hero-content">
          <span className="hero-eyebrow">{shopName}</span>
          <h2 className="page-title">નવું કોટેશન અને ગણતરી</h2>
          <p className="hero-creator">ઝડપી એસ્ટિમેટ અને મટિરિયલ લિસ્ટ · Developed by Prem Prajapati | Son of Nareshbhai</p>
        </div>

        <div className="studio-hero-actions">
          <button
            type="button"
            className="btn studio-hero-btn"
            onClick={() => onNavigate('ai')}
          >
            <SparklesIcon size={16} />
            <span>AI સહાયક</span>
          </button>
          <button
            type="button"
            className="btn studio-hero-btn"
            onClick={() => onNavigate('quotes')}
          >
            <QuotesIcon size={16} />
            <span>કોટેશન ({totalQuotesCount})</span>
          </button>
        </div>
      </section>

      {/* Optional 1-Line Cloud Sync Prompt when signed out */}
      {!user && onSignIn && (
        <div className="cloud-sync-strip no-print">
          <span className="cloud-sync-strip-text">
            <GoogleIcon size={15} />
            <span>બધા કોટેશન કાયમ સુરક્ષિત રાખવા Google થી લોગિન કરો</span>
          </span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '5px 12px', minHeight: '32px', fontSize: '12px' }}
            disabled={authBusy}
            onClick={onSignIn}
          >
            {authBusy ? 'લોગિન...' : 'Google લોગિન'}
          </button>
        </div>
      )}

      {/* Compact 1-Line Business Summary Strip */}
      {allSummaries.length > 0 && (
        <button
          type="button"
          className="dash-summary-strip"
          onClick={() => onNavigate('quotes')}
          title="બધા કોટેશન અને બાકી હિસાબ જુઓ"
        >
          <span className="dss-item">
            <span className="dss-lbl">બિલ ({allSummaries.length}):</span>
            <strong>₹{fmt(receivables.total)}</strong>
          </span>
          <span className="dss-dot" aria-hidden="true">·</span>
          <span className="dss-item paid">
            <span className="dss-lbl">બાનું:</span>
            <strong>₹{fmt(receivables.advance)}</strong>
          </span>
          <span className="dss-dot" aria-hidden="true">·</span>
          <span className={`dss-item ${receivables.balance > 0 ? 'due' : 'settled'}`}>
            <span className="dss-lbl">બાકી:</span>
            <strong>₹{fmt(receivables.balance)}</strong>
          </span>
          <span className="dss-arrow">જુઓ →</span>
        </button>
      )}

      {/* Pillar 1: Fast Shop Material Calculators */}
      <section className="home-section">
        <div className="section-heading">
          <h3>૧. દુકાન માટે મટિરિયલ લિસ્ટ</h3>
          <span>ઝડપી ગણતરી કરીને મોકલો</span>
        </div>

        <div className="material-tools-grid">
          {materialTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className="service-card primary-tool compact-tool"
              onClick={() => onSelectService(tool.id)}
            >
              <div className="primary-tool-left">
                <div className="service-icon">
                  <ServiceIcon id={tool.id} size={20} />
                </div>
                <div className="primary-tool-text">
                  <h3>{tool.label}</h3>
                  <p>{tool.sub}</p>
                </div>
              </div>
              <span className="service-arrow">
                <ArrowRightIcon size={16} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Pillar 2: Fast Customer Estimate & Quotations */}
      <section className="home-section">
        <div className="section-heading">
          <h3>૨. ગ્રાહક માટે ઝડપી અંદાજ</h3>
          <span>અંદાજિત ખર્ચ અને બિલ બનાવો</span>
        </div>

        <div className="services-grid streamlined">
          {quoteServices.map((s) => (
            <button
              key={s.id}
              type="button"
              className="service-card tile compact-tile"
              onClick={() => onSelectService(s.id)}
            >
              <div className="featured-top">
                <div className="service-icon">
                  <ServiceIcon id={s.id} size={20} />
                </div>
                <span className="service-sub-pill">{s.sub}</span>
              </div>
              <h3>{s.label}</h3>
              <p>{s.desc}</p>
            </button>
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
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenRecent(q);
                    }
                  }}
                >
                  <div className="dash-recent-main">
                    <div className="dash-recent-title">
                      <strong>{q._name}</strong>
                      <span className={`status-pill status-${statusMeta.id}`}>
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
