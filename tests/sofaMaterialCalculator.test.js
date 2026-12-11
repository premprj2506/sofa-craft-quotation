import { describe, expect, it } from 'vitest';
import {
  generatePresetSections,
  detectMatchingPresetShape,
  PRESET_DEFAULT_HANDLES,
  syncSectionLabelForType,
  calculateKapad,
  calculateCoverKapad,
  calculateFoam4Inch,
  calculateFoam2Inch,
  calculateFoam1Inch,
  calculateStanzo,
  calculateFevicol,
  calculateMadarpat,
  calculateRecron,
  calculateStaplerPins,
  calculateAllMaterials,
  calculateTotalSofaFeet,
  calculateTotalSofaInches,
  estimateSofaMaterialCost,
} from '../src/utils/sofaMaterialCalculator.js';

describe('generatePresetSections', () => {
  it('generates 1 seat + 2 handles for single_straight', () => {
    const res = generatePresetSections(10, 'single_straight');
    expect(res.handleCount).toBe(2);
    expect(res.sections).toHaveLength(1);
    expect(res.sections[0].seatFt).toBe(8);
  });

  it('generates 2 equal seats + 4 handles for straight', () => {
    const res = generatePresetSections(18, 'straight');
    expect(res.handleCount).toBe(4);
    expect(res.sections.map((s) => s.seatFt)).toEqual([7, 7]);
  });

  it('generates L-shape and L-lounger presets cleanly', () => {
    const l = generatePresetSections(16, 'l_shape');
    expect(l.handleCount).toBe(2);
    expect(l.sections[0].mainFt).toBe(6);
    expect(l.sections[0].cornerFt).toBe(2.5);
    expect(l.sections[1].seatFt).toBe(5.5);

    const lng = generatePresetSections(16, 'l_lounger');
    expect(lng.handleCount).toBe(1);
    expect(lng.sections[0].mainFt).toBe(7);
    expect(lng.sections[1].type).toBe('lounger');
    expect(lng.sections[1].seatFt).toBe(5.5);
  });
});

describe('calculateKapad & calculateCoverKapad', () => {
  it('calculates full sofa kapad for straight sofa', () => {
    const { sections, handleCount } = generatePresetSections(16, 'straight');
    const kapad = calculateKapad(sections, handleCount, { tekoMode: 'normal' });
    expect(kapad.bethakMeters).toBeGreaterThan(0);
    expect(kapad.tekoMeters).toBeGreaterThan(0);
    expect(kapad.handleMeters).toBe(4);
    expect(kapad.totalMeters).toBeCloseTo(
      kapad.bethakMeters + kapad.tekoMeters + kapad.handleMeters,
      2
    );
  });

  it('switches between regular24, wide28 and lounger cover cases', () => {
    const { sections, handleCount } = generatePresetSections(16, 'straight');
    const reg = calculateCoverKapad(sections, handleCount, {
      coverSubType: 'simple',
      coverSeatCase: 'regular24',
    });
    expect(reg.activeCase).toBe('case1_regular24');

    const wide = calculateCoverKapad(sections, handleCount, {
      coverSubType: 'sponge',
      coverSeatCase: 'wide28',
    });
    expect(wide.activeCase).toBe('case2_wide28');

    const lng = generatePresetSections(16, 'l_lounger');
    const c3 = calculateCoverKapad(lng.sections, lng.handleCount, {
      coverSubType: 'simple',
    });
    expect(c3.activeCase).toBe('case3_lounger');
  });
});

