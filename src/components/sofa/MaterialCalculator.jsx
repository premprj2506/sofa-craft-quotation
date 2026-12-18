import { useMemo, useState } from 'react';
import {
  generatePresetSections,
  calculateAllMaterials,
  calculateTotalSofaInches,
  COVER_DEFAULT_HANDLE_INCHES,
  COVER_HANDLE_ALLOWANCE,
  DEFAULT_SEAT_DEPTH_INCHES,
  DEFAULT_LOUNGER_CORNER_LEN_INCHES,
  DEFAULT_LOUNGER_CORNER_WIDTH_INCHES,
  DEFAULT_SOFA_LABOUR_PER_FOOT,
  DEFAULT_TEKO_HEIGHT_INCHES,
  detectMatchingPresetShape,
  estimateSofaMaterialCost,
  FOAM1_TEKO_WIDTH_DEFAULT,
  MADARPAT_PANO_DEFAULT,
  MADARPAT_HANDLE_INCHES_DEFAULT,
  PRESET_DEFAULT_HANDLES,
  resolveSectionDims,
  round2,
  syncSectionLabelForType,
} from '../../utils/sofaMaterialCalculator';
import { generateId } from '../../utils/id';
import {
  feetToInches,
  formatDimHint,
  num,
} from '../../utils/formatters';
import {
  buildKarigarWhatsAppMessage,
  shareWithOptions,
} from '../../utils/whatsappShare';
import { exportKarigarPDF } from '../../utils/pdfExport';
import {
  MATERIAL_DRAFT_KEY,
  loadStorageDraft,
  clearStorageDraft,
} from '../../utils/storage';
import { useAutoSaveDraft } from '../../hooks/useAutoSaveDraft';
import SofaLayoutDiagram from './SofaLayoutDiagram';
import MaterialSummaryPanel from './MaterialSummaryPanel';
import CollapsibleCard from '../common/CollapsibleCard';
import MobileStickyBar from '../common/MobileStickyBar';
import MaterialToolSwitcher from '../common/MaterialToolSwitcher';
import ConfirmModal from '../common/ConfirmModal';
import {
  ArrowLeftIcon,
  RulerIcon,
  SofaIcon,
  PlusIcon,
} from '../common/Icons';

const TEKO_MODES = [
  { id: 'normal', label: 'સાદો ટેકો (+12")' },
  { id: 'bhag', label: 'ભાગવાળો ટેકો (+12")' },
  { id: 'lining12mm', label: '12mm લાઇનિંગ (+17")' },
];

const SHAPES = [
  { id: 'single_straight', label: 'સીધો સિંગલ', desc: '1 સીધો + 2 હેન્ડલ' },
  { id: 'straight', label: 'સીધા બે', desc: '2 સીધા + 4 હેન્ડલ' },
  { id: 'l_shape', label: 'L-આકાર', desc: 'L + સીધો + 2 હેન્ડલ' },
  { id: 'l_lounger', label: 'L + લોન્જર', desc: 'L + લોન્જર + 1 હેન્ડલ' },
  { id: 'c_shape', label: 'C-આકાર', desc: 'ડાબી L + વચ્ચે + જમણી L' },
];

