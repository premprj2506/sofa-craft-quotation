import { useMemo, useState } from 'react';
import {
  BED_INCHES_PER_METER,
  BED_FOAM1_SHEET_SQIN,
  buildBedListEntry,
  calculateBedMaterial,
  calculateBedbackMaterial,
  calculateCombinedBedMaterial,
  estimateBedMaterialCost,
  round2,
  summarizeBedEntries,
} from '../../utils/bedMaterialCalculator';
import { feetToInches, fmt, num } from '../../utils/formatters';
import { generateId } from '../../utils/id';
import { exportBedMaterialPDF } from '../../utils/pdfExport';
import {
  buildBedMaterialWhatsAppMessage,
  shareWithOptions,
} from '../../utils/whatsappShare';
import {
  BED_MATERIAL_DRAFT_KEY,
  loadStorageDraft,
  clearStorageDraft,
} from '../../utils/storage';
import { useAutoSaveDraft } from '../../hooks/useAutoSaveDraft';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BedIcon,
  EditIcon,
  PlusIcon,
  PrintIcon,
  RestoreIcon,
  ShareIcon,
} from '../common/Icons';
import MobileStickyBar from '../common/MobileStickyBar';
import MaterialToolSwitcher from '../common/MaterialToolSwitcher';
import BedSectionForm from './BedSectionForm';
import BedbackSectionForm from './BedbackSectionForm';

const INITIAL_BEDBACK_STATE = {
  bedbackType: 'sidho',
  materialType: 'kapad',
  widthInches: '100',
  heightInches: '36',
  bedbackCount: '1',
  sidhoMultiPart: false,
  sidhoParts: [
    { id: 's1', width: '72', height: '26' },
    { id: 's2', width: '28', height: '36' },
  ],
  bhagMode: 'equal',
  bhagPartWidth: '6',
  bhagPartHeight: '26',
  bhagCount: '12',
  bhagGroups: [
    { id: 'g1', count: '6', width: '6', height: '26' },
    { id: 'g2', count: '1', width: '36', height: '26' },
  ],
  tankaBoxWidth: '6',
  tankaBoxHeight: '6.5',
  customKapadMeters: '2',
  customFoamAllowance: 5,
};

