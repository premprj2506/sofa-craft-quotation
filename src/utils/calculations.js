import {
  BED_FOAM2_SHEET_SIZES,
  BED_MATERIAL_ITEMS,
  BED_WORK_TYPE_LABELS,
  REUPHOLSTERY_ITEMS,
} from '../constants/services.js';
import {
  evalLabour,
  isMathExpression,
  num,
  roundToCustomFeet,
  fmt,
} from './formatters.js';

function roundMoney(value) {
  return Math.round(num(value) * 100) / 100;
}

export function calcReupholsteryMaterialCost(formData) {
  const fd = formData || {};
  const raw = REUPHOLSTERY_ITEMS.reduce((sum, item) => {
    const r = Math.max(0, num(fd[item.key + '_rate']));
    const q = Math.max(0, num(fd[item.key + '_qty']));
    return sum + r * q;
  }, 0);
  return roundMoney(raw);
}

export function calcBedMaterialCost(formData) {
  const fd = formData || {};
  const raw = BED_MATERIAL_ITEMS.reduce((sum, item) => {
    const r = Math.max(0, num(fd[`${item.key}_rate`]));
    const q = Math.max(0, num(fd[`${item.key}_qty`]));
    return sum + r * q;
  }, 0);
  return roundMoney(raw);
}

function isLegacyBedForm(fd) {
  if (!fd || !fd.pricingMode) return false;
  return (
    BED_MATERIAL_ITEMS.every(
      (item) => fd[`${item.key}_qty`] === undefined && fd[`${item.key}_rate`] === undefined
    ) && fd.labour === undefined
  );
}

function parseDimInches(val) {
  if (val === undefined || val === null || val === '') return 0;
  const parsed = parseFloat(String(val));
  return isNaN(parsed) ? 0 : parsed;
}

export function calcBedCost(fd) {
  if (isLegacyBedForm(fd)) {
    const pricingMode = fd?.pricingMode || 'none';
    if (pricingMode === 'flat') {
      return num(fd?.flatPrice);
    }
    if (pricingMode === 'sqft') {
      const h = parseDimInches(fd?.height);
      const w = parseDimInches(fd?.width);
      const rate = num(fd?.ratePerSqft);
      if (!h || !w || !rate) return 0;
      return roundToCustomFeet((h * w) / 144) * rate;
    }
    return 0;
  }

  return Number(calcBedMaterialCost(fd)) + Number(evalLabour(fd?.labour));
}

function resolveSofaBillingFeet(fd) {
  if (fd?.measureUnit === 'in' && fd?.inches !== undefined && fd?.inches !== '') {
    return Math.max(0, num(fd.inches)) / 12;
  }
  return Math.max(0, num(fd?.feet));
}

export function calcSubtotal({ selectedService, formData, coverType }) {
  const fd = formData || {};
  const s = selectedService;

  if (s === 'sofa' || s === 'structure' || s === 'upholstery') {
    const billingFeet = resolveSofaBillingFeet(fd);
    return roundMoney(billingFeet * Math.max(0, num(fd.rate)));
  }

  if (s === 'reupholstery') {
    const matCost = calcReupholsteryMaterialCost(fd);
    const labour = evalLabour(fd.labour);
    return roundMoney(matCost + labour);
  }

  if (s === 'bed') {
    return roundMoney(calcBedCost(fd));
  }

  if (s === 'cover') {
    const kapad = Math.max(0, num(fd.kapad_rate)) * Math.max(0, num(fd.kapad_meter));
    const stanzo =
      coverType === 'sponge'
        ? Math.max(0, num(fd.stanzo_rate)) * Math.max(0, num(fd.stanzo_meter))
        : 0;
    const fevicol =
      coverType === 'sponge'
        ? Math.max(0, num(fd.fevicol_rate)) * Math.max(0, num(fd.fevicol_qty))
        : 0;
    return roundMoney(kapad + stanzo + fevicol + evalLabour(fd.labour));
  }

  if (s === 'mattress') {
    const w = Math.max(0, num(fd.width));
    const h = Math.max(0, num(fd.height));
    const rate = Math.max(0, num(fd.rate));
    if (!w || !h || !rate) return 0;
    return roundMoney(roundToCustomFeet((w * h) / 144) * rate);
  }

  return 0;
}

