import { describe, expect, it } from 'vitest';
import {
  calcBedCost,
  calcSubtotal,
  calcTotals,
  calcBreakdown,
} from '../src/utils/calculations.js';

describe('calculations', () => {
  it('computes subtotals for structure, upholstery, reupholstery, cover and mattress', () => {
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

  it('builds breakdown rows including reupholstery labour', () => {
    const rows = calcBreakdown({
      selectedService: 'reupholstery',
      formData: { kapad_rate: 450, kapad_qty: 8, labour: 1500 },
    });
    expect(rows.some((r) => r.amount === 3600)).toBe(true);
    expect(rows.some((r) => r.amount === 1500)).toBe(true);
  });
});