export default function MaterialCalculator({
  onBackToHome,
  onSwitchCalculator,
  onTransferToQuote,
  settings,
  onUpdateMaterialDefaults,
  showToast,
  activeCustomerName = '',
  projectBanner = null,
}) {
  const savedMd = settings?.materialDefaults || {};
  const [draft] = useState(() => loadStorageDraft(MATERIAL_DRAFT_KEY));
  const initialPreset = generatePresetSections(16, 'straight');
  const initialSections =
    Array.isArray(draft?.sections) && draft.sections.length > 0
      ? draft.sections
      : initialPreset.sections;
  const initialHandleCount =
    draft?.handleCount !== undefined ? draft.handleCount : initialPreset.handleCount;
  const initialTotalInches = calculateTotalSofaInches(
    initialSections,
    initialHandleCount
  );

  const [purpose, setPurpose] = useState(draft?.purpose || 'full_sofa');
  const [mode, setMode] = useState(draft?.mode || 'total');
  const [dimUnit, setDimUnit] = useState(draft?.dimUnit === 'in' ? 'in' : 'ft'); // 'ft' | 'in'
  const [totalFeet, setTotalFeet] = useState(() => round2(initialTotalInches / 12));
  const [totalInches, setTotalInches] = useState(initialTotalInches);
  const [shape, setShape] = useState(draft?.shape !== undefined ? draft.shape : 'straight');

  // Full Sofa options (initialized from saved settings)
  const [tekoMode, setTekoMode] = useState(draft?.tekoMode || 'normal');
  const [seatDepthInches, setSeatDepthInches] = useState(
    draft?.seatDepthInches ?? savedMd.seatDepthInches ?? DEFAULT_SEAT_DEPTH_INCHES
  );
  const loungerCornerLenInches =
    savedMd.loungerCornerLenInches ?? DEFAULT_LOUNGER_CORNER_LEN_INCHES;
  const loungerCornerWidthInches =
    savedMd.loungerCornerWidthInches ?? DEFAULT_LOUNGER_CORNER_WIDTH_INCHES;
  const [tekoHeightInches, setTekoHeightInches] = useState(
    draft?.tekoHeightInches ?? savedMd.tekoHeightInches ?? DEFAULT_TEKO_HEIGHT_INCHES
  );
  const [foam1TekoWidthInches, setFoam1TekoWidthInches] = useState(
    draft?.foam1TekoWidthInches ?? savedMd.foam1TekoWidthInches ?? FOAM1_TEKO_WIDTH_DEFAULT
  );
  const [madarpatPano, setMadarpatPano] = useState(
    draft?.madarpatPano === '90'
      ? '90'
      : savedMd.madarpatPano === '90'
      ? '90'
      : MADARPAT_PANO_DEFAULT
  );
  const [madarpatHandleInches, setMadarpatHandleInches] = useState(
    draft?.madarpatHandleInches ?? savedMd.madarpatHandleInches ?? MADARPAT_HANDLE_INCHES_DEFAULT
  );
  const [showCustomSizes, setShowCustomSizes] = useState(false);

  // Sofa Cover options
  const [coverSubType, setCoverSubType] = useState(draft?.coverSubType || 'simple');
  const [coverSeatCase, setCoverSeatCase] = useState(draft?.coverSeatCase || 'regular24');
  const [handleInches, setHandleInches] = useState(
    draft?.handleInches ?? savedMd.coverHandleInches ?? COVER_DEFAULT_HANDLE_INCHES
  );

  const persistMaterialPatch = (patch) => {
    if (onUpdateMaterialDefaults) {
      onUpdateMaterialDefaults(patch);
    }
  };

  const [sections, setSections] = useState(initialSections);
  const [handleCount, setHandleCount] = useState(initialHandleCount);

  const draftSnapshot = useMemo(
    () => ({
      purpose,
      mode,
      dimUnit,
      totalFeet,
      totalInches,
      shape,
      tekoMode,
      seatDepthInches,
      tekoHeightInches,
      foam1TekoWidthInches,
      madarpatPano,
      madarpatHandleInches,
      coverSubType,
      coverSeatCase,
      handleInches,
      sections,
      handleCount,
    }),
    [
      purpose,
      mode,
      dimUnit,
      totalFeet,
      totalInches,
      shape,
      tekoMode,
      seatDepthInches,
      tekoHeightInches,
      foam1TekoWidthInches,
      madarpatPano,
      madarpatHandleInches,
      coverSubType,
      coverSeatCase,
      handleInches,
      sections,
      handleCount,
    ]
  );

  useAutoSaveDraft(MATERIAL_DRAFT_KEY, draftSnapshot, true);

  const handleDimUnitChange = (nextUnit) => {
    if (nextUnit === dimUnit) return;
    setDimUnit(nextUnit);
    if (nextUnit === 'in') {
      setTotalInches(totalFeet === '' ? '' : feetToInches(totalFeet));
      setSections((prev) =>
        prev.map((sec) => {
          const d = resolveSectionDims(sec);
          return {
            ...sec,
            seatIn: sec.seatFt === '' ? '' : d.seatIn,
            mainIn: sec.mainFt === '' ? '' : d.mainIn,
            cornerIn: sec.cornerFt === '' ? '' : d.cornerIn,
          };
        })
      );
    } else {
      setTotalFeet(
        totalInches === '' ? '' : round2(Math.max(0, num(totalInches)) / 12)
      );
    }
  };

  const handleTotalMeasureChange = (val) => {
    const parsed = val === '' ? '' : Number(val);
    setTotalFeet(parsed);
    if (parsed !== '' && !isNaN(parsed)) {
      const targetShape = shape || 'straight';
      if (!shape) setShape(targetShape);
      const preset = generatePresetSections(parsed, targetShape, 'ft');
      setSections(preset.sections);
      setHandleCount(preset.handleCount);
      setTotalInches(feetToInches(parsed));
    } else {
      setTotalInches('');
    }
  };

  const handleShapeChange = (newShape) => {
    setShape(newShape);
    const defaultFeet =
      newShape === 'c_shape' ? 23 : newShape === 'single_straight' ? 10 : 16;
    if (dimUnit === 'in') {
      const inches = num(totalInches) || feetToInches(defaultFeet);
      if (!totalInches) {
        setTotalInches(inches);
        setTotalFeet(round2(inches / 12));
      }
      const preset = generatePresetSections(inches, newShape, 'in');
      setSections(preset.sections);
      setHandleCount(preset.handleCount);
      return;
    }

    const feet = num(totalFeet) || defaultFeet;
    if (!totalFeet) {
      setTotalFeet(feet);
      setTotalInches(feetToInches(feet));
    }
    const preset = generatePresetSections(feet, newShape, 'ft');
    setSections(preset.sections);
    setHandleCount(preset.handleCount);
  };

  const resetCustomSizes = () => {
    setSeatDepthInches(DEFAULT_SEAT_DEPTH_INCHES);
    setTekoHeightInches(DEFAULT_TEKO_HEIGHT_INCHES);
    setFoam1TekoWidthInches(FOAM1_TEKO_WIDTH_DEFAULT);
    setMadarpatHandleInches(MADARPAT_HANDLE_INCHES_DEFAULT);
    persistMaterialPatch({
      seatDepthInches: DEFAULT_SEAT_DEPTH_INCHES,
      tekoHeightInches: DEFAULT_TEKO_HEIGHT_INCHES,
      foam1TekoWidthInches: FOAM1_TEKO_WIDTH_DEFAULT,
      madarpatHandleInches: MADARPAT_HANDLE_INCHES_DEFAULT,
    });
  };

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const performReset = () => {
    clearStorageDraft(MATERIAL_DRAFT_KEY);
    setMode('total');
    setDimUnit('ft');
    setTotalFeet(16);
    setTotalInches(192);
    setShape('straight');
    const preset = generatePresetSections(16, 'straight');
    setSections(preset.sections);
    setHandleCount(preset.handleCount);
    setTekoMode('normal');
    setConfirmResetOpen(false);
    if (showToast) showToast('ડિફોલ્ટ માપ પર રિસેટ કર્યું');
  };

  const handleReset = () => {
    setConfirmResetOpen(true);
  };

  const syncTotalFromParts = (nextSections, nextHandles = handleCount) => {
    const nextTotalIn = calculateTotalSofaInches(nextSections, nextHandles);
    setTotalInches(nextTotalIn);
    setTotalFeet(round2(nextTotalIn / 12));
  };

  const syncSectionsMeta = (
    nextSections,
    { switchTotalToManual = false, fallbackHandles = num(handleCount) } = {}
  ) => {
    const matchedShape = detectMatchingPresetShape(nextSections);
    let nextHandles = fallbackHandles;
    if (matchedShape) {
      setShape(matchedShape);
      nextHandles = PRESET_DEFAULT_HANDLES[matchedShape];
    } else {
      setShape('');
      if (switchTotalToManual && mode === 'total') {
        setMode('manual');
      }
    }
    setHandleCount(nextHandles);
    syncTotalFromParts(nextSections, nextHandles);
  };

  const handleSectionDimChange = (id, baseKey, val) => {
    const parsed = val === '' ? '' : Number(val);
    const nextSections = sections.map((sec) => {
      if (sec.id !== id) return sec;
      if (dimUnit === 'in') {
        const cleanIn = isNaN(parsed) ? 0 : parsed;
        return {
          ...sec,
          [`${baseKey}In`]: cleanIn,
          [`${baseKey}Ft`]: cleanIn === '' ? '' : round2(cleanIn / 12),
        };
      }
      const cleanFt = isNaN(parsed) ? 0 : parsed;
      return {
        ...sec,
        [`${baseKey}Ft`]: cleanFt,
        [`${baseKey}In`]: cleanFt === '' ? '' : feetToInches(cleanFt),
      };
    });
    setSections(nextSections);
    syncTotalFromParts(nextSections, handleCount);
  };

  const getSecDimValue = (sec, baseKey) => {
    if (dimUnit === 'in') {
      if (sec[`${baseKey}In`] !== undefined) return sec[`${baseKey}In`];
      return sec[`${baseKey}Ft`] === '' ? '' : feetToInches(sec[`${baseKey}Ft`]);
    }
    return sec[`${baseKey}Ft`];
  };

  const handleSectionUpdate = (id, key, val) => {
    const parsed = val === '' ? '' : Number(val);
    const prevSec = sections.find((s) => s.id === id);
    const nextSections = sections.map((sec) => {
      if (sec.id !== id) return sec;
      if (key === 'type') {
        const nextLabel = syncSectionLabelForType(sec.label, val);
        const dims = resolveSectionDims(sec);
        if (val === 'l_corner') {
          const mainFtVal = sec.seatFt || sec.mainFt || 6;
          const mainInVal = dims.seatIn || dims.mainIn || 72;
          const cornerFtVal = sec.cornerFt || 2.5;
          const cornerInVal = dims.cornerIn || 30;
          return {
            id: sec.id,
            type: 'l_corner',
            label: nextLabel,
            mainFt: mainFtVal,
            mainIn: mainInVal,
            cornerFt: cornerFtVal,
            cornerIn: cornerInVal,
          };
        }
        if (val === 'lounger') {
          const seatFtVal = sec.mainFt || sec.seatFt || 5.5;
          const seatInVal = dims.mainIn || dims.seatIn || 66;
          return {
            id: sec.id,
            type: 'lounger',
            label: nextLabel,
            seatFt: seatFtVal,
            seatIn: seatInVal,
            cornerLenInches: num(loungerCornerLenInches),
            cornerWidthInches: num(loungerCornerWidthInches),
          };
        }
        const seatFtVal = sec.mainFt || sec.seatFt || 6;
        const seatInVal = dims.mainIn || dims.seatIn || 72;
        return {
          id: sec.id,
          type: 'straight',
          label: nextLabel,
          seatFt: seatFtVal,
          seatIn: seatInVal,
        };
      }
      return {
        ...sec,
        [key]: key === 'label' ? val : isNaN(parsed) ? 0 : parsed,
      };
    });

    setSections(nextSections);

    if (key === 'type') {
      let fallbackHandles = num(handleCount);
      if (prevSec?.type !== 'lounger' && val === 'lounger') {
        fallbackHandles = Math.max(0, fallbackHandles - 1);
      } else if (prevSec?.type === 'lounger' && val !== 'lounger') {
        fallbackHandles += 1;
      }
      syncSectionsMeta(nextSections, { switchTotalToManual: true, fallbackHandles });
    }
  };

  const addManualSection = (type) => {
    const nextIdx = sections.length + 1;
    let newSec;
    if (type === 'l_corner') {
      newSec = {
        id: `${generateId()}-${nextIdx}`,
        type: 'l_corner',
        label: `L-સોફો ${nextIdx}`,
        mainFt: 6,
        mainIn: 72,
        cornerFt: 2.5,
        cornerIn: 30,
      };
    } else if (type === 'lounger') {
      newSec = {
        id: `${generateId()}-${nextIdx}`,
        type: 'lounger',
        label: `લોન્જર ${nextIdx}`,
        seatFt: 5.5,
        seatIn: 66,
        cornerLenInches: num(loungerCornerLenInches),
        cornerWidthInches: num(loungerCornerWidthInches),
      };
    } else {
      newSec = {
        id: `${generateId()}-${nextIdx}`,
        type: 'straight',
        label: `સોફો ${nextIdx}`,
        seatFt: 6,
        seatIn: 72,
      };
    }
    const nextSections = [...sections, newSec];
    setSections(nextSections);
    syncSectionsMeta(nextSections);
  };

  const removeSection = (id) => {
    const nextSections = sections.filter((s) => s.id !== id);
    setSections(nextSections);
    syncSectionsMeta(nextSections);
  };

  const result = useMemo(
    () =>
      calculateAllMaterials(sections, handleCount, {
        tekoMode,
        coverSubType,
        coverSeatCase,
        handleInches,
        seatDepthInches,
        loungerCornerLenInches,
        loungerCornerWidthInches,
        tekoHeightInches,
        foam1TekoWidthInches,
        madarpatPano,
        madarpatHandleInches,
      }),
    [
      sections,
      handleCount,
      tekoMode,
      coverSubType,
      coverSeatCase,
      handleInches,
      seatDepthInches,
      loungerCornerLenInches,
      loungerCornerWidthInches,
      tekoHeightInches,
      foam1TekoWidthInches,
      madarpatPano,
      madarpatHandleInches,
    ]
  );

  const {
    kapad,
    coverKapad,
    foam4,
    foam2,
    foam1,
    stanzo,
    fevicol,
    madarpat,
    recron,
    stapler,
    totalSofaFeet,
  } = result;
  const hasLounger = sections.some((s) => s.type === 'lounger');
  const isCustomSizeModified =
    num(seatDepthInches) !== DEFAULT_SEAT_DEPTH_INCHES ||
    num(tekoHeightInches) !== DEFAULT_TEKO_HEIGHT_INCHES ||
    num(foam1TekoWidthInches) !== FOAM1_TEKO_WIDTH_DEFAULT ||
    num(madarpatHandleInches) !== MADARPAT_HANDLE_INCHES_DEFAULT;

  const tekoModeLabel =
    TEKO_MODES.find((t) => t.id === tekoMode)?.label || '';

  const buildKarigarParams = () => ({
    purpose,
    sections,
    handleCount: num(handleCount),
    totalSofaFeet,
    kapad,
    coverKapad,
    foam4,
    foam2,
    foam1,
    stanzo,
    fevicol,
    madarpat,
    recron,
    stapler,
    tekoModeLabel,
    customerName: activeCustomerName,
    settings,
  });

  const buildSofaKarigarSnapshot = () => ({
    kind: 'sofa',
    purpose,
    sections,
    handleCount: num(handleCount),
    totalSofaFeet,
    tekoMode,
    coverSubType,
    coverSeatCase,
    handleInches,
    seatDepthInches,
    loungerCornerLenInches,
    loungerCornerWidthInches,
    tekoHeightInches,
    foam1TekoWidthInches,
    madarpatPano,
    madarpatHandleInches,
    tekoModeLabel,
  });

  const handleTransferWithSnapshot = (
    targetService,
    kapadMeters,
    targetCoverType,
    extraMaterial
  ) => {
    if (!onTransferToQuote) return;
    const karigarSnapshot = buildSofaKarigarSnapshot();
    const enrichedExtra =
      extraMaterial && typeof extraMaterial === 'object'
        ? { ...extraMaterial, karigarSnapshot }
        : { extraValue: extraMaterial || 0, karigarSnapshot };
    onTransferToQuote(targetService, kapadMeters, targetCoverType, enrichedExtra);
  };

  const handleKarigarWhatsApp = () => {
    const message = buildKarigarWhatsAppMessage(buildKarigarParams());
    shareWithOptions({ title: 'સોફા મટિરિયલ લિસ્ટ', message, showToast });
  };

  const handleKarigarPDF = () => {
    exportKarigarPDF(buildKarigarParams(), showToast);
  };

  const seatFeetOnly = Math.max(0, Math.round((totalSofaFeet - num(handleCount)) * 100) / 100);
  const sofaCostEstimate = useMemo(
    () =>
      estimateSofaMaterialCost({
        purpose,
        coverSubType,
        totalSofaFeet,
        kapad,
        coverKapad,
        foam4,
        foam2,
        foam1,
        stanzo,
        fevicol,
        madarpat,
        recron,
        stapler,
        rates: settings?.rates,
      }),
    [
      purpose,
      coverSubType,
      totalSofaFeet,
      kapad,
      coverKapad,
      foam4,
      foam2,
      foam1,
      stanzo,
      fevicol,
      madarpat,
      recron,
      stapler,
      settings?.rates,
    ]
  );

  return (
    <div>
      {/* Print-Only Header for Karigar Cutting Sheet */}
      <div className="print-only-header">
        <h2>{settings?.shopName || 'Sofa Nirman'} — કારીગર કટિંગ શીટ</h2>
        <p>
          કામ:{' '}
          {purpose === 'sofa_cover'
            ? `સોફાના કવર (${coverSubType === 'sponge' ? 'સ્પંચવાળા' : 'સાદા'})`
            : 'આખો સોફો (54" પનો)'}{' '}
          · કુલ માપ: {totalSofaFeet} ફૂટ · હેન્ડલ: {num(handleCount)} નંગ
        </p>
      </div>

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
          <h2 className="form-title">સોફા મટિરિયલ કેલ્ક્યુલેટર</h2>
          <p className="calc-subtitle">
            કાપડ, સ્પંચ અને તમામ મટિરિયલની ઝડપી ગણતરી
          </p>
        </div>
        <span className="form-badge teal">
          <RulerIcon size={14} />
          <span>54" પનો · 1 મી. = 39"</span>
        </span>
      </div>

      {projectBanner}

      {/* Top Material Calculator Switcher + Work-Type Tabs */}
      <div className="calc-top-bars no-print">
        <MaterialToolSwitcher activeTool="material" onSwitch={onSwitchCalculator} />

        <div className="tab-group calc-purpose-tabs">
          <button
            type="button"
            className={`tab ${purpose === 'full_sofa' ? 'active' : ''}`}
            onClick={() => setPurpose('full_sofa')}
          >
            આખો સોફો બનાવવા માટે
          </button>
          <button
            type="button"
            className={`tab ${purpose === 'sofa_cover' ? 'active' : ''}`}
            onClick={() => setPurpose('sofa_cover')}
          >
            સોફાના કવર માટે
          </button>
        </div>
      </div>

      <div className="workspace-grid">
        {/* Left Column: Streamlined 2-Step Inputs + Diagram */}
        <div id="sofa-calc-inputs" className="workspace-main">
          {/* Card 1: Sofa Size, Shape, Parts & Handles */}
          <div className="form-card no-print">
            <div className="calc-card-head-row">
              <div className="form-section-title" style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}>
                ૧. સોફાનું માપ અને આકાર
              </div>
              <div className="calc-header-pills-wrap">
                <div className="tab-group calc-mode-pills">
                  <button
                    type="button"
                    className={`tab ${dimUnit === 'ft' ? 'active' : ''}`}
                    onClick={() => handleDimUnitChange('ft')}
                  >
                    ફૂટ
                  </button>
                  <button
                    type="button"
                    className={`tab ${dimUnit === 'in' ? 'active' : ''}`}
                    onClick={() => handleDimUnitChange('in')}
                  >
                    ઇંચ
                  </button>
                </div>
                <div className="tab-group calc-mode-pills">
                  <button
                    type="button"
                    className={`tab ${mode === 'total' ? 'active' : ''}`}
                    onClick={() => {
                      setMode('total');
                      const matched = detectMatchingPresetShape(sections);
                      if (matched) {
                        setShape(matched);
                        syncTotalFromParts(sections, handleCount);
                      } else if (!shape) {
                        const preset = generatePresetSections(num(totalFeet) || 16, 'straight');
                        setShape('straight');
                        setSections(preset.sections);
                        setHandleCount(preset.handleCount);
                        syncTotalFromParts(preset.sections, preset.handleCount);
                      } else {
                        syncTotalFromParts(sections, handleCount);
                      }
                    }}
                  >
                    {dimUnit === 'in' ? 'તૈયાર આકાર (ઇંચ)' : 'તૈયાર આકાર'}
                  </button>
                  <button
                    type="button"
                    className={`tab ${mode === 'manual' ? 'active' : ''}`}
                    onClick={() => setMode('manual')}
                  >
                    જાતે ભાગ ઉમેરો
                  </button>
                </div>
              </div>
            </div>

            {mode === 'total' && (
              <>
                <div className="calc-feet-bar">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>સોફાનું કુલ માપ (ફૂટ · બેઠક + હેન્ડલ)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.5"
                      value={totalFeet}
                      placeholder="દા.ત. 16"
                      onChange={(e) => handleTotalMeasureChange(e.target.value)}
                    />
                  </div>
                  <div className="calc-feet-summary">
                    <span>સોફાનો સારાંશ</span>
                    <strong>
                      {`${seatFeetOnly}' બેઠક + ${num(handleCount)} હેન્ડલ = ${totalSofaFeet}' (${round2(totalSofaFeet * 12)}")`}
                    </strong>
                  </div>
                </div>

                <div className="shape-selector-grid compact">
                  {SHAPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`shape-option compact ${shape === s.id ? 'selected' : ''}`}
                      onClick={() => handleShapeChange(s.id)}
                    >
                      <div className="shape-icon-svg">
                        <SofaIcon size={18} />
                      </div>
                      <div className="shape-title">{s.label}</div>
                      <div className="shape-desc">{s.desc}</div>
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="calc-subdivider" />

            <div className="calc-section-bar">
              <span className="sub-label" style={{ marginBottom: 0 }}>
                દરેક ભાગનું માપ ({sections.length} ભાગ)
              </span>
              {mode === 'manual' && (
                <div className="calc-add-pills">
                  <button
                    type="button"
                    className="btn btn-secondary calc-mini-btn"
                    onClick={() => addManualSection('straight')}
                  >
                    <PlusIcon size={13} />
                    <span>સીધો</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary calc-mini-btn"
                    onClick={() => addManualSection('l_corner')}
                  >
                    <PlusIcon size={13} />
                    <span>L-આકાર</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary calc-mini-btn"
                    onClick={() => addManualSection('lounger')}
                  >
                    <PlusIcon size={13} />
                    <span>લોન્જર</span>
                  </button>
                </div>
              )}
            </div>

            <div className="sections-list compact">
              {sections.map((sec, idx) => (
                <div key={sec.id} className="section-editor-card compact">
                  <div className="sec-editor-head">
                    <span className="sec-num">{idx + 1}</span>
                    <input
                      type="text"
                      className="sec-name-input"
                      value={sec.label}
                      aria-label={`ભાગ ${idx + 1} નામ`}
                      onChange={(e) =>
                        handleSectionUpdate(sec.id, 'label', e.target.value)
                      }
                    />
                    <div className="tab-group" style={{ margin: 0 }}>
                      <button
                        type="button"
                        className={`tab ${sec.type === 'straight' ? 'active' : ''}`}
                        style={{ padding: '4px 9px', fontSize: '12px' }}
                        onClick={() => handleSectionUpdate(sec.id, 'type', 'straight')}
                      >
                        સીધો
                      </button>
                      <button
                        type="button"
                        className={`tab ${sec.type === 'l_corner' ? 'active' : ''}`}
                        style={{ padding: '4px 9px', fontSize: '12px' }}
                        onClick={() => handleSectionUpdate(sec.id, 'type', 'l_corner')}
                      >
                        L-આકાર
                      </button>
                      <button
                        type="button"
                        className={`tab ${sec.type === 'lounger' ? 'active' : ''}`}
                        style={{ padding: '4px 9px', fontSize: '12px' }}
                        onClick={() => handleSectionUpdate(sec.id, 'type', 'lounger')}
                      >
                        લોન્જર
                      </button>
                    </div>
                    {sections.length > 1 && (
                      <button
                        type="button"
                        className="btn-icon-del"
                        onClick={() => removeSection(sec.id)}
                        title="ભાગ દૂર કરો"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {sec.type === 'l_corner' ? (
                    <div className="form-row" style={{ marginBottom: 0 }}>
                      <div className="form-group">
                        <label>મોટો ભાગ ({dimUnit === 'in' ? 'ઇંચ' : 'ફૂટ'})</label>
                        <div className="dim-input-wrap">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step={dimUnit === 'in' ? '1' : '0.5'}
                            value={getSecDimValue(sec, 'main')}
                            onChange={(e) =>
                              handleSectionDimChange(sec.id, 'main', e.target.value)
                            }
                          />
                          {formatDimHint(getSecDimValue(sec, 'main'), dimUnit) && (
                            <span className="dim-input-badge">
                              {formatDimHint(getSecDimValue(sec, 'main'), dimUnit)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="form-group">
                        <label>
                          {dimUnit === 'in'
                            ? 'ખૂણિયો (ઇંચ · સામાન્ય 30")'
                            : "ખૂણિયો (ફૂટ · સામાન્ય 2.5')"}
                        </label>
                        <div className="dim-input-wrap">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step={dimUnit === 'in' ? '1' : '0.5'}
                            value={getSecDimValue(sec, 'corner')}
                            onChange={(e) =>
                              handleSectionDimChange(sec.id, 'corner', e.target.value)
                            }
                          />
                          {formatDimHint(getSecDimValue(sec, 'corner'), dimUnit) && (
                            <span className="dim-input-badge">
                              {formatDimHint(getSecDimValue(sec, 'corner'), dimUnit)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : sec.type === 'lounger' ? (
                    <>
                      <div className="form-row single" style={{ marginBottom: 0 }}>
                        <div className="form-group">
                          <label>
                            {dimUnit === 'in'
                              ? 'લોન્જર લંબાઈ (ઇંચ · સામાન્ય 66")'
                              : "લોન્જર લંબાઈ (ફૂટ · સામાન્ય 5.5')"}
                          </label>
                          <div className="dim-input-wrap">
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step={dimUnit === 'in' ? '1' : '0.5'}
                              value={getSecDimValue(sec, 'seat')}
                              onChange={(e) =>
                                handleSectionDimChange(sec.id, 'seat', e.target.value)
                              }
                            />
                            {formatDimHint(getSecDimValue(sec, 'seat'), dimUnit) && (
                              <span className="dim-input-badge">
                                {formatDimHint(getSecDimValue(sec, 'seat'), dimUnit)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {purpose === 'full_sofa' && (
                        <div
                          className="form-row"
                          style={{ marginTop: '10px', marginBottom: 0 }}
                        >
                          <div className="form-group">
                            <label>
                              લોન્જર ખૂણા લંબાઈ (ઇંચ · સામાન્ય {DEFAULT_LOUNGER_CORNER_LEN_INCHES}&quot;)
                            </label>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="1"
                              value={sec.cornerLenInches ?? loungerCornerLenInches}
                              onChange={(e) =>
                                handleSectionUpdate(
                                  sec.id,
                                  'cornerLenInches',
                                  e.target.value
                                )
                              }
                            />
                          </div>
                          <div className="form-group">
                            <label>
                              લોન્જર ખૂણા પહોળાઈ (ઇંચ · સામાન્ય {DEFAULT_LOUNGER_CORNER_WIDTH_INCHES}&quot;)
                            </label>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="1"
                              value={sec.cornerWidthInches ?? loungerCornerWidthInches}
                              onChange={(e) =>
                                handleSectionUpdate(
                                  sec.id,
                                  'cornerWidthInches',
                                  e.target.value
                                )
                              }
                            />
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="form-row single" style={{ marginBottom: 0 }}>
                      <div className="form-group">
                        <label>બેઠક લંબાઈ ({dimUnit === 'in' ? 'ઇંચ' : 'ફૂટ'})</label>
                        <div className="dim-input-wrap">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step={dimUnit === 'in' ? '1' : '0.5'}
                            value={getSecDimValue(sec, 'seat')}
                            onChange={(e) =>
                              handleSectionDimChange(sec.id, 'seat', e.target.value)
                            }
                          />
                          {formatDimHint(getSecDimValue(sec, 'seat'), dimUnit) && (
                            <span className="dim-input-badge">
                              {formatDimHint(getSecDimValue(sec, 'seat'), dimUnit)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Handles & Computed Total */}
            <div className="calc-handles-row">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>હેન્ડલની સંખ્યા (નંગ)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={handleCount}
                  onChange={(e) => {
                    const nextVal = e.target.value === '' ? '' : Number(e.target.value);
                    setHandleCount(nextVal);
                    syncTotalFromParts(sections, nextVal);
                  }}
                />
              </div>
              <div className="calc-handle-hint">
                <span>
                  {purpose === 'full_sofa'
                    ? '1 હેન્ડલ = 1 મી. કાપડ + 0.5 નંગ (1" સીટ)'
                    : '54" પનામાં 2 હેન્ડલ સાથે નીકળે'}
                </span>
                <strong>
                  કુલ સોફા માપ:{' '}
                  {dimUnit === 'in'
                    ? `${round2(totalSofaFeet * 12)}" (${totalSofaFeet} ફૂટ)`
                    : `${totalSofaFeet} ફૂટ (${round2(totalSofaFeet * 12)}")`}
                </strong>
              </div>
            </div>
          </div>

          {/* Card 2: Design & Cutting Options (Collapsed by default for clean UI) */}
          <CollapsibleCard
            title="૨. ડિઝાઇન અને પનો"
            summary={
              purpose === 'full_sofa'
                ? `${tekoModeLabel} · ${madarpatPano}" પનો`
                : `${coverSubType === 'sponge' ? 'સ્પંચવાળા (+20")' : 'સાદા (+15")'} · હેન્ડલ ${num(handleInches)}"`
            }
            defaultOpen={false}
            className="no-print"
          >

            {purpose === 'full_sofa' ? (
              <div className="calc-options-stack">
                <div>
                  <label className="sub-label">ટેકાની ડિઝાઇન પસંદ કરો</label>
                  <div className="tab-group" style={{ marginBottom: 0 }}>
                    {TEKO_MODES.map((tm) => (
                      <button
                        key={tm.id}
                        type="button"
                        className={`tab ${tekoMode === tm.id ? 'active' : ''}`}
                        onClick={() => setTekoMode(tm.id)}
                      >
                        {tm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="sub-label">માદરપાટનો પનો પસંદ કરો</label>
                  <div className="tab-group" style={{ marginBottom: 0 }}>
                    <button
                      type="button"
                      className={`tab ${madarpatPano === '60' ? 'active' : ''}`}
                      onClick={() => {
                        setMadarpatPano('60');
                        persistMaterialPatch({ madarpatPano: '60' });
                      }}
                    >
                      60" પનો (2 લાઈન)
                    </button>
                    <button
                      type="button"
                      className={`tab ${madarpatPano === '90' ? 'active' : ''}`}
                      onClick={() => {
                        setMadarpatPano('90');
                        persistMaterialPatch({ madarpatPano: '90' });
                      }}
                    >
                      90" પનો (3 લાઈન)
                    </button>
                  </div>
                </div>

                {/* Collapsible Custom Foam Widths, Madarpat Handle & Lounger Dimensions */}
                <div className="calc-advanced-box">
                  <div className="calc-advanced-head">
                    <button
                      type="button"
                      className="calc-advanced-toggle"
                      aria-expanded={showCustomSizes}
                      onClick={() => setShowCustomSizes((prev) => !prev)}
                    >
                      <span className="calc-advanced-title">ફોમ અને પટ્ટીના માપ (ઇંચ)</span>
                      <span className="calc-advanced-right">
                        {!showCustomSizes && (
                          <span className="calc-advanced-meta">
                            4":{num(seatDepthInches)}" · 2":{num(tekoHeightInches)}"
                            {tekoMode !== 'lining12mm' ? ` · 1":${num(foam1TekoWidthInches)}"` : ''}
                            {' · '}હેન્ડલ:{num(madarpatHandleInches)}"
                          </span>
                        )}
                        <span className="calc-advanced-chevron" aria-hidden="true">
                          {showCustomSizes ? '▲' : '▼'}
                        </span>
                      </span>
                    </button>
                    {isCustomSizeModified && (
                      <button
                        type="button"
                        className="calc-reset-link"
                        onClick={resetCustomSizes}
                      >
                        સામાન્ય માપ રાખો
                      </button>
                    )}
                  </div>

                  {showCustomSizes && (
                    <div className="calc-advanced-body">
                      <div className="form-row calc-advanced-grid" style={{ marginBottom: 0 }}>
                        <div className="form-group">
                          <label htmlFor="calc-seat-depth">
                            4" બેઠક પહોળાઈ ({foam4.seatDepthFt}')
                          </label>
                          <input
                            id="calc-seat-depth"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="1"
                            value={seatDepthInches}
                            onChange={(e) => {
                              const next = e.target.value === '' ? '' : Number(e.target.value);
                              setSeatDepthInches(next);
                              if (next !== '' && !isNaN(next)) {
                                persistMaterialPatch({ seatDepthInches: next });
                              }
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="calc-teko-height">
                            2" ટેકો ઊંચાઈ (સામાન્ય {DEFAULT_TEKO_HEIGHT_INCHES}")
                          </label>
                          <input
                            id="calc-teko-height"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="1"
                            value={tekoHeightInches}
                            onChange={(e) => {
                              const next = e.target.value === '' ? '' : Number(e.target.value);
                              setTekoHeightInches(next);
                              if (next !== '' && !isNaN(next)) {
                                persistMaterialPatch({ tekoHeightInches: next });
                              }
                            }}
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="calc-madarpat-handle">
                            માદરપાટ હેન્ડલ (સામાન્ય {MADARPAT_HANDLE_INCHES_DEFAULT}")
                          </label>
                          <input
                            id="calc-madarpat-handle"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="1"
                            value={madarpatHandleInches}
                            onChange={(e) => {
                              const next = e.target.value === '' ? '' : Number(e.target.value);
                              setMadarpatHandleInches(next);
                              if (next !== '' && !isNaN(next)) {
                                persistMaterialPatch({ madarpatHandleInches: next });
                              }
                            }}
                          />
                        </div>
                        {tekoMode !== 'lining12mm' ? (
                          <div className="form-group">
                            <label htmlFor="calc-foam1-teko-width">
                              1" ટેકો પટ્ટો (સામાન્ય {FOAM1_TEKO_WIDTH_DEFAULT}")
                            </label>
                            <input
                              id="calc-foam1-teko-width"
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="1"
                              value={foam1TekoWidthInches}
                              onChange={(e) => {
                                const next = e.target.value === '' ? '' : Number(e.target.value);
                                setFoam1TekoWidthInches(next);
                                if (next !== '' && !isNaN(next)) {
                                  persistMaterialPatch({ foam1TekoWidthInches: next });
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <div className="calc-fixed-note">
                            <span>1" બેઠક પહોળાઈ</span>
                            <strong>36" (પૂરી સીટ · નક્કી)</strong>
                          </div>
                        )}
                      </div>

                      {tekoMode !== 'lining12mm' && (
                        <div className="calc-fixed-strip">
                          <span>1" બેઠક પહોળાઈ (નક્કી માપ):</span>
                          <strong>36" (પૂરી સીટ)</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="calc-options-stack">
                <div>
                  <label className="sub-label">કવરનો પ્રકાર</label>
                  <div className="tab-group" style={{ marginBottom: 0 }}>
                    <button
                      type="button"
                      className={`tab ${coverSubType === 'simple' ? 'active' : ''}`}
                      onClick={() => setCoverSubType('simple')}
                    >
                      સાદા કવર (+15")
                    </button>
                    <button
                      type="button"
                      className={`tab ${coverSubType === 'sponge' ? 'active' : ''}`}
                      onClick={() => setCoverSubType('sponge')}
                    >
                      સ્પંચવાળા કવર (+20")
                    </button>
                  </div>
                </div>

                {!hasLounger ? (
                  <div>
                    <label className="sub-label">બેઠકની પહોળાઈ</label>
                    <div className="tab-group" style={{ marginBottom: 0 }}>
                      <button
                        type="button"
                        className={`tab ${coverSeatCase === 'regular24' ? 'active' : ''}`}
                        onClick={() => setCoverSeatCase('regular24')}
                      >
                        સામાન્ય (24" સુધી)
                      </button>
                      <button
                        type="button"
                        className={`tab ${coverSeatCase === 'wide28' ? 'active' : ''}`}
                        onClick={() => setCoverSeatCase('wide28')}
                      >
                        મોટી બેઠક (25"–28")
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="info-box teal" style={{ marginBottom: 0 }}>
                    <strong>લોન્જર કવર:</strong> L/સીધા ભાગમાં બેઠક-ટેકો સામસામે અને
                    લોન્જરમાં આખી બેઠક (+{coverSubType === 'sponge' ? 20 : 18}") + ખૂણામાંથી ટેકો ગણાયો છે.
                  </div>
                )}

                <div className="calc-handles-row" style={{ marginTop: 0, borderTop: 'none', paddingTop: 0 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>
                      હેન્ડલ લંબાઈ (ઇંચ · સામાન્ય {COVER_DEFAULT_HANDLE_INCHES}")
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="1"
                      value={handleInches}
                      onChange={(e) => {
                        const next = e.target.value === '' ? '' : Number(e.target.value);
                        setHandleInches(next);
                        if (next !== '' && !isNaN(next)) {
                          persistMaterialPatch({ coverHandleInches: next });
                        }
                      }}
                    />
                  </div>
                  <div className="calc-handle-hint">
                    <span>+{COVER_HANDLE_ALLOWANCE}" સિલાઈ વધારો</span>
                    <strong>કટિંગ: {coverKapad.handleCutInches}" / હેન્ડલ</strong>
                  </div>
                </div>
              </div>
            )}
          </CollapsibleCard>

          <SofaLayoutDiagram
            sections={sections}
            handleCount={num(handleCount)}
            dimUnit={dimUnit}
          />
        </div>

        {/* Right Column: Executive Summary, Quick Actions, Expandable Breakdown */}
        <MaterialSummaryPanel
          purpose={purpose}
          coverSubType={coverSubType}
          sectionsCount={sections.length}
          handleCount={handleCount}
          totalSofaFeet={totalSofaFeet}
          hasLounger={hasLounger}
          kapad={kapad}
          coverKapad={coverKapad}
          foam4={foam4}
          foam2={foam2}
          foam1={foam1}
          stanzo={stanzo}
          fevicol={fevicol}
          madarpat={madarpat}
          recron={recron}
          stapler={stapler}
          settings={settings}
          costEstimate={sofaCostEstimate}
          onTransferToQuote={handleTransferWithSnapshot}
          onKarigarWhatsApp={handleKarigarWhatsApp}
          onKarigarPDF={handleKarigarPDF}
          onReset={handleReset}
        />
      </div>

      <MobileStickyBar
        label={purpose === 'sofa_cover' ? 'કુલ કવર કાપડ' : 'કુલ કાપડ'}
        value={`${(purpose === 'sofa_cover'
          ? coverKapad.totalMeters
          : kapad.totalMeters
        ).toFixed(2)} મીટર`}
        subItems={
          purpose === 'full_sofa'
            ? [
                { label: '4"', value: `${foam4.totalSqft}'` },
                { label: '2"', value: foam2.sheetsNeeded },
                { label: '1"', value: foam1.totalSheets },
                ...(stanzo.active
                  ? [{ label: 'સ્ટેન્ઝો', value: `${stanzo.meters.toFixed(1)}m` }]
                  : [{ label: 'ફેવિ', value: `${fevicol.liters}L` }]),
                {
                  label: 'ખર્ચ',
                  value: `₹${Math.round(sofaCostEstimate.total).toLocaleString('en-IN')}`,
                },
              ]
            : [
                {
                  label: 'માપ',
                  value: `${totalSofaFeet} ફૂટ · ${num(handleCount)} હેન્ડલ`,
                },
                {
                  label: 'ખર્ચ',
                  value: `₹${Math.round(sofaCostEstimate.total).toLocaleString('en-IN')}`,
                },
              ]
        }
        subText={undefined}
        secondaryActionLabel="મોકલો"
        onSecondaryAction={handleKarigarWhatsApp}
        secondaryIcon="share"
        actionLabel={
          purpose === 'sofa_cover' ? 'કવર કોટેશન →' : 'સોફા કોટેશન →'
        }
        onAction={() =>
          purpose === 'sofa_cover'
            ? handleTransferWithSnapshot('cover', coverKapad.totalMeters, coverSubType)
            : handleTransferWithSnapshot('reupholstery', kapad.totalMeters, undefined, {
                sponge4Sqft: foam4.totalSqft,
                sponge2Qty: foam2.sheetsNeeded,
                sponge1Qty: foam1.totalSheets,
                stanzoMeters: stanzo.active ? stanzo.meters : 0,
                fevicolQty: fevicol.liters,
                madarpateQty: madarpat.meters,
                recronQty: recron.meters,
                staplerQty: stapler.boxes,
                labour: Math.round(
                  round2(num(totalSofaFeet)) *
                    Math.max(
                      0,
                      num(
                        settings?.rates?.sofaLabourPerFoot == null ||
                          settings?.rates?.sofaLabourPerFoot === ''
                          ? DEFAULT_SOFA_LABOUR_PER_FOOT
                          : settings.rates.sofaLabourPerFoot
                      )
                    )
                ),
              })
        }
        targetSideId="material-summary-side"
        variant="teal"
      />

      <ConfirmModal
        open={confirmResetOpen}
        title="માપ રિસેટ કરવા છે?"
        message="હાલના બધા સોફા માપ સાફ થઈને ડિફોલ્ટ 16 ફૂટ પર આવી જશે."
        confirmLabel="હા, રિસેટ કરો"
        danger
        onConfirm={performReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
