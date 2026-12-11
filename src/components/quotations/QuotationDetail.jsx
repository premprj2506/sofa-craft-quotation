import { useState } from 'react';
import { fmt, num } from '../../utils/formatters';
import { ORDER_STATUSES, getStatusMeta } from '../../constants/orderStatus';
import { formatMattressWarrantyLabel } from '../../utils/settings';
import { exportSofaPDF, shareSofaPDF, exportKarigarPDF, exportBedMaterialPDF } from '../../utils/pdfExport';
import { calculateAllMaterials } from '../../utils/sofaMaterialCalculator';
import TotalsSummaryRows from '../common/TotalsSummaryRows';
import ConfirmModal from '../common/ConfirmModal';
import {
  buildBedMaterialWhatsAppMessage,
  buildKarigarWhatsAppMessage,
  buildSofaWhatsAppMessage,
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
} from '../common/Icons';

function exportQuoteKarigarSnapshot(snap, quote, settings, mode, showToast) {
  const custName = quote.customerName !== 'Unknown' ? quote.customerName : '';
  if (snap.kind === 'sofa') {
    const res = calculateAllMaterials(snap.sections || [], snap.handleCount || 0, {
      tekoMode: snap.tekoMode,
      coverSubType: snap.coverSubType,
      coverSeatCase: snap.coverSeatCase,
      handleInches: snap.handleInches,
      seatDepthInches: snap.seatDepthInches,
      loungerCornerLenInches: snap.loungerCornerLenInches,
      loungerCornerWidthInches: snap.loungerCornerWidthInches,
      tekoHeightInches: snap.tekoHeightInches,
      foam1TekoWidthInches: snap.foam1TekoWidthInches,
      madarpatPano: snap.madarpatPano,
      madarpatHandleInches: snap.madarpatHandleInches,
    });
    const karigarParams = {
      purpose: snap.purpose,
      sections: snap.sections,
      handleCount: snap.handleCount,
      totalSofaFeet: res.totalSofaFeet,
      kapad: res.kapad,
      coverKapad: res.coverKapad,
      foam4: res.foam4,
      foam2: res.foam2,
      foam1: res.foam1,
      stanzo: res.stanzo,
      fevicol: res.fevicol,
      madarpat: res.madarpat,
      recron: res.recron,
      stapler: res.stapler,
      tekoModeLabel: snap.tekoModeLabel || '',
      customerName: custName,
      settings,
    };
    if (mode === 'pdf') {
      exportKarigarPDF(karigarParams, showToast);
    } else {
      const msg = buildKarigarWhatsAppMessage(karigarParams);
      shareOnWhatsApp({ phone: '', message: msg, showToast });
    }
    return;
  }

  if (snap.kind === 'bed' && snap.payload) {
    const bedPayload = {
      ...snap.payload,
      customerName: custName,
    };
    if (mode === 'pdf') {
      exportBedMaterialPDF(bedPayload, settings, showToast);
    } else {
      const msg = buildBedMaterialWhatsAppMessage(bedPayload, settings);
      shareOnWhatsApp({ phone: '', message: msg, showToast });
    }
  }
}

