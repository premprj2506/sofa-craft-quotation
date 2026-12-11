import { fmt, num } from '../../utils/formatters';
import { getStatusMeta } from '../../constants/orderStatus';
import { formatMattressWarrantyLabel } from '../../utils/settings';
import TotalsSummaryRows from '../common/TotalsSummaryRows';
import {
  buildSofaWhatsAppMessage,
  shareOnWhatsApp,
} from '../../utils/whatsappShare';
import {
  ArrowLeftIcon,
  CheckIcon,
  PrintIcon,
  ServiceIcon,
  WhatsAppIcon,
} from '../common/Icons';

export default function QuotationPreview({
  customerName,
  customerPhone,
  quotationDate,
  deliveryDate = '',
  fabricCode = '',
  service,
  serviceLabel,
  mattressCompany,
  mattressCompanyName,
  mattressThickness,
  mattressWarranty,
  mattressWarrantyLabel,
  breakdown,
  totals,
  commission,
  gst,
  discount,
  advance = 0,
  status = 'pending',
  isEditing,
  settings,
  onSave,
  onEdit,
  onPrint,
  showToast,
}) {
  const isMatt = service?.id === 'mattress';
  const resolvedLabel = serviceLabel || service?.label || '';
  const adv = Math.max(0, num(advance));
  const statusMeta = getStatusMeta(status);
  const resolvedWarLabel =
    mattressWarrantyLabel ||
    formatMattressWarrantyLabel(mattressWarranty, mattressCompany, settings);

  const handleWhatsApp = () => {
    const mockQuote = {
      customerName,
      customerPhone,
      date: quotationDate,
      ...(deliveryDate ? { deliveryDate } : {}),
      ...(fabricCode ? { fabricCode } : {}),
      serviceType: service?.id || 'multi',
      serviceLabel: resolvedLabel,
      mattressCompany,
      mattressCompanyName,
      mattressThickness,
      mattressWarranty,
      mattressWarrantyLabel: resolvedWarLabel,
      commission,
      gst,
      discount,
      advance: adv,
      status,
      breakdown,
      totals,
    };
    const msg = buildSofaWhatsAppMessage(mockQuote, settings);
    shareOnWhatsApp({ phone: customerPhone, message: msg, showToast });
  };

  return (
    <div>
      <div className="form-header no-print">
        <button
          type="button"
          className="back-btn"
          onClick={onEdit}
          title="ફરી સુધારો"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <div>
          <h2 className="form-title">કોટેશન પ્રિવ્યૂ</h2>
        </div>
      </div>

      <div className="print-container">
        <div className="form-card">
          <div className="quote-view-header">
            <div className="logo-text">{settings?.shopName || 'Sofa Nirman'}</div>
            <div className="sub">
              {settings?.shopTagline || 'સોફા અને પડદા કોટેશન સિસ્ટમ'}
            </div>
            {(settings?.shopPhone || settings?.shopAddress) && (
              <div className="sub" style={{ marginTop: '4px' }}>
                {[settings.shopPhone, settings.shopAddress].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>

          <div className="quote-meta-grid">
            <div className="meta-item">
              <div className="label">ગ્રાહક</div>
              <div className="value">{customerName || '—'}</div>
            </div>
            <div className="meta-item">
              <div className="label">ફોન નંબર</div>
              <div className="value">{customerPhone || '—'}</div>
            </div>
            <div className="meta-item">
              <div className="label">તારીખ</div>
              <div className="value">{quotationDate}</div>
            </div>
            {deliveryDate && (
              <div className="meta-item">
                <div className="label">ડિલિવરી તારીખ</div>
                <div className="value">{deliveryDate}</div>
              </div>
            )}
            {fabricCode && (
              <div className="meta-item">
                <div className="label">કાપડ / કલર કોડ</div>
                <div className="value">{fabricCode}</div>
              </div>
            )}
            <div className="meta-item">
              <div className="label">સેવા</div>
              <div className="value" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {service && <ServiceIcon id={service.id} size={16} />}
                <span>{resolvedLabel}</span>
              </div>
            </div>
            <div className="meta-item">
              <div className="label">સ્ટેટસ</div>
              <div className="value">
                <span className={`status-pill status-${statusMeta.id}`}>
                  {statusMeta.label}
                </span>
              </div>
            </div>
            {isMatt && (
              <>
                {mattressCompanyName && (
                  <div className="meta-item">
                    <div className="label">ગાદલાની કંપની</div>
                    <div className="value">{mattressCompanyName}</div>
                  </div>
                )}
                <div className="meta-item">
                  <div className="label">ગાદલાની જાડાઈ</div>
                  <div className="value">
                    {mattressThickness === '4inch' ? '4 ઇંચ' : '6 ઇંચ'}
                  </div>
                </div>
                <div className="meta-item">
                  <div className="label">વોરંટી</div>
                  <div className="value">{resolvedWarLabel}</div>
                </div>
              </>
            )}
          </div>

          <div className="form-section-title">વિગતવાર ખર્ચ</div>
          <table className="breakdown-table">
            <thead>
              <tr>
                <th>વિગત</th>
                <th>માપ / વિગત</th>
                <th>રકમ</th>
              </tr>
            </thead>
            <tbody>
              {breakdown && breakdown.length > 0 ? (
                breakdown.map((item, idx) =>
                  item.header ? (
                    <tr key={idx} className="breakdown-group-row">
                      <td colSpan="3">{item.label}</td>
                    </tr>
                  ) : (
                    <tr
                      key={idx}
                      style={item.info ? { background: 'var(--surface2)' } : undefined}
                    >
                      <td style={item.info ? { color: 'var(--text3)' } : undefined}>
                        {item.label}
                      </td>
                      <td style={{ color: 'var(--text2)', fontSize: '12px' }}>
                        {item.value}
                      </td>
                      <td>{item.amount != null ? '₹ ' + fmt(item.amount) : ''}</td>
                    </tr>
                  )
                )
              ) : (
                <tr>
                  <td
                    colSpan="3"
                    style={{ textAlign: 'center', color: 'var(--text3)', padding: '16px' }}
                  >
                    કોઈ વિગત દાખલ નથી
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="form-section-title" style={{ marginTop: '20px' }}>
            કુલ હિસાબ
          </div>
          <TotalsSummaryRows
            sub={totals.sub}
            commissionPct={commission}
            commissionAmt={totals.commission}
            discountAmt={totals.disc}
            gstPct={gst}
            gstAmt={totals.gstAmt}
            grand={totals.grand}
            advance={adv}
          />

          {settings?.quoteNote && (
            <div className="quote-footer-note">{settings.quoteNote}</div>
          )}
        </div>
      </div>

      <div className="actions no-print">
        <button type="button" className="btn btn-primary" onClick={onSave}>
          <CheckIcon size={17} />
          <span>{isEditing ? 'કોટેશન અપડેટ કરો' : 'કોટેશન સેવ કરો'}</span>
        </button>
        <button type="button" className="btn btn-whatsapp" onClick={handleWhatsApp}>
          <WhatsAppIcon size={17} />
          <span>WhatsApp મોકલો</span>
        </button>
        <button type="button" className="btn btn-secondary" onClick={onPrint}>
          <PrintIcon size={17} />
          <span>પ્રિન્ટ</span>
        </button>
        <button type="button" className="btn btn-secondary" onClick={onEdit}>
          <ArrowLeftIcon size={17} />
          <span>ફરી સુધારો</span>
        </button>
      </div>
    </div>
  );
}
