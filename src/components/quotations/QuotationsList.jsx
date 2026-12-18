import { useMemo, useRef, useState } from 'react';
import { fmt, fmtCurtain } from '../../utils/formatters';
import {
  normalizeQuotationSummaries,
  computeReceivablesSummary,
  groupCustomerSummaries,
} from '../../utils/calculations';
import { ORDER_STATUSES, getStatusMeta } from '../../constants/orderStatus';
import {
  exportCurtainPDF,
  exportCombinedCustomerPDF,
  shareCombinedCustomerPDF,
} from '../../utils/pdfExport';
import {
  buildCombinedCustomerWhatsAppMessage,
  shareOnWhatsApp,
  shareWithOptions,
} from '../../utils/whatsappShare';
import {
  buildBackupPayload,
  exportBackupData,
  parseBackupFile,
  recordBackupMeta,
  shouldSuggestBackup,
  snoozeBackupReminder,
} from '../../utils/storage';
import { logError } from '../../utils/logger';
import ConfirmModal from '../common/ConfirmModal';
import {
  SearchIcon,
  PlusIcon,
  QuotesIcon,
  CurtainIcon,
  CopyIcon,
  DownloadIcon,
  ShareIcon,
  TrashIcon,
  UploadIcon,
  WhatsAppIcon,
  CalendarIcon,
} from '../common/Icons';

