import { useMemo, useRef, useState } from 'react';
import {
  DEFAULT_MATERIAL_DEFAULTS,
  DEFAULT_SETTINGS,
  getMattressCompanies,
  getSofaCompanies,
} from '../../utils/settings';
import {
  buildSettingsSheets,
  downloadSettingsExcel,
  parseSettingsFromExcelBuffer,
  SETTINGS_TAB_LABELS,
} from '../../utils/settingsExcel';
import { getLocalDateStr } from '../../utils/formatters';
import { logError } from '../../utils/logger';
import { REUPHOLSTERY_ITEMS } from '../../constants/services';
import { CURTAIN_CONFIG } from '../../constants/curtainConfig';
import { generateId } from '../../utils/id';
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODELS,
  resetAiQuotaState,
  testGeminiConnection,
} from '../../services/geminiService';
import { useAiQuotaStatus } from '../../hooks/useAiQuotaStatus';
import {
  ArrowLeftIcon,
  BedIcon,
  CheckIcon,
  CopyIcon,
  CurtainIcon,
  DownloadIcon,
  FileTextIcon,
  HomeIcon,
  MattressIcon,
  PlusIcon,
  PrintIcon,
  QuotesIcon,
  RestoreIcon,
  SofaIcon,
  SparklesIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';
import AdminQuotationsPanel from './AdminQuotationsPanel';
import SettingsCloudCard from './SettingsCloudCard';
import SettingsRbacCard from './SettingsRbacCard';
import ConfirmModal from './ConfirmModal';

const BED_SETTINGS_FIELDS = [
  { key: 'kapad_rate', label: 'કાપડ દર (₹ / મીટર)' },
  { key: 'leather_rate', label: 'લેધર દર (₹ / મીટર)' },
  { key: 'foam2_3x6_rate', label: '2" ફોમ 3×6 શીટ (₹ / શીટ)' },
  { key: 'foam2_6x5_rate', label: '2" ફોમ 6×5 શીટ (₹ / શીટ)' },
  { key: 'foam2_6x6_rate', label: '2" ફોમ 6×6 શીટ (₹ / શીટ)' },
  { key: 'foam1_rate', label: '1" ની સીટ 3×6 (₹ / શીટ)' },
  { key: 'fevicol_rate', label: 'ફેવિકોલ દર (₹ / લિટર)' },
  { key: 'stapler_rate', label: 'સ્ટેપલર પિન બોક્સ (₹ / નંગ)' },
  { key: 'bedLabour', label: 'ડિફોલ્ટ બેડ મજૂરી (₹)' },
  { key: 'bedbackLabour', label: 'ડિફોલ્ટ બેડ-બેક મજૂરી (₹)' },
  { key: 'labour', label: 'કસ્ટમ બેડ ફોર્મ મજૂરી (₹)' },
];

function prepareDraft(src) {
  const cloned = structuredClone(src || DEFAULT_SETTINGS);
  cloned.rates = cloned.rates || structuredClone(DEFAULT_SETTINGS.rates);
  cloned.rates.bed = {
    ...DEFAULT_SETTINGS.rates.bed,
    ...(cloned.rates.bed || {}),
  };
  cloned.rates.mattressCompanies = getMattressCompanies(cloned);
  cloned.rates.sofaCompanies = getSofaCompanies(cloned);
  cloned.rates.curtains = cloned.rates.curtains || structuredClone(DEFAULT_SETTINGS.rates.curtains);
  cloned.materialDefaults = {
    ...DEFAULT_MATERIAL_DEFAULTS,
    ...(cloned.materialDefaults || {}),
  };
  cloned.ai = {
    geminiApiKey: String(cloned.ai?.geminiApiKey || ''),
    model: String(cloned.ai?.model || DEFAULT_GEMINI_MODEL),
  };
  return cloned;
}

function sanitizeForSave(draft) {
  const cleanedSofaCompanies = getSofaCompanies(draft).map((c, idx) => ({
    ...c,
    name: String(c.name || '').trim() || `કંપની ${idx + 1}`,
    structureRate: Math.max(0, Number(c.structureRate) || 0),
    upholsteryRate: Math.max(0, Number(c.upholsteryRate) || 0),
  }));

  const cleanedCompanies = getMattressCompanies(draft).map((c, cIdx) => ({
    ...c,
    name: String(c.name || '').trim() || `કંપની ${cIdx + 1}`,
    warranties: c.warranties.map((w, wIdx) => ({
      ...w,
      label: String(w.label || '').trim() || `વોરંટી ${wIdx + 1}`,
      rate4: Math.max(0, Number(w.rate4) || 0),
      rate6: Math.max(0, Number(w.rate6) || 0),
    })),
  }));

  const cleanedReup = {};
  REUPHOLSTERY_ITEMS.forEach((item) => {
    cleanedReup[`${item.key}_rate`] = Math.max(
      0,
      Number(draft.rates?.reupholstery?.[`${item.key}_rate`]) || 0
    );
  });

  const cleanedBed = {};
  BED_SETTINGS_FIELDS.forEach((f) => {
    cleanedBed[f.key] = Math.max(
      0,
      Number(draft.rates?.bed?.[f.key] ?? DEFAULT_SETTINGS.rates.bed[f.key] ?? 0) || 0
    );
  });

  const cleanedCurtains = {};
  Object.keys(CURTAIN_CONFIG).forEach((typeKey) => {
    cleanedCurtains[typeKey] = {};
    CURTAIN_CONFIG[typeKey].fields.forEach((f) => {
      const raw = draft.rates?.curtains?.[typeKey]?.[f.key];
      cleanedCurtains[typeKey][f.key] = Math.max(
        0,
        raw === '' || raw === undefined ? 0 : Number(raw) || 0
      );
    });
  });

  const md = draft.materialDefaults || {};
  const cleanMd = {
    madarpatPano: md.madarpatPano === '90' ? '90' : '60',
    seatDepthInches: Math.max(0, Number(md.seatDepthInches ?? DEFAULT_MATERIAL_DEFAULTS.seatDepthInches) || 0),
    tekoHeightInches: Math.max(0, Number(md.tekoHeightInches ?? DEFAULT_MATERIAL_DEFAULTS.tekoHeightInches) || 0),
    foam1TekoWidthInches: Math.max(0, Number(md.foam1TekoWidthInches ?? DEFAULT_MATERIAL_DEFAULTS.foam1TekoWidthInches) || 0),
    madarpatHandleInches: Math.max(0, Number(md.madarpatHandleInches ?? DEFAULT_MATERIAL_DEFAULTS.madarpatHandleInches) || 0),
    loungerCornerLenInches: Math.max(0, Number(md.loungerCornerLenInches ?? DEFAULT_MATERIAL_DEFAULTS.loungerCornerLenInches) || 0),
    loungerCornerWidthInches: Math.max(0, Number(md.loungerCornerWidthInches ?? DEFAULT_MATERIAL_DEFAULTS.loungerCornerWidthInches) || 0),
    coverHandleInches: Math.max(0, Number(md.coverHandleInches ?? DEFAULT_MATERIAL_DEFAULTS.coverHandleInches) || 0),
  };

  return {
    ...draft,
    shopName: String(draft.shopName || '').trim() || 'Sofa Nirman',
    rates: {
      ...draft.rates,
      structureRate: cleanedSofaCompanies[0]?.structureRate ?? 1950,
      upholsteryRate: cleanedSofaCompanies[0]?.upholsteryRate ?? 1250,
      sofaCompanies: cleanedSofaCompanies,
      coverKapadRate: Math.max(0, Number(draft.rates?.coverKapadRate) || 0),
      coverLabour: Math.max(0, Number(draft.rates?.coverLabour) || 0),
      sofaLabourPerFoot: Math.max(
        0,
        Number(draft.rates?.sofaLabourPerFoot ?? 150) || 0
      ),
      coverStanzoRate: Math.max(0, Number(draft.rates?.coverStanzoRate) || 0),
      coverFevicolRate: Math.max(0, Number(draft.rates?.coverFevicolRate) || 0),
      reupholstery: cleanedReup,
      bed: cleanedBed,
      mattressCompanies: cleanedCompanies,
      curtains: cleanedCurtains,
    },
    materialDefaults: cleanMd,
    ai: {
      geminiApiKey: String(draft.ai?.geminiApiKey || '').trim(),
      model: String(draft.ai?.model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL,
    },
  };
}

export default function SettingsPage({
  settings,
  onSave,
  onSaveAi,
  onBack,
  showToast,
  user = null,
  isAdmin = true,
  cloudSync = null,
  authBusy = false,
  onSignIn,
  onSignOut,
  onSyncNow,
  totalQuotesCount = 0,
  quotations = [],
  curtainQuotations = [],
}) {
  const [draft, setDraft] = useState(() => prepareDraft(settings));
  const [activeTab, setActiveTab] = useState('shop'); // 'shop' | 'sofa' | 'bed' | 'mattress' | 'curtains'
  const [curtainSubTab, setCurtainSubTab] = useState('eyelet');
  const [confirmState, setConfirmState] = useState(null);
  const [showExcelTools, setShowExcelTools] = useState(false);
  const [excelImportPreview, setExcelImportPreview] = useState(null);
  const [showAiKey, setShowAiKey] = useState(false);
  const [editingAiKey, setEditingAiKey] = useState(false);
  const [showKeyOverride, setShowKeyOverride] = useState(() =>
    Boolean(String(settings?.ai?.geminiApiKey || '').trim())
  );
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestMsg, setAiTestMsg] = useState(null);
  const { quotaStatus: aiQuotaStatus, refreshQuotaStatus: refreshAiQuotaStatus } =
    useAiQuotaStatus(draft.ai?.geminiApiKey);
  const excelInputRef = useRef(null);
  const aiInputRef = useRef(null);

  const initialNormalized = useMemo(
    () => JSON.stringify(sanitizeForSave(prepareDraft(settings))),
    [settings]
  );
  const hasChanges = useMemo(
    () => JSON.stringify(sanitizeForSave(draft)) !== initialNormalized,
    [draft, initialNormalized]
  );

  const parseNumInput = (val) => (val === '' ? '' : Number(val));

  const updateShop = (key, val) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const updateMaterialDefault = (key, val) => {
    setDraft((prev) => ({
      ...prev,
      materialDefaults: {
        ...(prev.materialDefaults || DEFAULT_MATERIAL_DEFAULTS),
        [key]: key === 'madarpatPano' ? val : parseNumInput(val),
      },
    }));
  };

  const updateRate = (key, val) => {
    setDraft((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        [key]: parseNumInput(val),
      },
    }));
  };

  const updateReupRate = (key, val) => {
    setDraft((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        reupholstery: {
          ...prev.rates.reupholstery,
          [key]: parseNumInput(val),
        },
      },
    }));
  };

  const updateBedRate = (key, val) => {
    setDraft((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        bed: {
          ...(prev.rates.bed || DEFAULT_SETTINGS.rates.bed),
          [key]: parseNumInput(val),
        },
      },
    }));
  };

  const updateCurtainRate = (typeKey, fieldKey, val) => {
    setDraft((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        curtains: {
          ...(prev.rates.curtains || {}),
          [typeKey]: {
            ...(prev.rates.curtains?.[typeKey] || {}),
            [fieldKey]: parseNumInput(val),
          },
        },
      },
    }));
  };

  const updateSofaCompanies = (updater) => {
    setDraft((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        sofaCompanies: updater(getSofaCompanies(prev)),
      },
    }));
  };

  const handleSofaCompanyChange = (companyId, field, value) => {
    updateSofaCompanies((list) =>
      list.map((c) =>
        c.id === companyId
          ? { ...c, [field]: field === 'name' ? value : parseNumInput(value) }
          : c
      )
    );
  };

  const handleAddSofaCompany = () => {
    const newId = `sofa_comp_${generateId()}`;
    updateSofaCompanies((list) => [
      ...list,
      {
        id: newId,
        name: `નવી કંપની ${list.length + 1}`,
        structureRate: 1950,
        upholsteryRate: 1250,
      },
    ]);
  };

  const handleRemoveSofaCompany = (comp) => {
    setConfirmState({
      title: `"${comp.name}" કંપની દૂર કરવી છે?`,
      message: 'આ સોફા કંપની અને તેના દરો સેટિંગ્સમાંથી દૂર થઈ જશે.',
      danger: true,
      confirmLabel: 'હા, દૂર કરો',
      onConfirm: () => {
        updateSofaCompanies((list) =>
          list.length > 1 ? list.filter((c) => c.id !== comp.id) : list
        );
      },
    });
  };

  const updateMattressCompanies = (updater) => {
    setDraft((prev) => ({
      ...prev,
      rates: {
        ...prev.rates,
        mattressCompanies: updater(getMattressCompanies(prev)),
      },
    }));
  };

  const handleCompanyNameChange = (companyId, name) => {
    updateMattressCompanies((list) =>
      list.map((c) => (c.id === companyId ? { ...c, name } : c))
    );
  };

  const handleAddCompany = () => {
    const newId = `comp_${generateId()}`;
    updateMattressCompanies((list) => [
      ...list,
      {
        id: newId,
        name: `નવી કંપની ${list.length + 1}`,
        warranties: [
          { id: `w_${generateId()}_1`, label: '10 વર્ષ', rate4: 240, rate6: 310 },
          { id: `w_${generateId()}_2`, label: '15 વર્ષ', rate4: 290, rate6: 360 },
        ],
      },
    ]);
  };

  const handleDuplicateCompany = (comp) => {
    const newId = `comp_${generateId()}`;
    updateMattressCompanies((list) => [
      ...list,
      {
        id: newId,
        name: `${comp.name} (નકલ)`,
        warranties: comp.warranties.map((w, idx) => ({
          ...w,
          id: `w_${generateId()}_${idx}`,
        })),
      },
    ]);
  };

  const handleRemoveCompany = (comp) => {
    setConfirmState({
      title: `"${comp.name}" કંપની દૂર કરવી છે?`,
      message: 'આ ગાદલા કંપની અને તેની વોરંટી યાદી દૂર થઈ જશે.',
      danger: true,
      confirmLabel: 'હા, દૂર કરો',
      onConfirm: () => {
        updateMattressCompanies((list) =>
          list.length > 1 ? list.filter((c) => c.id !== comp.id) : list
        );
      },
    });
  };

  const handleWarrantyChange = (companyId, warId, field, value) => {
    updateMattressCompanies((list) =>
      list.map((c) => {
        if (c.id !== companyId) return c;
        return {
          ...c,
          warranties: c.warranties.map((w) => {
            if (w.id !== warId) return w;
            if (field === 'label') return { ...w, label: value };
            return { ...w, [field]: parseNumInput(value) };
          }),
        };
      })
    );
  };

  const handleAddWarranty = (companyId) => {
    updateMattressCompanies((list) =>
      list.map((c) => {
        if (c.id !== companyId) return c;
        return {
          ...c,
          warranties: [
            ...c.warranties,
            {
              id: `w_${generateId()}`,
              label: `${10 + c.warranties.length * 5} વર્ષ`,
              rate4: 250,
              rate6: 320,
            },
          ],
        };
      })
    );
  };

  const handleRemoveWarranty = (companyId, warId) => {
    updateMattressCompanies((list) =>
      list.map((c) => {
        if (c.id !== companyId || c.warranties.length <= 1) return c;
        return {
          ...c,
          warranties: c.warranties.filter((w) => w.id !== warId),
        };
      })
    );
  };

  const handleSaveClick = () => {
    onSave(sanitizeForSave(draft));
  };

  const handleDiscardChanges = () => {
    setDraft(prepareDraft(settings));
  };

  const handleReset = () => {
    setConfirmState({
      title: 'મૂળ દરો પર પાછું લાવવું છે?',
      message: 'બધા દરો અને દુકાનની વિગતો મૂળ દરો પર સેટ થઈ જશે.',
      danger: true,
      confirmLabel: 'હા, રિસેટ કરો',
      onConfirm: () => {
        setDraft((prev) => ({
          ...prepareDraft(DEFAULT_SETTINGS),
          ai: prev.ai,
        }));
      },
    });
  };

  const companies = getMattressCompanies(draft);
  const activeCurtainCfg = CURTAIN_CONFIG[curtainSubTab];
  const printableSheets = useMemo(() => buildSettingsSheets(draft, 'all'), [draft]);

  const handleExcelFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      if (showToast) showToast('Excel ફાઈલ 5 MB થી મોટી છે.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const result = await parseSettingsFromExcelBuffer(buffer, draft);
      setExcelImportPreview(result);
    } catch (err) {
      logError('Excel settings parse failed', err);
      if (showToast) {
        showToast(err?.message || 'Excel ફાઈલ વાંચવામાં ભૂલ આવી.');
      }
    }
  };

  if (!isAdmin) {
    return null;
  }

  const handleApplyExcelImport = () => {
    if (!excelImportPreview?.nextSettings) return;
    const updated = sanitizeForSave(prepareDraft(excelImportPreview.nextSettings));
    setDraft(prepareDraft(updated));
    onSave(updated, { stayOnPage: true, silent: true });
    setExcelImportPreview(null);
    if (showToast) {
      showToast(`${excelImportPreview.changes.length} દરો સફળતાપૂર્વક અપડેટ થયા!`);
    }
  };

  const hasAiKey = Boolean(String(draft.ai?.geminiApiKey || '').trim());

  return (
    <div className="settings-shell">
      <div className="settings-hero no-print">
        <div className="settings-hero-left">
          <button type="button" className="back-btn" onClick={onBack} title="પાછા જાઓ">
            <ArrowLeftIcon size={18} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h2 className="form-title">દુકાન સેટિંગ્સ અને દરો</h2>
            <p className="calc-subtitle">
              બિલ હેડર, મટિરિયલ દરો, Excel રેટ શીટ અને AI કનેક્શન
            </p>
          </div>
        </div>
        {hasChanges ? (
          <div className="settings-hero-save-actions">
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 11px', minHeight: '34px', fontSize: '12px' }}
              onClick={handleDiscardChanges}
            >
              રદ કરો
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '6px 13px', minHeight: '34px', fontSize: '12.5px' }}
              onClick={handleSaveClick}
            >
              <CheckIcon size={14} />
              <span>ફેરફારો સેવ કરો</span>
            </button>
          </div>
        ) : (
          <span className="settings-status-pill saved">
            ✓ બધા દરો સેવ છે
          </span>
        )}
      </div>

      {/* Collapsible Excel Download, Print & Upload Bar (only relevant on shop/rate tabs) */}
      {activeTab !== 'allQuotes' && (
      <div className="settings-excel-bar no-print">
        <button
          type="button"
          className="settings-excel-head-toggle"
          aria-expanded={showExcelTools}
          onClick={() => setShowExcelTools((prev) => !prev)}
        >
          <div className="settings-excel-title">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <FileTextIcon size={15} />
              <span>Excel / A4 પ્રિન્ટ દ્વારા બધા દરો અપડેટ કરો</span>
            </strong>
            <span>
              હાલનો કે બધા ૫ ટેબ Excel માં ડાઉનલોડ, પ્રિન્ટ અથવા અપલોડ કરો
            </span>
          </div>
          <span className="settings-excel-pill">
            {showExcelTools ? 'બંધ કરો ▲' : 'વિકલ્પો ▼'}
          </span>
        </button>

        <div
          className={`collapsible-body ${showExcelTools ? '' : 'is-collapsed'}`}
          style={{ marginTop: 0, paddingTop: '10px' }}
        >
          <div className="settings-excel-actions">
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '8px 12px', fontSize: '12.5px' }}
              onClick={() => downloadSettingsExcel(draft, activeTab, showToast)}
              title={`ફક્ત ${SETTINGS_TAB_LABELS[activeTab] || ''} ડાઉનલોડ કરો`}
            >
              <DownloadIcon size={15} />
              <span>આ ટેબ Excel</span>
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '8px 12px', fontSize: '12.5px' }}
              onClick={() => downloadSettingsExcel(draft, 'all', showToast)}
              title="બધા ૫ ટેબની અલગ-અલગ શીટ સાથે Excel ડાઉનલોડ કરો"
            >
              <DownloadIcon size={15} />
              <span>બધા ૫ ટેબ Excel</span>
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '8px 12px', fontSize: '12.5px' }}
              onClick={() => window.print()}
              title="A4 કાગળ પર રેટ શીટ પ્રિન્ટ કરો"
            >
              <PrintIcon size={15} />
              <span>રેટ શીટ પ્રિન્ટ (A4)</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '8px 12px', fontSize: '12.5px' }}
              onClick={() => excelInputRef.current?.click()}
              title="સુધારેલી .xlsx ફાઈલ અપલોડ કરો"
            >
              <UploadIcon size={15} />
              <span>Excel અપલોડ</span>
            </button>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              style={{ display: 'none' }}
              onChange={handleExcelFileSelected}
            />
          </div>
        </div>
      </div>
      )}

      {/* Category Navigation Segmented Bar */}
      <div className="settings-nav-wrap no-print" role="tablist" aria-label="સેટિંગ્સ વિભાગો">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'shop'}
          className={`settings-nav-pill ${activeTab === 'shop' ? 'active' : ''}`}
          onClick={() => setActiveTab('shop')}
        >
          <span className="settings-nav-icon">
            <HomeIcon size={16} />
          </span>
          <span>દુકાન અને AI</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sofa'}
          className={`settings-nav-pill ${activeTab === 'sofa' ? 'active' : ''}`}
          onClick={() => setActiveTab('sofa')}
        >
          <span className="settings-nav-icon">
            <SofaIcon size={16} />
          </span>
          <span>સોફા અને કવર</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bed'}
          className={`settings-nav-pill ${activeTab === 'bed' ? 'active' : ''}`}
          onClick={() => setActiveTab('bed')}
        >
          <span className="settings-nav-icon">
            <BedIcon size={16} />
          </span>
          <span>બેડ / હેડબોર્ડ</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'mattress'}
          className={`settings-nav-pill ${activeTab === 'mattress' ? 'active' : ''}`}
          onClick={() => setActiveTab('mattress')}
        >
          <span className="settings-nav-icon">
            <MattressIcon size={16} />
          </span>
          <span>ગાદલા</span>
          <span className="settings-nav-count">{companies.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'curtains'}
          className={`settings-nav-pill ${activeTab === 'curtains' ? 'active' : ''}`}
          onClick={() => setActiveTab('curtains')}
        >
          <span className="settings-nav-icon">
            <CurtainIcon size={16} />
          </span>
          <span>પડદા દરો</span>
        </button>
        {user && isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'allQuotes'}
            className={`settings-nav-pill ${activeTab === 'allQuotes' ? 'active' : ''}`}
            onClick={() => setActiveTab('allQuotes')}
          >
            <span className="settings-nav-icon">
              <QuotesIcon size={16} />
            </span>
            <span>બધા યુઝર્સના કોટેશન</span>
          </button>
        )}
      </div>

      {/* Interactive Settings Body (Hidden on A4 Rate Sheet Print) */}
      <div className="no-print">
      {activeTab === 'allQuotes' && user && isAdmin && (
        <AdminQuotationsPanel
          user={user}
          isAdmin={isAdmin}
          showToast={showToast}
          localSofaQuotations={quotations}
          localCurtainQuotations={curtainQuotations}
          cloudSync={cloudSync}
          onSyncNow={onSyncNow}
        />
      )}

      {/* Tab 1: Shop Details + AI Integration + Live Header Preview */}
      {activeTab === 'shop' && (
        <div className="settings-shop-grid">
          <div className="settings-col">
            <div className="form-card settings-card-modern">
              <div className="settings-card-header">
                <div>
                  <div className="form-section-title" style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0 }}>
                    દુકાન / બિલ હેડર વિગતો
                  </div>
                  <p className="settings-card-sub">ગ્રાહકને મોકલાતા PDF અને WhatsApp બિલ પર દેખાતી માહિતી</p>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>દુકાનનું નામ</label>
                  <input
                    type="text"
                    value={draft.shopName || ''}
                    onChange={(e) => updateShop('shopName', e.target.value)}
                    placeholder="દા.ત. Sofa Nirman"
                  />
                </div>
                <div className="form-group">
                  <label>ટેગલાઇન</label>
                  <input
                    type="text"
                    value={draft.shopTagline || ''}
                    onChange={(e) => updateShop('shopTagline', e.target.value)}
                    placeholder="દા.ત. સોફા, બેડ અને પડદાનું વિશ્વસનીય ફર્નિશિંગ"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>ફોન નંબર (બિલ પર બતાવવા માટે)</label>
                  <input
                    type="text"
                    value={draft.shopPhone || ''}
                    onChange={(e) => updateShop('shopPhone', e.target.value)}
                    placeholder="દા.ત. 7984083528"
                  />
                </div>
                <div className="form-group">
                  <label>સરનામું / શહેર</label>
                  <input
                    type="text"
                    value={draft.shopAddress || ''}
                    onChange={(e) => updateShop('shopAddress', e.target.value)}
                    placeholder="દા.ત. અમદાવાદ"
                  />
                </div>
              </div>

              <div className="form-row single" style={{ marginBottom: 0 }}>
                <div className="form-group">
                  <label>બિલ નીચેની નોંધ (શરતો / નોટ)</label>
                  <input
                    type="text"
                    value={draft.quoteNote || ''}
                    onChange={(e) => updateShop('quoteNote', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="form-card settings-card-modern settings-bill-preview-card">
              <div className="form-section-title">બિલ અને PDF હેડર પ્રિવ્યૂ</div>
              <div className="settings-receipt-preview">
                <div className="logo-text">{draft.shopName || 'Sofa Nirman'}</div>
                <div className="sub">
                  {draft.shopTagline || 'સોફા, બેડ અને પડદાનું વિશ્વસનીય ફર્નિશિંગ'}
                </div>
                {(draft.shopPhone || draft.shopAddress) && (
                  <div className="sub meta">
                    {[draft.shopPhone, draft.shopAddress].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
            </div>

            <SettingsRbacCard user={user} isAdmin={isAdmin} showToast={showToast} />
          </div>

          <div className="settings-col">
            <SettingsCloudCard
              user={user}
              cloudSync={cloudSync}
              authBusy={authBusy}
              totalQuotesCount={totalQuotesCount}
              onSyncNow={onSyncNow}
              onSignOut={onSignOut}
              onSignIn={onSignIn}
            />

            <div className="form-card settings-card-modern settings-ai-card">
              <div className="settings-card-header">
                <div>
                  <div className="form-section-title" style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <SparklesIcon size={16} />
                    <span>AI સહાયક (Google Gemini API)</span>
                  </div>
                  <p className="settings-card-sub">
                    ચિઠ્ઠી સ્કેન, વોઇસ નોટ અને રૂમ ફોટો કલર સલાહ માટે (Hybrid મોડ)
                  </p>
                </div>
                <span
                  className={`settings-ai-badge ${
                    aiQuotaStatus.exhausted ? 'exhausted' : 'ready'
                  }`}
                >
                  {aiQuotaStatus.exhausted
                    ? '⛔ ફ્રી લિમિટ પૂર્ણ'
                    : hasAiKey
                      ? '✓ પર્સનલ Key સક્રિય'
                      : '✓ સર્વર AI (Netlify)'}
                </span>
              </div>

              <div className="settings-ai-usage-row">
                <span>
                  આજનો ફ્રી ટેસ્ટ વપરાશ:{' '}
                  <strong>
                    {aiQuotaStatus.used} / {aiQuotaStatus.limit}
                  </strong>
                </span>
                <span className="settings-ai-mode-label">
                  મોડ: {hasAiKey ? 'વ્યક્તિગત બ્રાઉઝર Key' : 'Netlify સર્વર Proxy'}
                </span>
              </div>

              {aiQuotaStatus.exhausted && (
                <div className="settings-ai-quota-alert">
                  <p>{aiQuotaStatus.reason}</p>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '4px 10px', fontSize: '11.5px', minHeight: 'unset' }}
                    onClick={() => {
                      resetAiQuotaState();
                      refreshAiQuotaStatus();
                      setAiTestMsg(null);
                      showToast?.('AI ટેસ્ટ લિમિટ રીસેટ થઈ છે.');
                    }}
                  >
                    લિમિટ રીસેટ કરો
                  </button>
                </div>
              )}

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label>AI મોડેલ પસંદ કરો</label>
                <div className="tab-group" style={{ marginBottom: 0 }}>
                  {GEMINI_MODELS.map((m) => {
                    const active = (draft.ai?.model || DEFAULT_GEMINI_MODEL) === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={`tab ${active ? 'active' : ''}`}
                        onClick={() => {
                          const nextAi = { ...(draft.ai || {}), model: m.id };
                          setAiTestMsg(null);
                          setDraft((prev) => ({ ...prev, ai: nextAi }));
                          onSaveAi?.(nextAi);
                        }}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="settings-ai-override-box">
                <div className="settings-ai-override-head">
                  <button
                    type="button"
                    className="settings-ai-override-toggle"
                    onClick={() => setShowKeyOverride((prev) => !prev)}
                  >
                    {showKeyOverride ? '▾' : '▸'} વૈકલ્પિક પર્સનલ Key (Override)
                  </button>
                  {hasAiKey && (
                    <button
                      type="button"
                      className="settings-ai-clear-btn"
                      onClick={() => {
                        const nextAi = { ...(draft.ai || {}), geminiApiKey: '' };
                        if (aiQuotaStatus.expired) resetAiQuotaState();
                        setAiTestMsg(null);
                        setShowAiKey(false);
                        setEditingAiKey(false);
                        setShowKeyOverride(false);
                        setDraft((prev) => ({ ...prev, ai: nextAi }));
                        onSaveAi?.(nextAi);
                        showToast?.('પર્સનલ Key હટાવી — હવે Netlify સર્વર Key વપરાશે.');
                      }}
                    >
                      Key હટાવો (Netlify વાપરો)
                    </button>
                  )}
                </div>

                {showKeyOverride && (
                  <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label htmlFor="ai-studio-setting">Gemini API Key (વૈકલ્પિક)</label>
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="settings-ai-link"
                      >
                        મફત Key મેળવો ↗
                      </a>
                    </div>
                    <div className="settings-key-input-wrap">
                      {!showAiKey && !editingAiKey && hasAiKey ? (
                        <div
                          role="textbox"
                          tabIndex={0}
                          aria-label="Gemini API Key"
                          className="settings-key-mask-box"
                          onClick={() => {
                            setEditingAiKey(true);
                            setTimeout(() => aiInputRef.current?.focus(), 0);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setEditingAiKey(true);
                              setTimeout(() => aiInputRef.current?.focus(), 0);
                            }
                          }}
                        >
                          <span>
                            {`${String(draft.ai?.geminiApiKey || '').slice(0, 4)}••••••••••••${String(draft.ai?.geminiApiKey || '').slice(-4)}`}
                          </span>
                        </div>
                      ) : (
                        <textarea
                          ref={aiInputRef}
                          id="ai-studio-setting"
                          name="studio_config_ref"
                          rows={1}
                          className="settings-studio-textarea"
                          autoComplete="off"
                          spellCheck={false}
                          value={draft.ai?.geminiApiKey || ''}
                          placeholder="ખાલી રાખો તો Netlify સર્વર Key વપરાશે..."
                          onFocus={() => setEditingAiKey(true)}
                          onBlur={() => setEditingAiKey(false)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const cleanKey = e.target.value.replace(/[\r\n]+/g, '');
                            const nextAi = {
                              ...(draft.ai || {}),
                              geminiApiKey: cleanKey,
                            };
                            if (aiQuotaStatus.expired) resetAiQuotaState();
                            setAiTestMsg(null);
                            setDraft((prev) => ({ ...prev, ai: nextAi }));
                            onSaveAi?.(nextAi);
                          }}
                        />
                      )}
                      <button
                        type="button"
                        className="settings-key-eye-btn"
                        onClick={() => {
                          setShowAiKey((p) => !p);
                          setEditingAiKey(true);
                        }}
                      >
                        {showAiKey ? 'છુપાવો' : 'જુઓ'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="settings-ai-footer">
                <span className="settings-privacy-note">
                  {hasAiKey
                    ? '🔒 પર્સનલ Key ફક્ત તમારા બ્રાઉઝરમાં સેવ રહે છે.'
                    : '🔒 Netlify સર્વર Key બધા સ્ટાફ માટે સુરક્ષિત રીતે કાર્યરત છે.'}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={testingAi || aiQuotaStatus.exhausted}
                  style={{ padding: '7px 14px', fontSize: '12.5px' }}
                  onClick={async () => {
                    setTestingAi(true);
                    setAiTestMsg(null);
                    try {
                      const ok = await testGeminiConnection(
                        draft.ai?.geminiApiKey,
                        draft.ai?.model
                      );
                      const msg = ok ? 'Gemini AI કનેક્શન સફળ!' : 'કનેક્શન તપાસો.';
                      setAiTestMsg({ ok, text: msg });
                      if (showToast) showToast(msg);
                    } catch (err) {
                      const errText = err.message || 'કનેક્શન નિષ્ફળ ગયું.';
                      setAiTestMsg({ ok: false, text: errText });
                      if (showToast) showToast(errText);
                    } finally {
                      refreshAiQuotaStatus();
                      setTestingAi(false);
                    }
                  }}
                >
                  {aiQuotaStatus.exhausted
                    ? 'ફ્રી લિમિટ પૂર્ણ'
                    : testingAi
                      ? 'તપાસ ચાલુ...'
                      : 'કનેક્શન ટેસ્ટ'}
                </button>
              </div>

              {aiTestMsg && (
                <div className={`settings-ai-feedback ${aiTestMsg.ok ? 'ok' : 'err'}`}>
                  {aiTestMsg.text}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Sofa, Cover & Reupholstery Rates */}
      {activeTab === 'sofa' && (
        <>
          <div className="form-card">
            <div
              className="form-section-title"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <span>નવા સોફા ડિફોલ્ટ દરો — કંપની મુજબ (₹ / ફૂટ)</span>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '4px 10px', fontSize: '12px' }}
                onClick={handleAddSofaCompany}
              >
                <PlusIcon size={13} />
                <span>નવી કંપની ઉમેરો</span>
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {getSofaCompanies(draft).map((comp) => (
                <div
                  key={comp.id}
                  className="mattress-company-box"
                >
                  <div
                    style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center',
                      marginBottom: '10px',
                    }}
                  >
                    <div className="form-group" style={{ flex: 1, margin: 0 }}>
                      <input
                        type="text"
                        value={comp.name}
                        onChange={(e) =>
                          handleSofaCompanyChange(comp.id, 'name', e.target.value)
                        }
                        placeholder="દા.ત. Kurlon"
                        aria-label="સોફા કંપનીનું નામ"
                        style={{ fontWeight: 600 }}
                      />
                    </div>
                    {getSofaCompanies(draft).length > 1 && (
                      <button
                        type="button"
                        className="btn-icon-del"
                        onClick={() => handleRemoveSofaCompany(comp)}
                        title="કંપની દૂર કરો"
                      >
                        <TrashIcon size={15} />
                      </button>
                    )}
                  </div>
                  <div className="form-row" style={{ marginBottom: 0 }}>
                    <div className="form-group">
                      <label>સ્ટ્રક્ચર સાથે (₹/ફૂટ)</label>
                      <input
                        type="number"
                        min="0"
                        value={comp.structureRate}
                        onChange={(e) =>
                          handleSofaCompanyChange(
                            comp.id,
                            'structureRate',
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label>માલસામાન સાથે (₹/ફૂટ)</label>
                      <input
                        type="number"
                        min="0"
                        value={comp.upholsteryRate}
                        onChange={(e) =>
                          handleSofaCompanyChange(
                            comp.id,
                            'upholsteryRate',
                            e.target.value
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-card">
            <div className="form-section-title">સોફા કવર ડિફોલ્ટ દરો (₹)</div>
            <div className="form-row" style={{ marginBottom: 0 }}>
              <div className="form-group">
                <label>કાપડ દર (₹ / મીટર)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.rates.coverKapadRate}
                  onChange={(e) => updateRate('coverKapadRate', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>કવર મજૂરી (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.rates.coverLabour}
                  onChange={(e) => updateRate('coverLabour', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>15mm સ્ટેન્ઝો દર (₹ / મીટર)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.rates.coverStanzoRate}
                  onChange={(e) => updateRate('coverStanzoRate', e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>ફેવિકોલ દર (₹ / લિટર)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.rates.coverFevicolRate}
                  onChange={(e) => updateRate('coverFevicolRate', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="form-card">
            <div className="form-section-title">
              જૂના સોફા મઢવા માટે મટિરિયલ દરો (₹)
            </div>
            <div className="form-row" style={{ marginBottom: 0 }}>
              {REUPHOLSTERY_ITEMS.map((item) => (
                <div key={item.key} className="form-group">
                  <label>
                    {item.label} ({item.unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={draft.rates.reupholstery[`${item.key}_rate`] ?? ''}
                    onChange={(e) =>
                      updateReupRate(`${item.key}_rate`, e.target.value)
                    }
                  />
                </div>
              ))}
              <div className="form-group">
                <label>સોફા મજૂરી (₹ / ફૂટ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.rates.sofaLabourPerFoot ?? 150}
                  onChange={(e) => updateRate('sofaLabourPerFoot', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="form-card">
            <div className="form-section-title">
              સોફા મટિરિયલ કેલ્ક્યુલેટર ડિફોલ્ટ માપ
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label className="sub-label">માદરપાટનો ડિફોલ્ટ પનો</label>
              <div className="tab-group" style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  className={`tab ${
                    (draft.materialDefaults?.madarpatPano || '60') === '60'
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => updateMaterialDefault('madarpatPano', '60')}
                >
                  60" પનો (2 લાઈન)
                </button>
                <button
                  type="button"
                  className={`tab ${
                    draft.materialDefaults?.madarpatPano === '90' ? 'active' : ''
                  }`}
                  onClick={() => updateMaterialDefault('madarpatPano', '90')}
                >
                  90" પનો (3 લાઈન)
                </button>
              </div>
            </div>
            <div className="form-row" style={{ marginBottom: 0 }}>
              <div className="form-group">
                <label>4" બેઠક પહોળાઈ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.seatDepthInches ?? 24}
                  onChange={(e) =>
                    updateMaterialDefault('seatDepthInches', e.target.value)
                  }
                />
              </div>
              <div className="form-group">
                <label>2" ટેકો ઊંચાઈ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.tekoHeightInches ?? 15}
                  onChange={(e) =>
                    updateMaterialDefault('tekoHeightInches', e.target.value)
                  }
                />
              </div>
              <div className="form-group">
                <label>1" ટેકો પટ્ટો પહોળાઈ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.foam1TekoWidthInches ?? 22}
                  onChange={(e) =>
                    updateMaterialDefault('foam1TekoWidthInches', e.target.value)
                  }
                />
              </div>
              <div className="form-group">
                <label>માદરપાટ હેન્ડલ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.madarpatHandleInches ?? 10}
                  onChange={(e) =>
                    updateMaterialDefault('madarpatHandleInches', e.target.value)
                  }
                />
              </div>
              <div className="form-group">
                <label>લોન્જર ખૂણા લંબાઈ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.loungerCornerLenInches ?? 18}
                  onChange={(e) =>
                    updateMaterialDefault('loungerCornerLenInches', e.target.value)
                  }
                />
              </div>
              <div className="form-group">
                <label>લોન્જર ખૂણા પહોળાઈ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.loungerCornerWidthInches ?? 30}
                  onChange={(e) =>
                    updateMaterialDefault('loungerCornerWidthInches', e.target.value)
                  }
                />
              </div>
              <div className="form-group">
                <label>કવર હેન્ડલ લંબાઈ (ઇંચ)</label>
                <input
                  type="number"
                  min="0"
                  value={draft.materialDefaults?.coverHandleInches ?? 28}
                  onChange={(e) =>
                    updateMaterialDefault('coverHandleInches', e.target.value)
                  }
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Tab 3: Mattress Companies, Custom Warranties & Rates */}
      {activeTab === 'mattress' && (
        <div className="form-card">
          <div className="mattress-settings-head">
            <div>
              <div className="form-section-title" style={{ marginBottom: '2px', borderBottom: 'none', paddingBottom: 0 }}>
                ગાદલા કંપનીઓ, વોરંટી અને દરો (₹ / ફૂટ)
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text3)' }}>
                દરેક કંપનીનું નામ, વોરંટી વર્ષ અને 4"/6" ના દરો અહીંથી અપડેટ કરો
              </div>
            </div>
            <button
              type="button"
              className="btn btn-purple"
              style={{ padding: '7px 13px', minHeight: '36px', fontSize: '12.5px' }}
              onClick={handleAddCompany}
            >
              <PlusIcon size={15} />
              <span>નવી કંપની ઉમેરો</span>
            </button>
          </div>

          <div className="mattress-companies-list">
            {companies.map((comp, cIdx) => (
              <div key={comp.id} className="mattress-company-box">
                <div className="mattress-company-top">
                  <span className="sec-num" style={{ background: 'var(--purple)' }}>
                    #{cIdx + 1}
                  </span>
                  <div className="form-group" style={{ flex: 1, margin: 0 }}>
                    <label>કંપનીનું નામ</label>
                    <input
                      type="text"
                      value={comp.name}
                      placeholder="દા.ત. Sleepwell"
                      onChange={(e) =>
                        handleCompanyNameChange(comp.id, e.target.value)
                      }
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignSelf: 'end', marginBottom: '2px' }}>
                    <button
                      type="button"
                      className="btn-mini"
                      style={{ minHeight: '34px' }}
                      onClick={() => handleDuplicateCompany(comp)}
                      title="આ કંપનીની નકલ બનાવો"
                    >
                      <CopyIcon size={13} />
                      <span>નકલ</span>
                    </button>
                    {companies.length > 1 && (
                      <button
                        type="button"
                        className="btn-icon-del"
                        style={{ width: '34px', height: '34px' }}
                        onClick={() => handleRemoveCompany(comp)}
                        title="કંપની દૂર કરો"
                      >
                        <TrashIcon size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mattress-war-headers">
                  <span>વોરંટી (નામ / વર્ષ)</span>
                  <span>4 Inch (₹/ft)</span>
                  <span>6 Inch (₹/ft)</span>
                  <span />
                </div>

                {comp.warranties.map((w) => (
                  <div key={w.id} className="mattress-war-row">
                    <div className="form-group mwar-label" style={{ margin: 0 }}>
                      <span className="mobile-field-tag">વોરંટી</span>
                      <input
                        type="text"
                        value={w.label}
                        placeholder="દા.ત. 10 વર્ષ"
                        onChange={(e) =>
                          handleWarrantyChange(comp.id, w.id, 'label', e.target.value)
                        }
                      />
                    </div>
                    <div className="form-group mwar-r4" style={{ margin: 0 }}>
                      <span className="mobile-field-tag">4 Inch (₹/ft)</span>
                      <input
                        type="number"
                        min="0"
                        value={w.rate4}
                        onChange={(e) =>
                          handleWarrantyChange(comp.id, w.id, 'rate4', e.target.value)
                        }
                      />
                    </div>
                    <div className="form-group mwar-r6" style={{ margin: 0 }}>
                      <span className="mobile-field-tag">6 Inch (₹/ft)</span>
                      <input
                        type="number"
                        min="0"
                        value={w.rate6}
                        onChange={(e) =>
                          handleWarrantyChange(comp.id, w.id, 'rate6', e.target.value)
                        }
                      />
                    </div>
                    <div className="mwar-del">
                      {comp.warranties.length > 1 && (
                        <button
                          type="button"
                          className="btn-icon-del"
                          onClick={() => handleRemoveWarranty(comp.id, w.id)}
                          title="વોરંટી દૂર કરો"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  className="btn-mini"
                  style={{ marginTop: '8px' }}
                  onClick={() => handleAddWarranty(comp.id)}
                >
                  <PlusIcon size={13} />
                  <span>વોરંટી ઉમેરો</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Curtain Default Rates */}
      {activeTab === 'curtains' && (
        <div className="form-card">
          <div className="form-section-title">પડદા ડિફોલ્ટ દરો (₹)</div>
          <div className="tab-group">
            {Object.keys(CURTAIN_CONFIG).map((key) => (
              <button
                key={key}
                type="button"
                className={`tab maroon ${curtainSubTab === key ? 'active' : ''}`}
                onClick={() => setCurtainSubTab(key)}
              >
                {CURTAIN_CONFIG[key].name}
              </button>
            ))}
          </div>

          <div className="form-row" style={{ marginBottom: 0 }}>
            {activeCurtainCfg.fields.map((f) => {
              const curVal =
                draft.rates?.curtains?.[curtainSubTab]?.[f.key] !== undefined
                  ? draft.rates.curtains[curtainSubTab][f.key]
                  : f.def;
              return (
                <div key={f.key} className="form-group">
                  <label>{f.label}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={curVal}
                    onChange={(e) =>
                      updateCurtainRate(curtainSubTab, f.key, e.target.value)
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 5: Bed / Headboard Default Rates */}
      {activeTab === 'bed' && (
        <div className="form-card">
          <div className="form-section-title">
            બેડ / હેડબોર્ડ મટિરિયલ અને મજૂરી દરો (₹)
          </div>
          <div className="form-row" style={{ marginBottom: 0 }}>
            {BED_SETTINGS_FIELDS.map((field) => (
              <div key={field.key} className="form-group">
                <label>{field.label}</label>
                <input
                  type="number"
                  min="0"
                  value={draft.rates?.bed?.[field.key] ?? ''}
                  onChange={(e) => updateBedRate(field.key, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      </div>

      {/* Clean A4 Printable Rate Sheet (Visible Only When Printing) */}
      <div className="rate-sheet-print-only">
        <div className="print-only-header">
          <h2>{draft.shopName || 'Sofa Nirman'} — બજાર રેટ શીટ</h2>
          <p>તારીખ: {getLocalDateStr()} · જૂના દરો સામે ખાલી ખાનામાં નવા બજાર દરો લખો</p>
        </div>
        {printableSheets.map((sheet) => {
          const headerCells = sheet.rows[0]?.slice(1) || [];
          const bodyRows = sheet.rows.slice(1);
          return (
            <div key={sheet.id} className="rate-sheet-section">
              <h3>{sheet.title}</h3>
              <table className="rate-sheet-table">
                <thead>
                  <tr>
                    {headerCells.map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bodyRows.map((r, rIdx) => (
                    <tr key={`${sheet.id}-${rIdx}`}>
                      {r.slice(1).map((cell, cIdx) => {
                        const actualCol = cIdx + 1;
                        const isNewCol = (sheet.editableCols || []).includes(actualCol);
                        return (
                          <td
                            key={cIdx}
                            className={isNewCol ? 'rate-sheet-new-col' : undefined}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      {/* Bottom Actions */}
      {activeTab !== 'allQuotes' && (
      <div className="settings-footer-actions no-print">
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={handleSaveClick}
        >
          <CheckIcon size={17} />
          <span>સેટિંગ્સ સેવ કરો</span>
        </button>
        <div className="settings-footer-subrow">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
          >
            <RestoreIcon size={16} />
            <span>ડિફોલ્ટ રિસેટ કરો</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={onBack}>
            <span>પાછા જાઓ</span>
          </button>
        </div>
      </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'હા, આગળ વધો'}
        cancelLabel="રદ કરો"
        danger={Boolean(confirmState?.danger)}
        onConfirm={() => {
          const fn = confirmState?.onConfirm;
          setConfirmState(null);
          fn?.();
        }}
        onCancel={() => setConfirmState(null)}
      />

      {excelImportPreview && (
        <div
          className="cart-confirm-overlay no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="excel-import-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExcelImportPreview(null);
          }}
        >
          <div className="cart-confirm-modal" style={{ maxWidth: '480px' }}>
            <h3 id="excel-import-title">Excel દરો અપડેટ પ્રિવ્યૂ</h3>
            <p style={{ marginBottom: '8px' }}>
              {excelImportPreview.changes.length > 0
                ? `કુલ ${excelImportPreview.changes.length} દરોમાં ફેરફાર મળ્યા છે (ખાલી ખાનામાં જૂનો ભાવ યથાવત રહેશે):`
                : 'ફાઈલ માન્ય છે, પરંતુ "નવો દર" કોલમમાં કોઈ નવો ફેરફાર મળ્યો નથી.'}
            </p>

            {excelImportPreview.warnings.length > 0 && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '12px',
                  marginBottom: '8px',
                }}
              >
                {excelImportPreview.warnings.slice(0, 4).map((w, idx) => (
                  <div key={idx}>• {w}</div>
                ))}
              </div>
            )}

            {excelImportPreview.changes.length > 0 && (
              <div className="excel-preview-list">
                {excelImportPreview.changes.map((chg, idx) => (
                  <div key={idx} className="excel-preview-row">
                    <span>
                      <strong>{chg.section}</strong> · {chg.label}
                    </span>
                    <span className="excel-preview-diff">
                      {chg.oldValue} → {chg.newValue}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="cart-confirm-actions">
              {excelImportPreview.changes.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={handleApplyExcelImport}
                >
                  <CheckIcon size={16} />
                  <span>{excelImportPreview.changes.length} ફેરફાર લાગુ કરો અને સેવ કરો</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={() => setExcelImportPreview(null)}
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
