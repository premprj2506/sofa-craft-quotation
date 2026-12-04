import { useMemo, useRef, useState } from 'react';
import { fmt, fmtCurtain } from '../../utils/formatters';
import {
  normalizeQuotationSummaries,
  computeReceivablesSummary,
} from '../../utils/calculations';
import { ORDER_STATUSES, getStatusMeta } from '../../constants/orderStatus';
import { exportCurtainPDF } from '../../utils/pdfExport';
import { exportBackupData, parseBackupFile } from '../../utils/storage';
import ConfirmModal from '../common/ConfirmModal';
import {
  SearchIcon,
  PlusIcon,
  QuotesIcon,
  CurtainIcon,
  DownloadIcon,
  TrashIcon,
  UploadIcon,
} from '../common/Icons';

export default function QuotationsList({
  quotations,
  curtainQuotations = [],
  settings,
  onViewQuote,
  onViewCurtainQuote,
  onDeleteCurtainQuote,
  onImportBackup,
  onNewQuote,
  showToast,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'sofa' | 'curtains'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'confirmed' | 'done'
  const [pendingDeleteCurtainId, setPendingDeleteCurtainId] = useState(null);
  const fileInputRef = useRef(null);

  const combined = useMemo(
    () => normalizeQuotationSummaries(quotations, curtainQuotations, filterType),
    [quotations, curtainQuotations, filterType]
  );

  const filtered = useMemo(
    () =>
      combined.filter((q) => {
        if (statusFilter !== 'all' && q._status !== statusFilter) return false;
        if (!searchQuery.trim()) return true;
        const term = searchQuery.toLowerCase();
        return (
          q._name.toLowerCase().includes(term) ||
          q._phone.toLowerCase().includes(term) ||
          q._service.toLowerCase().includes(term)
        );
      }),
    [combined, statusFilter, searchQuery]
  );

  const receivables = useMemo(
    () => computeReceivablesSummary(filtered),
    [filtered]
  );

  const handleDeleteCurtain = (e, id) => {
    e.stopPropagation();
    setPendingDeleteCurtainId(id);
  };

  const handleCurtainPDF = (e, item) => {
    e.stopPropagation();
    exportCurtainPDF(item, showToast, settings);
  };

  const handleExportBackup = () => {
    exportBackupData({
      sofaQuotations: quotations,
      curtainQuotations,
      settings,
    });
    if (showToast) showToast('બેકઅપ ફાઈલ ડાઉનલોડ થઈ!');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const backup = parseBackupFile(ev.target.result);
        onImportBackup(backup);
      } catch (err) {
        console.error(err);
        if (showToast) showToast('અમાન્ય બેકઅપ ફાઈલ!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <div className="list-header-row">
        <div>
          <h2 className="page-title">બધા કોટેશન</h2>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            કુલ {(quotations || []).length} સોફા અને {(curtainQuotations || []).length} પડદા કોટેશન સેવ છે
          </p>
        </div>
        <div className="list-top-actions no-print">
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '8px 13px', fontSize: '13px' }}
            onClick={handleExportBackup}
            title="બધો ડેટા JSON માં સેવ કરો"
          >
            <DownloadIcon size={16} />
            <span>બેકઅપ</span>
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '8px 13px', fontSize: '13px' }}
            onClick={() => fileInputRef.current?.click()}
            title="બેકઅપ ફાઈલ રિસ્ટોર કરો"
          >
            <UploadIcon size={16} />
            <span>રિસ્ટોર</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={onNewQuote}
          >
            <PlusIcon size={17} />
            <span>નવું કોટેશન</span>
          </button>
        </div>
      </div>

      {/* Category Tabs + Search */}
      <div className="quotes-toolbar no-print">
        <div className="tab-group" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`tab ${filterType === 'all' ? 'active' : ''}`}
            onClick={() => setFilterType('all')}
          >
            બધા ({(quotations || []).length + (curtainQuotations || []).length})
          </button>
          <button
            type="button"
            className={`tab ${filterType === 'sofa' ? 'active' : ''}`}
            onClick={() => setFilterType('sofa')}
          >
            સોફા ({(quotations || []).length})
          </button>
          <button
            type="button"
            className={`tab maroon ${filterType === 'curtains' ? 'active' : ''}`}
            onClick={() => setFilterType('curtains')}
          >
            પડદા ({(curtainQuotations || []).length})
          </button>
        </div>

        <div className="search-input-wrap">
          <SearchIcon size={17} className="search-icon-svg" />
          <input
            type="text"
            placeholder="ગ્રાહકનું નામ, ફોન કે સેવા શોધો..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="શોધ સાફ કરો"
              title="શોધ સાફ કરો"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Status Filter Row */}
      <div className="status-filter-row no-print">
        <button
          type="button"
          className={`status-filter-pill ${statusFilter === 'all' ? 'active' : ''}`}
          onClick={() => setStatusFilter('all')}
        >
          બધા સ્ટેટસ ({combined.length})
        </button>
        {ORDER_STATUSES.map((st) => {
          const count = combined.filter((q) => q._status === st.id).length;
          return (
            <button
              key={st.id}
              type="button"
              className={`status-filter-pill status-${st.id} ${statusFilter === st.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(st.id)}
            >
              {st.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Receivables Summary Bar */}
      {filtered.length > 0 && (
        <div className="receivables-bar no-print">
          <div className="recv-card">
            <span className="recv-label">કુલ બિલ ({filtered.length})</span>
            <strong className="recv-val">₹ {fmt(receivables.total)}</strong>
          </div>
          <div className="recv-card advance">
            <span className="recv-label">મળેલ એડવાન્સ</span>
            <strong className="recv-val">₹ {fmt(receivables.advance)}</strong>
          </div>
          <div className={`recv-card ${receivables.balance > 0 ? 'balance' : 'settled'}`}>
            <span className="recv-label">કુલ બાકી ઉઘરાણી</span>
            <strong className="recv-val">₹ {fmt(receivables.balance)}</strong>
          </div>
        </div>
      )}

      <div className="quote-list">
        {filtered.length > 0 ? (
          filtered.map((q) => {
            const isCurtain = q._kind === 'curtain';
            const avatarChar = (q._name || '?')[0].toUpperCase();
            const statusMeta = getStatusMeta(q._status);

            return (
              <div
                key={`${q._kind}-${q.id}`}
                className={`quote-item ${isCurtain ? 'curtain-clickable' : ''}`}
              >
                <button
                  type="button"
                  className="quote-item-main"
                  onClick={() => {
                    if (isCurtain) onViewCurtainQuote(q);
                    else onViewQuote(q);
                  }}
                >
                  <div className={`quote-avatar ${isCurtain ? 'curtain' : ''}`}>
                    {isCurtain ? <CurtainIcon size={20} /> : avatarChar}
                  </div>

                  <div className="quote-info">
                    <div className="quote-name">
                      {q._name}
                      {q._phone && (
                        <span className="quote-phone-pill">{q._phone}</span>
                      )}
                    </div>
                    <div className="quote-meta">
                      <span>{q._date || '—'}</span>
                      <span className={`quote-badge ${isCurtain ? 'maroon' : ''}`}>
                        {q._service}
                      </span>
                      <span className={`status-pill status-${statusMeta.id}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>
                </button>

                <div
                  className="quote-right-col"
                  onClick={() => {
                    if (isCurtain) onViewCurtainQuote(q);
                    else onViewQuote(q);
                  }}
                >
                  <div className={`quote-total ${isCurtain ? 'curtain' : ''}`}>
                    {isCurtain ? fmtCurtain(q._amount) : `₹ ${fmt(q._amount)}`}
                  </div>
                  {q._advance > 0 && (
                    <div className="list-balance-due">
                      બાકી: {isCurtain ? fmtCurtain(q._balance) : `₹ ${fmt(q._balance)}`}
                    </div>
                  )}
                  {isCurtain && (
                    <div className="quote-inline-actions no-print">
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={(e) => handleCurtainPDF(e, q)}
                        title="PDF ડાઉનલોડ"
                      >
                        <DownloadIcon size={14} />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        className="btn-mini danger"
                        onClick={(e) => handleDeleteCurtain(e, q.id)}
                        title="ડિલીટ"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="empty-state">
            <div className="empty-icon-circle">
              <QuotesIcon size={32} />
            </div>
            <p>
              {searchQuery || filterType !== 'all' || statusFilter !== 'all'
                ? 'આ શોધ કે ફિલ્ટર મુજબ કોઈ કોટેશન મળ્યું નથી.'
                : 'હજુ સુધી કોઈ કોટેશન સેવ થયેલ નથી.'}
            </p>
            {searchQuery || filterType !== 'all' || statusFilter !== 'all' ? (
              <button
                type="button"
                className="btn btn-outline"
                style={{ marginTop: '14px' }}
                onClick={() => {
                  setSearchQuery('');
                  setFilterType('all');
                  setStatusFilter('all');
                }}
              >
                <span>બધા કોટેશન બતાવો</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: '16px' }}
                onClick={onNewQuote}
              >
                <PlusIcon size={17} />
                <span>પ્રથમ કોટેશન બનાવો</span>
              </button>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={pendingDeleteCurtainId !== null}
        title="પડદા કોટેશન ડિલીટ કરવું છે?"
        message="આ પડદા કોટેશન કાયમ માટે દૂર થઈ જશે."
        confirmLabel="હા, ડિલીટ કરો"
        cancelLabel="રદ કરો"
        danger
        onConfirm={() => {
          const targetId = pendingDeleteCurtainId;
          setPendingDeleteCurtainId(null);
          if (targetId !== null) onDeleteCurtainQuote(targetId);
        }}
        onCancel={() => setPendingDeleteCurtainId(null)}
      />
    </div>
  );
}