export function calcTotals({ subtotal, commission = 0, gst = 0, discount = 0 }) {
  const sub = Math.max(0, roundMoney(subtotal));
  const commPct = Math.min(100, Math.max(0, num(commission)));
  const commissionAmt = roundMoney((sub * commPct) / 100);
  const afterComm = roundMoney(sub + commissionAmt);
  const disc = Math.max(0, roundMoney(discount));
  const afterDisc = Math.max(0, roundMoney(afterComm - disc));
  const gstPct = Math.min(100, Math.max(0, num(gst)));
  const gstAmt = roundMoney((afterDisc * gstPct) / 100);
  const grand = roundMoney(afterDisc + gstAmt);

  return {
    sub,
    commission: commissionAmt,
    afterComm,
    disc,
    afterDisc,
    gstAmt,
    grand,
  };
}

export function calcBreakdown({
  selectedService,
  formData,
  coverType,
  bedType,
  sofaType,
  sofaCompanyName,
}) {
  const fd = formData || {};
  const s = selectedService;
  const items = [];

  if (s === 'sofa' || s === 'structure' || s === 'upholstery') {
    const typeText =
      sofaType === 'upholstery' ? 'માલસામાન સાથે' : 'સ્ટ્રક્ચર સાથે';
    const typeLabel =
      s === 'sofa'
        ? sofaCompanyName
          ? `${typeText} · ${sofaCompanyName}`
          : `${typeText} (Size)`
        : 'Size (કદ)';
    const billingFeet = resolveSofaBillingFeet(fd);
    const displayFeet = Math.round(billingFeet * 100) / 100;
    const rate = Math.max(0, num(fd.rate));
    const isInch =
      fd.measureUnit === 'in' && fd.inches !== undefined && fd.inches !== '';
    const amount = roundMoney(billingFeet * rate);
    items.push({
      label: typeLabel,
      value: isInch
        ? `${Math.max(0, num(fd.inches))}" (${displayFeet} ft) × ₹${rate}/ft`
        : `${Math.max(0, num(fd.feet))} ft × ₹${rate}/ft`,
      amount,
    });
  }

  if (s === 'reupholstery') {
    REUPHOLSTERY_ITEMS.forEach((item) => {
      const r = Math.max(0, num(fd[item.key + '_rate']));
      const q = Math.max(0, num(fd[item.key + '_qty']));
      if (r || q) {
        items.push({
          label: item.label,
          value: `${q} ${item.unit} × ₹${r}`,
          amount: roundMoney(r * q),
        });
      }
    });
    items.push({
      label: 'મજૂરી',
      value: isMathExpression(fd.labour) ? String(fd.labour).trim() : 'ફિક્સ દર',
      amount: evalLabour(fd.labour),
    });
  }

  if (s === 'cover') {
    const km = Math.max(0, num(fd.kapad_meter));
    const kr = Math.max(0, num(fd.kapad_rate));
    if (km || kr) {
      items.push({
        label: 'કાપડ',
        value: `${km} મીટર × ₹${kr}`,
        amount: roundMoney(km * kr),
      });
    }
    if (coverType === 'sponge') {
      const sm = Math.max(0, num(fd.stanzo_meter));
      const sr = Math.max(0, num(fd.stanzo_rate));
      if (sm || sr) {
        items.push({
          label: '15mm સ્ટેન્ઝો (પેડિંગ)',
          value: `${sm} મીટર × ₹${sr}`,
          amount: roundMoney(sm * sr),
        });
      }
      const fq = Math.max(0, num(fd.fevicol_qty));
      const fr = Math.max(0, num(fd.fevicol_rate));
      if (fq || fr) {
        items.push({
          label: 'ફેવિકોલ',
          value: `${fq} લિટર × ₹${fr}`,
          amount: roundMoney(fq * fr),
        });
      }
    }
    items.push({
      label: 'મજૂરી',
      value: isMathExpression(fd.labour) ? String(fd.labour).trim() : 'ફિક્સ દર',
      amount: evalLabour(fd.labour),
    });
  }

  if (s === 'bed') {
    if (isLegacyBedForm(fd)) {
      const pricingMode = fd.pricingMode || 'none';
      const label = bedType === 'bed' ? 'બેડ' : 'બેડ-બેક';
      const cost = calcBedCost(fd);
      items.push({
        label,
        value: `ઊંચાઈ: ${fd.height || '—'} × પહોળાઈ: ${fd.width || '—'}`,
        amount: pricingMode === 'flat' ? cost : null,
        info: pricingMode === 'none',
      });

      if (pricingMode === 'sqft') {
        const h = parseDimInches(fd.height);
        const w = parseDimInches(fd.width);
        const sqft = h && w ? roundToCustomFeet((h * w) / 144) : 0;
        items.push({
          label: 'બેડ દર (ચો.ફૂટ)',
          value: `${sqft} ફૂટ × ₹${num(fd.ratePerSqft)}/ફૂટ`,
          amount: cost,
        });
      }
    } else {
      const workKey = fd.workType || (bedType === 'bedback' ? 'bedback' : 'bed');
      const workLabel = BED_WORK_TYPE_LABELS[workKey] || BED_WORK_TYPE_LABELS.bed;
      const summaryVal = String(fd.sizeSummary || '').trim();
      if (summaryVal || workKey !== 'bed') {
        items.push({
          label: `કામ / માપ (${workLabel})`,
          value: summaryVal || workLabel,
          amount: null,
          info: true,
        });
      }

      const sheetMeta =
        BED_FOAM2_SHEET_SIZES.find((sh) => sh.id === fd.foam2SheetSize) ||
        BED_FOAM2_SHEET_SIZES[0];

      BED_MATERIAL_ITEMS.forEach((item) => {
        const r = Math.max(0, num(fd[`${item.key}_rate`]));
        const q = Math.max(0, num(fd[`${item.key}_qty`]));
        if (r || q) {
          let label = item.label;
          if (item.key === 'kapad') {
            label = fd.materialType === 'leather' ? 'લેધર' : 'કાપડ';
          } else if (item.key === 'foam2') {
            label = `2" ફોમ (${sheetMeta.label})`;
          }
          items.push({
            label,
            value: `${q} ${item.unit} × ₹${r}`,
            amount: roundMoney(r * q),
          });
        }
      });

      items.push({
        label: 'મજૂરી',
        value: isMathExpression(fd.labour) ? String(fd.labour).trim() : 'ફિક્સ દર',
        amount: evalLabour(fd.labour),
      });
    }
  }

  if (s === 'mattress') {
    const w = Math.max(0, num(fd.width));
    const h = Math.max(0, num(fd.height));
    const rate = Math.max(0, num(fd.rate));
    const rawFeet = w && h ? (w * h) / 144 : 0;
    const rounded = rawFeet ? roundToCustomFeet(rawFeet) : 0;

    items.push({
      label: 'માપ',
      value: `${w}" × ${h}"`,
      amount: null,
      info: true,
    });
    items.push({
      label: 'ગણેલ ફૂટ',
      value: `(${w}×${h})÷144=${fmt(rawFeet)} → રાઉન્ડ: ${rounded} ફૂટ`,
      amount: null,
      info: true,
    });
    items.push({
      label: 'દર',
      value: `₹${rate}/ફૂટ`,
      amount: null,
      info: true,
    });
    items.push({
      label: 'કુલ ખર્ચ',
      value: `${rounded} ફૂટ × ₹${rate}`,
      amount: roundMoney(rounded * rate),
    });
  }

  return items;
}

