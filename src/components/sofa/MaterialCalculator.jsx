import { useState } from 'react';
import {
  generatePresetSections,
  calculateAllMaterials,
  COVER_DEFAULT_HANDLE_INCHES,
  COVER_HANDLE_ALLOWANCE,
  DEFAULT_SEAT_DEPTH_INCHES,
  DEFAULT_LOUNGER_CORNER_LEN_INCHES,
  DEFAULT_LOUNGER_CORNER_WIDTH_INCHES,
  DEFAULT_TEKO_HEIGHT_INCHES,
  FOAM1_TEKO_WIDTH_DEFAULT,
  MADARPAT_PANO_DEFAULT,
  MADARPAT_HANDLE_INCHES_DEFAULT,
} from '../../utils/sofaMaterialCalculator';
import { generateId } from '../../utils/id';
import { num } from '../../utils/formatters';
import {
  buildKarigarWhatsAppMessage,
  shareOnWhatsApp,
} from '../../utils/whatsappShare';
import { exportKarigarPDF } from '../../utils/pdfExport';
import SofaLayoutDiagram from './SofaLayoutDiagram';
import MaterialSummaryPanel from './MaterialSummaryPanel';
import MobileStickyBar from '../common/MobileStickyBar';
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
  onTransferToQuote,
  settings,
  onUpdateMaterialDefaults,
  showToast,
}) {
  const savedMd = settings?.materialDefaults || {};

  const [purpose, setPurpose] = useState('full_sofa');
  const [mode, setMode] = useState('total');
  const [totalFeet, setTotalFeet] = useState(16);
  const [shape, setShape] = useState('straight');

  // Full Sofa options (initialized from saved settings)
  const [tekoMode, setTekoMode] = useState('normal');
  const [seatDepthInches, setSeatDepthInches] = useState(
    savedMd.seatDepthInches ?? DEFAULT_SEAT_DEPTH_INCHES
  );
  const loungerCornerLenInches =
    savedMd.loungerCornerLenInches ?? DEFAULT_LOUNGER_CORNER_LEN_INCHES;
  const loungerCornerWidthInches =
    savedMd.loungerCornerWidthInches ?? DEFAULT_LOUNGER_CORNER_WIDTH_INCHES;
  const [tekoHeightInches, setTekoHeightInches] = useState(
    savedMd.tekoHeightInches ?? DEFAULT_TEKO_HEIGHT_INCHES
  );
  const [foam1TekoWidthInches, setFoam1TekoWidthInches] = useState(
    savedMd.foam1TekoWidthInches ?? FOAM1_TEKO_WIDTH_DEFAULT
  );
  const [madarpatPano, setMadarpatPano] = useState(
    savedMd.madarpatPano === '90' ? '90' : MADARPAT_PANO_DEFAULT
  );
  const [madarpatHandleInches, setMadarpatHandleInches] = useState(
    savedMd.madarpatHandleInches ?? MADARPAT_HANDLE_INCHES_DEFAULT
  );
  const [showCustomSizes, setShowCustomSizes] = useState(false);

  // Sofa Cover options
  const [coverSubType, setCoverSubType] = useState('simple');
  const [coverSeatCase, setCoverSeatCase] = useState('regular24');
  const [handleInches, setHandleInches] = useState(
    savedMd.coverHandleInches ?? COVER_DEFAULT_HANDLE_INCHES
  );

  const persistMaterialPatch = (patch) => {
    if (onUpdateMaterialDefaults) {
      onUpdateMaterialDefaults(patch);
    }
  };

  const initialPreset = generatePresetSections(16, 'straight');
  const [sections, setSections] = useState(initialPreset.sections);
  const [handleCount, setHandleCount] = useState(initialPreset.handleCount);

  const handleTotalFeetChange = (val) => {
    const parsed = val === '' ? '' : Number(val);
    setTotalFeet(parsed);
    if (parsed !== '' && !isNaN(parsed)) {
      const preset = generatePresetSections(parsed, shape);
      setSections(preset.sections);
      setHandleCount(preset.handleCount);
    }
  };

  const handleShapeChange = (newShape) => {
    setShape(newShape);
    const defaultFeet =
      newShape === 'c_shape' ? 23 : newShape === 'single_straight' ? 10 : 16;
    const feet = num(totalFeet) || defaultFeet;
    if (!totalFeet) setTotalFeet(feet);
    const preset = generatePresetSections(feet, newShape);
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

  const handleReset = () => {
    setMode('total');
    setTotalFeet(16);
    setShape('straight');
    const preset = generatePresetSections(16, 'straight');
    setSections(preset.sections);
    setHandleCount(preset.handleCount);
    setTekoMode('normal');
  };

  const handleSectionUpdate = (id, key, val) => {
    const parsed = val === '' ? '' : Number(val);
    setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== id) return sec;
        if (key === 'type') {
          if (val === 'l_corner') {
            return {
              id: sec.id,
              type: 'l_corner',
              label: sec.label,
              mainFt: sec.seatFt || 6,
              cornerFt: 2.5,
            };
          }
          if (val === 'lounger') {
            return {
              id: sec.id,
              type: 'lounger',
              label: sec.label,
              seatFt: sec.mainFt || sec.seatFt || 5.5,
              cornerLenInches: num(loungerCornerLenInches),
              cornerWidthInches: num(loungerCornerWidthInches),
            };
          }
          return {
            id: sec.id,
            type: 'straight',
            label: sec.label,
            seatFt: sec.mainFt || sec.seatFt || 6,
          };
        }
        return {
          ...sec,
          [key]: key === 'label' ? val : isNaN(parsed) ? 0 : parsed,
        };
      })
    );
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
        cornerFt: 2.5,
      };
    } else if (type === 'lounger') {
      newSec = {
        id: `${generateId()}-${nextIdx}`,
        type: 'lounger',
        label: `લોન્જર ${nextIdx}`,
        seatFt: 5.5,
        cornerLenInches: num(loungerCornerLenInches),
        cornerWidthInches: num(loungerCornerWidthInches),
      };
    } else {
      newSec = {
        id: `${generateId()}-${nextIdx}`,
        type: 'straight',
        label: `સોફો ${nextIdx}`,
        seatFt: 6,
      };
    }
    setSections((prev) => [...prev, newSec]);
  };

  const removeSection = (id) => {
    setSections((prev) => prev.filter((s) => s.id !== id));
  };

  const result = calculateAllMaterials(sections, handleCount, {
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
  });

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
    settings,
  });

  const handleKarigarWhatsApp = () => {
    const message = buildKarigarWhatsAppMessage(buildKarigarParams());
    shareOnWhatsApp({ phone: '', message, showToast });
  };

  const handleKarigarPDF = () => {
    exportKarigarPDF(buildKarigarParams(), showToast);
  };

  const seatFeetOnly = Math.max(0, Math.round((totalSofaFeet - num(handleCount)) * 100) / 100);

  return (
    <div>
      {/* Print-Only Header for Karigar Cutting Sheet */}
      <div className="print-only-header">
        <h2>{settings?.shopName || 'Sofa Craft'} — કારીગર કટિંગ શીટ</h2>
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

      {/* Compact Top Work-Type Switcher */}
      <div className="tab-group calc-purpose-tabs no-print">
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

      <div className="workspace-grid">
        {/* Left Column: Streamlined 2-Step Inputs + Diagram */}
        <div className="workspace-main">
          {/* Card 1: Sofa Size, Shape, Parts & Handles */}
          <div className="form-card no-print">
            <div className="calc-card-head-row">
              <div className="form-section-title" style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}>
                ૧. સોફાનું માપ અને આકાર
              </div>
              <div className="tab-group calc-mode-pills">
                <button
                  type="button"
                  className={`tab ${mode === 'total' ? 'active' : ''}`}
                  onClick={() => setMode('total')}
                >
                  કુલ ફૂટથી
                </button>
                <button
                  type="button"
                  className={`tab ${mode === 'manual' ? 'active' : ''}`}
                  onClick={() => setMode('manual')}
                >
                  અલગ ભાગ
                </button>
              </div>
            </div>

            {mode === 'total' && (
              <>
                <div className="calc-feet-bar">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>કુલ સોફા ફૂટ (બેઠક + હેન્ડલ)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={totalFeet}
                      placeholder="દા.ત. 16"
                      onChange={(e) => handleTotalFeetChange(e.target.value)}
                    />
                  </div>
                  <div className="calc-feet-summary">
                    <span>સોફાનો સારાંશ</span>
                    <strong>
                      {seatFeetOnly}' બેઠક + {num(handleCount)} હેન્ડલ = {totalSofaFeet}'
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
                ભાગ મુજબ માપ ({sections.length} ભાગ)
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
                        <label>મોટો ભાગ (ફૂટ)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={sec.mainFt}
                          onChange={(e) =>
                            handleSectionUpdate(sec.id, 'mainFt', e.target.value)
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label>ખૂણિયો (ફૂટ · સામાન્ય 2.5')</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={sec.cornerFt}
                          onChange={(e) =>
                            handleSectionUpdate(sec.id, 'cornerFt', e.target.value)
                          }
                        />
                      </div>
                    </div>
                  ) : sec.type === 'lounger' ? (
                    <>
                      <div className="form-row single" style={{ marginBottom: 0 }}>
                        <div className="form-group">
                          <label>લોન્જર લંબાઈ (ફૂટ · સામાન્ય 5.5&apos;)</label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={sec.seatFt}
                            onChange={(e) =>
                              handleSectionUpdate(sec.id, 'seatFt', e.target.value)
                            }
                          />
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
                        <label>બેઠક લંબાઈ (ફૂટ)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={sec.seatFt}
                          onChange={(e) =>
                            handleSectionUpdate(sec.id, 'seatFt', e.target.value)
                          }
                        />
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
                  min="0"
                  step="1"
                  value={handleCount}
                  onChange={(e) =>
                    setHandleCount(e.target.value === '' ? '' : Number(e.target.value))
                  }
                />
              </div>
              <div className="calc-handle-hint">
                <span>
                  {purpose === 'full_sofa'
                    ? '1 હેન્ડલ = 1 મી. કાપડ + 0.5 નંગ (1" સીટ)'
                    : '54" પનામાં 2 હેન્ડલ સાથે નીકળે'}
                </span>
                <strong>કુલ સોફા માપ: {totalSofaFeet} ફૂટ</strong>
              </div>
            </div>
          </div>

          {/* Card 2: Design & Cutting Options */}
          <div className="form-card no-print">
            <div className="form-section-title">૨. ડિઝાઇન અને કટિંગ સેટિંગ્સ</div>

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
                      <span>ફોમ અને પટ્ટીના માપ (ઇંચ)</span>
                      <span className="calc-advanced-meta">
                        4": {num(seatDepthInches)}" · 2": {num(tekoHeightInches)}"
                        {tekoMode !== 'lining12mm' ? ` · 1": ${num(foam1TekoWidthInches)}"` : ''}
                        {' · '}માદર: {num(madarpatHandleInches)}"
                        {showCustomSizes ? ' ▲' : ' ▼'}
                      </span>
                    </button>
                    {isCustomSizeModified && (
                      <button
                        type="button"
                        className="calc-reset-link"
                        onClick={resetCustomSizes}
                      >
                        ડિફોલ્ટ કરો
                      </button>
                    )}
                  </div>

                  {showCustomSizes && (
                    <div className="calc-advanced-body">
                      <div className="form-row" style={{ marginBottom: 0 }}>
                        <div className="form-group">
                          <label>
                            4" બેઠક પહોળાઈ (ઇંચ · {foam4.seatDepthFt}')
                          </label>
                          <input
                            type="number"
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
                          <label>
                            2" ટેકો ઊંચાઈ (ઇંચ · ડિફોલ્ટ {DEFAULT_TEKO_HEIGHT_INCHES}")
                          </label>
                          <input
                            type="number"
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
                      </div>

                      <div className="form-row" style={{ marginBottom: 0 }}>
                        <div className="form-group">
                          <label>
                            માદરપાટ · હેન્ડલ માપ (ઇંચ · ડિફોલ્ટ {MADARPAT_HANDLE_INCHES_DEFAULT}")
                          </label>
                          <input
                            type="number"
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
                            <label>
                              1" ટેકો પટ્ટો પહોળાઈ (ઇંચ · ડિફોલ્ટ {FOAM1_TEKO_WIDTH_DEFAULT}")
                            </label>
                            <input
                              type="number"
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
                            <span>1" બેઠક પહોળાઈ (ફિક્સ)</span>
                            <strong>36" (પૂરી સીટ)</strong>
                          </div>
                        )}
                      </div>

                      {tekoMode !== 'lining12mm' && (
                        <div className="calc-fixed-note">
                          <span>1" બેઠક પહોળાઈ (ફિક્સ)</span>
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
                      હેન્ડલ લંબાઈ (ઇંચ · ડિફોલ્ટ {COVER_DEFAULT_HANDLE_INCHES}")
                    </label>
                    <input
                      type="number"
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
          </div>

          <SofaLayoutDiagram
            mode={mode}
            shape={shape}
            sections={sections}
            handleCount={num(handleCount)}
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
          onTransferToQuote={onTransferToQuote}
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
                  ? [{ label: 'સ્ટેન્ઝો', value: `${stanzo.meters.toFixed(2)}m` }]
                  : []),
                { label: 'માદર', value: `${madarpat.meters}m` },
                { label: 'રેક', value: `${recron.meters}m` },
                { label: 'ફેવિ', value: `${fevicol.liters}L` },
                { label: 'પિન', value: stapler.boxes },
              ]
            : []
        }
        subText={
          purpose === 'sofa_cover'
            ? `${totalSofaFeet} ફૂટ · ${num(handleCount)} હેન્ડલ`
            : undefined
        }
        actionLabel={
          purpose === 'sofa_cover' ? 'કવર કોટેશન →' : 'સોફા કોટેશન →'
        }
        onAction={() =>
          purpose === 'sofa_cover'
            ? onTransferToQuote('cover', coverKapad.totalMeters, coverSubType)
            : onTransferToQuote('reupholstery', kapad.totalMeters, undefined, {
                sponge4Sqft: foam4.totalSqft,
                sponge2Qty: foam2.sheetsNeeded,
                sponge1Qty: foam1.totalSheets,
                stanzoMeters: stanzo.active ? stanzo.meters : 0,
                fevicolQty: fevicol.liters,
                madarpateQty: madarpat.meters,
                recronQty: recron.meters,
                staplerQty: stapler.boxes,
              })
        }
        targetSideId="material-summary-side"
        variant="teal"
      />
    </div>
  );
}
