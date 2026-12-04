import TotalsSummaryRows from '../common/TotalsSummaryRows';

export default function LiveTotalsCard({
  totals,
  commission = 0,
  gst = 0,
  advance = 0,
}) {
  const t = totals || {};

  return (
    <div className="totals-card">
      <div className="form-section-title">કુલ હિસાબ</div>
      <TotalsSummaryRows
        sub={t.sub}
        commissionPct={commission}
        commissionAmt={t.commission}
        discountAmt={t.disc}
        gstPct={gst}
        gstAmt={t.gstAmt}
        grand={t.grand}
        advance={advance}
      />
    </div>
  );
}
