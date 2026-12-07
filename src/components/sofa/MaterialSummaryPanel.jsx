import { useState } from 'react';
import { fmt, num } from '../../utils/formatters';
import {
  INCHES_PER_METER,
  estimateSofaMaterialCost,
} from '../../utils/sofaMaterialCalculator';
import {
  ArrowRightIcon,
  RestoreIcon,
  PrintIcon,
  ShareIcon,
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
  settings,
  onTransferToQuote,
  onKarigarWhatsApp,
  onKarigarPDF,
  onReset,
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [showCostHelper, setShowCostHelper] = useState(false);

  const isCover = purpose === 'sofa_cover';
  const totalFabricMeters = isCover ? coverKapad.totalMeters : kapad.totalMeters;
  const bestSheet4 = foam4.recommendedSheet;
  const costEstimate = estimateSofaMaterialCost({
    purpose,
    coverSubType,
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
  });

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
                <div className="mat-kpi-note">{madarpat.lines} લાઈન · 0.5 મી. મુજબ</div>
              </div>

              <div className="mat-kpi-tile">
                <div className="mat-kpi-label">રેકરોન (ફક્ત બેઠક)</div>
                <div className="mat-kpi-val">{recron.meters} મીટર</div>
                <div className="mat-kpi-note">{recron.lines} લાઈન · 0.25 મી. મુજબ</div>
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
                className="btn btn-primary btn-full"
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
                className="btn btn-outline"
                onClick={onKarigarWhatsApp}
              >
                <ShareIcon size={15} />
                <span>મટિરિયલ મોકલો</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={onKarigarPDF}
              >
                <PrintIcon size={15} />
                <span>PDF ડાઉનલોડ</span>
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
              <span className="calc-details-tag">₹ {fmt(costEstimate.total)}</span>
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
            {costEstimate.items.map((row) => (
              <div key={row.label} className="mat-line-detail">
                <span>
                  {row.label} ({row.qty} {row.unit} × ₹{fmt(row.rate)})
                </span>
                <strong>₹ {fmt(row.amount)}</strong>
              </div>
            ))}
            <div className="mat-sub-block" style={{ paddingBottom: 0, borderBottom: 'none' }}>
              <div className="mat-sub-header">
                <span>કુલ અંદાજિત માલ ખર્ચ (મજૂરી વગર)</span>
                <strong>₹ {fmt(costEstimate.total)}</strong>
              </div>
              <div className="dim-hint-text">
                સેટિંગ્સમાંના દરો મુજબ — આ ફક્ત તમારા અંદાજ માટે છે, ગ્રાહક બિલમાં નહીં આવે.
              </div>
            </div>
          </div>

          {/* Expandable Detailed Calculation Breakdown */}
          <button
            type="button"
            className="calc-details-toggle no-print"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((prev) => !prev)}
          >
            <span className="calc-details-title">
              <span>કટિંગ અને શીટની વિગતવાર ગણતરી</span>
              <span className="calc-details-tag">1 મી. = {INCHES_PER_METER}"</span>
            </span>
            <span className="calc-details-action">
              {showDetails ? 'બંધ કરો ▲' : 'વિગત જુઓ ▼'}
            </span>
          </button>

          <div className={`collapsible-body calc-details-panel ${showDetails ? '' : 'is-collapsed'}`}>
            {!isCover ? (
              <>
                <div className="calc-detail-section-label">૧) કાપડ કટિંગ (54" પનો)</div>

                <div className="mat-sub-block" style={{ paddingTop: 0 }}>
                  <div className="mat-sub-header">
                    <span>બેઠક કાપડ ({hasLounger ? '+5" · લોન્જર +12"' : '+5" વધારો'})</span>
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
                    <span>ટેકો કાપડ (2-લાઈન · +{kapad.tekoAllowance}")</span>
                    <strong>{kapad.tekoMeters.toFixed(2)} m</strong>
                  </div>
                  <TwoLaneGrid packed={kapad.tekoPacked} />
                  <div className="mat-line-detail" style={{ marginTop: '8px' }}>
                    <span>મોટી લાઈન</span>
                    <span className="mat-formula">
                      {kapad.tekoPacked.maxInches}" ÷ 39 ={' '}
                      <strong>{kapad.tekoMeters.toFixed(2)} m</strong>
                    </span>
                  </div>
                </div>

                <div className="mat-sub-block" style={{ borderBottom: 'none', paddingBottom: '4px' }}>
                  <div className="mat-sub-header" style={{ marginBottom: 0 }}>
                    <span>હેન્ડલ કાપડ ({kapad.handleCount} નંગ × 1 મી.)</span>
                    <strong>{kapad.handleMeters.toFixed(2)} m</strong>
                  </div>
                </div>

                <div className="calc-detail-section-label">૨) ફોમ અને સ્ટેન્ઝો</div>

                {/* 4-Inch Foam */}
                <div className="foam-summary-box" style={{ marginTop: '8px' }}>
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>4" સ્પંચ (પહોળાઈ {foam4.seatDepthInches}")</span>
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
                    <span>2" ટેકો સીટ (3×6 · ઊંચાઈ {foam2.tekoHeightInches}")</span>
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
                      <span className="fsc-waste">૦.૨૫ રાઉન્ડ · વધેલ: {foam2.wasteSqft}'</span>
                    </div>
                  )}
                </div>

                {/* 1-Inch Foam */}
                <div className="foam-summary-box">
                  <div className="mat-sub-header" style={{ marginBottom: '6px' }}>
                    <span>1" ની સીટ (3×6 · ૦.૫ રાઉન્ડ)</span>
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
                      <span>15mm સ્ટેન્ઝો (54" પનો · +{stanzo.allowance}")</span>
                      <strong>{stanzo.meters.toFixed(2)} m</strong>
                    </div>
                    <TwoLaneGrid packed={stanzo.packed} />
                    <div className="mat-line-detail" style={{ marginTop: '8px' }}>
                      <span>મોટી લાઈન</span>
                      <span className="mat-formula">
                        {stanzo.packed.maxInches}" ÷ 39 ={' '}
                        <strong>{stanzo.meters.toFixed(2)} m</strong>
                      </span>
                    </div>
                  </div>
                )}

                <div className="calc-detail-section-label">૩) અન્ય મટિરિયલ્સ</div>

                <div className="foam-summary-box calc-other-box" style={{ marginTop: '8px' }}>
                  <div className="calc-other-row">
                    <div>
                      <div className="calc-other-name">માદરપાટ ({madarpat.pano}" પનો · {madarpat.lines} લાઈન)</div>
                      <div className="calc-other-sub">
                        {madarpat.seatRunningInches}" + {madarpat.handleTotalInches}" = {madarpat.totalInches}" ÷ {madarpat.lines} ÷ 39 ({madarpat.exactMeters.toFixed(2)} m)
                      </div>
                    </div>
                    <strong className="calc-other-qty">{madarpat.meters} m</strong>
                  </div>

                  <div className="calc-other-row">
                    <div>
                      <div className="calc-other-name">રેકરોન (ફક્ત બેઠક · {recron.lines} લાઈન)</div>
                      <div className="calc-other-sub">
                        {recron.bethakFeet}' × 12 = {recron.bethakInches}" ÷ 2 ÷ 39 ({recron.exactMeters.toFixed(2)} m)
                      </div>
                    </div>
                    <strong className="calc-other-qty">{recron.meters} m</strong>
                  </div>

                  <div className="calc-other-row">
                    <div>
                      <div className="calc-other-name">ફેવિકોલ (દર {fevicol.stepFeet}' એ 1 લિ.)</div>
                      <div className="calc-other-sub">કુલ {fevicol.totalFeet}' ÷ {fevicol.stepFeet}</div>
                    </div>
                    <strong className="calc-other-qty">{fevicol.liters} લિ.</strong>
                  </div>

                  <div className="calc-other-row">
                    <div>
                      <div className="calc-other-name">સ્ટેપલર પિન (દર {stapler.stepFeet}' એ 1 નંગ)</div>
                      <div className="calc-other-sub">કુલ {stapler.totalFeet}' ÷ {stapler.stepFeet}</div>
                    </div>
                    <strong className="calc-other-qty">{stapler.boxes} નંગ</strong>
                  </div>
                </div>
              </>
            ) : (
              /* Sofa Cover Cutting Breakdown */
              <>
                <div className="calc-detail-section-label">કવર કાપડ કટિંગ (54" પનો)</div>

                {coverKapad.activeCase === 'case1_regular24' && (
                  <>
                    <div className="mat-sub-block" style={{ paddingTop: 0 }}>
                      <div className="mat-sub-header">
                        <span>બેઠક કવર (2-લાઈન · +{coverKapad.bethakAllowance}")</span>
                        <strong>{coverKapad.bethakMeters.toFixed(2)} m</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન ૧: {coverKapad.bethakPacked.lane1Sum}" | લાઈન ૨: {coverKapad.bethakPacked.lane2Sum}"</span>
                        <span className="mat-formula">
                          {coverKapad.bethakPacked.maxInches}" ÷ 39 ={' '}
                          <strong>{coverKapad.bethakMeters.toFixed(2)} m</strong>
                        </span>
                      </div>
                    </div>

                    <div className="mat-sub-block">
                      <div className="mat-sub-header">
                        <span>ટેકો કવર (2-લાઈન · +{coverKapad.tekoAllowance}")</span>
                        <strong>{coverKapad.tekoMeters.toFixed(2)} m</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન ૧: {coverKapad.tekoPacked.lane1Sum}" | લાઈન ૨: {coverKapad.tekoPacked.lane2Sum}"</span>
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
                      <span>મોટી બેઠક (બેઠક અને ટેકો સામસામે)</span>
                      <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                    </div>
                    <div className="mat-line-detail">
                      <span>લાઈન ૧ (બેઠક +{coverKapad.bethakAllowance}")</span>
                      <strong>{coverKapad.bethakSum}"</strong>
                    </div>
                    <div className="mat-line-detail">
                      <span>લાઈન ૨ (ટેકો +{coverKapad.tekoAllowance}")</span>
                      <strong>{coverKapad.tekoSum}"</strong>
                    </div>
                    <div className="mat-line-detail">
                      <span>મોટી લાઈન</span>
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
                        <span>સીધો / L ભાગ (બેઠક અને ટેકો સામસામે)</span>
                        <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન ૧ (બેઠક +{coverKapad.bethakAllowance}")</span>
                        <strong>{coverKapad.bethakSum}"</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>લાઈન ૨ (ટેકો +{coverKapad.tekoAllowance}")</span>
                        <strong>{coverKapad.tekoSum}"</strong>
                      </div>
                      <div className="mat-line-detail">
                        <span>મોટી લાઈન</span>
                        <span className="mat-formula">
                          {coverKapad.pairedMaxInches}" ÷ 39 ={' '}
                          <strong>{coverKapad.pairedMeters.toFixed(2)} m</strong>
                        </span>
                      </div>
                    </div>

                    <div className="mat-sub-block">
                      <div className="mat-sub-header">
                        <span>લોન્જર કવર (+{coverKapad.loungerAllowance}" · ખૂણામાંથી ટેકો)</span>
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
                      હેન્ડલ કવર ({coverKapad.handleCount} નંગ · {coverKapad.handleCutInches}"/નંગ)
                    </span>
                    <strong>{coverKapad.handleMeters.toFixed(2)} m</strong>
                  </div>
                  {coverKapad.handleCount > 0 && (
                    <div className="mat-line-detail">
                      <span>લાઈન ૧: {coverKapad.handlePacked.lane1Sum}" | લાઈન ૨: {coverKapad.handlePacked.lane2Sum}"</span>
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
