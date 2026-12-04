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
      {/* Rich Craft Studio Hero Header */}
      <section className="studio-hero">
        <div className="studio-hero-content">
          <span className="hero-eyebrow">{shopName}</span>
          <h2 className="page-title">નવું કોટેશન અને ગણતરી</h2>
          <p className="hero-creator">Created by Prem Prajapati (નરેશભાઈ)</p>
        </div>

        <div className="studio-hero-actions">
          <button
            type="button"
            className="btn studio-hero-btn"
            onClick={() => onNavigate('quotes')}
          >
            <QuotesIcon size={16} />
            <span>સેવ કરેલા કોટેશન ({totalQuotesCount})</span>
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
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigate('quotes');
            }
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

      {/* Pillar 1: Fast Shop Material Calculators */}
      <section className="home-section">
        <div className="section-heading">
          <h3>૧. દુકાન માટે મટિરિયલ લિસ્ટ</h3>
          <span>સોફા / બેડ બનાવવા માટે કાપડ, ફોમ અને મટિરિયલ ઝડપથી દુકાને મોકલો</span>
        </div>

        <div className="services-grid streamlined">
          {materialTools.map((tool) => (
            <div
              key={tool.id}
              className="service-card primary-tool"
              onClick={() => onSelectService(tool.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectService(tool.id);
                }
              }}
            >
              <div className="primary-tool-left">
                <div className="service-icon">
                  <ServiceIcon id={tool.id} size={20} />
                </div>
                <div className="primary-tool-text">
                  <h3>{tool.label}</h3>
                  <p>{tool.desc}</p>
                </div>
              </div>
              <div className="primary-tool-right">
                <span className="service-sub-pill">{tool.sub}</span>
                <span className="service-cta">મટિરિયલ ગણો</span>
                <span className="service-arrow">
                  <ArrowRightIcon size={16} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pillar 2: Fast Customer Estimate & Quotations */}
      <section className="home-section">
        <div className="section-heading">
          <h3>૨. ગ્રાહક માટે ઝડપી અંદાજ</h3>
          <span>ઓછા સમયમાં ગ્રાહકને સોફા, બેડ, ગાદલા કે પડદાનો અંદાજિત ખર્ચ આપો</span>
        </div>

        <div className="services-grid streamlined">
          {quoteServices.map((s) => (
            <div
              key={s.id}
              className="service-card tile"
              onClick={() => onSelectService(s.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectService(s.id);
                }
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
                <span className="service-cta">અંદાજ બનાવો</span>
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
