import { useState } from 'react';
import { num } from '../../utils/formatters';
import { INCHES_PER_METER } from '../../utils/sofaMaterialCalculator';
import {
  ArrowRightIcon,
  RestoreIcon,
  PrintIcon,
  WhatsAppIcon,
} from '../common/Icons';

function TwoLaneGrid({ packed }) {
  const lane1Winner = packed.lane1Sum >= packed.lane2Sum;
  return (
    <div className="lanes-grid">
      <div className={`lane-box ${lane1Winner ? 'lane-winner' : ''}`}>
        <div className="lane-title">
          લાઈન - ૧
          {lane1Winner && <span className="lane-badge">મોટી</span>}
        </div>
        {packed.lane1.length > 0 ? (
          packed.lane1.map((p) => (
            <div key={p.id} className="lane-piece">
              <span>{p.label}</span>
              <span>{p.totalInches}"</span>
            </div>
          ))
        ) : (
          <div className="lane-empty">ખાલી</div>
        )}
        <div className="lane-total">{packed.lane1Sum}"</div>
      </div>

      <div className={`lane-box ${!lane1Winner ? 'lane-winner' : ''}`}>
        <div className="lane-title">
          લાઈન - ૨
          {!lane1Winner && <span className="lane-badge">મોટી</span>}
        </div>
        {packed.lane2.length > 0 ? (
          packed.lane2.map((p) => (
            <div key={p.id} className="lane-piece">
              <span>{p.label}</span>
              <span>{p.totalInches}"</span>
            </div>
          ))
        ) : (
          <div className="lane-empty">ખાલી</div>
        )}
        <div className="lane-total">{packed.lane2Sum}"</div>
      </div>
    </div>
  );
}

