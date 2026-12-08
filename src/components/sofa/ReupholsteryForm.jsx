import { REUPHOLSTERY_ITEMS } from '../../constants/services';
import {
  evalLabour,
  fmt,
  isMathExpression,
  num,
  sanitizeMathExprInput,
} from '../../utils/formatters';
import { calcReupholsteryMaterialCost } from '../../utils/calculations';

export default function ReupholsteryForm({ formData, onChangeField }) {
  const fd = formData || {};
  const matCost = calcReupholsteryMaterialCost(fd);
  const labour = evalLabour(fd.labour);
  const labourIsExpr = isMathExpression(fd.labour);
  const total = Number(matCost) + Number(labour);

  return (
    <div className="form-card">
      <div className="form-section-title">સામગ્રી અને ખર્ચ</div>

      <div className="reup-col-headers">
        <div>સામગ્રી</div>
        <div>દર (₹)</div>
        <div>માપ / જથ્થો</div>
        <div style={{ textAlign: 'right' }}>રકમ</div>
      </div>

      {REUPHOLSTERY_ITEMS.map((item) => {
        const rate = num(fd[`${item.key}_rate`]);
        const qty = num(fd[`${item.key}_qty`]);
        const itemTotal = rate * qty;

        return (
          <div key={item.key} className="item-row">
            <div className="item-label">
              {item.label}{' '}
              <small style={{ color: 'var(--text3)', fontSize: '11px' }}>
                / {item.unit}
              </small>
            </div>
            <div className="form-group item-rate" style={{ margin: 0 }}>
              <span className="mobile-field-tag">દર (₹/{item.unit})</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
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
                step="0.1"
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
          <div className="item-label labour-title-cell" style={{ color: 'var(--accent)', fontWeight: 600, padding: 0 }}>
            મજૂરી
            <div style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text3)', marginTop: '2px' }}>
              નક્કી મજૂરી (સામાન્ય: ₹0)
            </div>
          </div>
          <div className="form-group labour-input-cell" style={{ margin: 0 }}>
            <label style={{ fontSize: '11px' }}>મજૂરી રકમ (₹) · (+, −, *, /)</label>
            <input
              type="text"
              inputMode="text"
              value={fd.labour !== undefined ? fd.labour : 0}
              placeholder="0 અથવા 16*200"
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
  );
}
