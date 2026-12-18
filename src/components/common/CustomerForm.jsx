import { useState } from 'react';
import CustomerNameField from './CustomerNameField';

export default function CustomerForm({
  customerName,
  customerPhone,
  quotationDate,
  deliveryDate = '',
  fabricCode = '',
  savedCustomers = [],
  onChange,
  title = 'ગ્રાહકની વિગતો',
  namePlaceholder = 'દા.ત. નરેશભાઈ',
  phonePlaceholder = 'દા.ત. 7984083528',
}) {
  const hasOptionalValue = Boolean(
    String(deliveryDate || '').trim() || String(fabricCode || '').trim()
  );
  const [userExpandedOptional, setUserExpandedOptional] = useState(false);
  const showOptionalFields = hasOptionalValue || userExpandedOptional;
  const phoneDigits = String(customerPhone || '').replace(/\D/g, '');
  const showPhoneHint = phoneDigits.length > 0 && phoneDigits.length !== 10;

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
          {showPhoneHint && (
            <div className="field-hint-warn">
              ૧૦ અંકનો મોબાઇલ નંબર નાખો ({phoneDigits.length}/10)
            </div>
          )}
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

      {!showOptionalFields ? (
        <div className="customer-optional-toggle-row">
          <button
            type="button"
            className="btn-link-subtle"
            onClick={() => setUserExpandedOptional(true)}
          >
            + ડિલિવરી તારીખ / કાપડ કોડ ઉમેરો (વૈકલ્પિક)
          </button>
        </div>
      ) : (
        <div className="form-row customer-optional-grid">
          <div className="form-group">
            <label htmlFor="customer-delivery-date-input">
              ડિલિવરી તારીખ (વૈકલ્પિક)
            </label>
            <input
              id="customer-delivery-date-input"
              type="date"
              value={deliveryDate || ''}
              onChange={(e) => onChange('deliveryDate', e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="customer-fabric-code-input">
              કાપડ / કલર કોડ (વૈકલ્પિક)
            </label>
            <input
              id="customer-fabric-code-input"
              type="text"
              maxLength={200}
              value={fabricCode || ''}
              placeholder="દા.ત. Velvet Grey #14, Suede Tan"
              onChange={(e) => onChange('fabricCode', e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
