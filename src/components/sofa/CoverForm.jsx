import {
  evalLabour,
  fmt,
  isMathExpression,
  num,
  sanitizeMathExprInput,
} from '../../utils/formatters';

export default function CoverForm({
  coverType,
  setCoverType,
  formData,
  onChangeField,
}) {
  const fd = formData || {};
  const ct = coverType;

  const kapadAmt = num(fd.kapad_rate) * num(fd.kapad_meter);
  const stanzoAmt = ct === 'sponge' ? num(fd.stanzo_rate) * num(fd.stanzo_meter) : 0;
  const fevicolAmt = ct === 'sponge' ? num(fd.fevicol_rate) * num(fd.fevicol_qty) : 0;
  const labour = evalLabour(fd.labour);
  const labourIsExpr = isMathExpression(fd.labour);
  const matCost = kapadAmt + stanzoAmt + fevicolAmt;
  const total = matCost + labour;

  return (
    <div className="form-card">
      <div className="form-section-title">કવરનો પ્રકાર અને માપ</div>
      <div className="tab-group">
        <button
          type="button"
          className={`tab ${ct === 'simple' ? 'active' : ''}`}
          onClick={() => setCoverType('simple')}
        >
          સાદા કવર
        </button>
        <button
          type="button"
          className={`tab ${ct === 'sponge' ? 'active' : ''}`}
          onClick={() => setCoverType('sponge')}
        >
          સ્પંચવાળા કવર
        </button>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="cover-kapad-rate">કાપડનો દર (₹/મીટર)</label>
          <input
            id="cover-kapad-rate"
            type="number"
            inputMode="decimal"
            min="0"
            value={fd.kapad_rate !== undefined ? fd.kapad_rate : 450}
            placeholder="450"
            onChange={(e) => onChangeField('kapad_rate', e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="cover-kapad-meter">કાપડ (મીટર)</label>
          <input
            id="cover-kapad-meter"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.1"
            value={fd.kapad_meter !== undefined ? fd.kapad_meter : ''}
            placeholder="0"
            onChange={(e) => onChangeField('kapad_meter', e.target.value)}
          />
        </div>
      </div>

      {ct === 'sponge' && (
        <>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="cover-stanzo-rate">15mm સ્ટેન્ઝો દર (₹/મીટર)</label>
              <input
                id="cover-stanzo-rate"
                type="number"
                inputMode="decimal"
                min="0"
                value={fd.stanzo_rate !== undefined ? fd.stanzo_rate : 260}
                placeholder="260"
                onChange={(e) => onChangeField('stanzo_rate', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="cover-stanzo-meter">15mm સ્ટેન્ઝો (મીટર)</label>
              <input
                id="cover-stanzo-meter"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={fd.stanzo_meter !== undefined ? fd.stanzo_meter : ''}
                placeholder="0"
                onChange={(e) => onChangeField('stanzo_meter', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="cover-fevicol-rate">ફેવિકોલ દર (₹/લિટર)</label>
              <input
                id="cover-fevicol-rate"
                type="number"
                inputMode="decimal"
                min="0"
                value={fd.fevicol_rate !== undefined ? fd.fevicol_rate : 350}
                placeholder="350"
                onChange={(e) => onChangeField('fevicol_rate', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="cover-fevicol-qty">ફેવિકોલ (લિટર)</label>
              <input
                id="cover-fevicol-qty"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={fd.fevicol_qty !== undefined ? fd.fevicol_qty : ''}
                placeholder="0"
                onChange={(e) => onChangeField('fevicol_qty', e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="cover-labour">મજૂરી (₹) · (+, −, *, /)</label>
          <input
            id="cover-labour"
            type="text"
            inputMode="text"
            value={fd.labour !== undefined ? fd.labour : 1000}
            placeholder="1000 અથવા 200*5"
            onChange={(e) =>
              onChangeField('labour', sanitizeMathExprInput(e.target.value))
            }
          />
          {labourIsExpr && (
            <div className="dim-hint-text">= ₹ {fmt(labour)}</div>
          )}
        </div>
        <div className="form-group">
          <label>કુલ રકમ</label>
          <div className="calc-result">₹ {fmt(total)}</div>
        </div>
      </div>

      <div
        style={{
          padding: '10px 14px',
          background: 'var(--accent-bg)',
          borderRadius: 'var(--radius)',
          border: '1px solid rgba(5, 150, 105, 0.2)',
          fontSize: '13px',
          color: 'var(--accent)',
          marginTop: '6px',
        }}
      >
        માલસામાન : ₹{fmt(matCost)} + મજૂરી : ₹{fmt(labour)} = <strong>₹{fmt(total)}</strong>
      </div>
    </div>
  );
}
