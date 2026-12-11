import { Fragment, useState } from 'react';
import { fmtCurtain, num } from '../../utils/formatters';
import { ORDER_STATUSES, getStatusMeta } from '../../constants/orderStatus';
import { exportCurtainPDF, shareCurtainPDF } from '../../utils/pdfExport';
import TotalsSummaryRows from '../common/TotalsSummaryRows';
import ConfirmModal from '../common/ConfirmModal';
import {
  buildCurtainWhatsAppMessage,
  shareOnWhatsApp,
} from '../../utils/whatsappShare';
import {
  ArrowLeftIcon,
  DownloadIcon,
  PrintIcon,
  TrashIcon,
  WhatsAppIcon,
  EditIcon,
  CopyIcon,
  ShareIcon,
  ArrowVerticalIcon,
  ArrowHorizontalIcon,
} from '../common/Icons';

export default function CurtainDetail({
  quote,
  settings,
  onBack,
  onEdit,
  onDuplicate,
  onDelete,
  onUpdateQuoteMeta,
  showToast,
}) {
  const [draftAdvance, setDraftAdvance] = useState(() =>
    quote?.advance > 0 ? String(quote.advance) : ''
  );
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (!quote) {
    return (
      <div className="empty-state">
        <p>પડદા કોટેશન મળ્યું નથી.</p>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeftIcon size={17} />
          <span>પાછા જાઓ</span>
        </button>
      </div>
    );
  }

  const isMulti = Array.isArray(quote.windows) && quote.windows.length > 0;
  const adv = Math.max(0, num(quote.advance));
  const statusMeta = getStatusMeta(quote.status);

  const handleDelete = () => {
    setConfirmDeleteOpen(true);
  };

  const handleWhatsApp = () => {
    const message = buildCurtainWhatsAppMessage(quote, settings);
    shareOnWhatsApp({
      phone: quote.customer?.phone,
      message,
      showToast,
    });
  };

  return (
    <div>
      <div className="form-header no-print">
        <button type="button" className="back-btn" onClick={onBack} title="પાછા જાઓ">
          <ArrowLeftIcon size={18} />
        </button>
        <h2 className="form-title">પડદા કોટેશન વિગત</h2>
      </div>

      <div className="print-container">
        <div className="form-card">
          <div className="quote-view-header">
            <div className="logo-text">
              {settings?.shopName || 'Sofa Nirman'}
            </div>
            <div className="sub">
              {settings?.shopTagline || 'પડદા એસ્ટિમેટ'} · #{quote.id}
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
              <div className="value">{quote.customer?.name || '—'}</div>
            </div>
            <div className="meta-item">
              <div className="label">ફોન નંબર</div>
              <div className="value">{quote.customer?.phone || '—'}</div>
            </div>
            <div className="meta-item">
              <div className="label">તારીખ</div>
              <div className="value">{quote.customer?.date || '—'}</div>
            </div>
            {quote.deliveryDate && (
              <div className="meta-item">
                <div className="label">ડિલિવરી તારીખ</div>
                <div className="value">{quote.deliveryDate}</div>
              </div>
            )}
            {quote.fabricCode && (
              <div className="meta-item">
                <div className="label">કાપડ / કલર કોડ</div>
                <div className="value">{quote.fabricCode}</div>
              </div>
            )}
            <div className="meta-item">
              <div className="label">પડદાનો પ્રકાર</div>
              <div className="value">{quote.typeName}</div>
            </div>
            <div className="meta-item">
              <div className="label">સ્ટેટસ</div>
              <div className="value">
                <span className={`status-pill status-${statusMeta.id}`}>
                  {statusMeta.label}
                </span>
              </div>
            </div>
            {!isMulti && quote.measurements && (
              <>
                <div className="meta-item">
                  <div className="label" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <ArrowVerticalIcon size={12} /> ઊંચાઈ × <ArrowHorizontalIcon size={12} /> લંબાઈ / પહોળાઈ
                  </div>
                  <div className="value">
                    {quote.measurements.height || 0}" × {quote.measurements.width || 0}"
                  </div>
                </div>
                <div className="meta-item">
                  <div className="label">ચપટી</div>
                  <div className="value">{quote.measurements.fullness || '—'}</div>
                </div>
              </>
            )}
          </div>

          <div className="form-section-title">વિગતવાર ખર્ચ</div>
          <table className="breakdown-table">
            <thead>
              <tr>
                <th>વિગત</th>
                <th>માપ</th>
                <th>રકમ</th>
              </tr>
            </thead>
            <tbody>
              {isMulti ? (
                quote.windows.map((win, wIdx) => (
                  <Fragment key={win.id || wIdx}>
                    <tr className="breakdown-group-row">
                      <td colSpan="3">
                        {wIdx + 1}. {win.roomName || `બારી ${wIdx + 1}`} — {win.typeName} (
                        {win.measurements?.height || 0}" × {win.measurements?.width || 0}") ·{' '}
                        {fmtCurtain(win.subtotal)}
                      </td>
                    </tr>
                    {(win.items || []).map((item, iIdx) => (
                      <tr key={`row-${wIdx}-${iIdx}`}>
                        <td>{item.label}</td>
                        <td style={{ color: 'var(--text2)', fontSize: '12px' }}>—</td>
                        <td>{fmtCurtain(item.value)}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))
              ) : (
                (quote.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.label}</td>
                    <td style={{ color: 'var(--text2)', fontSize: '12px' }}>—</td>
                    <td>{fmtCurtain(item.value)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="form-section-title" style={{ marginTop: '20px' }}>
            કુલ રકમ
          </div>
          <TotalsSummaryRows
            sub={quote.subtotal}
            commissionPct={quote.adjustments?.commission}
            commissionAmt={quote.commissionAmt}
            discountAmt={quote.discount}
            gstPct={quote.adjustments?.gst}
            gstAmt={quote.gstAmt}
            grand={quote.grandTotal}
            advance={adv}
            showPctLabels={quote.adjustments?.commission != null || quote.adjustments?.gst != null}
            grandClassName="curtain"
            formatter={fmtCurtain}
          />

          {settings?.quoteNote && (
            <div className="quote-footer-note">{settings.quoteNote}</div>
          )}
        </div>
      </div>

      {onUpdateQuoteMeta && (
        <div className="form-card quick-status-card no-print">
          <div className="form-section-title">
            ઓર્ડર સ્ટેટસ અને બાનું અપડેટ
          </div>
          <div className="quick-status-grid">
            <div>
              <div className="input-label">સ્ટેટસ બદલો</div>
              <div className="status-pills-row">
                {ORDER_STATUSES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`status-choice-btn ${statusMeta.id === st.id ? `active status-${st.id}` : ''}`}
                    onClick={() => onUpdateQuoteMeta(quote.id, { status: st.id })}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="input-label" htmlFor="curtain-detail-advance">
                એડવાન્સ / બાનું (₹)
              </label>
              <div className="quick-advance-row">
                <input
                  id="curtain-detail-advance"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={draftAdvance}
                  onChange={(e) => setDraftAdvance(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-maroon"
                  style={{ padding: '9px 14px', fontSize: '13px', whiteSpace: 'nowrap' }}
                  onClick={() =>
                    onUpdateQuoteMeta(quote.id, {
                      advance: Math.max(0, num(draftAdvance)),
                    })
                  }
                >
                  બાનું સેવ કરો
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="actions no-print">
        <button
          type="button"
          className="btn btn-maroon"
          onClick={() => exportCurtainPDF(quote, showToast, settings)}
        >
          <DownloadIcon size={17} />
          <span>PDF ડાઉનલોડ</span>
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() =>
            shareCurtainPDF(
              quote,
              showToast,
              settings,
              buildCurtainWhatsAppMessage(quote, settings)
            )
          }
        >
          <ShareIcon size={17} />
          <span>PDF શેર</span>
        </button>
        <button type="button" className="btn btn-whatsapp" onClick={handleWhatsApp}>
          <WhatsAppIcon size={17} />
          <span>WhatsApp મોકલો</span>
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
          <PrintIcon size={17} />
          <span>પ્રિન્ટ</span>
        </button>
        {onEdit && (
          <button type="button" className="btn btn-secondary" onClick={() => onEdit(quote)}>
            <EditIcon size={17} />
            <span>સુધારો</span>
          </button>
        )}
        {onDuplicate && (
          <button type="button" className="btn btn-secondary" onClick={() => onDuplicate(quote)}>
            <CopyIcon size={17} />
            <span>નકલ</span>
          </button>
        )}
        <button type="button" className="btn btn-danger" onClick={handleDelete}>
          <TrashIcon size={17} />
          <span>ડિલીટ</span>
        </button>
        <button type="button" className="btn btn-outline" onClick={onBack}>
          <ArrowLeftIcon size={17} />
          <span>પાછા જાઓ</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="પડદા કોટેશન ડિલીટ કરવું છે?"
        message="આ પડદા કોટેશન કાયમ માટે દૂર થઈ જશે."
        confirmLabel="હા, ડિલીટ કરો"
        cancelLabel="રદ કરો"
        danger
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete(quote.id);
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
