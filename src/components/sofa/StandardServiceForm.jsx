import {
  feetToInches,
  fmt,
  formatDimHint,
  num,
} from '../../utils/formatters';
import { getSofaCompanies, getSofaCompany } from '../../utils/settings';

export default function StandardServiceForm({
  selectedService,
  sofaCompany,
  setSofaCompany,
  sofaType = 'structure',
  setSofaType,
  formData,
  onChangeField,
  onPatchFields,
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

  const measureUnit = fd.measureUnit === 'in' ? 'in' : 'ft';
  const billingFeet =
    measureUnit === 'in' && fd.inches !== undefined && fd.inches !== ''
      ? num(fd.inches) / 12
      : num(fd.feet);
  const total = Math.round(billingFeet * num(currentRate) * 100) / 100;

  const patch = (next) => {
    if (onPatchFields) {
      onPatchFields(next);
      return;
    }
    Object.entries(next).forEach(([k, v]) => onChangeField(k, v));
  };

  const handleUnitChange = (nextUnit) => {
    if (nextUnit === measureUnit) return;
    if (nextUnit === 'in') {
      const nextIn =
        fd.feet === '' || fd.feet === undefined ? '' : feetToInches(fd.feet);
      patch({ measureUnit: 'in', inches: nextIn });
    } else {
      const nextFt =
        fd.inches === '' || fd.inches === undefined
          ? ''
          : Math.round((num(fd.inches) / 12) * 100) / 100;
      patch({ measureUnit: 'ft', feet: nextFt });
    }
  };

  const handleMeasureChange = (val) => {
    const parsed = val === '' ? '' : Number(val);
    if (measureUnit === 'in') {
      const nextFt =
        parsed === '' || isNaN(parsed)
          ? ''
          : Math.round((parsed / 12) * 10000) / 10000;
      patch({
        measureUnit: 'in',
        inches: isNaN(parsed) ? '' : parsed,
        feet: nextFt,
      });
      return;
    }

    const nextIn =
      parsed === '' || isNaN(parsed) ? '' : feetToInches(parsed);
    patch({
      measureUnit: 'ft',
      feet: isNaN(parsed) ? '' : parsed,
      inches: nextIn,
    });
  };

  const activeMeasureValue =
    measureUnit === 'in'
      ? fd.inches !== undefined
        ? fd.inches
        : ''
      : fd.feet !== undefined
      ? fd.feet
      : '';

  return (
    <div className="form-card">
      <div className="calc-card-head-row" style={{ marginBottom: '10px' }}>
        <div
          className="form-section-title"
          style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}
        >
          કંપની અને માપ
        </div>
        <div className="tab-group calc-mode-pills">
          <button
            type="button"
            className={`tab ${measureUnit === 'ft' ? 'active' : ''}`}
            onClick={() => handleUnitChange('ft')}
          >
            ફૂટ
          </button>
          <button
            type="button"
            className={`tab ${measureUnit === 'in' ? 'active' : ''}`}
            onClick={() => handleUnitChange('in')}
          >
            ઇંચ
          </button>
        </div>
      </div>

      {setSofaCompany && (
        <div style={{ marginBottom: '10px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text2)',
              marginBottom: '6px',
            }}
          >
            કંપની પસંદ કરો:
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
        <div style={{ marginBottom: '10px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text2)',
              marginBottom: '6px',
            }}
          >
            કામનો પ્રકાર:
          </label>
          <div className="tab-group" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab ${activeType === 'structure' ? 'active' : ''}`}
              onClick={() => setSofaType('structure')}
            >
              સ્ટ્રક્ચર સાથે (₹{structureRate}/ફૂટ)
            </button>
            <button
              type="button"
              className={`tab ${activeType === 'upholstery' ? 'active' : ''}`}
              onClick={() => setSofaType('upholstery')}
            >
              માલસામાન સાથે (₹{upholsteryRate}/ફૂટ)
            </button>
          </div>
        </div>
      )}

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="sofa-feet-input">
            સોફાનું માપ ({measureUnit === 'in' ? 'ઇંચ' : 'ફૂટ'})
          </label>
          <input
            id="sofa-feet-input"
            type="number"
            inputMode="decimal"
            min="0"
            step={measureUnit === 'in' ? '1' : '0.5'}
            value={activeMeasureValue}
            placeholder={measureUnit === 'in' ? 'દા.ત. 84' : 'દા.ત. 7'}
            onChange={(e) => handleMeasureChange(e.target.value)}
          />
          {formatDimHint(activeMeasureValue, measureUnit) && (
            <div className="dim-hint-text">
              {formatDimHint(activeMeasureValue, measureUnit)}
            </div>
          )}
        </div>
        <div className="form-group">
          <label htmlFor="sofa-rate-input">
            દર પ્રતિ ફૂટ (₹){' '}
            <span style={{ color: 'var(--text3)', fontSize: '11px' }}>
              સામાન્ય ₹{defaultRate} ({activeCompany?.name || 'Kurlon'})
            </span>
          </label>
          <input
            id="sofa-rate-input"
            type="number"
            inputMode="decimal"
            min="0"
            value={fd.rate !== undefined ? fd.rate : defaultRate}
            onChange={(e) => onChangeField('rate', e.target.value)}
          />
        </div>
      </div>
      <div
        className="calc-result"
        style={{
          marginTop: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
        }}
      >
        <span style={{ fontSize: '12.5px', fontWeight: 600 }}>કુલ રકમ</span>
        <span>₹ {fmt(total)}</span>
      </div>
    </div>
  );
}
