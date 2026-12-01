import CustomerNameField from './CustomerNameField';

export default function CustomerForm({
  customerName,
  customerPhone,
  quotationDate,
  savedCustomers = [],
  onChange,
}) {
  return (
    <div className="form-card">
      <div className="form-section-title">ગ્રાહકની વિગતો</div>
      <div className="form-row three customer-grid" style={{ marginBottom: 0 }}>
        <div className="form-group customer-name-col">
          <label>ગ્રાહકનું નામ</label>
          <CustomerNameField
            value={customerName}
            phoneValue={customerPhone}
            savedCustomers={savedCustomers}
            placeholder="દા.ત. રમેશભાઈ પટેલ"
            onChangeName={(val) => onChange('customerName', val)}
            onChangePhone={(val) => onChange('customerPhone', val)}
          />
        </div>
        <div className="form-group">
          <label>ફોન નંબર</label>
          <input
            type="text"
            value={customerPhone || ''}
            placeholder="દા.ત. 9876543210"
            onChange={(e) => onChange('customerPhone', e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>તારીખ</label>
          <input
            type="date"
            value={quotationDate || ''}
            onChange={(e) => onChange('quotationDate', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
