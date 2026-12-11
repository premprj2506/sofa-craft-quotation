import { fmt } from '../../utils/formatters';

function formatUnitRate(rate) {
  const rounded = Math.round((Number(rate) || 0) * 100) / 100;
  if (Math.round(rounded * 100) % 100 === 0) {
    return `₹${Math.round(rounded).toLocaleString('en-IN')}`;
  }
  return `₹${fmt(rounded)}`;
}

/**
 * Collapsible karigar-only wholesale material & labour cost breakdown card
 * shared across sofa and bed material calculators.
 */
export default function MaterialCostBreakdown({
  costEstimate,
  isOpen,
  onToggle,
  hintText = 'સેટિંગ્સમાંના દરો મુજબ — આ ફક્ત તમારા અંદાજ માટે છે, ગ્રાહક બિલમાં નહીં આવે.',
}) {
  if (!costEstimate) return null;

  const labourRows = Array.isArray(costEstimate.labourItems)
    ? costEstimate.labourItems
    : costEstimate.labour
      ? [costEstimate.labour]
      : [];
  const hasLabour = costEstimate.labourTotal > 0;

  return (
    <div className="calc-accordion-group no-print">
      <button
        type="button"
        className={`calc-details-toggle ${isOpen ? 'is-open' : ''}`}
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <span className="calc-details-title">
          <span>અંદાજિત મટિરિયલ ખર્ચ (ફક્ત કારીગર માટે)</span>
          <span className="calc-details-tag">₹ {fmt(costEstimate.total)}</span>
        </span>
        <span className="calc-details-action">{isOpen ? 'બંધ કરો ▲' : 'ખર્ચ જુઓ ▼'}</span>
      </button>

      <div
        className={`collapsible-body calc-details-panel calc-details-card ${
          isOpen ? '' : 'is-collapsed'
        }`}
      >
        <div className="cost-items-list">
          {costEstimate.items.map((row) => (
            <div key={row.label} className="cost-item-row">
              <div className="cost-item-info">
                <span className="cost-item-name">{row.label}</span>
                <span className="cost-item-meta">
                  {row.qty} {row.unit} × {formatUnitRate(row.rate)}
                </span>
              </div>
              <strong className="cost-item-amount">₹ {fmt(row.amount)}</strong>
            </div>
          ))}

          {labourRows.map((row) => (
            <div key={row.label} className="cost-item-row is-labour">
              <div className="cost-item-info">
                <span className="cost-item-name">{row.label}</span>
                <span className="cost-item-meta">
                  {row.qty} {row.unit} × {formatUnitRate(row.rate)}
                </span>
              </div>
              <strong className="cost-item-amount">₹ {fmt(row.amount)}</strong>
            </div>
          ))}
        </div>

        <div className="cost-summary-box">
          {hasLabour && (
            <div className="cost-summary-row">
              <span>કુલ માલ ખર્ચ (મજૂરી વગર)</span>
              <strong>₹ {fmt(costEstimate.materialTotal)}</strong>
            </div>
          )}
          <div className="cost-summary-total">
            <span>
              {hasLabour
                ? 'કુલ અંદાજિત ખર્ચ (માલ + મજૂરી)'
                : 'કુલ અંદાજિત માલ ખર્ચ (મજૂરી વગર)'}
            </span>
            <strong>₹ {fmt(costEstimate.total)}</strong>
          </div>
        </div>

        <div className="cost-summary-note">{hintText}</div>
      </div>
    </div>
  );
}
