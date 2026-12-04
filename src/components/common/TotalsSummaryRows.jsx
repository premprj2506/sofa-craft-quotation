import { fmt, num } from '../../utils/formatters';

export default function TotalsSummaryRows({
  sub = 0,
  commissionPct = 0,
  commissionAmt = 0,
  discountAmt = 0,
  gstPct = 0,
  gstAmt = 0,
  grand = 0,
  advance = 0,
  showPctLabels = true,
  grandClassName = '',
  formatter = (val) => `₹ ${fmt(val)}`,
}) {
  const adv = Math.max(0, num(advance));
  const balance = Math.max(0, num(grand) - adv);

  return (
    <>
      <div className="total-row">
        <span>પેટા-કુલ</span>
        <span>{formatter(sub)}</span>
      </div>
      <div className="total-row">
        <span>+ કમિશન{showPctLabels ? ` (${commissionPct || 0}%)` : ''}</span>
        <span>{formatter(commissionAmt)}</span>
      </div>
      <div className="total-row">
        <span>− ડિસ્કાઉન્ટ</span>
        <span>- {formatter(discountAmt)}</span>
      </div>
      <div className="total-row">
        <span>+ જીએસટી{showPctLabels ? ` (${gstPct || 0}%)` : ''}</span>
        <span>{formatter(gstAmt)}</span>
      </div>
      <div className={`total-row grand ${grandClassName}`.trim()}>
        <span>કુલ રકમ</span>
        <span>{formatter(grand)}</span>
      </div>
      {adv > 0 && (
        <>
          <div className="total-row" style={{ marginTop: '6px' }}>
            <span>એડવાન્સ / બાનું</span>
            <span>- {formatter(adv)}</span>
          </div>
          <div className="total-row balance-due">
            <span>બાકી રકમ</span>
            <span>{formatter(balance)}</span>
          </div>
        </>
      )}
    </>
  );
}