/**
 * Computes Karigar / shop net revenue, actual cost, net profit, and margin %.
 * Net revenue excludes GST and commission (Subtotal - Discount).
 */
export function calcQuotationProfit({
  subtotal = 0,
  discount = 0,
  actualCost = null,
} = {}) {
  const sub = Math.max(0, roundMoney(subtotal));
  const disc = Math.max(0, roundMoney(discount));
  const netRevenue = Math.max(0, roundMoney(sub - disc));
  const rawCost = actualCost;
  const hasCost =
    rawCost !== null &&
    rawCost !== undefined &&
    rawCost !== '' &&
    Number.isFinite(Number(rawCost)) &&
    Number(rawCost) >= 0;
  const cost = hasCost ? roundMoney(Number(rawCost)) : null;
  const profit = hasCost ? roundMoney(netRevenue - cost) : null;
  const marginPct =
    hasCost && netRevenue > 0 ? Math.round((profit / netRevenue) * 1000) / 10 : 0;

  return {
    subtotal: sub,
    discount: disc,
    netRevenue,
    actualCost: cost,
    hasCost,
    profit,
    marginPct,
  };
}

/**
 * Normalizes sofa and curtain quotation records into a unified summary shape
 * sorted newest-first by numeric id.
 */
export function normalizeQuotationSummaries(
  quotations = [],
  curtainQuotations = [],
  filterType = 'all'
) {
  const normalizedSofa = (quotations || []).map((q) => {
    const amount = q.totals?.grand || 0;
    const advance = Math.max(0, num(q.advance));
    const sub = q.totals?.sub ?? amount;
    const disc = q.totals?.disc ?? q.discount ?? 0;
    const profitInfo = calcQuotationProfit({
      subtotal: sub,
      discount: disc,
      actualCost: q.actualCost,
    });
    return {
      ...q,
      _kind: 'sofa',
      _name: q.customerName || 'નામ વગર',
      _phone: q.customerPhone || '',
      _date: q.date || '',
      _deliveryDate: String(q.deliveryDate || '').trim(),
      _service: q.serviceLabel || q.serviceType || 'Sofa',
      _amount: amount,
      _advance: advance,
      _balance: Math.max(0, num(amount) - advance),
      _status: q.status || 'pending',
      _netRevenue: profitInfo.netRevenue,
      _actualCost: profitInfo.actualCost,
      _hasCost: profitInfo.hasCost,
      _profit: profitInfo.profit,
      _marginPct: profitInfo.marginPct,
      _costNote: String(q.costNote || '').trim(),
    };
  });

  const normalizedCurtains = (curtainQuotations || []).map((q) => {
    const amount = q.grandTotal || 0;
    const advance = Math.max(0, num(q.advance));
    const sub = q.subtotal ?? amount;
    const disc = q.discount ?? 0;
    const profitInfo = calcQuotationProfit({
      subtotal: sub,
      discount: disc,
      actualCost: q.actualCost,
    });
    return {
      ...q,
      _kind: 'curtain',
      _name: q.customer?.name || 'નામ વગર',
      _phone: q.customer?.phone || '',
      _date: q.customer?.date || '',
      _deliveryDate: String(q.deliveryDate || '').trim(),
      _service: q.typeName || 'પડદા',
      _amount: amount,
      _advance: advance,
      _balance: Math.max(0, num(amount) - advance),
      _status: q.status || 'pending',
      _netRevenue: profitInfo.netRevenue,
      _actualCost: profitInfo.actualCost,
      _hasCost: profitInfo.hasCost,
      _profit: profitInfo.profit,
      _marginPct: profitInfo.marginPct,
      _costNote: String(q.costNote || '').trim(),
    };
  });

  const list =
    filterType === 'all'
      ? [...normalizedSofa, ...normalizedCurtains]
      : filterType === 'sofa'
      ? normalizedSofa
      : normalizedCurtains;

  return list.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
}

