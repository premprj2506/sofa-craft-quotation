import CustomerNameField from './CustomerNameField';

export default function CustomerForm({
  customerName,
  customerPhone,
  quotationDate,
  savedCustomers = [],
  onChange,
  title = 'ગ્રાહકની વિગતો',
  namePlaceholder = 'દા.ત. નરેશભાઈ',
  phonePlaceholder = 'દા.ત. 7984083528',
}) {
  return (
    <div className="form-card customer-compact-card">
      <div className="form-section-title">{title}</div>
      <div className="form-row three customer-grid" style={{ marginBottom: 0 }}>
        <div className="form-group customer-name-col">
          <label htmlFor="customer-name-input">ગ્રાહકનું નામ</label>
          <CustomerNameField
            inputId="customer-name-input"
            value={customerName}
            phoneValue={customerPhone}
            savedCustomers={savedCustomers}
            placeholder={namePlaceholder}
            onChangeName={(val) => onChange('customerName', val)}
            onChangePhone={(val) => onChange('customerPhone', val)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="customer-phone-input">ફોન નંબર</label>
          <input
            id="customer-phone-input"
            type="tel"
            inputMode="tel"
            value={customerPhone || ''}
            placeholder={phonePlaceholder}
            onChange={(e) => onChange('customerPhone', e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="customer-date-input">તારીખ</label>
          <input
            id="customer-date-input"
            type="date"
            value={quotationDate || ''}
            onChange={(e) => onChange('quotationDate', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
