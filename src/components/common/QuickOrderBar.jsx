import { ORDER_STATUSES } from '../../constants/orderStatus';
import { num } from '../../utils/formatters';
import { CheckIcon } from './Icons';

/**
 * Compact top quick-action bar on quotation detail pages allowing staff to
 * switch order status or mark remaining balance as paid in 1 tap.
 */
export default function QuickOrderBar({
  statusId = 'pending',
  grandTotal = 0,
  advance = 0,
  formatAmount,
  onUpdateMeta,
}) {
  if (typeof onUpdateMeta !== 'function') return null;

  const grand = Math.max(0, num(grandTotal));
  const paid = Math.max(0, num(advance));
  const balance = Math.max(0, Math.round((grand - paid) * 100) / 100);
  const formattedBal =
    typeof formatAmount === 'function'
      ? formatAmount(balance)
      : `₹ ${balance.toLocaleString('en-IN')}`;

  return (
    <div className="detail-quick-bar no-print" role="region" aria-label="ઝડપી ઓર્ડર અપડેટ">
      <div className="detail-quick-statuses">
        {ORDER_STATUSES.map((st) => (
          <button
            key={st.id}
            type="button"
            className={`status-choice-btn ${statusId === st.id ? `active status-${st.id}` : ''}`}
            onClick={() => onUpdateMeta({ status: st.id })}
          >
            {st.label}
          </button>
        ))}
      </div>

      {grand > 0 && (
        balance > 0 ? (
          <button
            type="button"
            className="btn detail-mark-paid-btn"
            onClick={() => onUpdateMeta({ advance: grand, status: 'done' })}
          >
            <CheckIcon size={15} />
            <span>બાકી {formattedBal} જમા કરો</span>
          </button>
        ) : (
          <span className="detail-paid-pill">
            <CheckIcon size={14} />
            <span>પૂરું પેમેન્ટ જમા છે</span>
          </span>
        )
      )}
    </div>
  );
}