/**
 * Computes total bill amount, advance received, and remaining balance due.
 */
export function computeReceivablesSummary(items = []) {
  return (items || []).reduce(
    (acc, q) => {
      acc.total += num(q._amount);
      acc.advance += num(q._advance);
      acc.balance += num(q._balance);
      if (q._hasCost) {
        acc.costCount += 1;
        acc.netRevenue += num(q._netRevenue);
        acc.totalCost += num(q._actualCost);
        acc.totalProfit = roundMoney(acc.totalProfit + num(q._profit));
      }
      return acc;
    },
    { total: 0, advance: 0, balance: 0, netRevenue: 0, totalCost: 0, totalProfit: 0, costCount: 0 }
  );
}

/**
 * Groups normalized quotation summaries by customer phone (preferred when >=7 digits)
 * or trimmed customer name, enabling a combined Sofa + Curtain customer bill.
 */
export function groupCustomerSummaries(items = []) {
  const map = new Map();

  (items || []).forEach((q) => {
    const digits = String(q._phone || '').replace(/\D/g, '');
    const cleanPhone = digits.length >= 10 ? digits.slice(-10) : digits;
    const cleanName = String(q._name || '').trim();
    const key =
      cleanPhone.length >= 7
        ? `phone:${cleanPhone}`
        : `name:${cleanName.toLowerCase() || 'unknown'}`;

    if (!map.has(key)) {
      map.set(key, {
        key,
        name: cleanName || 'નામ વગર',
        phone: String(q._phone || '').trim(),
        items: [],
        sofaCount: 0,
        curtainCount: 0,
        total: 0,
        advance: 0,
        balance: 0,
        netRevenue: 0,
        totalCost: 0,
        totalProfit: 0,
        costCount: 0,
        latestDate: q._date || '',
        latestId: Number(q.id || 0),
      });
    }

    const group = map.get(key);
    if ((!group.name || group.name === 'નામ વગર') && cleanName) {
      group.name = cleanName;
    }
    if (!group.phone && q._phone) {
      group.phone = String(q._phone).trim();
    }

    group.items.push(q);
    if (q._kind === 'curtain') {
      group.curtainCount += 1;
    } else {
      group.sofaCount += 1;
    }

    group.total += num(q._amount);
    group.advance += num(q._advance);
    group.balance += num(q._balance);
    if (q._hasCost) {
      group.costCount += 1;
      group.netRevenue = roundMoney(group.netRevenue + num(q._netRevenue));
      group.totalCost = roundMoney(group.totalCost + num(q._actualCost));
      group.totalProfit = roundMoney(group.totalProfit + num(q._profit));
    }

    if (Number(q.id || 0) >= group.latestId) {
      group.latestId = Number(q.id || 0);
      group.latestDate = q._date || group.latestDate;
    }
  });

  return Array.from(map.values()).sort((a, b) => b.latestId - a.latestId);
}