export default function MaterialSummaryPanel({
  purpose,
  coverSubType,
  sectionsCount,
  handleCount,
  totalSofaFeet,
  hasLounger,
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
  onTransferToQuote,
  onKarigarWhatsApp,
  onKarigarPDF,
  onReset,
}) {
  const [showDetails, setShowDetails] = useState(false);

  const isCover = purpose === 'sofa_cover';
  const totalFabricMeters = isCover ? coverKapad.totalMeters : kapad.totalMeters;
  const bestSheet4 = foam4.recommendedSheet;

  return (
    <aside id="material-summary-side" className="workspace-side">
      <div className="sticky-panel">
        <div className="totals-card">
          <div className="calc-summary-head">
            <div className="form-section-title" style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}>
              {isCover
                ? `કવર મટિરિયલ સારાંશ (${coverSubType === 'sponge' ? 'સ્પંચવાળા' : 'સાદા'})`
                : 'જરૂરી મટિરિયલ સારાંશ'}
            </div>
            <span className="calc-meta-pill">
              {totalSofaFeet} ફૂટ · {num(handleCount)} હેન્ડલ
            </span>
          </div>

          {/* Primary Total Banner */}
          <div className="mat-hero-total">
            <div className="mat-hero-top">
              <span>{isCover ? 'કુલ કવર કાપડ' : 'કુલ કાપડ (54" પનો)'}</span>
              <strong>{totalFabricMeters.toFixed(2)} મીટર</strong>
            </div>
            {!isCover ? (
              <div className="mat-hero-sub">
                <span>બેઠક: {kapad.bethakMeters.toFixed(2)}m</span>
                <span>·</span>
                <span>ટેકો: {kapad.tekoMeters.toFixed(2)}m</span>
                <span>·</span>
                <span>હેન્ડલ: {kapad.handleMeters.toFixed(2)}m</span>
              </div>
            ) : (
              <div className="mat-hero-sub">
                {coverKapad.activeCase === 'case1_regular24' && (
                  <>
                    <span>બેઠક: {coverKapad.bethakMeters.toFixed(2)}m</span>
                    <span>·</span>
                    <span>ટેકો: {coverKapad.tekoMeters.toFixed(2)}m</span>
                    <span>·</span>
                    <span>હેન્ડલ: {coverKapad.handleMeters.toFixed(2)}m</span>
                  </>
                )}
                {coverKapad.activeCase === 'case2_wide28' && (
                  <>
                    <span>બેઠક + ટેકો: {coverKapad.pairedMeters.toFixed(2)}m</span>
                    <span>·</span>
                    <span>હેન્ડલ: {coverKapad.handleMeters.toFixed(2)}m</span>
                  </>
                )}
                {coverKapad.activeCase === 'case3_lounger' && (
                  <>
                    <span>સોફો: {coverKapad.pairedMeters.toFixed(2)}m</span>
                    <span>·</span>
                    <span>લોન્જર: {coverKapad.loungerMeters.toFixed(2)}m</span>
                    <span>·</span>
                    <span>હેન્ડલ: {coverKapad.handleMeters.toFixed(2)}m</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Full Sofa Quick Material Tiles */}
          {!isCover && (
            <div className="mat-kpi-grid">
              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">4" સ્પંચ ({foam4.seatDepthInches}")</div>
                <div className="mat-kpi-val">{foam4.totalSqft.toFixed(2)} ચો.ફૂટ</div>
                <div className="mat-kpi-note">
                  {bestSheet4
                    ? `${bestSheet4.label} · ${bestSheet4.sheetsNeeded} શીટ`
                    : `${sectionsCount} ભાગ`}
                </div>
              </div>

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">2" ટેકો સીટ (3×6)</div>
                <div className="mat-kpi-val">{foam2.sheetsNeeded} નંગ</div>
                <div className="mat-kpi-note">
                  {foam2.totalSqft.toFixed(2)} ચો.ફૂટ · ઊંચાઈ {foam2.tekoHeightInches}"
                </div>
              </div>

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">1" ની સીટ (3×6)</div>
                <div className="mat-kpi-val">{foam1.totalSheets} સીટ</div>
                <div className="mat-kpi-note">
                  બેઠક + {foam1.isLining ? 'હેન્ડલ' : 'ટેકો + હેન્ડલ'}
                </div>
              </div>

              {stanzo.active && (
                <div className="mat-kpi-tile accent">
                  <div className="mat-kpi-label">15mm સ્ટેન્ઝો</div>
                  <div className="mat-kpi-val">{stanzo.meters.toFixed(2)} મીટર</div>
                  <div className="mat-kpi-note">54" પનો · લાઇનિંગ ટેકો</div>
                </div>
              )}

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">ફેવિકોલ</div>
                <div className="mat-kpi-val">{fevicol.liters} લિટર</div>
                <div className="mat-kpi-note">દર 5 ફૂટે 1 લિ. ({fevicol.totalFeet}')</div>
              </div>

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">માદરપાટ ({madarpat.pano}" પનો)</div>
                <div className="mat-kpi-val">{madarpat.meters} મીટર</div>
                <div className="mat-kpi-note">{madarpat.lines} લાઈન · ૦.૫m રાઉન્ડ</div>
              </div>

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">રેકરોન (ફક્ત બેઠક)</div>
                <div className="mat-kpi-val">{recron.meters} મીટર</div>
                <div className="mat-kpi-note">{recron.lines} લાઈન · ૦.૨૫m રાઉન્ડ</div>
              </div>

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">સ્ટેપલર પિન</div>
                <div className="mat-kpi-val">{stapler.boxes} નંગ</div>
                <div className="mat-kpi-note">દર 5 ફૂટે 1 નંગ ({stapler.totalFeet}')</div>
              </div>
            </div>
          )}

          {/* Primary Actions Immediately Accessible */}
          <div className="side-actions no-print" style={{ marginTop: '14px' }}>
            {!isCover ? (
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() =>
                  onTransferToQuote('reupholstery', kapad.totalMeters, undefined, {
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
              >
                <span>જૂના સોફા કોટેશનમાં ઉમેરો</span>
                <ArrowRightIcon size={17} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-success btn-full"
                onClick={() =>
                  onTransferToQuote('cover', coverKapad.totalMeters, coverSubType)
                }
              >
                <span>
                  સોફા કવર કોટેશનમાં ઉમેરો ({coverSubType === 'sponge' ? 'સ્પંચવાળા' : 'સાદા'})
                </span>
                <ArrowRightIcon size={17} />
              </button>
            )}

            <div className="calc-util-row">
              <button
                type="button"
                className="btn btn-whatsapp"
                onClick={onKarigarWhatsApp}
              >
                <WhatsAppIcon size={15} />
                <span>કારીગર શીટ</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={onKarigarPDF}
              >
                <PrintIcon size={15} />
                <span>શીટ PDF</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onReset}
                title="ડિફોલ્ટ 16 ફૂટ પર રિસેટ કરો"
              >
                <RestoreIcon size={15} />
                <span>રિસેટ</span>
              </button>
            </div>
          </div>

          {/* Expandable Detailed Calculation Breakdown */}
          <button
            type="button"
            className="calc-details-toggle no-print"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((prev) => !prev)}
          >
            <span>વિગતવાર કટિંગ અને શીટ ગણતરી (1m = {INCHES_PER_METER}")</span>
            <span>{showDetails ? '▲ બંધ કરો' : '▼ જુઓ'}</span>
          </button>

          <div className={`collapsible-body ${showDetails ? '' : 'is-collapsed'}`}>
            {!isCover ? (
              <>
                <div className="mat-sub-block" style={{ paddingTop: 0 }}>
                  <div className="mat-sub-header">
                    <span>
                      અ) બેઠક કાપડ ({hasLounger ? '+5" · લોન્જર +12"' : '+5" વધારો'})
                    </span>
                    <strong>{kapad.bethakMeters.toFixed(2)} m</strong>
                  </div>
                  {kapad.bethakItems.map((item) => (
                    <div key={item.id} className="mat-line-detail">
                      <span>{item.label}</span>
                      <span className="mat-formula">
                        {item.totalInches}" ÷ 39 = <strong>{item.meters.toFixed(2)} m</strong>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mat-sub-block">
                  <div className="mat-sub-header">
                    <span>બ) ટેકો કાપડ (2-લાઈન · +{kapad.tekoAllowance}")</span>
                    <strong>{kapad.tekoMeters.toFixed(2)} m</strong>
                  </div>
                  <TwoLaneGrid packed={kapad.tekoPacked} />
                  <div className="mat-line-detail" style={{ marginTop: '8px' }}>
                    <span>ગણતરી (મોટી લાઈન):</span>
                    <span className="mat-formula">
                      {kapad.tekoPacked.maxInches}" ÷ 39 ={' '}
                      <strong>{kapad.tekoMeters.toFixed(2)} m</strong>
                    </span>
                  </div>
                </div>

                <div className="mat-sub-block">
                  <div className="mat-sub-header">
                    <span>ક) હેન્ડલ કાપડ ({kapad.handleCount} નંગ × 1m)</span>
                    <strong>{kapad.handleMeters.toFixed(2)} m</strong>
                  </div>
                </div>

                {/* 4-Inch Foam */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>ઘ) 4" સ્પંચ (પહોળાઈ {foam4.seatDepthInches}")</span>
                    <strong>{foam4.totalSqft.toFixed(2)} ચો.ફૂટ</strong>
                  </div>
                  {foam4.items.map((item) =>
                    item.isLounger ? (
                      <div key={item.id} className="foam-lounger-block">
                        <div className="mat-line-detail">
                          <span>{item.label}</span>
                          <strong>{item.sqft.toFixed(2)} ચો.ફૂટ</strong>
                        </div>
                        <div className="foam-sub-split">
                          <span>• પાછળ: {item.backDetail}</span>
                          <span>• ખૂણો: {item.cornerDetail}</span>
                        </div>
                      </div>
                    ) : (
                      <div key={item.id} className="mat-line-detail">
                        <span>{item.label}</span>
                        <strong>{item.sqft.toFixed(2)} ચો.ફૂટ</strong>
                      </div>
                    )
                  )}

                  {foam4.totalSqft > 0 && (
                    <div className="foam-sheets-grid">
                      {foam4.sheetOptions.map((sh) => {
                        const isBest = sh.id === bestSheet4?.id;
                        return (
                          <div
                            key={sh.id}
                            className={`foam-sheet-chip ${isBest ? 'best' : ''}`}
                          >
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
                  )}
                </div>

                {/* 2-Inch Foam */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>ચ) 2" ટેકો સીટ (3×6 · ઊંચાઈ {foam2.tekoHeightInches}")</span>
                    <strong>{foam2.sheetsNeeded} શીટ</strong>
                  </div>
                  {foam2.items.map((item) => (
                    <div key={item.id} className="mat-line-detail">
                      <span>{item.label}</span>
                      <span className="mat-formula">
                        {item.cutLabel} = <strong>{item.sqft.toFixed(2)} ચો.ફૂટ</strong>
                      </span>
                    </div>
                  ))}
                  {foam2.totalSqft > 0 && (
                    <div className="foam2-summary-strip">
                      <span>
                        કુલ: <strong>{foam2.totalSqft.toFixed(2)}</strong> ÷ 18 ={' '}
                        {foam2.exactSheets} → <strong>{foam2.sheetsNeeded} શીટ</strong>
                      </span>
                      <span className="fsc-waste">વધેલ: {foam2.wasteSqft}'</span>
                    </div>
                  )}
                </div>

                {/* 1-Inch Foam */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>છ) 1" ની સીટ (3×6 · ૦.૫ રાઉન્ડ)</span>
                    <strong>{foam1.totalSheets} સીટ</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>બેઠક ({foam1.bethakWidthInches}" ફિક્સ × {foam1.bethakTotalInches}")</span>
                    <strong>{foam1.bethakSheetsRaw.toFixed(2)} સીટ</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>
                      {foam1.isLining
                        ? 'ટેકો (લાઇનિંગ → સ્ટેન્ઝો)'
                        : `ટેકો (${foam1.tekoWidthInches}" પટ્ટો × ${foam1.tekoTotalInches}")`}
                    </span>
                    <strong>{foam1.tekoSheetsRaw.toFixed(2)} સીટ</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>હેન્ડલ ({foam1.handleCount} × 0.5 સીટ)</span>
                    <strong>{foam1.handleSheetsRaw.toFixed(2)} સીટ</strong>
                  </div>
                  <div className="foam2-summary-strip">
                    <span>
                      સરવાળો: {foam1.rawTotalSheets.toFixed(2)} →{' '}
                      <strong>{foam1.totalSheets} સીટ</strong>
                    </span>
                    <span className="fsc-waste">અડધી/આખી રાઉન્ડ</span>
                  </div>
                </div>

                {/* 15mm Stanzo */}
                {stanzo.active && (
                  <div className="foam-summary-box">
                    <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                      <span>જ) 15mm સ્ટેન્ઝો (54" પનો · +{stanzo.allowance}")</span>
                      <strong>{stanzo.meters.toFixed(2)} m</strong>
                    </div>
                    <TwoLaneGrid packed={stanzo.packed} />
                    <div className="mat-line-detail" style={{ marginTop: '8px' }}>
                      <span>ગણતરી (મોટી લાઈન):</span>
                      <span className="mat-formula">
                        {stanzo.packed.maxInches}" ÷ 39 ={' '}
                        <strong>{stanzo.meters.toFixed(2)} m</strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Fevicol */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '4px' }}>
                    <span>ઝ) ફેવિકોલ (દર {fevicol.stepFeet} ફૂટે 1 લિ.)</span>
                    <strong>{fevicol.liters} લિટર</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>કુલ સોફા માપ: {fevicol.totalFeet} ફૂટ</span>
                    <span className="mat-formula">
                      {fevicol.totalFeet} ÷ {fevicol.stepFeet} →{' '}
                      <strong>{fevicol.liters} લિટર</strong>
                    </span>
                  </div>
                </div>

                {/* Madarpat */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>ટ) માદરપાટ ({madarpat.pano}" પનો · {madarpat.lines} લાઈન)</span>
                    <strong>{madarpat.meters} મીટર</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>સોફા રનિંગ ({madarpat.seatRunningFeet}' × 12")</span>
                    <strong>{madarpat.seatRunningInches}"</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>હેન્ડલ ({madarpat.handleCount} × {madarpat.handleInches}")</span>
                    <strong>{madarpat.handleTotalInches}"</strong>
                  </div>
                  <div className="foam2-summary-strip">
                    <span>
                      {madarpat.totalInches}" ÷ {madarpat.lines} = {madarpat.lineInches}" ÷ 39 ={' '}
                      {madarpat.exactMeters.toFixed(2)} →{' '}
                      <strong>{madarpat.meters} મીટર</strong>
                    </span>
                    <span className="fsc-waste">૦.૫m રાઉન્ડ</span>
                  </div>
                </div>

                {/* Recron */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>ઠ) રેકરોન (ફક્ત બેઠક · {recron.lines} લાઈન)</span>
                    <strong>{recron.meters} મીટર</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>બેઠક માપ ({recron.bethakFeet}' × 12")</span>
                    <strong>{recron.bethakInches}"</strong>
                  </div>
                  <div className="foam2-summary-strip">
                    <span>
                      {recron.bethakInches}" ÷ {recron.lines} = {recron.lineInches}" ÷ 39 ={' '}
                      {recron.exactMeters.toFixed(2)} →{' '}
                      <strong>{recron.meters} મીટર</strong>
                    </span>
                    <span className="fsc-waste">૦.૨૫m રાઉન્ડ</span>
                  </div>
                </div>

                {/* Stapler Pins */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '4px' }}>
                    <span>ડ) સ્ટેપલર પિન (દર {stapler.stepFeet} ફૂટે 1 નંગ)</span>
                    <strong>{stapler.boxes} નંગ</strong>
                  </div>
                  <div className="mat-line-detail">
                    <span>કુલ સોફા માપ: {stapler.totalFeet} ફૂટ</span>
                    <span className="mat-formula">
                      {stapler.totalFeet} ÷ {stapler.stepFeet} →{' '}
                      <strong>{stapler.boxes} નંગ</strong>
                    </span>
                  </div>
                </div>
              </>
            ) : (
              /* Sofa Cover Cutting Breakdown */
              <>
                {coverKapad.activeCase === 'case1_regular24' && (
                  <>
                    <div className="mat-sub-block" style={{ paddingTop: 0 }}>
                      <div className="mat-sub-header">
                        <span>અ) બેઠક (2-લાઈન · +{coverKapad.bethakAllowance}")</span>
                        <strong>{coverKapad.bethakMeters.toFixed(2)} m</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન-૧: {coverKapad.bethakPacked.lane1Sum}" | લાઈન-૨: {coverKapad.bethakPacked.lane2Sum}"</span>
                        <span className="mat-formula">
                          {coverKapad.bethakPacked.maxInches}" ÷ 39 ={' '}
                          <strong>{coverKapad.bethakMeters.toFixed(2)} m</strong>
                        </span>
                      </div>
                    </div>

                    <div className="mat-sub-block">
                      <div className="mat-sub-header">
                        <span>બ) ટેકો (2-લાઈન · +{coverKapad.tekoAllowance}")</span>
                        <strong>{coverKapad.tekoMeters.toFixed(2)} m</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન-૧: {coverKapad.tekoPacked.lane1Sum}" | લાઈન-૨: {coverKapad.tekoPacked.lane2Sum}"</span>
                        <span className="mat-formula">
                          {coverKapad.tekoPacked.maxInches}" ÷ 39 ={' '}
                          <strong>{coverKapad.tekoMeters.toFixed(2)} m</strong>
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {coverKapad.activeCase === 'case2_wide28' && (
                  <div className="mat-sub-block" style={{ paddingTop: 0 }}>
                    <div className="mat-sub-header">
                      <span>અ+બ) મોટી બેઠક (બેઠક અને ટેકો સામસામે)</span>
                      <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                    </div>
                    <div className="mat-line-detail">
                      <span>લાઈન-૧ (બેઠક +{coverKapad.bethakAllowance}")</span>
                      <strong>{coverKapad.bethakSum}"</strong>
                    </div>
                    <div className="mat-line-detail">
                      <span>લાઈન-૨ (ટેકો +{coverKapad.tekoAllowance}")</span>
                      <strong>{coverKapad.tekoSum}"</strong>
                    </div>
                    <div className="mat-line-detail">
                      <span>મોટી લાઈન:</span>
                      <span className="mat-formula">
                        {coverKapad.pairedMaxInches}" ÷ 39 ={' '}
                        <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                      </span>
                    </div>
                  </div>
                )}

                {coverKapad.activeCase === 'case3_lounger' && (
                  <>
                    <div className="mat-sub-block" style={{ paddingTop: 0 }}>
                      <div className="mat-sub-header">
                        <span>અ) L/સીધો ભાગ (બેઠક અને ટેકો સામસામે)</span>
                        <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન-૧ (બેઠક +{coverKapad.bethakAllowance}")</span>
                        <strong>{coverKapad.bethakSum}"</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન-૨ (ટેકો +{coverKapad.tekoAllowance}")</span>
                        <strong>{coverKapad.tekoSum}"</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>મોટી લાઈન:</span>
                        <span className="mat-formula">
                          {coverKapad.pairedMaxInches}" ÷ 39 ={' '}
                          <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                        </span>
                      </div>
                    </div>

                    <div className="mat-sub-block">
                      <div className="mat-sub-header">
                        <span>બ) લોન્જર (+{coverKapad.loungerAllowance}" · ખૂણામાંથી ટેકો)</span>
                        <strong>{coverKapad.loungerMeters.toFixed(2)} m</strong>
                      </div>
                      {coverKapad.loungerItems.map((item) => (
                        <div key={item.id} className="mat-line-detail">
                          <span>{item.label}</span>
                          <span className="mat-formula">
                            {item.totalInches}" ÷ 39 = <strong>{item.meters.toFixed(2)} m</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <div className="mat-sub-block" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                  <div className="mat-sub-header">
                    <span>
                      ક) હેન્ડલ ({coverKapad.handleCount} નંગ · {coverKapad.handleCutInches}"/નંગ)
                    </span>
                    <strong>{coverKapad.handleMeters.toFixed(2)} m</strong>
                  </div>
                  {coverKapad.handleCount > 0 && (
                    <div className="mat-line-detail">
                      <span>લાઈન-૧: {coverKapad.handlePacked.lane1Sum}" | લાઈન-૨: {coverKapad.handlePacked.lane2Sum}"</span>
                      <span className="mat-formula">
                        {coverKapad.handlePacked.maxInches}" ÷ 39 ={' '}
                        <strong>{coverKapad.handleMeters.toFixed(2)} m</strong>
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
