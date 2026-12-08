import {
  BED_FOAM2_SHEET_SIZES,
  BED_MATERIAL_ITEMS,
} from '../../constants/services';
import { calcBedMaterialCost } from '../../utils/calculations';
import {
  evalLabour,
  fmt,
  isMathExpression,
  num,
  sanitizeMathExprInput,
} from '../../utils/formatters';
import { getBedRatePresetsFromSettings } from '../../utils/settings';

const WORK_TYPES = [
  { id: 'bed', label: 'બેડ' },
  { id: 'bedback', label: 'બેડ-બેક' },
  { id: 'combine', label: 'બેડ + બેડ-બેક' },
];

export default function BedForm({
  bedType,
  setBedType,
  formData,
  onChangeField,
  onPatchFields,
  settings,
}) {
  const fd = formData || {};
  const bedRates = getBedRatePresetsFromSettings(settings);
  const workType = fd.workType || (bedType === 'bedback' ? 'bedback' : 'bed');
  const materialType = fd.materialType === 'leather' ? 'leather' : 'kapad';
  const foam2SheetSize = fd.foam2SheetSize || '3x6';

  const matCost = calcBedMaterialCost(fd);
  const labour = evalLabour(fd.labour);
  const labourIsExpr = isMathExpression(fd.labour);
  const total = Number(matCost) + Number(labour);

  const patch = (next) => {
    if (onPatchFields) {
      onPatchFields(next);
      return;
    }
    Object.entries(next).forEach(([k, v]) => onChangeField(k, v));
  };

  const handleSelectWorkType = (nextWorkType) => {
    setBedType(nextWorkType === 'bedback' ? 'bedback' : 'bed');
    patch({ workType: nextWorkType });
  };

  const handleSelectMaterialType = (nextType) => {
    const nextRate =
      nextType === 'leather' ? bedRates.leather_rate : bedRates.kapad_rate;
    patch({
      materialType: nextType,
      kapad_rate: nextRate,
    });
  };

  const handleSelectFoam2Size = (sheetObj) => {
    const nextRate = bedRates[sheetObj.rateKey] ?? bedRates.foam2_3x6_rate;
    patch({
      foam2SheetSize: sheetObj.id,
      foam2_rate: nextRate,
    });
  };

  return (
    <>
      {/* Work Type & Optional Size Note */}
      <div className="form-card">
        <div className="form-section-title">કામનો પ્રકાર અને માપ (વૈકલ્પિક)</div>
        <div className="tab-group" style={{ marginBottom: '12px' }}>
          {WORK_TYPES.map((wt) => (
            <button
              key={wt.id}
              type="button"
              className={`tab ${workType === wt.id ? 'active' : ''}`}
              onClick={() => handleSelectWorkType(wt.id)}
            >
              {wt.label}
            </button>
          ))}
        </div>

        <div className="form-row single" style={{ marginBottom: 0 }}>
          <div className="form-group">
            <label>માપ / વિગત (બિલ પર બતાવવા માટે)</label>
            <input
              type="text"
              value={fd.sizeSummary || ''}
              placeholder="દા.ત. માસ્ટર બેડરૂમ (6×5 ફૂટ) અથવા ગેસ્ટ રૂમ ટેકો"
              onChange={(e) => onChangeField('sizeSummary', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Itemized Materials & Labour Card matching જૂના સોફા રિપેર */}
      <div className="form-card">
        <div className="form-section-title">સામગ્રી અને ખર્ચ</div>

        <div className="reup-col-headers">
          <div>સામગ્રી</div>
          <div>દર (₹)</div>
          <div>માપ / જથ્થો</div>
          <div style={{ textAlign: 'right' }}>રકમ</div>
        </div>

        {BED_MATERIAL_ITEMS.map((item) => {
          const rate = num(fd[`${item.key}_rate`]);
          const qty = num(fd[`${item.key}_qty`]);
          const itemTotal = rate * qty;

          const displayLabel =
            item.key === 'kapad'
              ? materialType === 'leather'
                ? 'લેધર'
                : 'કાપડ'
              : item.label;

          return (
            <div key={item.key} className="item-row">
              <div className="item-label">
                <div>
                  {displayLabel}{' '}
                  <small style={{ color: 'var(--text3)', fontSize: '11px' }}>
                    / {item.unit}
                  </small>
                </div>

                {item.key === 'kapad' && (
                  <div className="bed-inline-chips">
                    <button
                      type="button"
                      className={`bed-mini-chip ${materialType === 'kapad' ? 'active' : ''}`}
                      onClick={() => handleSelectMaterialType('kapad')}
                    >
                      કાપડ
                    </button>
                    <button
                      type="button"
                      className={`bed-mini-chip ${materialType === 'leather' ? 'active' : ''}`}
                      onClick={() => handleSelectMaterialType('leather')}
                    >
                      લેધર
                    </button>
                  </div>
                )}

                {item.key === 'foam2' && (
                  <div className="bed-inline-chips">
                    {BED_FOAM2_SHEET_SIZES.map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        className={`bed-mini-chip ${
                          foam2SheetSize === sh.id ? 'active' : ''
                        }`}
                        onClick={() => handleSelectFoam2Size(sh)}
                      >
                        {sh.id.replace('x', '×')}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group item-rate" style={{ margin: 0 }}>
                <span className="mobile-field-tag">દર (₹/{item.unit})</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={fd[`${item.key}_rate`] !== undefined ? fd[`${item.key}_rate`] : ''}
                  placeholder="0"
                  onChange={(e) => onChangeField(`${item.key}_rate`, e.target.value)}
                  style={{ padding: '8px 10px' }}
                />
              </div>

              <div className="form-group item-qty" style={{ margin: 0 }}>
                <span className="mobile-field-tag">માપ ({item.unit})</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={fd[`${item.key}_qty`] !== undefined ? fd[`${item.key}_qty`] : ''}
                  placeholder="0"
                  onChange={(e) => onChangeField(`${item.key}_qty`, e.target.value)}
                  style={{ padding: '8px 10px' }}
                />
              </div>

              <div
                className="calc-result item-amt"
                style={{ padding: '8px 10px', fontSize: '13px', textAlign: 'right' }}
              >
                ₹ {fmt(itemTotal)}
              </div>
            </div>
          );
        })}

        <div style={{ borderTop: '1px dashed var(--border2)', margin: '14px 0' }} />

        <div className="labour-highlight">
          <div className="labour-row">
            <div
              className="item-label labour-title-cell"
              style={{ color: 'var(--accent)', fontWeight: 600, padding: 0 }}
            >
              મજૂરી
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 400,
                  color: 'var(--text3)',
                  marginTop: '2px',
                }}
              >
                નક્કી મજૂરી (સામાન્ય: ₹{bedRates.labour ?? 0})
              </div>
            </div>
            <div className="form-group labour-input-cell" style={{ margin: 0 }}>
              <label style={{ fontSize: '11px' }}>મજૂરી રકમ (₹) · (+, −, *, /)</label>
              <input
                type="text"
                inputMode="text"
                value={fd.labour !== undefined ? fd.labour : 0}
                placeholder="0 અથવા 16+200"
                onChange={(e) =>
                  onChangeField('labour', sanitizeMathExprInput(e.target.value))
                }
                style={{ padding: '8px 10px' }}
              />
              {labourIsExpr && (
                <div className="dim-hint-text">= ₹ {fmt(labour)}</div>
              )}
            </div>
            <div
              className="calc-result labour-amt-cell"
              style={{ padding: '8px 10px', fontSize: '13px', textAlign: 'right' }}
            >
              ₹ {fmt(labour)}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: '12px',
            padding: '12px 14px',
            background: 'var(--accent-bg)',
            borderRadius: 'var(--radius)',
            border: '1px solid rgba(5, 150, 105, 0.2)',
            fontSize: '13px',
            color: 'var(--accent)',
          }}
        >
          માલસામાન : ₹{fmt(matCost)} + મજૂરી : ₹{fmt(labour)} = <strong>₹{fmt(total)}</strong>
        </div>
      </div>
    </>
  );
}
