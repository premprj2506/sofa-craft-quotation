import { describe, expect, it } from 'vitest';
import {
  calcBedCost,
  calcBedMaterialCost,
  calcSubtotal,
  calcTotals,
  calcBreakdown,
  normalizeQuotationSummaries,
  computeReceivablesSummary,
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
    expect(summary).toEqual({ total: 23000, advance: 13000, balance: 10000 });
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
});