export default function QuotationsList({
  quotations,
  curtainQuotations = [],
  settings,
  onViewQuote,
  onViewCurtainQuote,
  onDuplicateQuote,
  onDuplicateCurtainQuote,
  onDeleteCurtainQuote,
  onImportBackup,
  onNewQuote,
  showToast,
  user = null,
  isAdmin = true,
}) {
  const showBackupControls = isAdmin || !user;
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'sofa' | 'curtains'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'confirmed' | 'done'
  const [onlyDueFilter, setOnlyDueFilter] = useState(false);
  const [groupByCustomer, setGroupByCustomer] = useState(false);
  const [showBackupMenu, setShowBackupMenu] = useState(false);
  const [backupBannerHidden, setBackupBannerHidden] = useState(false);
  const [pendingDeleteCurtainId, setPendingDeleteCurtainId] = useState(null);
  const fileInputRef = useRef(null);

  const combined = useMemo(
    () => normalizeQuotationSummaries(quotations, curtainQuotations, filterType),
    [quotations, curtainQuotations, filterType]
  );

  const dueCount = useMemo(
    () => combined.filter((q) => q._balance > 0).length,
    [combined]
  );

  const filtered = useMemo(
    () =>
      combined.filter((q) => {
        if (onlyDueFilter && !(q._balance > 0)) return false;
        if (statusFilter !== 'all' && q._status !== statusFilter) return false;
        if (!searchQuery.trim()) return true;
        const term = searchQuery.toLowerCase();
        return (
          q._name.toLowerCase().includes(term) ||
          q._phone.toLowerCase().includes(term) ||
          q._service.toLowerCase().includes(term)
        );
      }),
    [combined, onlyDueFilter, statusFilter, searchQuery]
  );

  const receivables = useMemo(
    () => computeReceivablesSummary(filtered),
    [filtered]
  );

  const groupedCustomers = useMemo(
    () => groupCustomerSummaries(filtered),
    [filtered]
  );

  const handleDuplicateRow = (e, item) => {
    e.stopPropagation();
    if (item._kind === 'curtain') {
      if (onDuplicateCurtainQuote) onDuplicateCurtainQuote(item);
    } else if (onDuplicateQuote) {
      onDuplicateQuote(item);
    }
  };

  const handleDeleteCurtain = (e, id) => {
    e.stopPropagation();
    setPendingDeleteCurtainId(id);
  };

  const handleCurtainPDF = (e, item) => {
    e.stopPropagation();
    exportCurtainPDF(item, showToast, settings);
  };

  const totalStoredCount =
    (quotations || []).length + (curtainQuotations || []).length;
  const backupNudge =
    !user &&
    !backupBannerHidden &&
    shouldSuggestBackup({ totalCount: totalStoredCount }).suggest;

  const handleExportBackup = () => {
    exportBackupData({
      sofaQuotations: quotations,
      curtainQuotations,
      settings,
    });
    setBackupBannerHidden(true);
    if (showToast) showToast('બેકઅપ ફાઈલ ડાઉનલોડ થઈ!');
  };

  const handleShareBackup = async () => {
    const { fileName, json, totalCount } = buildBackupPayload({
      sofaQuotations: quotations,
      curtainQuotations,
      settings,
    });
    const backupFile =
      typeof File !== 'undefined'
        ? new File([json], fileName, { type: 'application/json' })
        : new Blob([json], { type: 'application/json' });
    const shared = await shareWithOptions({
      title: 'Sofa Nirman ડેટા બેકઅપ',
      message: `કુલ ${totalCount} કોટેશનનો બેકઅપ (${fileName})`,
      files: [backupFile],
      downloadFallback: () => handleExportBackup(),
      showToast,
    });
    if (shared) {
      recordBackupMeta({ totalCount });
      setBackupBannerHidden(true);
    }
  };

  const handleSnoozeBackup = () => {
    snoozeBackupReminder();
    setBackupBannerHidden(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      if (showToast) showToast('બેકઅપ ફાઈલ 10 MB થી મોટી છે.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const backup = parseBackupFile(ev.target.result);
        onImportBackup(backup);
      } catch (err) {
        logError('Backup file parse failed', err);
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
            {user ? ' · Google ક્લાઉડ સિંક ચાલુ ✓' : ''}
          </p>
        </div>
        <div className="list-top-actions simple-actions no-print">
          {showBackupControls && (
            <>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '8px 13px', fontSize: '13px' }}
                onClick={() => setShowBackupMenu((prev) => !prev)}
                aria-expanded={showBackupMenu}
              >
                <DownloadIcon size={16} />
                <span>બેકઅપ / રિસ્ટોર {showBackupMenu ? '▲' : '▼'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
            </>
          )}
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

      {showBackupControls && showBackupMenu && (
        <div className="backup-drawer-bar no-print">
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
            onClick={handleExportBackup}
          >
            <DownloadIcon size={15} />
            <span>બેકઅપ ડાઉનલોડ</span>
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
            onClick={handleShareBackup}
          >
            <ShareIcon size={15} />
            <span>શેર બેકઅપ</span>
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '7px 12px', fontSize: '12.5px' }}
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadIcon size={15} />
            <span>ફાઈલ રિસ્ટોર કરો</span>
          </button>
        </div>
      )}

      {showBackupControls && backupNudge && (
        <div className="backup-nudge-banner no-print" role="status">
          <span>
            તમારો ડેટા ફક્ત આ બ્રાઉઝરમાં સેવ છે — સુરક્ષા માટે Drive કે WhatsApp પર બેકઅપ મોકલી લો.
          </span>
          <div className="backup-nudge-actions">
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '5px 11px', minHeight: '30px', fontSize: '12px' }}
              onClick={handleShareBackup}
            >
              <ShareIcon size={14} />
              <span>બેકઅપ શેર કરો</span>
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '5px 11px', minHeight: '30px', fontSize: '12px' }}
              onClick={handleExportBackup}
            >
              <span>ડાઉનલોડ</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '5px 11px', minHeight: '30px', fontSize: '12px' }}
              onClick={handleSnoozeBackup}
            >
              <span>પછી</span>
            </button>
          </div>
        </div>
      )}

      {/* Unified View Tabs + Search */}
      <div className="quotes-toolbar no-print">
        <div className="tab-group" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`tab ${!groupByCustomer && filterType === 'all' ? 'active' : ''}`}
            onClick={() => {
              setGroupByCustomer(false);
              setFilterType('all');
            }}
          >
            બધા ({(quotations || []).length + (curtainQuotations || []).length})
          </button>
          <button
            type="button"
            className={`tab ${!groupByCustomer && filterType === 'sofa' ? 'active' : ''}`}
            onClick={() => {
              setGroupByCustomer(false);
              setFilterType('sofa');
            }}
          >
            સોફા ({(quotations || []).length})
          </button>
          <button
            type="button"
            className={`tab maroon ${!groupByCustomer && filterType === 'curtains' ? 'active' : ''}`}
            onClick={() => {
              setGroupByCustomer(false);
              setFilterType('curtains');
            }}
          >
            પડદા ({(curtainQuotations || []).length})
          </button>
          <button
            type="button"
            className={`tab ${groupByCustomer ? 'active' : ''}`}
            onClick={() => {
              setFilterType('all');
              setGroupByCustomer(true);
            }}
            title="એક જ ગ્રાહકના સોફા અને પડદા બિલ સાથે જુઓ"
          >
            ગ્રાહક મુજબ સંયુક્ત
          </button>
        </div>

        <div className="search-input-wrap">
          <SearchIcon size={17} className="search-icon-svg" />
          <input
            type="text"
            className="search-field"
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
      {!groupByCustomer && (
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
          {dueCount > 0 && (
            <button
              type="button"
              className={`status-filter-pill status-due ${onlyDueFilter ? 'active' : ''}`}
              onClick={() => setOnlyDueFilter((prev) => !prev)}
            >
              ફક્ત બાકી પેમેન્ટ ({dueCount})
            </button>
          )}
        </div>
      )}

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
          {receivables.costCount > 0 && (
            <div className={`recv-card ${receivables.totalProfit >= 0 ? 'profit' : 'loss'}`}>
              <span className="recv-label">
                નોંધાયેલ નફો ({receivables.costCount})
              </span>
              <strong className="recv-val">
                {receivables.totalProfit >= 0 ? '+' : '-'}₹{' '}
                {fmt(Math.abs(receivables.totalProfit))}
              </strong>
            </div>
          )}
        </div>
      )}

      <div className="quote-list">
        {groupByCustomer && groupedCustomers.length > 0 ? (
          groupedCustomers.map((grp) => (
            <div key={grp.key} className="customer-group-card">
              <div className="customer-group-head">
                <div>
                  <div className="quote-name">
                    {grp.name}
                    {grp.phone && (
                      <span className="quote-phone-pill">{grp.phone}</span>
                    )}
                  </div>
                  <div className="quote-meta">
                    <span>કુલ ઓર્ડર: {grp.items.length}</span>
                    {grp.sofaCount > 0 && (
                      <span className="quote-badge">{grp.sofaCount} સોફા</span>
                    )}
                    {grp.curtainCount > 0 && (
                      <span className="quote-badge maroon">
                        {grp.curtainCount} પડદા
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="quote-total">₹ {fmt(grp.total)}</div>
                  {grp.advance > 0 && (
                    <div className="list-balance-due">
                      બાકી: ₹ {fmt(grp.balance)}
                    </div>
                  )}
                  {grp.costCount > 0 && (
                    <div
                      className={`quote-profit-pill ${
                        grp.totalProfit >= 0 ? 'gain' : 'loss'
                      }`}
                    >
                      નફો: {grp.totalProfit >= 0 ? '+' : '-'}₹{' '}
                      {fmt(Math.abs(grp.totalProfit))}
                    </div>
                  )}
                </div>
              </div>

              <div className="customer-group-items">
                {grp.items.map((item) => (
                  <button
                    key={`${item._kind}-${item.id}`}
                    type="button"
                    className="customer-group-subrow"
                    onClick={() =>
                      item._kind === 'curtain'
                        ? onViewCurtainQuote(item)
                        : onViewQuote(item)
                    }
                  >
                    <span>
                      {item._service}{' '}
                      <small style={{ color: 'var(--text3)' }}>
                        ({item._date || '—'})
                      </small>
                    </span>
                    <strong>
                      {item._kind === 'curtain'
                        ? fmtCurtain(item._amount)
                        : `₹ ${fmt(item._amount)}`}
                    </strong>
                  </button>
                ))}
              </div>

              <div className="customer-group-actions no-print">
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '7px 12px', fontSize: '12.5px' }}
                  onClick={() => exportCombinedCustomerPDF(grp, showToast, settings)}
                >
                  <DownloadIcon size={15} />
                  <span>સંયુક્ત PDF</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '7px 12px', fontSize: '12.5px' }}
                  onClick={() =>
                    shareCombinedCustomerPDF(
                      grp,
                      showToast,
                      settings,
                      buildCombinedCustomerWhatsAppMessage(grp, settings)
                    )
                  }
                >
                  <ShareIcon size={15} />
                  <span>PDF શેર</span>
                </button>
                <button
                  type="button"
                  className="btn btn-whatsapp"
                  style={{ padding: '7px 12px', fontSize: '12.5px' }}
                  onClick={() =>
                    shareOnWhatsApp({
                      phone: grp.phone,
                      message: buildCombinedCustomerWhatsAppMessage(grp, settings),
                      showToast,
                    })
                  }
                >
                  <WhatsAppIcon size={15} />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          ))
        ) : filtered.length > 0 ? (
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
                      <span>{q._name}</span>
                      {q._phone && (
                        <span className="quote-phone-meta">· {q._phone}</span>
                      )}
                    </div>
                    <div className="quote-meta">
                      <span>{q._date || '—'}</span>
                      <span className="quote-meta-dot" aria-hidden="true">·</span>
                      <span className={`quote-badge ${isCurtain ? 'maroon' : ''}`}>
                        {q._service}
                      </span>
                      <span className={`status-pill status-${statusMeta.id}`}>
                        {statusMeta.label}
                      </span>
                      {q._deliveryDate && (
                        <span className="quote-delivery-meta">
                          <CalendarIcon size={12} />
                          <span>{q._deliveryDate}</span>
                        </span>
                      )}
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
                  {q._hasCost && (
                    <div
                      className={`quote-profit-pill ${q._profit >= 0 ? 'gain' : 'loss'}`}
                    >
                      નફો: {q._profit >= 0 ? '+' : '-'}₹ {fmt(Math.abs(q._profit))}
                    </div>
                  )}
                  <div className="quote-inline-actions no-print">
                    {(isCurtain ? onDuplicateCurtainQuote : onDuplicateQuote) && (
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={(e) => handleDuplicateRow(e, q)}
                        title="નવી નકલ બનાવો"
                      >
                        <CopyIcon size={14} />
                        <span>નકલ</span>
                      </button>
                    )}
                    {isCurtain && (
                      <>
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
                      </>
                    )}
                  </div>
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
