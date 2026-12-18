import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ORDER_STATUSES, getStatusMeta } from '../../constants/orderStatus';
import { fmt, fmtCurtain, num } from '../../utils/formatters';
import { logError } from '../../utils/logger';
import {
  ADMIN_FETCH_BATCH_SIZE,
  fetchAdminAllQuotations,
  filterAdminQuotationRows,
  mergeAdminCloudAndLocalRows,
  paginateAdminQuotationRows,
} from '../../services/cloudSyncService';
import {
  CloudIcon,
  CurtainIcon,
  RestoreIcon,
  SearchIcon,
  SofaIcon,
} from './Icons';

export default function AdminQuotationsPanel({
  user,
  isAdmin,
  showToast,
  localSofaQuotations = [],
  localCurtainQuotations = [],
  cloudSync = null,
  onSyncNow = null,
}) {
  const [rows, setRows] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadedKey, setLoadedKey] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fromCache, setFromCache] = useState(false);
  const [cursors, setCursors] = useState({
    sofa: null,
    curtain: null,
    hasMoreSofa: false,
    hasMoreCurtain: false,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'sofa' | 'curtain'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'confirmed' | 'done'
  const [creatorUid, setCreatorUid] = useState('all');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const activeQueryKey = `${user?.uid || ''}:${isAdmin}:${typeFilter}:${statusFilter}`;
  const loading =
    refreshing ||
    (Boolean(user?.uid && isAdmin) && loadedKey !== activeQueryKey && !errorMsg);

  const showToastRef = useRef(showToast);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  const applyFetchResult = useCallback((res, key) => {
    setRows(res.rows);
    setFromCache(Boolean(res.fromCache));
    setCursors({
      sofa: res.cursorSofa,
      curtain: res.cursorCurtain,
      hasMoreSofa: res.hasMoreSofa,
      hasMoreCurtain: res.hasMoreCurtain,
    });
    setCurrentPage(1);
    setLoadedKey(key);
  }, []);

  useEffect(() => {
    if (!user?.uid || !isAdmin) return undefined;
    let cancelled = false;
    fetchAdminAllQuotations({
      typeFilter,
      statusFilter,
      batchSize: ADMIN_FETCH_BATCH_SIZE,
      forceRefresh: false,
    })
      .then((res) => {
        if (!cancelled) {
          setErrorMsg('');
          applyFetchResult(res, activeQueryKey);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        logError('Admin quotations load failed', err);
        setErrorMsg('કોટેશન લોડ કરવામાં ભૂલ આવી — Firestore rules/indexes તપાસો.');
        showToastRef.current?.('ક્લાઉડ કોટેશન લોડ થઈ શક્યા નહીં.');
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid, isAdmin, typeFilter, statusFilter, activeQueryKey, applyFetchResult]);

  const handleManualRefresh = async () => {
    if (!user?.uid || !isAdmin) return;
    setRefreshing(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminAllQuotations({
        typeFilter,
        statusFilter,
        batchSize: ADMIN_FETCH_BATCH_SIZE,
        forceRefresh: true,
      });
      applyFetchResult(res, activeQueryKey);
    } catch (err) {
      logError('Admin quotations refresh failed', err);
      setErrorMsg('કોટેશન લોડ કરવામાં ભૂલ આવી — Firestore rules/indexes તપાસો.');
      showToast?.('ક્લાઉડ કોટેશન લોડ થઈ શક્યા નહીં.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!selectedQuote) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setSelectedQuote(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedQuote]);

  const handleLoadMore = async () => {
    if (!user?.uid || !isAdmin || loadingMore) return;
    if (!cursors.hasMoreSofa && !cursors.hasMoreCurtain) return;
    setLoadingMore(true);
    try {
      const res = await fetchAdminAllQuotations({
        typeFilter,
        statusFilter,
        batchSize: ADMIN_FETCH_BATCH_SIZE,
        cursorSofa: cursors.hasMoreSofa ? cursors.sofa : null,
        cursorCurtain: cursors.hasMoreCurtain ? cursors.curtain : null,
        appendTo: rows,
      });
      setRows(res.rows);
      setFromCache(false);
      setCursors({
        sofa: res.cursorSofa,
        curtain: res.cursorCurtain,
        hasMoreSofa: res.hasMoreSofa,
        hasMoreCurtain: res.hasMoreCurtain,
      });
    } catch (err) {
      logError('Admin load-more failed', err);
      showToast?.('વધુ કોટેશન લોડ કરવામાં ભૂલ આવી.');
    } finally {
      setLoadingMore(false);
    }
  };

  const mergedRows = useMemo(
    () =>
      mergeAdminCloudAndLocalRows({
        cloudRows: rows,
        localSofa: localSofaQuotations,
        localCurtains: localCurtainQuotations,
        currentUser: user,
      }),
    [rows, localSofaQuotations, localCurtainQuotations, user]
  );

  const hasPendingLocal = useMemo(
    () => mergedRows.some((r) => Boolean(r._pendingSync)),
    [mergedRows]
  );

  const creatorOptions = useMemo(() => {
    const map = new Map();
    mergedRows.forEach((r) => {
      if (r._creatorUid && !map.has(r._creatorUid)) {
        map.set(r._creatorUid, {
          uid: r._creatorUid,
          label: r._creatorEmail
            ? `${r._creatorName} (${r._creatorEmail})`
            : r._creatorName,
        });
      }
    });
    return Array.from(map.values());
  }, [mergedRows]);

  const filtered = useMemo(
    () =>
      filterAdminQuotationRows(mergedRows, {
        searchQuery,
        typeFilter,
        statusFilter,
        creatorUid,
      }),
    [mergedRows, searchQuery, typeFilter, statusFilter, creatorUid]
  );

  const summary = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => {
          acc.total += num(r._amount);
          acc.advance += num(r._advance);
          acc.balance += num(r._balance);
          return acc;
        },
        { total: 0, advance: 0, balance: 0 }
      ),
    [filtered]
  );

  const paged = useMemo(
    () => paginateAdminQuotationRows(filtered, currentPage, pageSize),
    [filtered, currentPage, pageSize]
  );

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (creatorUid !== 'all' ? 1 : 0) +
    (pageSize !== 10 ? 1 : 0);

  if (!user || !isAdmin) {
    return null;
  }

  const hasMoreInCloud = cursors.hasMoreSofa || cursors.hasMoreCurtain;

  return (
    <div className="admin-quotes-shell">
      <div className="form-card settings-card-modern">
        <div className="settings-card-header">
          <div>
            <div
              className="form-section-title"
              style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0 }}
            >
              બધા યુઝર્સના કોટેશન (Admin)
            </div>
            <p className="settings-card-sub">
              {fromCache
                ? 'કેશમાંથી ઝડપી લોડ (0 વધારાના ક્લાઉડ રીડ્સ)'
                : `ક્લાઉડમાંથી લોડ થયેલ · મહત્તમ ${ADMIN_FETCH_BATCH_SIZE}/બેચ (ઓછા ખર્ચ માટે)`}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '6px 12px', minHeight: '34px', fontSize: '12px' }}
            disabled={loading}
            onClick={handleManualRefresh}
          >
            <RestoreIcon size={14} />
            <span>{loading ? 'લોડ ચાલુ...' : 'રિફ્રેશ'}</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="admin-quotes-kpis">
          <div className="admin-kpi-box">
            <span>કોટેશન</span>
            <strong>{filtered.length}</strong>
          </div>
          <div className="admin-kpi-box">
            <span>કુલ બિલ</span>
            <strong>₹{fmt(summary.total)}</strong>
          </div>
          <div className="admin-kpi-box paid">
            <span>બાનું</span>
            <strong>₹{fmt(summary.advance)}</strong>
          </div>
          <div className="admin-kpi-box due">
            <span>બાકી</span>
            <strong>₹{fmt(summary.balance)}</strong>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="admin-quotes-controls">
          <div className="search-input-wrap">
            <SearchIcon size={16} className="search-icon-svg" />
            <input
              type="text"
              className="search-field"
              value={searchQuery}
              placeholder="ગ્રાહક, ફોન, યુઝર ઈમેલ કે ID શોધો..."
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="શોધ સાફ કરો"
              >
                ✕
              </button>
            )}
          </div>

          <div className="admin-toolbar-primary">
            <div className="tab-group" style={{ marginBottom: 0, flex: '1 1 auto' }}>
              {[
                { id: 'all', label: 'બધા' },
                { id: 'sofa', label: 'સોફા' },
                { id: 'curtain', label: 'પડદા' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`tab ${typeFilter === t.id ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '12px' }}
                  onClick={() => {
                    setTypeFilter(t.id);
                    setCurrentPage(1);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`btn btn-outline admin-filter-toggle ${showFilters || activeFilterCount > 0 ? 'is-active' : ''}`}
              aria-expanded={showFilters}
              onClick={() => setShowFilters((prev) => !prev)}
            >
              <span>ફિલ્ટર {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
              <span>{showFilters ? '▲' : '▼'}</span>
            </button>
          </div>

          {showFilters && (
          <div className="admin-filters-row">
            <select
              className="admin-filter-select"
              value={statusFilter}
              aria-label="સ્ટેટસ ફિલ્ટર"
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">બધા સ્ટેટસ</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label} ({st.english})
                </option>
              ))}
            </select>

            <select
              className="admin-filter-select"
              value={creatorUid}
              aria-label="યુઝર ફિલ્ટર"
              onChange={(e) => {
                setCreatorUid(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">બધા યુઝર્સ</option>
              {creatorOptions.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              className="admin-filter-select compact"
              value={pageSize}
              aria-label="પેજ દીઠ લાઇન"
              onChange={(e) => {
                setPageSize(Number(e.target.value) || 10);
                setCurrentPage(1);
              }}
            >
              <option value={10}>10 / પેજ</option>
              <option value={20}>20 / પેજ</option>
              <option value={50}>50 / પેજ</option>
            </select>
          </div>
          )}
        </div>

        {(hasPendingLocal || cloudSync?.hasPendingWrites) && onSyncNow && (
          <div className="admin-pending-sync-bar">
            <span>
              સ્થાનિક કોટેશન હજી ક્લાઉડમાં અપલોડ થવાનું બાકી છે — અહીં અસ્થાયી રૂપે દેખાય છે.
            </span>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '5px 11px', minHeight: '32px', fontSize: '12px' }}
              disabled={cloudSync?.status === 'syncing'}
              onClick={async () => {
                const ok = await onSyncNow();
                if (ok) await handleManualRefresh();
              }}
            >
              <CloudIcon size={14} />
              <span>
                {cloudSync?.status === 'syncing' ? 'સિંક ચાલુ...' : 'હમણાં સિંક કરો'}
              </span>
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="info-box" style={{ color: '#b91c1c', background: '#fef2f2', borderColor: '#fecaca' }}>
            {errorMsg}
          </div>
        )}

        {/* Responsive Table / Mobile Card-Table */}
        {loading && mergedRows.length === 0 ? (
          <div className="lazy-loader" style={{ padding: '32px 12px' }}>
            <div className="lazy-spinner" aria-hidden="true" />
            <span>બધા યુઝર્સના કોટેશન લોડ થઈ રહ્યા છે...</span>
          </div>
        ) : paged.items.length === 0 ? (
          <div className="empty-state" style={{ padding: '32px 16px' }}>
            <p style={{ margin: 0 }}>આ ફિલ્ટર મુજબ કોઈ કોટેશન મળ્યું નથી.</p>
          </div>
        ) : (
          <div className="admin-quotes-table-wrap">
            <table className="admin-quotes-table">
              <thead>
                <tr>
                  <th>ગ્રાહક</th>
                  <th>બનાવનાર (User)</th>
                  <th>સેવા અને તારીખ</th>
                  <th>સ્ટેટસ</th>
                  <th className="num">રકમ / બાકી</th>
                  <th className="act">વિગત</th>
                </tr>
              </thead>
              <tbody>
                {paged.items.map((item) => {
                  const st = getStatusMeta(item._status);
                  const amtText =
                    item._kind === 'curtain'
                      ? fmtCurtain(item._amount)
                      : `₹${fmt(item._amount)}`;
                  return (
                    <tr key={item._rowKey}>
                      <td data-label="ગ્રાહક">
                        <div className="aqt-cust">
                          <strong>{item._name}</strong>
                          {item._phone && (
                            <a
                              href={`tel:${String(item._phone).replace(/\s+/g, '')}`}
                              className="aqt-phone-link"
                              title="ગ્રાહકને કૉલ કરો"
                            >
                              📞 {item._phone}
                            </a>
                          )}
                        </div>
                      </td>
                      <td data-label="યુઝર">
                        <div className="aqt-user">
                          <strong>{item._creatorName}</strong>
                          {item._creatorEmail && (
                            <span>{item._creatorEmail}</span>
                          )}
                        </div>
                      </td>
                      <td data-label="સેવા">
                        <div className="aqt-svc">
                          <span className={`aqt-kind-pill ${item._kind}`}>
                            {item._kind === 'curtain' ? (
                              <CurtainIcon size={12} />
                            ) : (
                              <SofaIcon size={12} />
                            )}
                            <span>{item._service}</span>
                          </span>
                          <span className="aqt-date">
                            {item._date || '—'} · #{item.id}
                          </span>
                        </div>
                      </td>
                      <td data-label="સ્ટેટસ">
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                          <span className={`status-pill status-${st.id}`}>
                            {st.label}
                          </span>
                          {item._pendingSync && (
                            <span className="aqt-pending-pill">સિંક બાકી</span>
                          )}
                        </div>
                      </td>
                      <td data-label="રકમ" className="num">
                        <div className="aqt-amt">
                          <strong>{amtText}</strong>
                          {item._balance > 0 ? (
                            <span className="aqt-due">બાકી: ₹{fmt(item._balance)}</span>
                          ) : (
                            <span className="aqt-paid">જમા ✓</span>
                          )}
                          {item._hasCost && (
                            <span
                              className={`quote-profit-pill ${
                                item._profit >= 0 ? 'gain' : 'loss'
                              }`}
                            >
                              નફો: {item._profit >= 0 ? '+' : '-'}₹
                              {fmt(Math.abs(item._profit))}
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="વિગત" className="act">
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '5px 10px', minHeight: '32px', fontSize: '12px' }}
                          onClick={() => setSelectedQuote(item)}
                        >
                          જુઓ →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {(paged.totalItems > 0 || hasMoreInCloud) && (
          <div className="admin-pagination-bar">
            <div className="admin-page-info">
              કુલ {paged.totalItems} માંથી{' '}
              {paged.totalItems === 0
                ? 0
                : (paged.page - 1) * paged.pageSize + 1}
              –{Math.min(paged.page * paged.pageSize, paged.totalItems)} (પેજ{' '}
              {paged.page} / {paged.totalPages})
            </div>
            <div className="admin-page-btns">
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '6px 11px', minHeight: '34px', fontSize: '12px' }}
                disabled={paged.page <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                ‹ પાછલું
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '6px 11px', minHeight: '34px', fontSize: '12px' }}
                disabled={paged.page >= paged.totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(paged.totalPages, p + 1))
                }
              >
                આગળ ›
              </button>
              {hasMoreInCloud && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '6px 12px', minHeight: '34px', fontSize: '12px' }}
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                >
                  {loadingMore ? 'લોડ ચાલુ...' : `વધુ લોડ કરો (+${ADMIN_FETCH_BATCH_SIZE})`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quotation Detail Modal */}
      {selectedQuote && (
        <div
          className="cart-confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-quote-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedQuote(null);
          }}
        >
          <div className="cart-confirm-modal admin-quote-modal">
            <div className="admin-modal-head">
              <div>
                <h3 id="admin-quote-detail-title" style={{ margin: 0 }}>
                  {selectedQuote._name} · #{selectedQuote.id}
                </h3>
                <span className="admin-modal-sub">
                  બનાવનાર: {selectedQuote._creatorName}
                  {selectedQuote._creatorEmail ? ` (${selectedQuote._creatorEmail})` : ''}
                </span>
              </div>
              <button
                type="button"
                className="btn-icon-del"
                onClick={() => setSelectedQuote(null)}
                aria-label="બંધ કરો"
              >
                ✕
              </button>
            </div>

            <div className="admin-modal-meta">
              <div>
                <span>ફોન:</span> <strong>{selectedQuote._phone || '—'}</strong>
              </div>
              <div>
                <span>તારીખ:</span> <strong>{selectedQuote._date || '—'}</strong>
              </div>
              <div>
                <span>સેવા:</span> <strong>{selectedQuote._service}</strong>
              </div>
              <div>
                <span>સ્ટેટસ:</span>{' '}
                <span className={`status-pill status-${getStatusMeta(selectedQuote._status).id}`}>
                  {getStatusMeta(selectedQuote._status).label}
                </span>
              </div>
              {selectedQuote._deliveryDate && (
                <div>
                  <span>ડિલિવરી:</span> <strong>{selectedQuote._deliveryDate}</strong>
                </div>
              )}
              {selectedQuote._fabricCode && (
                <div>
                  <span>કાપડ કોડ:</span> <strong>{selectedQuote._fabricCode}</strong>
                </div>
              )}
            </div>

            <div className="admin-modal-breakdown">
              <table className="breakdown-table" style={{ marginBottom: 0 }}>
                <thead>
                  <tr>
                    <th>વિગત</th>
                    <th>માપ / વિગત</th>
                    <th>રકમ</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedQuote._kind === 'curtain' ? (
                    Array.isArray(selectedQuote.windows) && selectedQuote.windows.length > 0 ? (
                      selectedQuote.windows.map((win, idx) => (
                        <tr key={win.id || idx}>
                          <td>{win.roomName || `બારી ${idx + 1}`}</td>
                          <td>
                            {win.typeName} ({win.measurements?.height || 0}"×{win.measurements?.width || 0}")
                          </td>
                          <td>{fmtCurtain(win.subtotal || 0)}</td>
                        </tr>
                      ))
                    ) : (
                      (selectedQuote.items || []).map((it, idx) => (
                        <tr key={idx}>
                          <td>{it.label}</td>
                          <td>{selectedQuote.typeName || 'પડદા'}</td>
                          <td>{fmtCurtain(it.value || 0)}</td>
                        </tr>
                      ))
                    )
                  ) : (
                    (selectedQuote.breakdown || []).map((row, idx) =>
                      row.header ? (
                        <tr key={idx} className="breakdown-group-row">
                          <td colSpan={3}>{row.label}</td>
                        </tr>
                      ) : (
                        <tr key={idx}>
                          <td>{row.label}</td>
                          <td>{row.value || '—'}</td>
                          <td>₹{fmt(row.amount || 0)}</td>
                        </tr>
                      )
                    )
                  )}
                </tbody>
              </table>
            </div>

            <div className="admin-modal-totals">
              <div>
                <span>કુલ રકમ:</span>
                <strong>
                  {selectedQuote._kind === 'curtain'
                    ? fmtCurtain(selectedQuote._amount)
                    : `₹${fmt(selectedQuote._amount)}`}
                </strong>
              </div>
              <div>
                <span>બાનું (Advance):</span>
                <strong>₹{fmt(selectedQuote._advance)}</strong>
              </div>
              <div className="due">
                <span>બાકી રકમ:</span>
                <strong>₹{fmt(selectedQuote._balance)}</strong>
              </div>
              {selectedQuote._hasCost && (
                <>
                  <div>
                    <span>પડતર ખર્ચ:</span>
                    <strong>₹{fmt(selectedQuote._actualCost)}</strong>
                  </div>
                  <div className={selectedQuote._profit >= 0 ? 'profit' : 'loss'}>
                    <span>ચોખ્ખો નફો ({selectedQuote._marginPct}%):</span>
                    <strong>
                      {selectedQuote._profit >= 0 ? '+' : '-'}₹
                      {fmt(Math.abs(selectedQuote._profit))}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setSelectedQuote(null)}
              >
                બંધ કરો
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
