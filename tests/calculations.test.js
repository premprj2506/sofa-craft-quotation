import { describe, expect, it } from 'vitest';
import {
  calcBedCost,
  calcSubtotal,
  calcTotals,
  calcBreakdown,
  normalizeQuotationSummaries,
  computeReceivablesSummary,
} from '../src/utils/calculations.js';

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
});
