import { ArrowRightIcon, QuotesIcon } from './Icons';

export default function ActiveProjectBar({
  customerName = '',
  cartCount = 0,
  onPreview,
}) {
  const cleanName = String(customerName || '').trim();
  if (!cleanName && cartCount <= 0) return null;

  return (
    <div className="active-project-bar no-print">
      <div className="apb-info">
        <QuotesIcon size={15} />
        <span>
          ચાલુ બિલ:{' '}
          <strong>{cleanName || 'નવું ગ્રાહક બિલ'}</strong>
          {cartCount > 0 ? ` · ${cartCount} સેવા કાર્ટમાં` : ''}
        </span>
      </div>
      {cartCount > 0 && onPreview && (
        <button
          type="button"
          className="btn btn-outline apb-btn"
          onClick={onPreview}
        >
          <span>પ્રિવ્યૂ જુઓ</span>
          <ArrowRightIcon size={14} />
        </button>
      )}
    </div>
  );
}
