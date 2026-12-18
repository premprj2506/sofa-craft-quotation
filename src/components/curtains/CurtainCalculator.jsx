import { useMemo, useState } from 'react';
import {
  CURTAIN_CONFIG,
  CURTAIN_LABOUR_FIELD_KEYS,
} from '../../constants/curtainConfig';
import {
  evalLabour,
  fmtCurtain,
  getLocalDateStr,
  isMathExpression,
  num,
  sanitizeMathExprInput,
} from '../../utils/formatters';
import { calcTotals } from '../../utils/calculations';
import { generateId } from '../../utils/id';
import {
  CURTAIN_DRAFT_KEY,
  clearStorageDraft,
  loadCurtainQuotations,
  loadStorageDraft,
  saveCurtainQuotations,
} from '../../utils/storage';
import { useAutoSaveDraft } from '../../hooks/useAutoSaveDraft';
import { exportCurtainPDF } from '../../utils/pdfExport';
import {
  buildCurtainWhatsAppMessage,
  shareOnWhatsApp,
} from '../../utils/whatsappShare';
import { ORDER_STATUSES, getStatusMeta } from '../../constants/orderStatus';
import CurtainList from './CurtainList';
import CustomerForm from '../common/CustomerForm';
import CollapsibleCard from '../common/CollapsibleCard';
import MobileStickyBar from '../common/MobileStickyBar';
import TotalsSummaryRows from '../common/TotalsSummaryRows';
import {
  ArrowLeftIcon,
  CurtainIcon,
  QuotesIcon,
  CheckIcon,
  PrintIcon,
  WhatsAppIcon,
  PlusIcon,
  EditIcon,
  CartPlusIcon,
  ArrowVerticalIcon,
  ArrowHorizontalIcon,
} from '../common/Icons';

function buildInitialDynamicMap(initialQuote, settings) {
  const init = {};
  const curtainDefaults = settings?.rates?.curtains || {};
  Object.keys(CURTAIN_CONFIG).forEach((k) => {
    init[k] = {};
    CURTAIN_CONFIG[k].fields.forEach((f) => {
      init[k][f.key] =
        curtainDefaults[k]?.[f.key] !== undefined
          ? curtainDefaults[k][f.key]
          : f.def;
    });
  });
  if (initialQuote?.dynamicValues && initialQuote?.type) {
    init[initialQuote.type] = {
      ...init[initialQuote.type],
      ...initialQuote.dynamicValues,
    };
  }
  return init;
}

