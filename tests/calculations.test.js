import { describe, expect, it } from 'vitest';
import {
  evalMathExpr,
  evalLabour,
  isMathExpression,
  roundToCustomFeet,
  sanitizeMathExprInput,
} from '../src/utils/formatters.js';
import {
  calcBedCost,
  calcBedMaterialCost,
  calcSubtotal,
  calcTotals,
  calcBreakdown,
  calcQuotationProfit,
  normalizeQuotationSummaries,
  computeReceivablesSummary,
  groupCustomerSummaries,
} from '../src/utils/calculations.js';
import {
  DEFAULT_SETTINGS,
  getServiceDefaultsFromSettings,
} from '../src/utils/settings.js';

describe('calculations', () => {
  it('computes subtotals for merged sofa, legacy structure/upholstery, reupholstery, cover and mattress', () => {
    expect(
      calcSubtotal({ selectedService: 'sofa', formData: { feet: 10, rate: 1950 } })
    ).toBe(19500);

    expect(
      calcSubtotal({ selectedService: 'sofa', formData: { feet: 8, rate: 1250 } })
    ).toBe(10000);

    expect(
      calcSubtotal({ selectedService: 'structure', formData: { feet: 10, rate: 1950 } })
    ).toBe(19500);

    expect(
      calcSubtotal({
        selectedService: 'reupholstery',
        formData: { kapad_rate: 450, kapad_qty: 10, labour: 2000 },
      })
    ).toBe(6500);

    expect(
      calcSubtotal({
        selectedService: 'cover',
        coverType: 'simple',
        formData: {
          kapad_rate: 400,
          kapad_meter: 5,
          stanzo_rate: 260,
          stanzo_meter: 3,
          labour: 1000,
        },
      })
    ).toBe(3000);

    expect(
      calcSubtotal({
        selectedService: 'cover',
        coverType: 'sponge',
        formData: {
          kapad_rate: 400,
          kapad_meter: 5,
          stanzo_rate: 200,
          stanzo_meter: 3,
          fevicol_rate: 300,
          fevicol_qty: 2,
          labour: 1000,
        },
      })
    ).toBe(4200);
  });

  it('computes sq.ft bed and mattress pricing correctly', () => {
    expect(
      calcBedCost({ pricingMode: 'sqft', height: 72, width: 36, ratePerSqft: 300 })
    ).toBe(5400);
  });

  it('applies commission %, discount, and GST % accurately', () => {
    const totals = calcTotals({
      subtotal: 10000,
      commission: 10,
      discount: 1000,
      gst: 18,
    });
    expect(totals.sub).toBe(10000);
    expect(totals.commission).toBe(1000);
    expect(totals.afterComm).toBe(11000);
    expect(totals.afterDisc).toBe(10000);
    expect(totals.gstAmt).toBe(1800);
    expect(totals.grand).toBe(11800);

    // Clamps negative inputs and >100% rates safely
    const clamped = calcTotals({
      subtotal: -500,
      commission: 150,
      discount: -200,
      gst: 200,
    });
    expect(clamped.sub).toBe(0);
    expect(clamped.disc).toBe(0);
    expect(clamped.grand).toBe(0);
  });

  it('builds breakdown rows including merged sofa types and reupholstery labour', () => {
    const structureRows = calcBreakdown({
      selectedService: 'sofa',
      sofaType: 'structure',
      sofaCompanyName: 'Sleepwell',
      formData: { feet: 10, rate: 2150 },
    });
    expect(structureRows[0].label).toContain('સ્ટ્રક્ચર સાથે · Sleepwell');
    expect(structureRows[0].amount).toBe(21500);

    const upholsteryRows = calcBreakdown({
      selectedService: 'sofa',
      sofaType: 'upholstery',
      sofaCompanyName: 'Kurlon',
      formData: { feet: 10, rate: 1250 },
    });
    expect(upholsteryRows[0].label).toContain('માલસામાન સાથે · Kurlon');
    expect(upholsteryRows[0].amount).toBe(12500);

    const rows = calcBreakdown({
      selectedService: 'reupholstery',
      formData: { kapad_rate: 450, kapad_qty: 8, labour: 1500 },
    });
    expect(rows.some((r) => r.amount === 3600)).toBe(true);
    expect(rows.some((r) => r.amount === 1500)).toBe(true);
  });

  it('normalizes quotation summaries and computes receivables totals', () => {
    const items = normalizeQuotationSummaries(
      [{ id: '200', customerName: 'Amit', totals: { grand: 15000 }, advance: 5000 }],
      [{ id: '150', customer: { name: 'Rina' }, grandTotal: 8000, advance: 8000 }]
    );
    expect(items).toHaveLength(2);
    expect(items[0]._name).toBe('Amit');
    const summary = computeReceivablesSummary(items);
    expect(summary).toEqual({
      total: 23000,
      advance: 13000,
      balance: 10000,
      netRevenue: 0,
      totalCost: 0,
      totalProfit: 0,
      costCount: 0,
    });
  });

  it('computes itemized bed material costs, breakdown rows, and custom bed settings defaults', () => {
    const bedForm = {
      workType: 'bedback',
      sizeSummary: '72"×26" · ભાગ વાળો ટેકો · 1 નંગ',
      materialType: 'leather',
      foam2SheetSize: '6x5',
      kapad_rate: 550,
      kapad_qty: 3.1,
      foam2_rate: 1900,
      foam2_qty: 1,
      foam1_rate: 600,
      foam1_qty: 0,
      fevicol_rate: 350,
      fevicol_qty: 1,
      stapler_rate: 40,
      stapler_qty: 1,
      labour: 2500,
    };

    expect(calcBedMaterialCost(bedForm)).toBe(3995); // 1705 + 1900 + 350 + 40
    expect(calcBedCost(bedForm)).toBe(6495); // 3995 + 2500
    expect(calcSubtotal({ selectedService: 'bed', formData: bedForm })).toBe(6495);

    const rows = calcBreakdown({
      selectedService: 'bed',
      bedType: 'bedback',
      formData: bedForm,
    });
    expect(rows[0]).toMatchObject({
      label: 'કામ / માપ (બેડ-બેક)',
      value: '72"×26" · ભાગ વાળો ટેકો · 1 નંગ',
      info: true,
    });
    expect(rows.some((r) => r.label === 'લેધર' && r.amount === 1705)).toBe(true);
    expect(rows.some((r) => r.label === '2" ફોમ (6 × 5 શીટ)' && r.amount === 1900)).toBe(true);
    expect(rows.some((r) => r.label === 'મજૂરી' && r.amount === 2500)).toBe(true);

    const customSettings = {
      ...DEFAULT_SETTINGS,
      rates: {
        ...DEFAULT_SETTINGS.rates,
        bed: {
          ...DEFAULT_SETTINGS.rates.bed,
          kapad_rate: 520,
          foam2_3x6_rate: 1350,
          labour: 1800,
        },
      },
    };
    const defaults = getServiceDefaultsFromSettings('bed', customSettings);
    expect(defaults.kapad_rate).toBe(520);
    expect(defaults.foam2_rate).toBe(1350);
    expect(defaults.labour).toBe(1800);
  });

  it('computes standard sofa subtotal and breakdown when entered in inches', () => {
    const fd = {
      measureUnit: 'in',
      inches: 150,
      feet: 12.5,
      rate: 2000,
    };
    expect(calcSubtotal({ selectedService: 'sofa', formData: fd })).toBe(25000);
    const rows = calcBreakdown({
      selectedService: 'sofa',
      sofaType: 'structure',
      sofaCompanyName: 'Kurlon',
      formData: fd,
    });
    expect(rows[0].value).toBe('150" (12.5 ft) × ₹2000/ft');
    expect(rows[0].amount).toBe(25000);
  });

  it('groups sofa and curtain quotes by customer phone/name for combined billing', () => {
    const items = normalizeQuotationSummaries(
      [
        {
          id: '301',
          customerName: 'નરેશભાઈ',
          customerPhone: '79840 83528',
          date: '2026-12-06',
          serviceLabel: 'સોફા બનાવટ',
          totals: { grand: 20000 },
          advance: 5000,
        },
      ],
      [
        {
          id: '305',
          customer: { name: 'નરેશભાઈ', phone: '+91 7984083528', date: '2026-12-07' },
          typeName: 'આઇલેટ પડદા',
          grandTotal: 12000,
          advance: 2000,
        },
        {
          id: '250',
          customer: { name: 'મહેશભાઈ', phone: '9876543210', date: '2026-12-05' },
          typeName: 'રોમન પડદા',
          grandTotal: 6000,
          advance: 0,
        },
      ]
    );
    const groups = groupCustomerSummaries(items);
    expect(groups).toHaveLength(2);
    expect(groups[0].name).toBe('નરેશભાઈ');
    expect(groups[0].sofaCount).toBe(1);
    expect(groups[0].curtainCount).toBe(1);
    expect(groups[0].total).toBe(32000);
    expect(groups[0].advance).toBe(7000);
    expect(groups[0].balance).toBe(25000);
  });

  it('evaluates +, -, *, / arithmetic expressions cleanly for all majuri (labour) fields', () => {
    expect(evalMathExpr('16+200')).toBe(216);
    expect(evalMathExpr('1000-250')).toBe(750);
    expect(evalMathExpr('16*200')).toBe(3200);
    expect(evalMathExpr('16×200')).toBe(3200);
    expect(evalMathExpr('1500/3')).toBe(500);
    expect(evalMathExpr('1500÷3')).toBe(500);
    expect(evalMathExpr('100 + 20 * 5')).toBe(200);
    expect(evalMathExpr('(100 + 20) * 5')).toBe(600);
    expect(evalMathExpr('16+')).toBe(16);
    expect(evalMathExpr('100/0')).toBe(0);
    expect(evalMathExpr('invalid')).toBe(0);
    expect(evalLabour('100-500')).toBe(0);
    expect(isMathExpression('16+200')).toBe(true);
    expect(isMathExpression('500')).toBe(false);
    expect(sanitizeMathExprInput('16+200abc')).toBe('16+200');

    // Old Sofa (Reupholstery)
    expect(
      calcSubtotal({
        selectedService: 'reupholstery',
        formData: { kapad_rate: 450, kapad_qty: 2, labour: '16+200' },
      })
    ).toBe(1116);

    // Bed
    expect(
      calcBedCost({
        kapad_rate: 450,
        kapad_qty: 2,
        labour: '10*250-500',
      })
    ).toBe(2900);

    // Sofa Cover
    expect(
      calcSubtotal({
        selectedService: 'cover',
        coverType: 'simple',
        formData: { kapad_rate: 400, kapad_meter: 2, labour: '3000/2' },
      })
    ).toBe(2300);

    const rows = calcBreakdown({
      selectedService: 'reupholstery',
      formData: { labour: '16+200' },
    });
    const majuriRow = rows.find((r) => r.label === 'મજૂરી');
    expect(majuriRow?.amount).toBe(216);
    expect(majuriRow?.value).toBe('16+200');
  });

  it('rounds custom mattress/bed feet cleanly without float drift and clamps negatives', () => {
    expect(roundToCustomFeet(0)).toBe(0);
    expect(roundToCustomFeet(-3.2)).toBe(0);
    expect(roundToCustomFeet(30)).toBe(30);
    expect(roundToCustomFeet(30.000000000000004)).toBe(30);
    expect(roundToCustomFeet(30.5)).toBe(30.5);
    expect(roundToCustomFeet(30.500000000000004)).toBe(30.5);
    expect(roundToCustomFeet(30.51)).toBe(31);

    // Custom mattress rounding: (72 * 62) / 144 = 31 -> 31 * 290 = 8990
    expect(
      calcSubtotal({
        selectedService: 'mattress',
        formData: { width: 72, height: 62, rate: 290 },
      })
    ).toBe(8990);

    // Avoid IEEE-754 drift in GST / Commission totals (3333 + 18% GST = 3932.94)
    const oddTotals = calcTotals({ subtotal: 3333, commission: 0, discount: 0, gst: 18 });
    expect(oddTotals.gstAmt).toBe(599.94);
    expect(oddTotals.grand).toBe(3932.94);

    // Negative qty/rates cannot produce negative subtotals
    expect(
      calcSubtotal({
        selectedService: 'sofa',
        formData: { feet: -10, rate: 1950 },
      })
    ).toBe(0);
    expect(
      calcSubtotal({
        selectedService: 'cover',
        coverType: 'sponge',
        formData: { kapad_rate: -400, kapad_meter: 5, labour: '500' },
      })
    ).toBe(500);
  });

  it('maintains 100% parity between calcSubtotal and calcBreakdown line-item sums across services', () => {
    const scenarios = [
      {
        selectedService: 'sofa',
        sofaType: 'structure',
        sofaCompanyName: 'Kurlon',
        formData: { feet: 10.5, rate: 1950 },
      },
      {
        selectedService: 'reupholstery',
        formData: { kapad_rate: 30.5, kapad_qty: 1.15, fevicol_rate: -50, labour: '1000+500' },
      },
      {
        selectedService: 'cover',
        coverType: 'sponge',
        formData: {
          kapad_meter: 2.35,
          kapad_rate: 410.5,
          stanzo_meter: 1.25,
          stanzo_rate: 260,
          fevicol_qty: 1.5,
          fevicol_rate: 300,
          labour: 900,
        },
      },
      {
        selectedService: 'bed',
        bedType: 'bed',
        formData: { workType: 'combine', kapad_qty: 4.3, kapad_rate: 450, labour: '2000+800' },
      },
      {
        selectedService: 'mattress',
        formData: { width: 72, height: 62, rate: 290 },
      },
    ];

    scenarios.forEach((sc) => {
      const sub = calcSubtotal(sc);
      const rows = calcBreakdown(sc);
      const breakdownSum = Math.round(
        rows.reduce((sum, r) => sum + (typeof r.amount === 'number' ? r.amount : 0), 0) * 100
      ) / 100;
      expect(breakdownSum).toBe(sub);
    });
  });

  it('computes net revenue, profit, margin, and summary rollups from actualCost (excluding GST and commission)', () => {
    // Gain scenario: Subtotal 20,000 - Discount 1,000 = Net Revenue 19,000; Cost 13,300 -> Profit 5,700 (30%)
    const gain = calcQuotationProfit({ subtotal: 20000, discount: 1000, actualCost: 13300 });
    expect(gain).toEqual({
      subtotal: 20000,
      discount: 1000,
      netRevenue: 19000,
      actualCost: 13300,
      hasCost: true,
      profit: 5700,
      marginPct: 30,
    });

    // Loss scenario: Subtotal 5,000 - Discount 0 = Net Revenue 5,000; Cost 6,250 -> Profit -1,250 (-25%)
    const loss = calcQuotationProfit({ subtotal: 5000, discount: 0, actualCost: 6250 });
    expect(loss).toEqual({
      subtotal: 5000,
      discount: 0,
      netRevenue: 5000,
      actualCost: 6250,
      hasCost: true,
      profit: -1250,
      marginPct: -25,
    });

    // Zero cost explicitly recorded vs missing/null/negative
    const zeroCost = calcQuotationProfit({ subtotal: 4000, discount: 500, actualCost: 0 });
    expect(zeroCost.hasCost).toBe(true);
    expect(zeroCost.profit).toBe(3500);
    expect(zeroCost.marginPct).toBe(100);

    const noCost = calcQuotationProfit({ subtotal: 4000, discount: 500, actualCost: null });
    expect(noCost).toEqual({
      subtotal: 4000,
      discount: 500,
      netRevenue: 3500,
      actualCost: null,
      hasCost: false,
      profit: null,
      marginPct: 0,
    });

    const invalidNeg = calcQuotationProfit({ subtotal: 4000, discount: 0, actualCost: -50 });
    expect(invalidNeg.hasCost).toBe(false);
    expect(invalidNeg.profit).toBeNull();

    // Zero net revenue guard (marginPct = 0, no NaN/Infinity)
    const zeroRev = calcQuotationProfit({ subtotal: 500, discount: 800, actualCost: 200 });
    expect(zeroRev.netRevenue).toBe(0);
    expect(zeroRev.profit).toBe(-200);
    expect(zeroRev.marginPct).toBe(0);

    // Combined Sofa (with GST & Commission ignored for profit) + Curtain quotes rollup
    const summaries = normalizeQuotationSummaries(
      [
        {
          id: 's1',
          customerName: 'રમેશભાઈ',
          customerPhone: '9876543210',
          totals: { sub: 20000, disc: 1000, commission: 1500, gstAmt: 3690, grand: 24190 },
          advance: 5000,
          actualCost: 14000,
        },
        {
          id: 's2',
          customerName: 'સુરેશભાઈ',
          customerPhone: '9999999999',
          totals: { sub: 10000, disc: 0, grand: 10000 },
          advance: 0,
        },
      ],
      [
        {
          id: 'c1',
          customer: { name: 'રમેશભાઈ', phone: '9876543210' },
          subtotal: 5000,
          discount: 500,
          gstAmt: 810,
          grandTotal: 5310,
          advance: 1000,
          actualCost: 3000,
        },
      ]
    );

    const receivables = computeReceivablesSummary(summaries);
    expect(receivables.costCount).toBe(2);
    expect(receivables.netRevenue).toBe(23500); // (20000-1000) + (5000-500)
    expect(receivables.totalCost).toBe(17000); // 14000 + 3000
    expect(receivables.totalProfit).toBe(6500); // 5000 + 1500

    const groups = groupCustomerSummaries(summaries);
    const rameshGroup = groups.find((g) => g.phone === '9876543210');
    expect(rameshGroup.costCount).toBe(2);
    expect(rameshGroup.netRevenue).toBe(23500);
    expect(rameshGroup.totalCost).toBe(17000);
    expect(rameshGroup.totalProfit).toBe(6500);

    const sureshGroup = groups.find((g) => g.phone === '9999999999');
    expect(sureshGroup.costCount).toBe(0);
    expect(sureshGroup.totalProfit).toBe(0);
  });
});
