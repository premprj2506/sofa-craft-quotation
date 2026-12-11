import { describe, expect, it } from 'vitest';
import { CURTAIN_CONFIG } from '../src/constants/curtainConfig.js';

describe('CURTAIN_CONFIG calculations', () => {
  it('computes eyelet curtain breakdown accurately', () => {
    const items = CURTAIN_CONFIG.eyelet.calc({
      width: 60,
      height: 84,
      fullness: 2,
      pipeRate: 30,
      socketRate: 150,
      socketQty: 1,
      beltRate: 40,
      panoWidth: 54,
      fabricRate: 240,
      sewingRate: 60,
      fittingCost: 200,
    });

    // Wft = 5 ft
    expect(items[0].value).toBeCloseTo(150); // pipe: 5 * 30
    expect(items[1].value).toBeCloseTo(150); // socket: 150 * 1
    expect(items[2].value).toBeCloseTo(400); // belt: 5 * 2 * 40
    // panels = ceil((60 * 2) / 54) = 3; meter = (3 * 84) / 39.37 = 6.4008...
    expect(items[3].panels).toBe(3);
    expect(items[3].meter).toBeCloseTo((3 * 84) / 39.37, 4);
    expect(items[3].value).toBeCloseTo(((3 * 84) / 39.37) * 240, 2);
    expect(items[4].value).toBeCloseTo(5 * 1.5 * 60); // sewing: 450
    expect(items[5].value).toBeCloseTo(200); // fitting
  });

  it('computes arabian and flatPleat curtain hardware and fullness correctly', () => {
    const arabian = CURTAIN_CONFIG.arabian.calc({
      width: 48,
      height: 96,
      fullness: 2,
      channelRate: 200,
      clampRate: 50,
      clampQty: 2,
      beltRate: 65,
      panoWidth: 54,
      fabricRate: 300,
      sewingRate: 60,
      fittingCost: 200,
    });
    expect(arabian[0].label).toBe('ચેનલ ખર્ચ');
    expect(arabian[0].value).toBe(800); // 4ft * 200
    expect(arabian[1].value).toBe(100); // 50 * 2
    expect(arabian[3].panels).toBe(2); // ceil(96 / 54) = 2

    const flat = CURTAIN_CONFIG.flatPleat.calc({
      width: 60,
      height: 84,
      fullness: 2.25,
      channelRate: 220,
      runnerRate: 55,
      runnerQty: 2,
      beltRate: 75,
      panoWidth: 54,
      fabricRate: 240,
      sewingRate: 25,
      fittingCost: 250,
    });
    expect(flat[0].label).toBe('હેવી ડ્યુટી ચેનલ ખર્ચ');
    expect(flat[3].panels).toBe(3); // ceil((60 * 2.25) / 54) = ceil(2.5) = 3
  });

  it('handles zero dimensions safely without NaN', () => {
    const items = CURTAIN_CONFIG.eyelet.calc({ width: 0, height: 0 });
    expect(items.every((it) => Number.isFinite(it.value))).toBe(true);
    expect(items[3].panels).toBe(0);
    expect(items[3].meter).toBe(0);
  });

  it('supports +, -, *, / arithmetic expressions in curtain majuri fields', () => {
    const items = CURTAIN_CONFIG.eyelet.calc({
      width: 60,
      height: 84,
      fullness: 2,
      beltRate: '20+20',
      sewingRate: '120/2',
      fittingCost: '150+50*2',
    });
    expect(items[2].value).toBeCloseTo(400); // belt: 5 * 2 * 40
    expect(items[4].value).toBeCloseTo(450); // sewing: 5 * 1.5 * 60
    expect(items[5].value).toBe(250); // fitting: 150 + 100
  });

  it('clamps negative dimensions/rates and zero pano cleanly without negative totals', () => {
    const negItems = CURTAIN_CONFIG.eyelet.calc({
      width: -60,
      height: -84,
      panoWidth: 0,
      pipeRate: -30,
      fabricRate: 240,
      fittingCost: 200,
    });
    expect(negItems[0].value).toBe(0);
    expect(negItems[3].panels).toBe(0);
    expect(negItems[3].meter).toBe(0);
    expect(negItems[3].value).toBe(0);
    expect(negItems[5].value).toBe(200);
  });
});