export default function CurtainCalculator({
  showToast,
  onBackToHome,
  onQuotesChange,
  curtainQuotations = null,
  onPersistCurtainQuote = null,
  onDeleteCurtainQuote = null,
  onAddToMainQuote,
  savedCustomers = [],
  initialQuote = null,
  isEditing = false,
  editingCartItemId = null,
  activeCustomerName = '',
  activeCustomerPhone = '',
  activeQuotationDate = '',
  projectBanner = null,
  settings,
  onDoneEditing,
}) {
  const isFreshMode = !isEditing && !initialQuote && !editingCartItemId;
  const [draft] = useState(() =>
    isFreshMode ? loadStorageDraft(CURTAIN_DRAFT_KEY) : null
  );

  // Multi-window support: if editing a multi-window quote or draft, load earlier windows into addedWindows and last window into active editor
  const initialMulti =
    Array.isArray(initialQuote?.windows) && initialQuote.windows.length > 0;
  const initialLastWin = initialMulti
    ? initialQuote.windows[initialQuote.windows.length - 1]
    : null;

  const [addedWindows, setAddedWindows] = useState(() =>
    initialMulti
      ? initialQuote.windows.slice(0, -1)
      : Array.isArray(draft?.addedWindows)
      ? draft.addedWindows
      : []
  );

  const [roomName, setRoomName] = useState(
    () =>
      initialLastWin?.roomName ||
      initialQuote?.roomName ||
      draft?.roomName ||
      'બારી ૧'
  );

  const [currentType, setCurrentType] = useState(
    () =>
      initialLastWin?.type ||
      initialQuote?.type ||
      draft?.currentType ||
      'eyelet'
  );
  const [viewMode, setViewMode] = useState('calculator'); // 'calculator' | 'list'

  const [customer, setCustomer] = useState(() => {
    if (initialQuote?.customer) return { ...initialQuote.customer };
    if (draft?.customer) {
      return {
        name: draft.customer.name || activeCustomerName || '',
        phone: draft.customer.phone || activeCustomerPhone || '',
        date: draft.customer.date || activeQuotationDate || getLocalDateStr(),
      };
    }
    return {
      name: activeCustomerName || '',
      phone: activeCustomerPhone || '',
      date: activeQuotationDate || getLocalDateStr(),
    };
  });

  const [deliveryDate, setDeliveryDate] = useState(
    () => initialQuote?.deliveryDate || draft?.deliveryDate || ''
  );
  const [fabricCode, setFabricCode] = useState(
    () => initialQuote?.fabricCode || draft?.fabricCode || ''
  );

  const [measurements, setMeasurements] = useState(() => {
    const m = initialLastWin?.measurements || initialQuote?.measurements || draft?.measurements;
    return m
      ? { ...m }
      : {
          height: '',
          width: '',
          fullness: CURTAIN_CONFIG.eyelet.fullness,
        };
  });

  const [dynamicValues, setDynamicValues] = useState(() => {
    const base = buildInitialDynamicMap(initialQuote, settings);
    if (initialLastWin?.dynamicValues && initialLastWin?.type) {
      base[initialLastWin.type] = {
        ...base[initialLastWin.type],
        ...initialLastWin.dynamicValues,
      };
    } else if (draft?.dynamicValues) {
      Object.keys(draft.dynamicValues).forEach((k) => {
        if (base[k]) {
          base[k] = { ...base[k], ...draft.dynamicValues[k] };
        }
      });
    }
    return base;
  });

  const [adjustments, setAdjustments] = useState(() =>
    initialQuote?.adjustments
      ? {
          commission: initialQuote.adjustments.commission || 0,
          gst: initialQuote.adjustments.gst || 0,
          discount: initialQuote.adjustments.discount || 0,
          advance: initialQuote.advance ?? initialQuote.adjustments.advance ?? 0,
          status: initialQuote.status || initialQuote.adjustments.status || 'pending',
        }
      : draft?.adjustments
      ? { ...draft.adjustments }
      : {
          commission: 0,
          gst: 0,
          discount: initialQuote?.discount || 0,
          advance: initialQuote?.advance || 0,
          status: initialQuote?.status || 'pending',
        }
  );

  const curtainDraftPayload = useMemo(
    () => ({
      addedWindows,
      roomName,
      currentType,
      customer,
      deliveryDate,
      fabricCode,
      measurements,
      dynamicValues,
      adjustments,
    }),
    [
      addedWindows,
      roomName,
      currentType,
      customer,
      deliveryDate,
      fabricCode,
      measurements,
      dynamicValues,
      adjustments,
    ]
  );

  useAutoSaveDraft(CURTAIN_DRAFT_KEY, curtainDraftPayload, isFreshMode);

  const [localSavedQuotes, setLocalSavedQuotes] = useState(() =>
    curtainQuotations ? curtainQuotations : loadCurtainQuotations()
  );
  const savedQuotes = curtainQuotations ?? localSavedQuotes;

  const cfg = CURTAIN_CONFIG[currentType];

  const handleSelectType = (typeKey) => {
    setCurrentType(typeKey);
    setMeasurements((prev) => ({
      ...prev,
      fullness: CURTAIN_CONFIG[typeKey].fullness,
    }));
  };

  const handleDynamicChange = (key, val) => {
    const nextVal = CURTAIN_LABOUR_FIELD_KEYS.has(key)
      ? sanitizeMathExprInput(val)
      : val === ''
      ? ''
      : Number(val);
    setDynamicValues((prev) => ({
      ...prev,
      [currentType]: {
        ...prev[currentType],
        [key]: nextVal,
      },
    }));
  };

  const gatherValues = () => {
    return {
      height: num(measurements.height),
      width: num(measurements.width),
      fullness: num(measurements.fullness),
      ...(dynamicValues[currentType] || {}),
    };
  };

  const v = gatherValues();
  const activeItems = cfg.calc(v);
  const activeSubtotal = activeItems.reduce((sum, item) => sum + (item.value || 0), 0);

  const hasActiveDimensions =
    num(measurements.height) > 0 || num(measurements.width) > 0;
  const includeActiveInTotal =
    addedWindows.length === 0 || hasActiveDimensions;

  const addedSubtotal = addedWindows.reduce(
    (sum, w) => sum + (w.subtotal || 0),
    0
  );
  const subtotal = addedSubtotal + (includeActiveInTotal ? activeSubtotal : 0);

  const curtainTotals = calcTotals({
    subtotal,
    commission: adjustments.commission,
    gst: adjustments.gst,
    discount: adjustments.discount,
  });
  const commissionAmt = curtainTotals.commission;
  const gstAmt = curtainTotals.gstAmt;
  const grandTotal = curtainTotals.grand;

  const handleAdjustmentChange = (key, value) => {
    if (value === '') {
      setAdjustments((prev) => ({ ...prev, [key]: '' }));
      return;
    }
    const parsed = Number(value);
    if (isNaN(parsed)) return;
    const clamped =
      key === 'commission' || key === 'gst'
        ? Math.min(100, Math.max(0, parsed))
        : Math.max(0, parsed);
    setAdjustments((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleAddWindow = () => {
    if (!hasActiveDimensions) {
      if (showToast) showToast('પહેલા ઊંચાઈ અને પહોળાઈ દાખલ કરો!');
      return;
    }

    const newWin = {
      id: generateId(),
      roomName: roomName.trim() || `બારી ${addedWindows.length + 1}`,
      type: currentType,
      typeName: cfg.name,
      measurements: { ...measurements },
      dynamicValues: { ...(dynamicValues[currentType] || {}) },
      items: activeItems,
      subtotal: activeSubtotal,
    };

    const nextCount = addedWindows.length + 2;
    setAddedWindows((prev) => [...prev, newWin]);
    setRoomName(`બારી ${nextCount}`);
    setMeasurements((prev) => ({ ...prev, height: '', width: '' }));
    if (showToast) showToast(`"${newWin.roomName}" ઉમેરાઈ! હવે બીજી બારીનું માપ નાખો.`);
  };

  const handleRemoveAddedWindow = (winId) => {
    setAddedWindows((prev) => prev.filter((w) => w.id !== winId));
  };

  const handleEditAddedWindow = (win) => {
    setAddedWindows((prev) => prev.filter((w) => w.id !== win.id));
    setRoomName(win.roomName || 'બારી');
    setCurrentType(win.type || 'eyelet');
    setMeasurements({ ...(win.measurements || { height: '', width: '', fullness: 2 }) });
    if (win.dynamicValues && win.type) {
      setDynamicValues((prev) => ({
        ...prev,
        [win.type]: { ...prev[win.type], ...win.dynamicValues },
      }));
    }
  };

  const buildRecord = (id) => {
    const allWindows = [...addedWindows];
    if (includeActiveInTotal) {
      allWindows.push({
        id: `${id}-active`,
        roomName: roomName.trim() || `બારી ${addedWindows.length + 1}`,
        type: currentType,
        typeName: cfg.name,
        measurements: { ...measurements },
        dynamicValues: { ...(dynamicValues[currentType] || {}) },
        items: activeItems,
        subtotal: activeSubtotal,
      });
    }

    if (allWindows.length <= 1) {
      const only = allWindows[0] || {
        type: currentType,
        typeName: cfg.name,
        roomName,
        measurements: { ...measurements },
        dynamicValues: { ...(dynamicValues[currentType] || {}) },
        items: activeItems,
        subtotal: activeSubtotal,
      };
      const cleanDelivery = String(deliveryDate || '').trim();
      const cleanFabric = String(fabricCode || '').trim();
      return {
        id,
        type: only.type,
        typeName: only.typeName,
        roomName: only.roomName,
        customer: { ...customer },
        ...(cleanDelivery ? { deliveryDate: cleanDelivery } : {}),
        ...(cleanFabric ? { fabricCode: cleanFabric } : {}),
        measurements: { ...only.measurements },
        dynamicValues: { ...(only.dynamicValues || {}) },
        adjustments: { ...adjustments },
        items: only.items,
        subtotal,
        commissionAmt,
        gstAmt,
        discount: num(adjustments.discount),
        advance: num(adjustments.advance),
        status: adjustments.status || 'pending',
        grandTotal,
      };
    }

    const cleanDelivery = String(deliveryDate || '').trim();
    const cleanFabric = String(fabricCode || '').trim();
    return {
      id,
      type: 'multi',
      typeName: `કુલ ${allWindows.length} બારી / રૂમ પડદા`,
      customer: { ...customer },
      ...(cleanDelivery ? { deliveryDate: cleanDelivery } : {}),
      ...(cleanFabric ? { fabricCode: cleanFabric } : {}),
      windows: allWindows,
      adjustments: { ...adjustments },
      items: allWindows.flatMap((w) => w.items || []),
      subtotal,
      commissionAmt,
      gstAmt,
      discount: num(adjustments.discount),
      advance: num(adjustments.advance),
      status: adjustments.status || 'pending',
      grandTotal,
    };
  };

  const handleTransferToCombinedQuote = () => {
    if (!onAddToMainQuote) return;
    if (addedWindows.length === 0 && !hasActiveDimensions) {
      if (showToast) showToast('પહેલા પડદાનું માપ દાખલ કરો!');
      return;
    }

    const rec = buildRecord(generateId());
    const breakdown = [];
    if (Array.isArray(rec.windows) && rec.windows.length > 0) {
      rec.windows.forEach((win, idx) => {
        breakdown.push({
          label: `${idx + 1}. ${win.roomName || `બારી ${idx + 1}`} (${win.typeName})`,
          value: `${win.measurements?.height || 0}" × ${win.measurements?.width || 0}"`,
          amount: Math.round(win.subtotal || 0),
        });
      });
    } else {
      (rec.items || []).forEach((it) => {
        breakdown.push({
          label: it.label,
          value: `${rec.typeName} (${rec.measurements?.height || 0}" × ${rec.measurements?.width || 0}")`,
          amount: Math.round(it.value || 0),
        });
      });
    }

    const cartItem = {
      id: editingCartItemId || generateId(),
      serviceType: 'curtains',
      serviceLabel: rec.typeName || 'પડદા બનાવવા માટે',
      curtainRecord: rec,
      breakdown,
      subtotal: Math.round(rec.subtotal || 0),
    };

    clearStorageDraft(CURTAIN_DRAFT_KEY);
    onAddToMainQuote(cartItem, customer, editingCartItemId);
  };

  const handleSaveQuotation = () => {
    const isEditFlow = Boolean(isEditing && initialQuote?.id);
    const targetId = isEditFlow ? initialQuote.id : generateId();
    const record = buildRecord(targetId);

    if (onPersistCurtainQuote) {
      const ok = onPersistCurtainQuote(record, isEditFlow ? initialQuote.id : null);
      if (!ok) return;
      if (!isEditing) clearStorageDraft(CURTAIN_DRAFT_KEY);
      if (isEditing && onDoneEditing) onDoneEditing();
      return;
    }

    const existingList = loadCurtainQuotations();
    const updated = isEditFlow
      ? existingList.map((q) =>
          String(q.id) === String(initialQuote.id) ? record : q
        )
      : [record, ...existingList];

    const savedOk = saveCurtainQuotations(updated);
    if (!savedOk) {
      if (showToast) {
        showToast(
          'સ્ટોરેજ ભરાઈ ગયું છે! પડદા કોટેશન સેવ ન થયું — તરત JSON બેકઅપ ડાઉનલોડ કરો.'
        );
      }
      return;
    }

    setLocalSavedQuotes(updated);
    if (!isEditing) clearStorageDraft(CURTAIN_DRAFT_KEY);
    if (showToast) {
      showToast(isEditFlow ? 'પડદા કોટેશન અપડેટ થયું!' : 'પડદા કોટેશન સેવ થયું!');
    }
    if (onQuotesChange) onQuotesChange(updated);
    if (isEditing && onDoneEditing) onDoneEditing();
  };

  const handleDeleteQuotation = (id) => {
    if (onDeleteCurtainQuote) {
      onDeleteCurtainQuote(id);
      return;
    }
    const updated = savedQuotes.filter((q) => q.id !== id);
    setLocalSavedQuotes(updated);
    const savedOk = saveCurtainQuotations(updated);
    if (!savedOk && showToast) {
      showToast('સ્ટોરેજ અપડેટમાં ભૂલ આવી — કૃપા કરી JSON બેકઅપ લો.');
    } else if (showToast) {
      showToast('કોટેશન ડિલીટ થયું.');
    }
    if (onQuotesChange) onQuotesChange(updated);
  };

  const handlePrint = () => {
    exportCurtainPDF(buildRecord(initialQuote?.id || generateId()), showToast, settings);
  };

  const handleWhatsApp = () => {
    const rec = buildRecord(initialQuote?.id || generateId());
    const msg = buildCurtainWhatsAppMessage(rec, settings);
    shareOnWhatsApp({ phone: customer.phone, message: msg, showToast });
  };

  if (viewMode === 'list') {
    return (
      <CurtainList
        quotations={savedQuotes}
        settings={settings}
        onBack={() => setViewMode('calculator')}
        onDelete={handleDeleteQuotation}
        showToast={showToast}
      />
    );
  }

  return (
    <div>
      <div className="form-header no-print">
        <button
          type="button"
          className="back-btn"
          onClick={onBackToHome}
          title="પાછા જાઓ"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <div>
          <h2 className="form-title">
            {isEditing ? 'પડદા કોટેશન સુધારો' : 'પડદા એસ્ટિમેટ'}
          </h2>
        </div>
        <span className="form-badge maroon">
          <CurtainIcon size={14} />
          <span>{cfg.name}</span>
        </span>
        <div style={{ marginLeft: 'auto' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '7px 14px', fontSize: '13px' }}
            onClick={() => setViewMode('list')}
          >
            <QuotesIcon size={16} />
            <span>પડદા કોટેશન ({savedQuotes.length})</span>
          </button>
        </div>
      </div>

      {projectBanner}

      <div className="workspace-grid">
        {/* Left Column: Inputs */}
        <div className="workspace-main">
          <div className="form-card no-print">
            <div className="form-section-title">પડદાનો પ્રકાર અને રૂમ/બારી</div>
            <div className="tab-group curtain-type-tabs" style={{ marginBottom: '14px' }}>
              {Object.keys(CURTAIN_CONFIG).map((key) => {
                const item = CURTAIN_CONFIG[key];
                return (
                  <button
                    key={key}
                    type="button"
                    className={`tab maroon ${currentType === key ? 'active' : ''}`}
                    title={item.englishName}
                    onClick={() => handleSelectType(key)}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>

            <div className="form-row single" style={{ marginBottom: 0 }}>
              <div className="form-group">
                <label>રૂમ / બારીનું નામ (દા.ત. હોલ બારી, બેડરૂમ)</label>
                <input
                  type="text"
                  value={roomName}
                  placeholder="દા.ત. હોલ બારી"
                  onChange={(e) => setRoomName(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="form-card">
            <div className="form-section-title">માપ અને પ્લીટિંગ ({roomName || 'બારી'})</div>
            <div className="form-row three curtain-dims-row" style={{ marginBottom: 0 }}>
              <div className="form-group">
                <label className="dim-label-arrow" htmlFor="curtain-height">
                  <span className="dim-arrow-badge">
                    <ArrowVerticalIcon size={13} />
                  </span>
                  <span>ઊંચાઈ (ઇંચ)</span>
                </label>
                <input
                  id="curtain-height"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  value={measurements.height}
                  placeholder="દા.ત. 84"
                  onChange={(e) =>
                    setMeasurements((prev) => ({ ...prev, height: e.target.value }))
                  }
                />
              </div>
              <div className="form-group">
                <label className="dim-label-arrow" htmlFor="curtain-width">
                  <span className="dim-arrow-badge">
                    <ArrowHorizontalIcon size={13} />
                  </span>
                  <span>લંબાઈ / પહોળાઈ (ઇંચ)</span>
                </label>
                <input
                  id="curtain-width"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  value={measurements.width}
                  placeholder="દા.ત. 60"
                  onChange={(e) =>
                    setMeasurements((prev) => ({ ...prev, width: e.target.value }))
                  }
                />
              </div>
              <div className="form-group curtain-fullness-col">
                <label htmlFor="curtain-fullness">ચપટી</label>
                <input
                  id="curtain-fullness"
                  type="number"
                  inputMode="decimal"
                  step="0.05"
                  min="1"
                  value={measurements.fullness}
                  onChange={(e) =>
                    setMeasurements((prev) => ({
                      ...prev,
                      fullness: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
          </div>

          <CollapsibleCard
            title={`દરો અને ખર્ચ (${cfg.name})`}
            summary="સેટિંગ્સ મુજબ ઓટો-સેટ (બદલવા ટૅપ કરો)"
            defaultOpen={false}
            className="no-print"
          >
            <div className="form-row" style={{ marginBottom: 0 }}>
              {cfg.fields.map((f) => {
                const isLabourField = CURTAIN_LABOUR_FIELD_KEYS.has(f.key);
                const currentVal =
                  dynamicValues[currentType]?.[f.key] !== undefined
                    ? dynamicValues[currentType][f.key]
                    : f.def;
                const evaluatedVal = isLabourField ? evalLabour(currentVal) : currentVal;
                return (
                  <div key={f.key} className="form-group">
                    <label htmlFor={`curtain-dyn-${f.key}`}>{f.label}</label>
                    <input
                      id={`curtain-dyn-${f.key}`}
                      type={isLabourField ? 'text' : 'number'}
                      inputMode={isLabourField ? 'text' : 'decimal'}
                      min={isLabourField ? undefined : '0'}
                      step={isLabourField ? undefined : '0.5'}
                      value={currentVal}
                      onChange={(e) => handleDynamicChange(f.key, e.target.value)}
                    />
                    {isLabourField && isMathExpression(currentVal) && (
                      <div className="dim-hint-text">= {fmtCurtain(evaluatedVal)}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="કમિશન · જીએસટી · બાનું · સ્ટેટસ"
            summary={[
              getStatusMeta(adjustments.status).label,
              num(adjustments.gst) > 0 ? `GST ${adjustments.gst}%` : null,
              num(adjustments.advance) > 0
                ? `બાનું ₹${num(adjustments.advance).toLocaleString('en-IN')}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            defaultOpen={false}
            className="no-print"
          >
            <div className="form-row three compact-three">
              <div className="form-group">
                <label htmlFor="curtain-adj-commission">કમિશન (%)</label>
                <input
                  id="curtain-adj-commission"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.5"
                  value={adjustments.commission}
                  onChange={(e) => handleAdjustmentChange('commission', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="curtain-adj-gst">જીએસટી (%)</label>
                <input
                  id="curtain-adj-gst"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.5"
                  value={adjustments.gst}
                  onChange={(e) => handleAdjustmentChange('gst', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="curtain-adj-discount">ડિસ્કાઉન્ટ (₹)</label>
                <input
                  id="curtain-adj-discount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={adjustments.discount}
                  onChange={(e) => handleAdjustmentChange('discount', e.target.value)}
                />
              </div>
            </div>

            <div className="form-row mobile-stack" style={{ marginBottom: 0, alignItems: 'end' }}>
              <div className="form-group">
                <label htmlFor="curtain-adj-advance">એડવાન્સ / બાનું (₹)</label>
                <input
                  id="curtain-adj-advance"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={adjustments.advance}
                  onChange={(e) => handleAdjustmentChange('advance', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>ઓર્ડર સ્ટેટસ</label>
                <div className="tab-group" style={{ marginBottom: 0 }}>
                  {ORDER_STATUSES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`tab maroon ${adjustments.status === st.id ? 'active' : ''}`}
                      style={{ padding: '7px 10px', fontSize: '12px' }}
                      onClick={() =>
                        setAdjustments((prev) => ({ ...prev, status: st.id }))
                      }
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CollapsibleCard>

          <CustomerForm
            title="ગ્રાહકની વિગતો"
            customerName={customer.name}
            customerPhone={customer.phone}
            quotationDate={customer.date}
            deliveryDate={deliveryDate}
            fabricCode={fabricCode}
            savedCustomers={savedCustomers}
            namePlaceholder="દા.ત. નરેશભાઈ"
            phonePlaceholder="દા.ત. 7984083528"
            onChange={(field, val) => {
              if (field === 'customerName') {
                setCustomer((prev) => ({ ...prev, name: val }));
              } else if (field === 'customerPhone') {
                setCustomer((prev) => ({ ...prev, phone: val }));
              } else if (field === 'quotationDate') {
                setCustomer((prev) => ({ ...prev, date: val }));
              } else if (field === 'deliveryDate') {
                setDeliveryDate(val);
              } else if (field === 'fabricCode') {
                setFabricCode(val);
              }
            }}
          />
        </div>

        {/* Right Column: Sticky Live Summary + Multi-Window List */}
        <aside id="curtain-summary-side" className="workspace-side">
          <div className="sticky-panel">
            {addedWindows.length > 0 && (
              <div className="form-card cart-summary-card">
                <div className="form-section-title">
                  ઉમેરેલા પડદા / બારીઓ ({addedWindows.length})
                </div>
                {addedWindows.map((win) => (
                  <div key={win.id} className="cart-item-pill">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="cart-item-title">
                        {win.roomName} · {win.typeName}
                      </div>
                      <div className="cart-item-amt">
                        {win.measurements?.height || 0}"×{win.measurements?.width || 0}" ·{' '}
                        {fmtCurtain(win.subtotal)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={() => handleEditAddedWindow(win)}
                        title="સુધારો"
                      >
                        <EditIcon size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon-del"
                        onClick={() => handleRemoveAddedWindow(win.id)}
                        title="દૂર કરો"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
                {includeActiveInTotal && (
                  <div className="cart-active-row">
                    <span>હાલની બારી ({roomName || 'નવી'}):</span>
                    <strong>{fmtCurtain(activeSubtotal)}</strong>
                  </div>
                )}
              </div>
            )}

            <div className="totals-card">
              <div className="form-section-title">
                વિગતવાર ગણતરી ({roomName || 'હાલની બારી'})
              </div>
              {activeItems
                .filter((item) => num(item.value) > 0 || item.label.includes('કાપડ'))
                .map((item, idx) => (
                  <div key={idx} className="total-row">
                    <span>{item.label}</span>
                    <span>{fmtCurtain(item.value)}</span>
                  </div>
                ))}

              <div style={{ marginTop: '10px', borderTop: '1px solid var(--border)', paddingTop: '8px' }}>
                {addedWindows.length > 0 && (
                  <div className="total-row">
                    <span>અગાઉની બારીઓ ({addedWindows.length})</span>
                    <span>{fmtCurtain(addedSubtotal)}</span>
                  </div>
                )}
                <TotalsSummaryRows
                  sub={subtotal}
                  commissionPct={adjustments.commission}
                  commissionAmt={commissionAmt}
                  discountAmt={num(adjustments.discount)}
                  gstPct={adjustments.gst}
                  gstAmt={gstAmt}
                  grand={grandTotal}
                  advance={adjustments.advance}
                  grandClassName="curtain"
                  formatter={fmtCurtain}
                />
              </div>

              <div className="side-actions no-print">
                <button
                  type="button"
                  className="btn btn-maroon btn-full"
                  onClick={handleSaveQuotation}
                >
                  <CheckIcon size={17} />
                  <span>{isEditing ? 'કોટેશન અપડેટ કરો' : 'કોટેશન સેવ કરો'}</span>
                </button>
                <div className="calc-util-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <button
                    type="button"
                    className="btn btn-whatsapp"
                    onClick={handleWhatsApp}
                  >
                    <WhatsAppIcon size={16} />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handlePrint}
                  >
                    <PrintIcon size={16} />
                    <span>PDF ડાઉનલોડ</span>
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-full"
                  onClick={handleAddWindow}
                >
                  <PlusIcon size={17} />
                  <span>બીજો પડદો / બારી ઉમેરો</span>
                </button>
                {onAddToMainQuote && !isEditing && (
                  <button
                    type="button"
                    className={`btn ${editingCartItemId ? 'btn-primary' : 'btn-outline'} btn-full`}
                    onClick={handleTransferToCombinedQuote}
                  >
                    <CartPlusIcon size={17} />
                    <span>
                      {editingCartItemId
                        ? 'મુખ્ય કોટેશનમાં પડદા અપડેટ કરો'
                        : 'મુખ્ય કોટેશનમાં ઉમેરો (સોફા + પડદા)'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      <MobileStickyBar
        label="કુલ રકમ"
        value={fmtCurtain(grandTotal)}
        subText={
          num(adjustments.advance) > 0
            ? `બાકી: ${fmtCurtain(Math.max(0, grandTotal - num(adjustments.advance)))}`
            : addedWindows.length > 0
            ? `${addedWindows.length + (includeActiveInTotal ? 1 : 0)} બારી`
            : undefined
        }
        actionLabel={isEditing ? 'અપડેટ કરો' : 'સેવ કરો ✓'}
        onAction={handleSaveQuotation}
        targetSideId="curtain-summary-side"
        variant="maroon"
      />
    </div>
  );
}