function renderFoam2SheetsGrid(foam2) {
  const bestId = foam2.bestSheet?.id;
  return (
    <div className="foam-sheets-grid">
      {foam2.sheets.map((sh) => {
        const isBest = sh.id === bestId;
        return (
          <div key={sh.id} className={`foam-sheet-chip ${isBest ? 'best' : ''}`}>
            <div className="fsc-top">
              <span>{sh.label}</span>
              {isBest && <span className="fsc-badge">શ્રેષ્ઠ</span>}
            </div>
            <div className="fsc-qty">
              {sh.sheetsNeeded} શીટ ({sh.totalSheetSqft}')
            </div>
            <div className="fsc-waste">વધેલ: {sh.wasteSqft}'</div>
          </div>
        );
      })}
    </div>
  );
}

function renderFoam2DetailCard(foam2, count = 1, title = '2" ફોમ શીટ') {
  return (
    <div className="foam-summary-box">
      <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
        <span>{title}</span>
        <strong>{foam2.totalFoamSqft.toFixed(2)} ચો.ફૂટ</strong>
      </div>
      {foam2.foamPieces.map((fp, idx) => (
        <div key={`f2-${idx}`} className="mat-line-detail">
          <span>
            {fp.label} ({fp.baseW}+{fp.allowance}" × {fp.baseH}+{fp.allowance}" = {fp.cutW}" ×{' '}
            {fp.cutH}"{count > 1 ? ` × ${count}` : ''})
          </span>
          <strong>{fp.sqft.toFixed(2)} ચો.ફૂટ</strong>
        </div>
      ))}
      {renderFoam2SheetsGrid(foam2)}
    </div>
  );
}

export default function BedMaterialCalculator({
  onBackToHome,
  onSwitchCalculator,
  onTransferToQuote,
  onTransferBatchToQuote,
  settings,
  showToast,
  activeCustomerName = '',
  projectBanner = null,
}) {
  const [draft] = useState(() => loadStorageDraft(BED_MATERIAL_DRAFT_KEY));
  const [workType, setWorkType] = useState(draft?.workType || 'bed'); // 'bed' | 'bedback' | 'combine'
  const [roomName, setRoomName] = useState(draft?.roomName || '');
  const [addedEntries, setAddedEntries] = useState(() =>
    Array.isArray(draft?.addedEntries) ? draft.addedEntries : []
  );

  // Bed state
  const [bedUnit, setBedUnit] = useState(draft?.bedUnit === 'in' ? 'in' : 'ft'); // 'ft' | 'in'
  const [lengthFt, setLengthFt] = useState(draft?.lengthFt ?? '6');
  const [widthFt, setWidthFt] = useState(draft?.widthFt ?? '5');
  const [lengthInches, setLengthInches] = useState(draft?.lengthInches ?? '72');
  const [widthInches, setWidthInches] = useState(draft?.widthInches ?? '60');
  const [pattaHeightInches, setPattaHeightInches] = useState(draft?.pattaHeightInches ?? '13');
  const [designType, setDesignType] = useState(draft?.designType || 'simple');
  const [bedCount, setBedCount] = useState(draft?.bedCount ?? '1');

  // Bedback state
  const [bedbackState, setBedbackState] = useState(() =>
    draft?.bedbackState
      ? { ...INITIAL_BEDBACK_STATE, ...draft.bedbackState }
      : INITIAL_BEDBACK_STATE
  );

  const draftSnapshot = useMemo(
    () => ({
      workType,
      roomName,
      addedEntries,
      bedUnit,
      lengthFt,
      widthFt,
      lengthInches,
      widthInches,
      pattaHeightInches,
      designType,
      bedCount,
      bedbackState,
    }),
    [
      workType,
      roomName,
      addedEntries,
      bedUnit,
      lengthFt,
      widthFt,
      lengthInches,
      widthInches,
      pattaHeightInches,
      designType,
      bedCount,
      bedbackState,
    ]
  );

  useAutoSaveDraft(BED_MATERIAL_DRAFT_KEY, draftSnapshot, true);

  const [showDetails, setShowDetails] = useState(false);
  const [showCostHelper, setShowCostHelper] = useState(false);

  const updateBedbackField = (field, value) => {
    setBedbackState((prev) => ({ ...prev, [field]: value }));
  };

  const handleBedUnitChange = (nextUnit) => {
    if (nextUnit === bedUnit) return;
    setBedUnit(nextUnit);
    if (nextUnit === 'in') {
      setLengthInches(lengthFt === '' ? '' : String(feetToInches(lengthFt)));
      setWidthInches(widthFt === '' ? '' : String(feetToInches(widthFt)));
    } else {
      setLengthFt(lengthInches === '' ? '' : String(round2(num(lengthInches) / 12)));
      setWidthFt(widthInches === '' ? '' : String(round2(num(widthInches) / 12)));
    }
  };

  const handleBedLengthChange = (val) => {
    if (bedUnit === 'in') {
      setLengthInches(val);
      setLengthFt(val === '' ? '' : String(round2(num(val) / 12)));
    } else {
      setLengthFt(val);
      setLengthInches(val === '' ? '' : String(feetToInches(val)));
    }
  };

  const handleBedWidthChange = (val) => {
    if (bedUnit === 'in') {
      setWidthInches(val);
      setWidthFt(val === '' ? '' : String(round2(num(val) / 12)));
    } else {
      setWidthFt(val);
      setWidthInches(val === '' ? '' : String(feetToInches(val)));
    }
  };

  const bedParams = useMemo(
    () => ({
      lengthFt,
      widthFt,
      lengthInches: bedUnit === 'in' ? lengthInches : undefined,
      widthInches: bedUnit === 'in' ? widthInches : undefined,
      pattaHeightInches,
      designType,
      bedCount,
    }),
    [bedUnit, lengthFt, widthFt, lengthInches, widthInches, pattaHeightInches, designType, bedCount]
  );

  const bedResult = useMemo(() => calculateBedMaterial(bedParams), [bedParams]);

  const bedbackResult = useMemo(
    () => calculateBedbackMaterial(bedbackState),
    [bedbackState]
  );

  const combineResult = useMemo(
    () =>
      calculateCombinedBedMaterial({
        bedParams,
        bedbackParams: bedbackState,
      }),
    [bedParams, bedbackState]
  );

  const handleReset = () => {
    clearStorageDraft(BED_MATERIAL_DRAFT_KEY);
    setRoomName('');
    setAddedEntries([]);
    setBedUnit('ft');
    setLengthFt('6');
    setWidthFt('5');
    setLengthInches('72');
    setWidthInches('60');
    setPattaHeightInches('13');
    setDesignType('simple');
    setBedCount('1');
    setBedbackState(INITIAL_BEDBACK_STATE);
    if (showToast) showToast('ડિફોલ્ટ માપ પર રિસેટ કર્યું');
  };

  const currentEntry = useMemo(
    () =>
      buildBedListEntry({
        id: 'active',
        roomName,
        workType,
        bedUnit,
        bedParams,
        bedbackParams: bedbackState,
      }),
    [roomName, workType, bedUnit, bedParams, bedbackState]
  );

  const allEntries = useMemo(() => {
    if (addedEntries.length === 0) return [currentEntry];
    return currentEntry.kapadMeters > 0
      ? [...addedEntries, currentEntry]
      : [...addedEntries];
  }, [addedEntries, currentEntry]);

  const multiSummary = useMemo(
    () => summarizeBedEntries(allEntries),
    [allEntries]
  );

  const bedCostEstimate = useMemo(
    () =>
      estimateBedMaterialCost({
        summary: multiSummary,
        rates: settings?.rates?.bed,
      }),
    [multiSummary, settings?.rates?.bed]
  );

  const isMultiMode = addedEntries.length > 0;

  const activeExportPayload = useMemo(() => {
    if (workType === 'bed') {
      return { mode: 'bed', bed: bedResult, customerName: activeCustomerName };
    }
    if (workType === 'bedback') {
      return { mode: 'bedback', bedback: bedbackResult, customerName: activeCustomerName };
    }
    return { mode: 'combine', combine: combineResult, customerName: activeCustomerName };
  }, [workType, bedResult, bedbackResult, combineResult, activeCustomerName]);

  const effectiveExportPayload = useMemo(() => {
    if (allEntries.length > 1) {
      return {
        mode: 'multi',
        entries: allEntries,
        summary: multiSummary,
        customerName: activeCustomerName,
      };
    }
    return activeExportPayload;
  }, [allEntries, multiSummary, activeCustomerName, activeExportPayload]);

  const handleAddBedEntry = () => {
    if (currentEntry.kapadMeters <= 0 && currentEntry.foam1Sheets <= 0 && currentEntry.foam2Qty <= 0) {
      if (showToast) showToast('પહેલા બેડ અથવા બેડ-બેકનું માપ દાખલ કરો!');
      return;
    }
    const labelName = roomName.trim() || `બેડ / રૂમ ${addedEntries.length + 1}`;
    const entry = buildBedListEntry({
      id: generateId(),
      roomName: labelName,
      workType,
      bedUnit,
      bedParams,
      bedbackParams: bedbackState,
    });
    setAddedEntries((prev) => [...prev, entry]);
    setRoomName('');
    setBedCount('1');
    setBedbackState((prev) => ({ ...prev, bedbackCount: '1' }));
    if (showToast) showToast(`${labelName} યાદીમાં ઉમેરાયું!`);
  };

  const handleEditBedEntry = (entry) => {
    setWorkType(entry.workType || 'bed');
    setRoomName(entry.roomName || '');
    setBedUnit(entry.bedUnit === 'in' ? 'in' : 'ft');
    if (entry.bedParams) {
      setLengthFt(entry.bedParams.lengthFt ?? '6');
      setWidthFt(entry.bedParams.widthFt ?? '5');
      setLengthInches(entry.bedParams.lengthInches ?? '72');
      setWidthInches(entry.bedParams.widthInches ?? '60');
      setPattaHeightInches(entry.bedParams.pattaHeightInches ?? '13');
      setDesignType(entry.bedParams.designType || 'simple');
      setBedCount(entry.bedParams.bedCount ?? '1');
    }
    if (entry.bedbackParams) {
      setBedbackState({ ...INITIAL_BEDBACK_STATE, ...entry.bedbackParams });
    }
    setAddedEntries((prev) => prev.filter((e) => e.id !== entry.id));
    if (showToast) showToast(`${entry.roomName || entry.workLabel} સુધારવા માટે લોડ થયું`);
  };

  const handleRemoveBedEntry = (entryId) => {
    setAddedEntries((prev) => prev.filter((e) => e.id !== entryId));
  };

  const handleWhatsApp = () => {
    const message = buildBedMaterialWhatsAppMessage(effectiveExportPayload, settings);
    shareWithOptions({ title: 'બેડ / હેડબોર્ડ મટિરિયલ લિસ્ટ', message, showToast });
  };

  const handlePDF = () => {
    exportBedMaterialPDF(effectiveExportPayload, settings, showToast);
  };

  const entryToTransferPayload = (entry) => ({
    targetService: 'bed',
    kapadMeters: entry.kapadMeters,
    extraMaterial: {
      workType: entry.workType,
      roomLabel: entry.roomName,
      materialType: entry.materialType,
      foam1Qty: entry.foam1Sheets,
      foam2Qty: entry.foam2Qty,
      foam2SheetSize: entry.foam2SheetSize,
      fevicolQty: entry.fevicolLiters,
      staplerQty: entry.staplerBoxes,
      sizeSummary: entry.sizeSummary,
      karigarSnapshot: {
        kind: 'bed',
        payload: entry.resultPayload,
      },
    },
  });

  const handleTransferToQuote = () => {
    if (allEntries.length > 1 && onTransferBatchToQuote) {
      onTransferBatchToQuote(allEntries.map(entryToTransferPayload));
      return;
    }
    if (!onTransferToQuote) return;
    const single = entryToTransferPayload(allEntries[0] || currentEntry);
    onTransferToQuote('bed', single.kapadMeters, undefined, single.extraMaterial);
  };

  const heroMeters =
    workType === 'bed'
      ? bedResult.kapadMeters
      : workType === 'bedback'
      ? bedbackResult.kapadMeters
      : combineResult.combinedKapadMeters;

  const heroInches =
    workType === 'bed'
      ? bedResult.totalKapadInches
      : workType === 'bedback'
      ? bedbackResult.totalKapadInches
      : combineResult.combinedKapadInches;

  const activeBestFoam2 =
    workType === 'bedback'
      ? bedbackResult.foam2.bestSheet
      : combineResult.foam2.bestSheet;

  return (
    <div>
      <div className="form-header no-print">
        <button
          type="button"
          className="back-btn"
          onClick={onBackToHome}
          title="હોમ પર જાઓ"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <div>
          <h2 className="form-title">બેડ અને હેડબોર્ડ મટિરિયલ</h2>
          <p className="calc-subtitle">
            બેડ અને હેડબોર્ડ (ટેકા) માટે કાપડ/લેધર, સ્પંચ શીટ, ફેવિકોલ અને પિનની ગણતરી
          </p>
        </div>
        <span className="form-badge">
          <BedIcon size={14} />
          <span>54" પનો · 1 મી. = {BED_INCHES_PER_METER}"</span>
        </span>
      </div>

      {projectBanner}

      {/* Top Material Switcher + Work-Type Tabs + Optional Kapad/Leather Pill */}
      <div className="calc-top-bars no-print">
        <MaterialToolSwitcher activeTool="bedMaterial" onSwitch={onSwitchCalculator} />

        <div className="calc-top-right-bars">
          <div className="tab-group calc-purpose-tabs">
            <button
              type="button"
              className={`tab ${workType === 'bed' ? 'active' : ''}`}
              onClick={() => setWorkType('bed')}
            >
              ફક્ત બેડ
            </button>
            <button
              type="button"
              className={`tab ${workType === 'bedback' ? 'active' : ''}`}
              onClick={() => setWorkType('bedback')}
            >
              ફક્ત બેડ-બેક (ટેકો)
            </button>
            <button
              type="button"
              className={`tab ${workType === 'combine' ? 'active' : ''}`}
              onClick={() => setWorkType('combine')}
            >
              બેડ + બેડ-બેક (બંને સાથે)
            </button>
          </div>

          {workType !== 'bed' && (
            <div
              className="tab-group calc-mode-pills calc-material-pills"
              role="group"
              aria-label="કાપડ કે લેધર પસંદ કરો"
            >
              <button
                type="button"
                className={`tab ${bedbackState.materialType === 'kapad' ? 'active' : ''}`}
                onClick={() => updateBedbackField('materialType', 'kapad')}
              >
                કાપડ (એક દિશા)
              </button>
              <button
                type="button"
                className={`tab ${bedbackState.materialType === 'leather' ? 'active' : ''}`}
                onClick={() => updateBedbackField('materialType', 'leather')}
              >
                લેધર (મિક્સ)
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="workspace-grid">
        {/* Left Column */}
        <div className="workspace-main">
          <div className="bed-room-inline no-print">
            <label htmlFor="bed-room-name">રૂમ / બેડ નામ:</label>
            <input
              id="bed-room-name"
              type="text"
              value={roomName}
              placeholder="વૈકલ્પિક — દા.ત. માસ્ટર બેડરૂમ, ગેસ્ટ રૂમ"
              onChange={(e) => setRoomName(e.target.value)}
            />
          </div>

          {workType === 'bed' && (
            <BedSectionForm
              bedUnit={bedUnit}
              onChangeBedUnit={handleBedUnitChange}
              lengthValue={bedUnit === 'in' ? lengthInches : lengthFt}
              onChangeLength={handleBedLengthChange}
              widthValue={bedUnit === 'in' ? widthInches : widthFt}
              onChangeWidth={handleBedWidthChange}
              pattaHeightInches={pattaHeightInches}
              setPattaHeightInches={setPattaHeightInches}
              designType={designType}
              setDesignType={setDesignType}
              bedCount={bedCount}
              setBedCount={setBedCount}
              bedResult={bedResult}
              showDiagram
              stepLabel="૧."
            />
          )}

          {workType === 'bedback' && (
            <BedbackSectionForm
              state={bedbackState}
              onChangeField={updateBedbackField}
              bedbackResult={bedbackResult}
              stepLabel="૧."
              hideMaterialToggle
            />
          )}

          {workType === 'combine' && (
            <>
              <BedSectionForm
                bedUnit={bedUnit}
                onChangeBedUnit={handleBedUnitChange}
                lengthValue={bedUnit === 'in' ? lengthInches : lengthFt}
                onChangeLength={handleBedLengthChange}
                widthValue={bedUnit === 'in' ? widthInches : widthFt}
                onChangeWidth={handleBedWidthChange}
                pattaHeightInches={pattaHeightInches}
                setPattaHeightInches={setPattaHeightInches}
                designType={designType}
                setDesignType={setDesignType}
                bedCount={bedCount}
                setBedCount={setBedCount}
                bedResult={bedResult}
                showDiagram={false}
                stepLabel="૧."
              />

              <BedbackSectionForm
                state={bedbackState}
                onChangeField={updateBedbackField}
                bedbackResult={bedbackResult}
                stepLabel="૨."
                hideMaterialToggle
              />
            </>
          )}
        </div>

        {/* Right Column: Sticky Summary Panel */}
        <aside id="bed-material-summary" className="workspace-side">
          <div className="sticky-panel">
            {addedEntries.length > 0 && (
              <div className="form-card cart-summary-card">
                <div className="form-section-title">
                  ઉમેરેલા બેડ / બેડ-બેક ({addedEntries.length})
                </div>
                {addedEntries.map((ent) => (
                  <div key={ent.id} className="cart-item-pill">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="cart-item-title">
                        {ent.roomName || ent.workLabel} · {ent.workLabel}
                      </div>
                      <div className="cart-item-amt">
                        {ent.kapadMeters.toFixed(2)} મી. {ent.materialType === 'leather' ? 'લેધર' : 'કાપડ'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        className="btn-mini"
                        onClick={() => handleEditBedEntry(ent)}
                        title="સુધારો"
                      >
                        <EditIcon size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon-del"
                        onClick={() => handleRemoveBedEntry(ent.id)}
                        title="દૂર કરો"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
                {currentEntry.kapadMeters > 0 && (
                  <div className="cart-active-row">
                    <span>હાલનું માપ ({roomName.trim() || currentEntry.workLabel}):</span>
                    <strong>{currentEntry.kapadMeters.toFixed(2)} મી.</strong>
                  </div>
                )}
              </div>
            )}

            <div className="totals-card calc-summary-card">
              <div className="calc-summary-head">
                <div
                  className="form-section-title"
                  style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}
                >
                  {isMultiMode
                    ? `કુલ મટિરિયલ (${allEntries.length} ભાગ)`
                    : 'જરૂરી મટિરિયલ સારાંશ'}
                </div>
                <span className="calc-meta-pill">
                  {workType === 'bed'
                    ? `${
                        bedUnit === 'in'
                          ? `${bedResult.lengthInches}"×${bedResult.widthInches}"`
                          : `${bedResult.lengthFt}×${bedResult.widthFt} ફૂટ`
                      } · ${bedResult.bedCount} બેડ`
                    : workType === 'bedback'
                    ? `${bedbackResult.typeLabel} · ${bedbackResult.materialType === 'leather' ? 'લેધર' : 'કાપડ'}`
                    : `બેડ + ટેકો · ${bedbackResult.materialType === 'leather' ? 'લેધર' : 'કાપડ'}`}
                </span>
              </div>

              {/* Multi-Room Combined Banner when 2+ entries exist */}
              {isMultiMode && (
                <div className="info-box teal" style={{ marginBottom: '10px', marginTop: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <strong>બધા ({allEntries.length}) ભાગનું કુલ મટિરિયલ</strong>
                    <strong>{multiSummary.totalFabricAllMeters.toFixed(2)} મીટર</strong>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text2)', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {multiSummary.totalKapadOnlyMeters > 0 && (
                      <span>કાપડ: {multiSummary.totalKapadOnlyMeters.toFixed(2)}m</span>
                    )}
                    {multiSummary.totalLeatherMeters > 0 && (
                      <span>લેધર: {multiSummary.totalLeatherMeters.toFixed(2)}m</span>
                    )}
                    {multiSummary.totalFoam1Sheets > 0 && (
                      <span>1" સ્પંચ: {multiSummary.totalFoam1Sheets} શીટ</span>
                    )}
                    {multiSummary.totalFoam2Sheets > 0 && (
                      <span>2" ફોમ: {multiSummary.totalFoam2Sheets} શીટ</span>
                    )}
                    <span>ફેવિ: {multiSummary.totalFevicolLiters}L</span>
                    <span>પિન: {multiSummary.totalStaplerBoxes} બોક્સ</span>
                  </div>
                </div>
              )}

              {/* Primary Hero Total (Active Entry) */}
              <div className="mat-hero-total">
                <div className="mat-hero-top">
                  <span>
                    {bedbackState.materialType === 'leather' && workType !== 'bed'
                      ? 'કુલ લેધર (54" પનો)'
                      : 'કુલ કાપડ (54" પનો)'}
                  </span>
                  <strong>{heroMeters.toFixed(2)} મીટર</strong>
                </div>
                <div className="mat-hero-sub">
                  {workType === 'bed' && (
                    <>
                      <span>{heroInches}" ÷ {BED_INCHES_PER_METER}</span>
                      <span>·</span>
                      <span>
                        {bedResult.stripWidthInches}" પટ્ટી ({bedResult.linesPerPano} લાઇન/પનો)
                      </span>
                    </>
                  )}
                  {workType === 'bedback' && (
                    <>
                      {!bedbackResult.isCustomKapad ? (
                        <span>
                          {heroInches}" ÷ {BED_INCHES_PER_METER} · {bedbackResult.materialLabel}
                        </span>
                      ) : (
                        <span>મેન્યુઅલ કસ્ટમ કાપડ · {bedbackResult.bedbackCount} નંગ</span>
                      )}
                    </>
                  )}
                  {workType === 'combine' && (
                    <>
                      <span>
                        અલગ ગણતરી: {combineResult.separateKapadMeters.toFixed(2)} મી. → સાથે કટિંગ:{' '}
                        {combineResult.combinedKapadMeters.toFixed(2)} મી.
                      </span>
                      {combineResult.savedMeters > 0 && (
                        <span className="savings-pill">
                          બચત: {combineResult.savedMeters.toFixed(2)} મી.
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* KPI Grid */}
              {workType === 'bed' && (
                <div className="mat-kpi-grid">
                  <div className="mat-kpi-tile accent">
                    <div className="mat-kpi-label">કાપડ (54" પનો)</div>
                    <div className="mat-kpi-val">{bedResult.kapadMeters.toFixed(2)} મીટર</div>
                    <div className="mat-kpi-note">{bedResult.designLabel}</div>
                  </div>
                  <div className="mat-kpi-tile">
                    <div className="mat-kpi-label">૧" સ્પંચ (3×6 શીટ)</div>
                    <div className="mat-kpi-val">{bedResult.foam1Sheets} શીટ</div>
                    <div className="mat-kpi-note">
                      {bedResult.totalFoamSqIn} ÷ {BED_FOAM1_SHEET_SQIN} = {bedResult.rawFoamSheets}
                    </div>
                  </div>
                  <div className="mat-kpi-tile">
                    <div className="mat-kpi-label">ફેવિકોલ</div>
                    <div className="mat-kpi-val">{bedResult.fevicolLiters} લિટર</div>
                    <div className="mat-kpi-note">1 લિટર / બેડ</div>
                  </div>
                  <div className="mat-kpi-tile">
                    <div className="mat-kpi-label">સ્ટેપલર પિન</div>
                    <div className="mat-kpi-val">{bedResult.staplerBoxes} બોક્સ</div>
                    <div className="mat-kpi-note">2 બોક્સ / બેડ</div>
                  </div>
                </div>
              )}

              {workType === 'bedback' && (
                <>
                  <div className="mat-kpi-grid">
                    <div className="mat-kpi-tile accent">
                      <div className="mat-kpi-label">
                        {bedbackResult.materialType === 'leather' ? 'લેધર' : 'કાપડ'} (54" પનો)
                      </div>
                      <div className="mat-kpi-val">{bedbackResult.kapadMeters.toFixed(2)} મીટર</div>
                      <div className="mat-kpi-note">{bedbackResult.typeLabel}</div>
                    </div>
                    <div className="mat-kpi-tile">
                      <div className="mat-kpi-label">
                        ૨" ફોમ ({activeBestFoam2?.label || '3×6'})
                      </div>
                      <div className="mat-kpi-val">
                        {activeBestFoam2?.sheetsNeeded ?? 0} શીટ
                      </div>
                      <div className="mat-kpi-note">
                        {bedbackResult.foam2.totalFoamSqft} ચો.ફૂટ
                      </div>
                    </div>
                    <div className="mat-kpi-tile">
                      <div className="mat-kpi-label">ફેવિકોલ</div>
                      <div className="mat-kpi-val">{bedbackResult.fevicolLiters} લિટર</div>
                      <div className="mat-kpi-note">1 લિટર / બેડ-બેક</div>
                    </div>
                    <div className="mat-kpi-tile">
                      <div className="mat-kpi-label">સ્ટેપલર પિન</div>
                      <div className="mat-kpi-val">{bedbackResult.staplerBoxes} બોક્સ</div>
                      <div className="mat-kpi-note">1 બોક્સ / બેડ-બેક</div>
                    </div>
                  </div>

                  {/* Concise best 2" Foam sheet badge; full 3-sheet grid sits in details panel */}
                  <div className="bed-best-sheet-note">
                    <span>
                      શ્રેષ્ઠ 2" ફોમ: <strong>{activeBestFoam2?.label || '3×6'}</strong> (
                      {activeBestFoam2?.sheetsNeeded ?? 0} શીટ · વધેલ:{' '}
                      {activeBestFoam2?.wasteSqft ?? 0}')
                    </span>
                    <span className="bed-best-sheet-sub">અન્ય ૩ માપ નીચે ગણતરીમાં</span>
                  </div>
                </>
              )}

              {workType === 'combine' && (
                <>
                  <div className="mat-kpi-grid">
                    <div className="mat-kpi-tile accent">
                      <div className="mat-kpi-label">
                        કુલ {combineResult.materialType === 'leather' ? 'લેધર' : 'કાપડ'} (54")
                      </div>
                      <div className="mat-kpi-val">
                        {combineResult.combinedKapadMeters.toFixed(2)} મીટર
                      </div>
                      <div className="mat-kpi-note">
                        અલગ: {combineResult.separateKapadMeters.toFixed(2)}m
                      </div>
                    </div>
                    <div className="mat-kpi-tile">
                      <div className="mat-kpi-label">૧" સ્પંચ (બેડ · 3×6)</div>
                      <div className="mat-kpi-val">{combineResult.foam1Sheets} શીટ</div>
                      <div className="mat-kpi-note">
                        {combineResult.bed.totalFoamSqIn} ચો.ઇંચ
                      </div>
                    </div>
                    <div className="mat-kpi-tile">
                      <div className="mat-kpi-label">
                        ૨" ફોમ ({activeBestFoam2?.label || '3×6'})
                      </div>
                      <div className="mat-kpi-val">
                        {activeBestFoam2?.sheetsNeeded ?? 0} શીટ
                      </div>
                      <div className="mat-kpi-note">
                        {combineResult.foam2.totalFoamSqft} ચો.ફૂટ (બેડ-બેક)
                      </div>
                    </div>
                    <div className="mat-kpi-tile">
                      <div className="mat-kpi-label">ફેવિકોલ · સ્ટેપલર પિન</div>
                      <div className="mat-kpi-val">
                        {combineResult.fevicolLiters}L · {combineResult.staplerBoxes} બોક્સ
                      </div>
                      <div className="mat-kpi-note">
                        બેડ ({combineResult.bed.bedCount}) + ટેકો ({combineResult.bedback.bedbackCount})
                      </div>
                    </div>
                  </div>

                  <div className="bed-best-sheet-note">
                    <span>
                      શ્રેષ્ઠ 2" ફોમ: <strong>{activeBestFoam2?.label || '3×6'}</strong> (
                      {activeBestFoam2?.sheetsNeeded ?? 0} શીટ · વધેલ:{' '}
                      {activeBestFoam2?.wasteSqft ?? 0}')
                    </span>
                    <span className="bed-best-sheet-sub">અન્ય ૩ માપ નીચે ગણતરીમાં</span>
                  </div>
                </>
              )}

              <div className="side-actions no-print" style={{ marginTop: '14px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-full"
                  onClick={handleAddBedEntry}
                >
                  <PlusIcon size={17} />
                  <span>બીજો બેડ / બેડ-બેક ઉમેરો</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={handleTransferToQuote}
                >
                  <span>
                    {allEntries.length > 1
                      ? `બધા (${allEntries.length}) કોટેશનમાં ઉમેરો`
                      : 'બેડ કોટેશનમાં ઉમેરો'}
                  </span>
                  <ArrowRightIcon size={17} />
                </button>
                <div className="calc-util-row" style={{ marginTop: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleWhatsApp}
                  >
                    <ShareIcon size={15} />
                    <span>મટિરિયલ મોકલો</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handlePDF}
                  >
                    <PrintIcon size={15} />
                    <span>PDF ડાઉનલોડ</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleReset}
                    title="ડિફોલ્ટ માપ પર રિસેટ કરો"
                  >
                    <RestoreIcon size={15} />
                    <span>રિસેટ</span>
                  </button>
                </div>
              </div>

              {/* Karigar-Only Material Cost Reference */}
              <button
                type="button"
                className="calc-details-toggle no-print"
                aria-expanded={showCostHelper}
                onClick={() => setShowCostHelper((prev) => !prev)}
                style={{ marginBottom: showCostHelper ? 0 : '10px' }}
              >
                <span className="calc-details-title">
                  <span>અંદાજિત મટિરિયલ ખર્ચ (ફક્ત કારીગર માટે)</span>
                  <span className="calc-details-tag">
                    ₹ {fmt(bedCostEstimate.total)}
                  </span>
                </span>
                <span className="calc-details-action">
                  {showCostHelper ? 'બંધ કરો ▲' : 'ખર્ચ જુઓ ▼'}
                </span>
              </button>

              <div
                className={`collapsible-body calc-details-panel no-print ${
                  showCostHelper ? '' : 'is-collapsed'
                }`}
                style={{ marginBottom: showCostHelper ? '10px' : 0 }}
              >
                {bedCostEstimate.items.map((row) => (
                  <div key={row.label} className="mat-line-detail">
                    <span>
                      {row.label} ({row.qty} {row.unit} × ₹{fmt(row.rate)})
                    </span>
                    <strong>₹ {fmt(row.amount)}</strong>
                  </div>
                ))}
                <div
                  className="mat-sub-block"
                  style={{ paddingBottom: 0, borderBottom: 'none' }}
                >
                  <div className="mat-sub-header">
                    <span>કુલ અંદાજિત માલ ખર્ચ (મજૂરી વગર)</span>
                    <strong>₹ {fmt(bedCostEstimate.total)}</strong>
                  </div>
                  <div className="dim-hint-text">
                    સેટિંગ્સમાંના બેડ દરો મુજબ — આ ફક્ત તમારા અંદાજ માટે છે, ગ્રાહક બિલમાં નહીં આવે.
                  </div>
                </div>
              </div>

              {/* Expandable Cutting Breakdown */}
              <button
                type="button"
                className="calc-details-toggle no-print"
                aria-expanded={showDetails}
                onClick={() => setShowDetails((prev) => !prev)}
              >
                <span className="calc-details-title">
                  <span>કટિંગ અને શીટની વિગતવાર ગણતરી</span>
                  <span className="calc-details-tag">
                    1 મી. = {BED_INCHES_PER_METER}"
                  </span>
                </span>
                <span className="calc-details-action">
                  {showDetails ? 'બંધ કરો ▲' : 'વિગત જુઓ ▼'}
                </span>
              </button>

              <div
                className={`collapsible-body calc-details-panel ${
                  showDetails ? '' : 'is-collapsed'
                }`}
              >
                {workType === 'bed' && (
                  <>
                    <div className="calc-detail-section-label">
                      ૧) કાપડ કટિંગ ({bedResult.panoInches}" પનો · {bedResult.stripWidthInches}" પટ્ટી ×{' '}
                      {bedResult.linesPerPano} લાઇન)
                    </div>
                    {bedResult.kapadBatches.map((batch) => (
                      <div key={batch.batchNo} className="mat-sub-block">
                        <div className="mat-sub-header">
                          <span>
                            બેચ {batch.batchNo} ({batch.maxInches}" ÷ {BED_INCHES_PER_METER})
                          </span>
                          <strong>{batch.meters.toFixed(2)} m</strong>
                        </div>
                        {batch.pieces.map((p, idx) => (
                          <div key={`${batch.batchNo}-${idx}`} className="mat-line-detail">
                            <span>{p.label}</span>
                            <span className="mat-formula">
                              {bedResult.stripWidthInches}" × ({p.baseInches}+{p.allowanceInches}) ={' '}
                              <strong>{p.totalInches}"</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                    <div className="calc-detail-section-label" style={{ marginTop: '12px' }}>
                      ૨) ૧" સ્પંચ ટુકડા (3×6 શીટ · 0.5 રાઉન્ડિંગ)
                    </div>
                    <div className="mat-sub-block">
                      <div className="mat-sub-header">
                        <span>
                          કુલ વિસ્તાર: {bedResult.totalFoamSqIn} sq.in ({bedResult.rawFoamSheets})
                        </span>
                        <strong>{bedResult.foam1Sheets} શીટ</strong>
                      </div>
                      {bedResult.foamPieces.map((p, idx) => (
                        <div key={`foam-${idx}`} className="mat-line-detail">
                          <span>{p.label}</span>
                          <span className="mat-formula">
                            {p.heightInches}" × ({p.baseInches}+{p.allowanceInches}) ={' '}
                            <strong>
                              {p.heightInches}" × {p.lengthInches}"
                            </strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {workType === 'bedback' && (
                  <>
                    <div className="calc-detail-section-label">
                      ૧) 54" પનો કટિંગ ({bedbackResult.materialLabel})
                    </div>
                    {bedbackResult.isCustomKapad ? (
                      <div className="mat-sub-block">
                        <div className="mat-line-detail">
                          <span>કસ્ટમ કાપડ ઇનપુટ</span>
                          <span className="mat-formula">
                            <strong>{bedbackResult.kapadMeters.toFixed(2)} મીટર</strong>
                          </span>
                        </div>
                      </div>
                    ) : (
                      (bedbackResult.packed.groupedRows || []).map((grp) => (
                        <div key={grp.groupNo} className="mat-sub-block">
                          <div className="mat-sub-header">
                            <span>
                              {grp.repeatCount > 1
                                ? `${grp.repeatCount} પટ્ટી × ${grp.alongInches}" (${grp.totalAlongInches}" ÷ ${BED_INCHES_PER_METER})`
                                : `પટ્ટી ${grp.groupNo} (${grp.alongInches}" ÷ ${BED_INCHES_PER_METER})`}
                            </span>
                            <strong>{grp.totalMeters.toFixed(2)} m</strong>
                          </div>
                          {grp.pieces.map((p, idx) => (
                            <div key={`${grp.groupNo}-${idx}`} className="mat-line-detail">
                              <span>
                                {p.totalCount > 1 ? `${p.totalCount} × ભાગ` : p.label}
                                {p.rotated ? ' (આડો)' : ''}
                              </span>
                              <span className="mat-formula">
                                {p.across}" (પનો) × <strong>{p.along}"</strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      ))
                    )}

                    <div className="calc-detail-section-label" style={{ marginTop: '12px' }}>
                      ૨) ૨" ફોમ શીટ ગણતરી ({bedbackResult.foam2.totalFoamSqIn} ચો.ઇંચ)
                    </div>
                    {renderFoam2DetailCard(
                      bedbackResult.foam2,
                      bedbackResult.bedbackCount,
                      '2" ફોમ શીટ'
                    )}
                  </>
                )}

                {workType === 'combine' && (
                  <>
                    <div className="calc-detail-section-label">
                      ૧) સાથે 54" પનો કટિંગ ({combineResult.materialLabel})
                    </div>
                    {(combineResult.combinedPacked?.groupedRows || []).map((grp) => (
                      <div key={grp.groupNo} className="mat-sub-block">
                        <div className="mat-sub-header">
                          <span>
                            {grp.repeatCount > 1
                              ? `${grp.repeatCount} પટ્ટી × ${grp.alongInches}" (${grp.totalAlongInches}" ÷ ${BED_INCHES_PER_METER})`
                              : `પટ્ટી ${grp.groupNo} (${grp.alongInches}" ÷ ${BED_INCHES_PER_METER})`}
                          </span>
                          <strong>{grp.totalMeters.toFixed(2)} m</strong>
                        </div>
                        {grp.pieces.map((p, idx) => (
                          <div key={`comb-${grp.groupNo}-${idx}`} className="mat-line-detail">
                            <span>
                              {p.totalCount > 1
                                ? `${p.totalCount} × ${p.source === 'bed' ? 'બેડ' : 'ભાગ'}`
                                : `${p.source === 'bed' ? 'બેડ' : 'ટેકો'}: ${p.label}`}
                              {p.rotated ? ' (આડો)' : ''}
                            </span>
                            <span className="mat-formula">
                              {p.across}" × <strong>{p.along}"</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                    <div className="calc-detail-section-label" style={{ marginTop: '12px' }}>
                      ૨) સ્પંચ અને ફોમ સારાંશ
                    </div>
                    <div className="mat-sub-block">
                      <div className="mat-line-detail">
                        <span>બેડ ૧" સ્પંચ (3×6)</span>
                        <span className="mat-formula">
                          {combineResult.bed.rawFoamSheets} → <strong>{combineResult.foam1Sheets} શીટ</strong>
                        </span>
                      </div>
                    </div>
                    {renderFoam2DetailCard(
                      combineResult.foam2,
                      combineResult.bedback.bedbackCount,
                      'બેડ-બેક 2" ફોમ શીટ'
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      <MobileStickyBar
        label={
          isMultiMode
            ? `કુલ (${allEntries.length} ભાગ)`
            : bedbackState.materialType === 'leather' && workType !== 'bed'
            ? 'કુલ લેધર'
            : 'કુલ કાપડ'
        }
        value={`${(isMultiMode ? multiSummary.totalFabricAllMeters : heroMeters).toFixed(2)} મીટર`}
        subItems={
          isMultiMode
            ? [
                ...(multiSummary.totalFoam1Sheets > 0
                  ? [{ label: '1" સ્પંચ', value: multiSummary.totalFoam1Sheets }]
                  : []),
                ...(multiSummary.totalFoam2Sheets > 0
                  ? [{ label: '2" ફોમ', value: multiSummary.totalFoam2Sheets }]
                  : []),
                { label: 'ફેવિ', value: `${multiSummary.totalFevicolLiters}L` },
                { label: 'પિન', value: multiSummary.totalStaplerBoxes },
              ]
            : workType === 'bed'
            ? [
                { label: '1" સ્પંચ', value: bedResult.foam1Sheets },
                { label: 'ફેવિ', value: `${bedResult.fevicolLiters}L` },
                { label: 'પિન', value: bedResult.staplerBoxes },
              ]
            : workType === 'bedback'
            ? [
                {
                  label: `2" (${activeBestFoam2?.label || '3×6'})`,
                  value: activeBestFoam2?.sheetsNeeded ?? 0,
                },
                { label: 'ફેવિ', value: `${bedbackResult.fevicolLiters}L` },
                { label: 'પિન', value: bedbackResult.staplerBoxes },
              ]
            : [
                { label: '1" સ્પંચ', value: combineResult.foam1Sheets },
                {
                  label: `2" (${activeBestFoam2?.label || '3×6'})`,
                  value: activeBestFoam2?.sheetsNeeded ?? 0,
                },
                { label: 'ફેવિ', value: `${combineResult.fevicolLiters}L` },
                { label: 'પિન', value: combineResult.staplerBoxes },
              ]
        }
        secondaryActionLabel="મોકલો"
        onSecondaryAction={handleWhatsApp}
        secondaryIcon="share"
        actionLabel={
          allEntries.length > 1
            ? `બધા (${allEntries.length}) કોટેશન →`
            : 'બેડ કોટેશન →'
        }
        onAction={handleTransferToQuote}
        targetSideId="bed-material-summary"
        variant="teal"
      />
    </div>
  );
}