export default function QuotationDetail({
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
        <p>કોટેશન મળ્યું નથી.</p>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeftIcon size={17} />
          <span>બધા કોટેશન પર જાઓ</span>
        </button>
      </div>
    );
  }

  const t = quote.totals || {};
  const isMatt = quote.serviceType === 'mattress';
  const adv = Math.max(0, num(quote.advance));
  const statusMeta = getStatusMeta(quote.status);

  const handleDelete = () => {
    setConfirmDeleteOpen(true);
  };

  const handleDownloadPDF = () => {
    exportSofaPDF(quote, showToast, settings);
  };

  const handleSharePDF = () => {
    const message = buildSofaWhatsAppMessage(quote, settings);
    shareSofaPDF(quote, showToast, settings, message);
  };

  const handleWhatsApp = () => {
    const message = buildSofaWhatsAppMessage(quote, settings);
    shareOnWhatsApp({
      phone: quote.customerPhone,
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
        <h2 className="form-title">કોટેશન વિગત</h2>
      </div>

      <div className="print-container">
        <div className="form-card">
          <div className="quote-view-header">
            <div className="logo-text">{settings?.shopName || 'Sofa Nirman'}</div>
            <div className="sub">
              {settings?.shopTagline || 'સોફા અને પડદા કોટેશન સિસ્ટમ'} · #{quote.id}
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
              <div className="value">{quote.customerName || '—'}</div>
            </div>
            <div className="meta-item">
              <div className="label">ફોન નંબર</div>
              <div className="value">{quote.customerPhone || '—'}</div>
            </div>
            <div className="meta-item">
              <div className="label">તારીખ</div>
              <div className="value">{quote.date}</div>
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
              <div className="label">સેવા</div>
              <div className="value">
                {quote.serviceLabel || quote.serviceType}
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
                {quote.mattressCompanyName && (
                  <div className="meta-item">
                    <div className="label">ગાદલાની કંપની</div>
                    <div className="value">{quote.mattressCompanyName}</div>
                  </div>
                )}
                <div className="meta-item">
                  <div className="label">ગાદલાની જાડાઈ</div>
                  <div className="value">
                    {quote.mattressThickness === '4inch' ? '4 ઇંચ' : '6 ઇંચ'}
                  </div>
                </div>
                <div className="meta-item">
                  <div className="label">વોરંટી</div>
                  <div className="value">
                    {quote.mattressWarrantyLabel ||
                      formatMattressWarrantyLabel(
                        quote.mattressWarranty,
                        quote.mattressCompany,
                        settings
                      )}
                  </div>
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
              {quote.breakdown && quote.breakdown.length > 0 ? (
                quote.breakdown.map((item, idx) =>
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
                    style={{ textAlign: 'center', color: 'var(--text3)', padding: '12px' }}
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
            sub={t.sub}
            commissionPct={quote.commission || 0}
            commissionAmt={t.commission}
            discountAmt={t.disc || t.discount || 0}
            gstPct={quote.gst || 0}
            gstAmt={t.gstAmt}
            grand={t.grand}
            advance={adv}
          />

          {settings?.quoteNote && (
            <div className="quote-footer-note">{settings.quoteNote}</div>
          )}
        </div>
      </div>

      {Array.isArray(quote.karigarSnapshots) && quote.karigarSnapshots.length > 0 && (
        <div className="form-card no-print">
          <div className="form-section-title">કારીગર કટિંગ શીટ (બિલમાં જોડેલ માપ)</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {quote.karigarSnapshots.map((snap, idx) => (
              <div key={`ksnap-${idx}`} className="cart-item-pill" style={{ marginBottom: 0 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="cart-item-title">{snap.label || `કટિંગ શીટ ${idx + 1}`}</div>
                  <div className="cart-item-amt">
                    {snap.kind === 'sofa'
                      ? `${snap.totalSofaFeet || 0} ફૂટ · ${snap.sections?.length || 0} ભાગ`
                      : snap.payload?.roomName || 'બેડ / ટેકો માપ'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="btn btn-whatsapp"
                    style={{ padding: '6px 10px', minHeight: '32px', fontSize: '12px' }}
                    onClick={() => exportQuoteKarigarSnapshot(snap, quote, settings, 'wa', showToast)}
                  >
                    <WhatsAppIcon size={14} />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '6px 10px', minHeight: '32px', fontSize: '12px' }}
                    onClick={() => exportQuoteKarigarSnapshot(snap, quote, settings, 'pdf', showToast)}
                  >
                    <DownloadIcon size={14} />
                    <span>PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
              <label className="input-label" htmlFor="sofa-detail-advance">
                એડવાન્સ / બાનું (₹)
              </label>
              <div className="quick-advance-row">
                <input
                  id="sofa-detail-advance"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={draftAdvance}
                  onChange={(e) => setDraftAdvance(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary"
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
        <button type="button" className="btn btn-primary" onClick={handleDownloadPDF}>
          <DownloadIcon size={17} />
          <span>PDF ડાઉનલોડ</span>
        </button>
        <button type="button" className="btn btn-outline" onClick={handleSharePDF}>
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
        title="કોટેશન ડિલીટ કરવું છે?"
        message="આ કોટેશન કાયમ માટે દૂર થઈ જશે."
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
