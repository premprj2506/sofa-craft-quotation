import { useMemo, useState } from 'react';
import {
  BED_INCHES_PER_METER,
  BED_FOAM1_SHEET_SQIN,
  calculateBedMaterial,
  calculateBedbackMaterial,
  calculateCombinedBedMaterial,
  round2,
} from '../../utils/bedMaterialCalculator';
import { feetToInches, num } from '../../utils/formatters';
import { exportBedMaterialPDF } from '../../utils/pdfExport';
import {
  buildBedMaterialWhatsAppMessage,
  shareOnWhatsApp,
} from '../../utils/whatsappShare';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BedIcon,
  PrintIcon,
  RestoreIcon,
  WhatsAppIcon,
} from '../common/Icons';
import MobileStickyBar from '../common/MobileStickyBar';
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
  settings,
  showToast,
}) {
  const [workType, setWorkType] = useState('bed'); // 'bed' | 'bedback' | 'combine'

  // Bed state
  const [bedUnit, setBedUnit] = useState('ft'); // 'ft' | 'in'
  const [lengthFt, setLengthFt] = useState('6');
  const [widthFt, setWidthFt] = useState('5');
  const [lengthInches, setLengthInches] = useState('72');
  const [widthInches, setWidthInches] = useState('60');
  const [pattaHeightInches, setPattaHeightInches] = useState('13');
  const [designType, setDesignType] = useState('simple');
  const [bedCount, setBedCount] = useState('1');

  // Bedback state
  const [bedbackState, setBedbackState] = useState(INITIAL_BEDBACK_STATE);

  const [showDetails, setShowDetails] = useState(false);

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

  const activeExportPayload = useMemo(() => {
    if (workType === 'bed') {
      return { mode: 'bed', bed: bedResult };
    }
    if (workType === 'bedback') {
      return { mode: 'bedback', bedback: bedbackResult };
    }
    return { mode: 'combine', combine: combineResult };
  }, [workType, bedResult, bedbackResult, combineResult]);

  const handleWhatsApp = () => {
    const message = buildBedMaterialWhatsAppMessage(activeExportPayload, settings);
    shareOnWhatsApp({ message, showToast });
  };

  const handlePDF = () => {
    exportBedMaterialPDF(activeExportPayload, settings, showToast);
  };

  const handleTransferToQuote = () => {
    if (!onTransferToQuote) return;
    if (workType === 'bed') {
      onTransferToQuote('bed', bedResult.kapadMeters, undefined, {
        workType: 'bed',
        materialType: 'kapad',
        foam1Qty: bedResult.foam1Sheets,
        foam2Qty: 0,
        foam2SheetSize: '3x6',
        fevicolQty: bedResult.fevicolLiters,
        staplerQty: bedResult.staplerBoxes,
        sizeSummary:
          bedUnit === 'in'
            ? `${bedResult.lengthInches}"×${bedResult.widthInches}" · પટ્ટો ${bedResult.pattaHeightInches}" (${bedResult.designLabel}) · ${bedResult.bedCount} બેડ`
            : `${bedResult.lengthFt}×${bedResult.widthFt} ફૂટ · પટ્ટો ${bedResult.pattaHeightInches}" (${bedResult.designLabel}) · ${bedResult.bedCount} બેડ`,
      });
      return;
    }

    if (workType === 'bedback') {
      onTransferToQuote('bed', bedbackResult.kapadMeters, undefined, {
        workType: 'bedback',
        materialType: bedbackResult.materialType,
        foam1Qty: 0,
        foam2Qty: bedbackResult.foam2.bestSheet?.sheetsNeeded ?? 0,
        foam2SheetSize: bedbackResult.foam2.bestSheet?.id || '3x6',
        fevicolQty: bedbackResult.fevicolLiters,
        staplerQty: bedbackResult.staplerBoxes,
        sizeSummary: `${bedbackResult.widthInches}"×${bedbackResult.heightInches}" · ${bedbackResult.typeLabel} · ${bedbackResult.bedbackCount} નંગ`,
      });
      return;
    }

    onTransferToQuote('bed', combineResult.combinedKapadMeters, undefined, {
      workType: 'combine',
      materialType: combineResult.materialType,
      foam1Qty: combineResult.foam1Sheets,
      foam2Qty: combineResult.foam2.bestSheet?.sheetsNeeded ?? 0,
      foam2SheetSize: combineResult.foam2.bestSheet?.id || '3x6',
      fevicolQty: combineResult.fevicolLiters,
      staplerQty: combineResult.staplerBoxes,
      sizeSummary: `બેડ ${combineResult.bed.lengthFt}×${combineResult.bed.widthFt}' + ટેકો ${combineResult.bedback.widthInches}"×${combineResult.bedback.heightInches}" (${combineResult.bedback.typeLabel})`,
    });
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

      {/* Top Material Switcher + Work-Type Tabs */}
      <div className="calc-top-bars no-print">
        {onSwitchCalculator && (
          <div className="tab-group calc-tool-switcher" role="navigation" aria-label="મટિરિયલ કેલ્ક્યુલેટર પસંદગી">
            <button
              type="button"
              className="tab"
              onClick={() => onSwitchCalculator('material')}
            >
              ← સોફા મટિરિયલ
            </button>
            <button type="button" className="tab active">
              બેડ / હેડબોર્ડ મટિરિયલ
            </button>
          </div>
        )}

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
      </div>

      <div className="workspace-grid">
        {/* Left Column */}
        <div className="workspace-main">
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
            />
          )}

          {workType === 'combine' && (
            <>
              <div className="form-card no-print">
                <div className="form-section-title">
                  ૧. કાપડ કે લેધર પસંદ કરો (54" પનો)
                </div>
                <div className="tab-group" style={{ marginBottom: '6px' }}>
                  <button
                    type="button"
                    className={`tab ${bedbackState.materialType === 'kapad' ? 'active' : ''}`}
                    onClick={() => updateBedbackField('materialType', 'kapad')}
                  >
                    કાપડ (એક જ દિશા · શેડ મુજબ)
                  </button>
                  <button
                    type="button"
                    className={`tab ${bedbackState.materialType === 'leather' ? 'active' : ''}`}
                    onClick={() => updateBedbackField('materialType', 'leather')}
                  >
                    લેધર (ઊભા-આડા મિક્સ · ઓછું મીટર)
                  </button>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text3)' }}>
                  બેડના ૩ પટ્ટા અને બેડ-બેકના બધા ટુકડા એક જ 54" પનાની શીટમાં સાથે ગોઠવાઈને વેસ્ટેજ બચાવે છે.
                </div>
              </div>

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
                stepLabel="૨."
              />

              <BedbackSectionForm
                state={bedbackState}
                onChangeField={updateBedbackField}
                bedbackResult={bedbackResult}
                stepLabel="૩."
                hideMaterialToggle
              />
            </>
          )}
        </div>

        {/* Right Column: Sticky Summary Panel */}
        <aside id="bed-material-summary" className="workspace-side">
          <div className="sticky-panel">
            <div className="totals-card calc-summary-card">
              <div className="calc-summary-head">
                <div
                  className="form-section-title"
                  style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}
                >
                  જરૂરી મટિરિયલ સારાંશ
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

              {/* Primary Hero Total */}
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

                  {/* All 3 2" Foam sheet sizes */}
                  {renderFoam2SheetsGrid(bedbackResult.foam2)}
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

                  {renderFoam2SheetsGrid(combineResult.foam2)}
                </>
              )}

              <div className="side-actions no-print" style={{ marginTop: '14px' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={handleTransferToQuote}
                >
                  <span>બેડ કોટેશનમાં ઉમેરો</span>
                  <ArrowRightIcon size={17} />
                </button>
                <div className="calc-util-row" style={{ marginTop: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-whatsapp"
                    onClick={handleWhatsApp}
                  >
                    <WhatsAppIcon size={15} />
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
                  {showDetails ? 'બંધ કરો ▲' : 'જુઓ ▼'}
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
          bedbackState.materialType === 'leather' && workType !== 'bed'
            ? 'કુલ લેધર'
            : 'કુલ કાપડ'
        }
        value={`${heroMeters.toFixed(2)} મીટર`}
        subItems={
          workType === 'bed'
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
        actionLabel="બેડ કોટેશન →"
        onAction={handleTransferToQuote}
        targetSideId="bed-material-summary"
        variant="teal"
      />
    </div>
  );
}