describe('Foam sheets & Stanzo calculations', () => {
  it('calculates 4-inch foam excluding L-corner and handling lounger split', () => {
    const s10 = generatePresetSections(10, 'single_straight');
    const f10 = calculateFoam4Inch(s10.sections);
    expect(f10.totalSqft).toBe(16); // 8ft * 2ft

    const l16 = generatePresetSections(16, 'l_shape');
    const f16L = calculateFoam4Inch(l16.sections);
    expect(f16L.totalSqft).toBe(23); // (6 + 5.5) * 2
    expect(f16L.recommendedSheet.id).toBe('4x6');

    const lng = generatePresetSections(16, 'l_lounger');
    const fLng = calculateFoam4Inch(lng.sections);
    // 6*2 + ((78-18)*24 + 18*30)/144 = 12 + 13.75 = 25.75
    expect(fLng.totalSqft).toBe(25.75);
    expect(fLng.recommendedSheet.id).toBe('5x6');

    const customLng = [
      {
        id: 'l1',
        type: 'lounger',
        label: 'લોન્જર',
        seatFt: 5.5,
        cornerLenInches: 24,
        cornerWidthInches: 36,
      },
    ];
    // (66 - 24)*24/144 + (24*36)/144 = 7 + 6 = 13
    expect(calculateFoam4Inch(customLng).totalSqft).toBe(13);
    // 2" teko cutout with per-lounger 24": (66 - 24)*15/144 = 4.38
    expect(calculateFoam2Inch(customLng, { tekoHeightInches: 15 }).totalSqft).toBe(4.38);
  });

  it('calculates 2-inch teko sheets with L-corner -2", lounger cutout & 0.25 rounding', () => {
    const l16 = generatePresetSections(16, 'l_shape');
    const f2 = calculateFoam2Inch(l16.sections, { tekoHeightInches: 15 });
    // (70 + 28 + 66) * 15 / 144 = 17.08 -> 0.95 -> 1 sheet
    expect(f2.totalSqft).toBe(17.08);
    expect(f2.sheetsNeeded).toBe(1);

    // 10ft single straight -> 8ft = 96" -> 10 sq.ft / 18 = 0.555 -> 0.75 sheet
    const s10 = generatePresetSections(10, 'single_straight');
    const f2_10 = calculateFoam2Inch(s10.sections, { tekoHeightInches: 15 });
    expect(f2_10.totalSqft).toBe(10);
    expect(f2_10.sheetsNeeded).toBe(0.75);

    // 23ft C-shape or custom 22.5ft straight -> 28.125 sq.ft / 18 = 1.5625 -> 1.75 sheet
    const f2_225 = calculateFoam2Inch(
      [{ id: 's1', type: 'straight', label: 'સોફો', seatFt: 22.5 }],
      { tekoHeightInches: 15 }
    );
    expect(f2_225.totalSqft).toBe(28.13);
    expect(f2_225.sheetsNeeded).toBe(1.75);
  });

  it('calculates 1-inch sheets and 15mm Stanzo for 18ft straight sofas', () => {
    const s18 = generatePresetSections(18, 'straight');
    const lining = calculateAllMaterials(s18.sections, s18.handleCount, {
      tekoMode: 'lining12mm',
    });
    expect(lining.foam1.totalSheets).toBe(4.5);
    expect(lining.foam1.tekoSheetsRaw).toBe(0);
    expect(lining.stanzo.active).toBe(true);
    expect(lining.stanzo.meters).toBe(2.41);

    const normal = calculateFoam1Inch(s18.sections, s18.handleCount, {
      tekoMode: 'normal',
    });
    expect(normal.totalSheets).toBe(6);

    const stanzoOff = calculateStanzo(s18.sections, { tekoMode: 'bhag' });
    expect(stanzoOff.active).toBe(false);
    expect(stanzoOff.meters).toBe(0);
  });
});

