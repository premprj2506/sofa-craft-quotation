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
  hideCommission = false,
  grandClassName = '',
  formatter = (val) => `₹ ${fmt(val)}`,
}) {
  const adv = Math.max(0, num(advance));
  const commPct = num(commissionPct);
  const commAmt = num(commissionAmt);
  const discAmt = num(discountAmt);
  const gPct = num(gstPct);
  const gAmt = num(gstAmt);
  const displaySub = hideCommission ? Math.round((num(sub) + commAmt) * 100) / 100 : num(sub);
  const showCommission = !hideCommission && (commPct > 0 || commAmt > 0);
  const showDiscount = discAmt > 0;
  const showGst = gPct > 0 || gAmt > 0;
  const hasAnyAdjustment = showCommission || showDiscount || showGst;
  const balance = Math.max(0, num(grand) - adv);

  return (
    <>
      {(hasAnyAdjustment || adv > 0) && (
        <div className="total-row">
          <span>પેટા-કુલ</span>
          <span>{formatter(displaySub)}</span>
        </div>
      )}
      {showCommission && (
        <div className="total-row">
          <span>+ કમિશન{showPctLabels ? ` (${commPct}%)` : ''}</span>
          <span>{formatter(commAmt)}</span>
        </div>
      )}
      {showDiscount && (
        <div className="total-row">
          <span>− ડિસ્કાઉન્ટ</span>
          <span>- {formatter(discAmt)}</span>
        </div>
      )}
      {showGst && (
        <div className="total-row">
          <span>+ જીએસટી{showPctLabels ? ` (${gPct}%)` : ''}</span>
          <span>{formatter(gAmt)}</span>
        </div>
      )}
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
