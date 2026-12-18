import { useState } from 'react';
import { calcQuotationProfit } from '../../utils/calculations';
import { fmt, num } from '../../utils/formatters';

/**
 * Private Karigar / shop-only profit & actual cost verification card.
 * Always wrapped with `no-print` outside print/PDF containers so it never leaks to customers.
 */
export default function QuotationProfitCard({
  subtotal = 0,
  discount = 0,
  actualCost = null,
  costNote = '',
  onSaveCost,
}) {
  const hasSavedCost =
    actualCost !== null &&
    actualCost !== undefined &&
    actualCost !== '' &&
    Number.isFinite(Number(actualCost)) &&
    Number(actualCost) >= 0;

  const [draftCost, setDraftCost] = useState(() =>
    hasSavedCost ? String(actualCost) : ''
  );
  const [draftNote, setDraftNote] = useState(() => String(costNote || ''));

  const previewCost =
    draftCost.trim() === '' ? null : Math.max(0, num(draftCost));
  const summary = calcQuotationProfit({
    subtotal,
    discount,
    actualCost: previewCost,
  });

  const handleSave = () => {
    if (!onSaveCost) return;
    const cleanCost =
      draftCost.trim() === '' ? null : Math.max(0, num(draftCost));
    const cleanNote = String(draftNote || '').trim().slice(0, 300);
    onSaveCost({
      actualCost: cleanCost,
      costNote: cleanNote || null,
    });
  };

  const handleClear = () => {
    setDraftCost('');
    setDraftNote('');
    onSaveCost?.({
      actualCost: null,
      costNote: null,
    });
  };

  const isLoss = summary.hasCost && summary.profit < 0;

  return (
    <div className="form-card profit-card no-print">
      <div className="profit-card-head">
        <div>
          <div
            className="form-section-title"
            style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}
          >
            નફો અને પડતર ખર્ચ હિસાબ (ફક્ત તમારા માટે)
          </div>
          <span className="profit-card-sub">
            ગ્રાહકના PDF કે WhatsApp બિલમાં આ હિસાબ ક્યારેય નહીં દેખાય
          </span>
        </div>
        {summary.hasCost && (
          <span className={`profit-margin-badge ${isLoss ? 'loss' : 'gain'}`}>
            {isLoss ? 'નુકસાન' : 'નફો'} {summary.marginPct}%
          </span>
        )}
      </div>

      <div className="profit-kpi-grid">
        <div className="profit-kpi-box">
          <span>ચોખ્ખી આવક</span>
          <strong>₹ {fmt(summary.netRevenue)}</strong>
        </div>
        <div className="profit-kpi-box">
          <span>પડતર ખર્ચ</span>
          <strong>
            {summary.hasCost ? `₹ ${fmt(summary.actualCost)}` : 'દાખલ બાકી'}
          </strong>
        </div>
        <div
          className={`profit-kpi-box result ${
            !summary.hasCost ? 'idle' : isLoss ? 'loss' : 'gain'
          }`}
        >
          <span>{isLoss ? 'ચોખ્ખું નુકસાન' : 'ચોખ્ખો નફો'}</span>
          <strong>
            {summary.hasCost
              ? `${summary.profit >= 0 ? '+' : '-'}₹ ${fmt(Math.abs(summary.profit))}`
              : '—'}
          </strong>
        </div>
      </div>

      {onSaveCost && (
        <div className="profit-form-grid">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="quote-actual-cost-input">
              વાસ્તવિક કુલ ખર્ચ (₹ · માલ + મજૂરી + અન્ય)
            </label>
            <input
              id="quote-actual-cost-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="દા.ત. 12500"
              value={draftCost}
              onChange={(e) => setDraftCost(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="quote-cost-note-input">
              ખર્ચની નોંધ (વૈકલ્પિક)
            </label>
            <input
              id="quote-cost-note-input"
              type="text"
              maxLength={300}
              placeholder="દા.ત. કાપડ + ફોમ + મજૂરી + ભાડું"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
            />
          </div>
          <div className="profit-form-actions">
            <button type="button" className="btn btn-primary profit-save-btn" onClick={handleSave}>
              ખર્ચ અને નફો સેવ કરો
            </button>
            {(hasSavedCost || draftCost.trim() !== '' || draftNote.trim() !== '') && (
              <button
                type="button"
                className="btn btn-outline profit-clear-btn"
                onClick={handleClear}
              >
                સાફ કરો
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