describe('Fevicol, Madarpat, Recron & Stapler calculations', () => {
  it('computes 5ft step liters for Fevicol and boxes for Stapler Pins', () => {
    for (const [ft, expected] of [
      [0, 0],
      [5, 1],
      [8, 2],
      [10, 2],
      [13, 3],
      [16, 4],
      [20, 4],
    ]) {
      expect(calculateFevicol(ft).liters).toBe(expected);
      expect(calculateStaplerPins(ft).boxes).toBe(expected);
    }
  });

  it('computes Madarpat meters across 60" and 90" pano with 0.5m ceiling', () => {
    const s20 = generatePresetSections(20, 'straight');
    const m60 = calculateMadarpat(s20.sections, s20.handleCount, {
      madarpatPano: '60',
    });
    expect(m60.totalInches).toBe(232);
    expect(m60.meters).toBe(3);

    const m90 = calculateMadarpat(s20.sections, s20.handleCount, {
      madarpatPano: '90',
    });
    expect(m90.meters).toBe(2);

    const l16 = generatePresetSections(16, 'l_shape');
    expect(calculateMadarpat(l16.sections, l16.handleCount).totalInches).toBe(188);
  });

  it('computes Recron bethak-only meters with 0.25m ceiling', () => {
    const s10 = generatePresetSections(10, 'single_straight');
    expect(calculateRecron(s10.sections).meters).toBe(1.25);

    const s14 = generatePresetSections(14, 'straight');
    expect(calculateRecron(s14.sections).meters).toBe(1.75);

    const l16 = generatePresetSections(16, 'l_shape');
    const rL = calculateRecron(l16.sections);
    expect(rL.bethakFeet).toBe(11.5);
    expect(rL.meters).toBe(2);
  });

  it('detects matching presets across straight->l_shape transitions and syncs auto-labels cleanly', () => {
    expect(
      detectMatchingPresetShape([
        { type: 'straight', seatFt: 8.5 },
        { type: 'l_corner', mainFt: 8.5, cornerFt: 2.5 },
      ])
    ).toBe('l_shape');
    expect(PRESET_DEFAULT_HANDLES.l_shape).toBe(2);

    expect(
      detectMatchingPresetShape([
        { type: 'straight', seatFt: 8.5 },
        { type: 'lounger', seatFt: 5.5 },
      ])
    ).toBe('');

    expect(syncSectionLabelForType('સોફો ૨ (સીધો)', 'l_corner')).toBe(
      'સોફો ૨ (L-આકાર)'
    );
    expect(syncSectionLabelForType('સોફો ૨ (L-આકાર)', 'lounger')).toBe(
      'સોફો ૨ (લોન્જર)'
    );
    expect(syncSectionLabelForType('કસ્ટમ સોફો', 'l_corner')).toBe(
      'કસ્ટમ સોફો'
    );
  });

  it('supports exact inch inputs and preset generation in inches without rounding drift', () => {
    const presetIn = generatePresetSections(192, 'straight', 'in');
    expect(presetIn.handleCount).toBe(4);
    expect(presetIn.sections[0].seatIn).toBe(72);
    expect(presetIn.sections[0].seatFt).toBe(6);

    // 76" (6' 4"): must use exact 76" + 5" = 81", NOT 6.33 * 12 = 75.96"
    const mat = calculateAllMaterials(
      [{ id: 's1', type: 'straight', label: 'સોફો', seatFt: 6.33, seatIn: 76 }],
      2
    );
    expect(mat.kapad.bethakItems[0].baseInches).toBe(76);
    expect(mat.kapad.bethakItems[0].totalInches).toBe(81);
    expect(mat.foam4.items[0].sqft).toBe(12.67); // (76 * 24) / 144
  });

  it('estimates internal karigar material cost for full_sofa and sofa_cover modes', () => {
    const mat = calculateAllMaterials(
      [{ id: 's1', type: 'straight', label: 'સોફો', seatFt: 6 }],
      2
    );
    const fullCost = estimateSofaMaterialCost({
      ...mat,
      purpose: 'full_sofa',
      rates: {
        reupholstery: {
          kapad_rate: 400,
          sponge4_rate: 100,
          sponge2_rate: 1200,
          sponge1_rate: 500,
          stanzo_rate: 200,
          fevicol_rate: 300,
          madarpate_rate: 80,
          recron_rate: 90,
          stapler_rate: 100,
        },
      },
    });
    expect(fullCost.items.length).toBeGreaterThanOrEqual(7);
    expect(fullCost.labour).toEqual({
      label: 'સોફા મજૂરી',
      qty: 8,
      unit: 'ફૂટ',
      rate: 150,
      amount: 1200,
    });
    expect(fullCost.labourTotal).toBe(1200);
    expect(fullCost.total).toBe(fullCost.materialTotal + 1200);

    const sofa16Cost = estimateSofaMaterialCost({
      ...mat,
      purpose: 'full_sofa',
      totalSofaFeet: 16,
      rates: { reupholstery: {} },
    });
    expect(sofa16Cost.labourTotal).toBe(2400);

    const customRateCost = estimateSofaMaterialCost({
      ...mat,
      purpose: 'full_sofa',
      totalSofaFeet: 16,
      rates: { sofaLabourPerFoot: 200, reupholstery: {} },
    });
    expect(customRateCost.labourTotal).toBe(3200);

    const coverCost = estimateSofaMaterialCost({
      purpose: 'sofa_cover',
      totalSofaFeet: 16,
      coverSubType: 'sponge',
      coverKapad: { totalMeters: 10 },
      rates: { coverKapadRate: 300, coverStanzoRate: 150 },
    });
    expect(coverCost.labour).toBeNull();
    expect(coverCost.total).toBe(4500);
  });

  it('recomputes total sofa feet and inches dynamically when a section seat dimension changes', () => {
    const preset = generatePresetSections(16, 'straight', 'ft');
    expect(calculateTotalSofaFeet(preset.sections, preset.handleCount)).toBe(16);

    // Changing sofa 1 seat from 6 ft to 8 ft (with sofa 2 = 6 ft, handles = 4) -> 18 ft (216")
    const updatedSections = preset.sections.map((s, idx) =>
      idx === 0 ? { ...s, seatFt: 8, seatIn: 96 } : s
    );
    expect(calculateTotalSofaInches(updatedSections, preset.handleCount)).toBe(216);
    expect(calculateTotalSofaFeet(updatedSections, preset.handleCount)).toBe(18);
  });
});
