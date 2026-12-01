import { num, fmt } from '../../utils/formatters';
import { getSofaCompanies, getSofaCompany } from '../../utils/settings';

export default function StandardServiceForm({
  selectedService,
  sofaCompany,
  setSofaCompany,
  sofaType = 'structure',
  setSofaType,
  formData,
  onChangeField,
  settings,
}) {
  const fd = formData || {};
  const companies = getSofaCompanies(settings);
  const activeCompany = getSofaCompany(sofaCompany, settings);
  const activeType =
    selectedService === 'upholstery'
      ? 'upholstery'
      : selectedService === 'structure'
      ? 'structure'
      : sofaType;
  const structureRate = activeCompany?.structureRate ?? 1950;
  const upholsteryRate = activeCompany?.upholsteryRate ?? 1250;
  const defaultRate = activeType === 'structure' ? structureRate : upholsteryRate;
  const currentRate = fd.rate !== undefined && fd.rate !== '' ? fd.rate : defaultRate;
  const total = num(fd.feet) * num(currentRate);

  return (
    <div className="form-card">
      <div className="form-section-title">
        મટિરિયલ કંપની અને માપ (Brand & Dimensions)
      </div>

      {setSofaCompany && (
        <div style={{ marginBottom: '12px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text2)',
              marginBottom: '6px',
            }}
          >
            કંપની / ક્વોલિટી પસંદ કરો (Brand):
          </label>
          <div className="tab-group" style={{ marginBottom: 0 }}>
            {companies.map((comp) => (
              <button
                key={comp.id}
                type="button"
                className={`tab ${activeCompany?.id === comp.id ? 'active' : ''}`}
                onClick={() => setSofaCompany(comp.id)}
              >
                {comp.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {setSofaType && (
        <div style={{ marginBottom: '12px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text2)',
              marginBottom: '6px',
            }}
          >
            કામનો પ્રકાર પસંદ કરો (Work Type):
          </label>
          <div className="tab-group" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab ${activeType === 'structure' ? 'active' : ''}`}
              onClick={() => setSofaType('structure')}
            >
              સ્ટ્રક્ચર સાથે (₹{structureRate}/ft)
            </button>
            <button
              type="button"
              className={`tab ${activeType === 'upholstery' ? 'active' : ''}`}
              onClick={() => setSofaType('upholstery')}
            >
              માલસામાન સાથે (₹{upholsteryRate}/ft)
            </button>
          </div>
        </div>
      )}

      <div className="form-row">
        <div className="form-group">
          <label>સોફાનું કદ (ફૂટ માં / Feet)</label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            value={fd.feet !== undefined ? fd.feet : ''}
            placeholder="e.g. 7"
            onChange={(e) => onChangeField('feet', e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>
            દર પ્રતિ ફૂટ (₹/ft){' '}
            <span style={{ color: 'var(--text3)', fontSize: '11px' }}>
              default ₹{defaultRate} ({activeCompany?.name || 'Kurlon'})
            </span>
          </label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            value={fd.rate !== undefined ? fd.rate : defaultRate}
            onChange={(e) => onChangeField('rate', e.target.value)}
          />
        </div>
      </div>
      <div className="form-row single">
        <div className="form-group">
          <label>કુલ ટોટલ (Total)</label>
          <div className="calc-result">₹ {fmt(total)}</div>
        </div>
      </div>
    </div>
  );
}
