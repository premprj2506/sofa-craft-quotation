import { describe, expect, it } from 'vitest';
import {
  buildBedListEntry,
  calculateBedMaterial,
  calculateBedbackMaterial,
  calculateCombinedBedMaterial,
  computeBedEntryLabour,
  computeSyncedEqualBhagOnDimChange,
  roundUpToHalf,
  suggestBedbackParts,
  summarizeBedEntries,
  estimateBedMaterialCost,
} from '../src/utils/bedMaterialCalculator.js';

describe('roundUpToHalf', () => {
  it('rounds positive values up in 0.5 increments', () => {
    expect(roundUpToHalf(0)).toBe(0);
    expect(roundUpToHalf(1.0)).toBe(1);
    expect(roundUpToHalf(1.1)).toBe(1.5);
    expect(roundUpToHalf(1.5)).toBe(1.5);
    expect(roundUpToHalf(1.51)).toBe(2);
  });
});

describe('calculateBedMaterial', () => {
  it('computes 6x5 bed with 13-inch patta in simple design (+12")', () => {
    const res = calculateBedMaterial({
      lengthFt: 6,
      widthFt: 5,
      pattaHeightInches: 13,
      designType: 'simple',
      bedCount: 1,
    });

    expect(res.stripWidthInches).toBe(18);
    expect(res.linesPerPano).toBe(3);
    expect(res.kapadAllowance).toBe(12);
    expect(res.kapadBatches).toHaveLength(1);
    expect(res.totalKapadInches).toBe(84);
    expect(res.kapadMeters).toBe(2.15);

    expect(res.foamPieces).toHaveLength(3);
    expect(res.totalFoamSqIn).toBe(2847); // 13*77 + 13*77 + 13*65
    expect(res.foam1Sheets).toBe(1.5);

    expect(res.fevicolLiters).toBe(1);
    expect(res.staplerBoxes).toBe(2);
  });

  it('computes 6x5 bed in lining design (+22")', () => {
    const res = calculateBedMaterial({
      lengthFt: 6,
      widthFt: 5,
      pattaHeightInches: 13,
      designType: 'lining',
      bedCount: 1,
    });

    expect(res.kapadAllowance).toBe(22);
    expect(res.totalKapadInches).toBe(94); // 72 + 22
    expect(res.kapadMeters).toBe(2.41); // 94 / 39
    expect(res.foam1Sheets).toBe(1.5);
    expect(res.fevicolLiters).toBe(1);
    expect(res.staplerBoxes).toBe(2);
  });

  it('packs dynamically into 2 lines when patta height exceeds 13" (e.g. 15")', () => {
    const res = calculateBedMaterial({
      lengthFt: 6,
      widthFt: 5,
      pattaHeightInches: 15,
      designType: 'simple',
      bedCount: 1,
    });

    expect(res.stripWidthInches).toBe(20);
    expect(res.linesPerPano).toBe(2); // floor(54 / 20)
    expect(res.kapadBatches).toHaveLength(2);
    expect(res.totalKapadInches).toBe(156); // 84 + 72
    expect(res.kapadMeters).toBe(4.0); // 156 / 39
  });

  it('handles 1 line per pano when patta height > 22"', () => {
    const res = calculateBedMaterial({
      lengthFt: 6,
      widthFt: 5,
      pattaHeightInches: 25,
      designType: 'simple',
      bedCount: 1,
    });

    expect(res.stripWidthInches).toBe(30);
    expect(res.linesPerPano).toBe(1);
    expect(res.kapadBatches).toHaveLength(3);
    expect(res.totalKapadInches).toBe(240); // 84 + 84 + 72
    expect(res.kapadMeters).toBe(6.15);
  });

  it('scales Fevicol, Stapler, Foam, and Fabric for multiple beds', () => {
    const res = calculateBedMaterial({
      lengthFt: 6,
      widthFt: 5,
      pattaHeightInches: 13,
      designType: 'simple',
      bedCount: 2,
    });

    expect(res.kapadBatches).toHaveLength(2);
    expect(res.totalKapadInches).toBe(168);
    expect(res.kapadMeters).toBe(4.31);
    expect(res.totalFoamSqIn).toBe(5694);
    expect(res.foam1Sheets).toBe(2.5);
    expect(res.fevicolLiters).toBe(2);
    expect(res.staplerBoxes).toBe(4);
  });

  it('returns zero quantities for empty or zero inputs', () => {
    const res = calculateBedMaterial({
      lengthFt: 0,
      widthFt: 0,
      pattaHeightInches: 0,
      bedCount: 1,
    });

    expect(res.kapadMeters).toBe(0);
    expect(res.foam1Sheets).toBe(0);
    expect(res.fevicolLiters).toBe(0);
    expect(res.staplerBoxes).toBe(0);
  });
});

describe('calculateBedbackMaterial', () => {
  it('computes multi-part sidho teko (72x26 + 28x36) with per-part 2" foam (+5")', () => {
    const res = calculateBedbackMaterial({
      bedbackType: 'sidho',
      materialType: 'kapad',
      widthInches: 100,
      heightInches: 36,
      sidhoMultiPart: true,
      sidhoParts: [
        { id: 'p1', width: 72, height: 26 },
        { id: 'p2', width: 28, height: 36 },
      ],
      bedbackCount: 1,
    });

    // Cut sizes: 76x30 and 32x40 -> 30+40 > 54 so sequential: 76+32 = 108" -> 2.77 m
    expect(res.totalKapadInches).toBe(108);
    expect(res.kapadMeters).toBe(2.77);

    // Foam per part: (72+5)*(26+5) + (28+5)*(36+5) = 77*31 + 33*41 = 2387 + 1353 = 3740 sq.in
    expect(res.foam2.totalFoamSqIn).toBe(3740);
    const sheet3x6 = res.foam2.sheets.find((s) => s.id === '3x6');
    const sheet6x5 = res.foam2.sheets.find((s) => s.id === '6x5');
    expect(sheet3x6.sheetsNeeded).toBe(1.5); // ceil((3740/2592)*2)/2 = ceil(2.885)/2 = 1.5
    expect(sheet6x5.sheetsNeeded).toBe(1.0); // 3740 / 4320 = 0.865 -> 1.0
    expect(res.fevicolLiters).toBe(1);
    expect(res.staplerBoxes).toBe(1);
  });

  it('computes bhag valo teko (72x26, 12 equal parts of 6x26) for Kapad vs Leather and +10" overall foam', () => {
    const common = {
      bedbackType: 'bhag',
      widthInches: 72,
      heightInches: 26,
      bhagMode: 'equal',
      bhagPartWidth: 6,
      bhagPartHeight: 26,
      bhagCount: 12,
      bedbackCount: 1,
    };

    const kapadRes = calculateBedbackMaterial({ ...common, materialType: 'kapad' });
    // Upright: 30" across 54" fits 1 per row -> 12 * 10" = 120" -> 3.08 m
    expect(kapadRes.totalKapadInches).toBe(120);
    expect(kapadRes.kapadMeters).toBe(3.08);
    // Compresses 12 identical cutting strips into 1 grouped entry
    expect(kapadRes.packed.groupedRows).toHaveLength(1);
    expect(kapadRes.packed.groupedRows[0].repeatCount).toBe(12);
    expect(kapadRes.packed.groupedRows[0].totalMeters).toBe(3.08);

    const leatherRes = calculateBedbackMaterial({ ...common, materialType: 'leather' });
    // Mixed/rotated in 54": 5+5 pieces in two 30" shelves + 2 upright in 20" = 80" (2.05 m) <= 90" (2.31 m)
    expect(leatherRes.totalKapadInches).toBeLessThanOrEqual(90);
    expect(leatherRes.kapadMeters).toBeLessThan(kapadRes.kapadMeters);

    // Overall 2" foam: (72+10) * (26+10) = 82 * 36 = 2952 sq.in
    expect(kapadRes.foam2.totalFoamSqIn).toBe(2952);
    expect(kapadRes.foam2.sheets.find((s) => s.id === '3x6').sheetsNeeded).toBe(1.5);
  });

  it('computes varied bhag groups cleanly with overall +10" foam', () => {
    const res = calculateBedbackMaterial({
      bedbackType: 'bhag',
      materialType: 'kapad',
      widthInches: 72,
      heightInches: 26,
      bhagMode: 'varied',
      bhagGroups: [
        { id: 'g1', count: 6, width: 6, height: 26 },
        { id: 'g2', count: 1, width: 36, height: 26 },
      ],
    });

    expect(res.perUnitPieces).toHaveLength(7);
    expect(res.totalKapadInches).toBe(100); // 6*10 + 1*40 = 100"
    expect(res.kapadMeters).toBe(2.56);
    expect(res.foam2.totalFoamSqIn).toBe(2952);
  });

  it('computes tanka khechava valo teko (36x26 with 6x6.5 boxes -> 51.5x38.5) and applies ceil on non-divisible width', () => {
    const res = calculateBedbackMaterial({
      bedbackType: 'tanka',
      materialType: 'kapad',
      widthInches: 36,
      heightInches: 26,
      tankaBoxWidth: 6,
      tankaBoxHeight: 6.5,
    });

    expect(res.tankaGridInfo.cols).toBe(6);
    expect(res.tankaGridInfo.rows).toBe(4);
    expect(res.tankaGridInfo.cutWidth).toBe(51.5);
    expect(res.tankaGridInfo.cutHeight).toBe(38.5);
    expect(res.kapadMeters).toBe(1.32); // 51.5 / 39
    expect(res.foam2.totalFoamSqIn).toBe(1271); // (36+5)*(26+5) = 41*31

    const leatherRes = calculateBedbackMaterial({
      bedbackType: 'tanka',
      materialType: 'leather',
      widthInches: 36,
      heightInches: 26,
      tankaBoxWidth: 6,
      tankaBoxHeight: 6.5,
    });
    expect(leatherRes.kapadMeters).toBe(0.99); // rotated: 38.5 / 39

    const ceilRes = calculateBedbackMaterial({
      bedbackType: 'tanka',
      materialType: 'kapad',
      widthInches: 38,
      heightInches: 26,
      tankaBoxWidth: 6,
      tankaBoxHeight: 6.5,
    });
    expect(ceilRes.tankaGridInfo.cols).toBe(7); // Math.ceil(38 / 6)
  });

  it('auto-splits oversized bedback height > 54" into seam strips', () => {
    const res = calculateBedbackMaterial({
      bedbackType: 'sidho',
      materialType: 'kapad',
      widthInches: 60,
      heightInches: 56,
    });

    // Cut size 64 x 60 -> 60 > 54 splits into 54" and 6" strips of length 64" -> 128" = 3.28 m
    expect(res.packed.strips.length).toBe(2);
    expect(res.totalKapadInches).toBe(128);
    expect(res.kapadMeters).toBe(3.28);
  });

  it('supports custom teko manual kapad entry with auto foam, fevicol, and stapler', () => {
    const res = calculateBedbackMaterial({
      bedbackType: 'custom',
      widthInches: 72,
      heightInches: 30,
      customKapadMeters: 3.5,
      customFoamAllowance: 5,
      bedbackCount: 2,
    });

    expect(res.kapadMeters).toBe(7);
    expect(res.foam2.totalFoamSqIn).toBe(5390); // 2 * (77 * 35)
    expect(res.fevicolLiters).toBe(2);
    expect(res.staplerBoxes).toBe(2);
  });

  it('clamps part width/height to overall widthInches/heightInches across sidho, bhag, and tanka', () => {
    const bhagClamped = calculateBedbackMaterial({
      bedbackType: 'bhag',
      materialType: 'kapad',
      widthInches: 60,
      heightInches: 24,
      bhagMode: 'equal',
      bhagPartWidth: 80, // > 60 -> clamped to 60
      bhagPartHeight: 36, // > 24 -> clamped to 24
      bhagCount: 2,
    });
    expect(bhagClamped.perUnitPieces[0].baseW).toBe(60);
    expect(bhagClamped.perUnitPieces[0].baseH).toBe(24);

    const sidhoClamped = calculateBedbackMaterial({
      bedbackType: 'sidho',
      materialType: 'kapad',
      widthInches: 50,
      heightInches: 30,
      sidhoMultiPart: true,
      sidhoParts: [{ id: 'p1', width: 70, height: 40 }],
    });
    expect(sidhoClamped.perUnitPieces[0].baseW).toBe(50);
    expect(sidhoClamped.perUnitPieces[0].baseH).toBe(30);

    const tankaClamped = calculateBedbackMaterial({
      bedbackType: 'tanka',
      materialType: 'kapad',
      widthInches: 30,
      heightInches: 20,
      tankaBoxWidth: 40, // > 30 -> clamped to 30 -> cols = 1
      tankaBoxHeight: 30, // > 20 -> clamped to 20 -> rows = 1
    });
    expect(tankaClamped.tankaGridInfo.cols).toBe(1);
    expect(tankaClamped.tankaGridInfo.rows).toBe(1);

    // Caps bhagCount when part size is 72x26 inside overall 72x26 -> max 1 part (not 12!)
    const fullPartCountCap = calculateBedbackMaterial({
      bedbackType: 'bhag',
      materialType: 'kapad',
      widthInches: 72,
      heightInches: 26,
      bhagMode: 'equal',
      bhagPartWidth: 72,
      bhagPartHeight: 26,
      bhagCount: 12,
    });
    expect(fullPartCountCap.perUnitPieces).toHaveLength(1);
    expect(fullPartCountCap.totalKapadInches).toBe(76); // (72+4) once, not 12*76

    // Caps varied bhag group count so total area never exceeds 72*26
    const variedOverflowCap = calculateBedbackMaterial({
      bedbackType: 'bhag',
      materialType: 'kapad',
      widthInches: 72,
      heightInches: 26,
      bhagMode: 'varied',
      bhagGroups: [
        { id: 'g1', count: 6, width: 6, height: 26 },
        { id: 'g2', count: 3, width: 36, height: 26 }, // only 1 fits in remaining 36x26
      ],
    });
    expect(variedOverflowCap.perUnitPieces).toHaveLength(7);
  });

  it('computes 2" foam sqft, sheet totalSheetSqft, wasteSqft, and lowest-waste bestSheet', () => {
    const res = calculateBedbackMaterial({
      bedbackType: 'bhag',
      materialType: 'kapad',
      widthInches: 72,
      heightInches: 26,
      bhagMode: 'equal',
      bhagPartWidth: 6,
      bhagPartHeight: 26,
      bhagCount: 12,
    });

    // Overall (72+10)x(26+10) = 82x36 = 2952 sq.in = 20.5 sq.ft
    expect(res.foam2.totalFoamSqft).toBe(20.5);
    expect(res.foam2.foamPieces[0].sqft).toBe(20.5);
    const sheet3x6 = res.foam2.sheets.find((s) => s.id === '3x6');
    const sheet6x5 = res.foam2.sheets.find((s) => s.id === '6x5');
    const sheet6x6 = res.foam2.sheets.find((s) => s.id === '6x6');
    expect(sheet3x6).toMatchObject({ sheetsNeeded: 1.5, totalSheetSqft: 27, wasteSqft: 6.5 });
    expect(sheet6x5).toMatchObject({ sheetsNeeded: 1, totalSheetSqft: 30, wasteSqft: 9.5 });
    expect(sheet6x6).toMatchObject({ sheetsNeeded: 1, totalSheetSqft: 36, wasteSqft: 15.5 });
    expect(res.foam2.bestSheet.id).toBe('3x6');
  });
});

describe('calculateCombinedBedMaterial', () => {
  it('nests Bed + Bedback together on 54" pano to avoid exceeding separate meters and saves fabric when leftover pockets fit bed strips', () => {
    const combNoExceed = calculateCombinedBedMaterial({
      bedParams: {
        lengthFt: 6,
        widthFt: 5,
        pattaHeightInches: 13,
        designType: 'simple',
        bedCount: 1,
      },
      bedbackParams: {
        bedbackType: 'sidho',
        materialType: 'leather',
        widthInches: 100,
        heightInches: 36,
        sidhoMultiPart: true,
        sidhoParts: [
          { id: 'p1', width: 72, height: 26 },
          { id: 'p2', width: 28, height: 36 },
        ],
        bedbackCount: 1,
      },
    });

    expect(combNoExceed.combinedKapadMeters).toBeLessThanOrEqual(
      combNoExceed.separateKapadMeters
    );
    expect(combNoExceed.foam1Sheets).toBe(1.5);
    expect(combNoExceed.foam2.totalFoamSqIn).toBe(3740);
    expect(combNoExceed.fevicolLiters).toBe(2);
    expect(combNoExceed.staplerBoxes).toBe(3);

    // Bed 6x5 with 15" patta (3rd strip normally opens a 72" row) packs inside leftover 24" beside 76x30 Bedback!
    const combSaves = calculateCombinedBedMaterial({
      bedParams: {
        lengthFt: 6,
        widthFt: 5,
        pattaHeightInches: 15,
        designType: 'simple',
        bedCount: 1,
      },
      bedbackParams: {
        bedbackType: 'sidho',
        materialType: 'kapad',
        widthInches: 72,
        heightInches: 26,
        sidhoMultiPart: false,
        bedbackCount: 1,
      },
    });

    expect(combSaves.separateKapadMeters).toBe(5.95); // 4.00 (156") + 1.95 (76")
    expect(combSaves.combinedKapadMeters).toBe(4.1); // 84 + 76 = 160" -> 4.10 m!
    expect(combSaves.savedMeters).toBe(1.85);
  });

  it('computes bed material directly from exact inches without 12-division rounding drift', () => {
    // 75" x 60" (6' 3" x 5' 0"), 13" patta, simple (+12")
    const res = calculateBedMaterial({
      lengthInches: 75,
      widthInches: 60,
      pattaHeightInches: 13,
      designType: 'simple',
      bedCount: 1,
    });

    expect(res.lengthInches).toBe(75);
    expect(res.widthInches).toBe(60);
    expect(res.lengthFt).toBe(6.25);
    expect(res.kapadPieces[0].baseInches).toBe(75);
    expect(res.kapadPieces[0].totalInches).toBe(87); // 75 + 12 exact
    expect(res.totalKapadInches).toBe(87);
    expect(res.kapadMeters).toBe(2.23); // 87 / 39 = 2.23
  });

  it('builds and summarizes multi-bed + standalone bedback entries for house-visit workflow', () => {
    const combineEntry = buildBedListEntry({
      id: 'b1',
      roomName: 'માસ્ટર રૂમ',
      workType: 'combine',
      bedUnit: 'ft',
      bedParams: {
        lengthFt: 6,
        widthFt: 5,
        pattaHeightInches: 13,
        designType: 'simple',
        bedCount: 2,
      },
      bedbackParams: {
        bedbackType: 'sidho',
        materialType: 'kapad',
        widthInches: 72,
        heightInches: 26,
        sidhoMultiPart: false,
        bedbackCount: 2,
      },
    });

    const singleBedbackEntry = buildBedListEntry({
      id: 'b2',
      roomName: 'ગેસ્ટ રૂમ',
      workType: 'bedback',
      bedUnit: 'ft',
      bedParams: {},
      bedbackParams: {
        bedbackType: 'sidho',
        materialType: 'leather',
        widthInches: 72,
        heightInches: 26,
        sidhoMultiPart: false,
        bedbackCount: 1,
      },
    });

    expect(combineEntry.sizeSummary).toContain('માસ્ટર રૂમ:');
    expect(combineEntry.sizeSummary).toContain('2 બેડ');
    expect(combineEntry.sizeSummary).toContain('2 ટેકો');
    expect(combineEntry.fevicolLiters).toBe(4);
    expect(combineEntry.staplerBoxes).toBe(6);

    const summary = summarizeBedEntries([combineEntry, singleBedbackEntry]);
    expect(summary.entriesCount).toBe(2);
    expect(summary.totalKapadOnlyMeters).toBe(combineEntry.kapadMeters);
    expect(summary.totalLeatherMeters).toBe(singleBedbackEntry.kapadMeters);
    expect(summary.totalFoam1Sheets).toBe(combineEntry.foam1Sheets);
    expect(summary.totalFoam2Sheets).toBe(
      combineEntry.foam2Qty + singleBedbackEntry.foam2Qty
    );
    expect(summary.totalFevicolLiters).toBe(5);
    expect(summary.totalStaplerBoxes).toBe(7);

    const cost = estimateBedMaterialCost({
      summary,
      rates: {
        kapad_rate: 450,
        leather_rate: 550,
        foam1_rate: 600,
        foam2_6x5_rate: 1900,
        foam2_3x6_rate: 1200,
        fevicol_rate: 350,
        stapler_rate: 120,
      },
    });
    expect(cost.items.length).toBeGreaterThanOrEqual(6);
    expect(cost.total).toBeGreaterThan(0);

    // Bed + Bedback default majuri: 2000/bed, 800/bedback
    const bedOnly = buildBedListEntry({
      id: 'b-only',
      workType: 'bed',
      bedParams: { lengthFt: 6, widthFt: 5, pattaHeightInches: 13, bedCount: 1 },
      bedbackParams: {},
    });
    const bbOnly = buildBedListEntry({
      id: 'bb-only',
      workType: 'bedback',
      bedParams: {},
      bedbackParams: { widthInches: 72, heightInches: 24, bedbackCount: 1 },
    });
    const combOnly = buildBedListEntry({
      id: 'c-only',
      workType: 'combine',
      bedParams: { lengthFt: 6, widthFt: 5, pattaHeightInches: 13, bedCount: 1 },
      bedbackParams: { widthInches: 72, heightInches: 24, bedbackCount: 1 },
    });
    expect(computeBedEntryLabour(bedOnly)).toBe(2000);
    expect(computeBedEntryLabour(bbOnly)).toBe(800);
    expect(computeBedEntryLabour(combOnly)).toBe(2800);
    expect(estimateBedMaterialCost({ summary: summarizeBedEntries([combOnly]) }).labourTotal).toBe(2800);
  });

  it('auto-suggests and auto-syncs bed-back parts from overall widthInches and heightInches', () => {
    const eqOpts = suggestBedbackParts({
      widthInches: 72,
      heightInches: 20,
      bedbackType: 'bhag',
      bhagMode: 'equal',
    });
    expect(eqOpts.some((o) => o.partWidth === '6' && o.partHeight === '20' && o.count === '12')).toBe(true);
    expect(eqOpts.some((o) => o.partWidth === '72' && o.partHeight === '5' && o.rows === 4)).toBe(true);
    expect(eqOpts.some((o) => o.partWidth === '12' && o.partHeight === '10' && o.rows === 2)).toBe(true);

    const varOpts = suggestBedbackParts({
      widthInches: 72,
      heightInches: 20,
      bedbackType: 'bhag',
      bhagMode: 'varied',
    });
    expect(varOpts.length).toBeGreaterThanOrEqual(3);
    expect(varOpts.some((o) => o.id === 'var-horiz-border')).toBe(true);

    // Resizing horizontal equal parts (72x4 x 5 -> 60x20) syncs partWidth to 60"
    const horizSync = computeSyncedEqualBhagOnDimChange({
      oldW: 72,
      oldH: 20,
      nextW: 60,
      nextH: 20,
      bhagPartWidth: '72',
      bhagPartHeight: '4',
      bhagCount: '5',
    });
    expect(horizSync.bhagPartWidth).toBe('60');

    const tankaOpts = suggestBedbackParts({
      widthInches: 60,
      heightInches: 24,
      bedbackType: 'tanka',
    });
    expect(tankaOpts.length).toBeGreaterThanOrEqual(2);
    expect(Number(tankaOpts[0].boxWidth) * 10).toBeCloseTo(60, 0);

    // Resizing 72x26 -> 60x30 keeps height synced to 30" and count synced to 10 parts of 6"
    const synced = computeSyncedEqualBhagOnDimChange({
      oldW: 72,
      oldH: 26,
      nextW: 60,
      nextH: 30,
      bhagPartWidth: '6',
      bhagPartHeight: '26',
      bhagCount: '12',
    });
    expect(synced.bhagPartHeight).toBe('30');
    expect(synced.bhagCount).toBe('10');

    // Simulates multi-digit keystroke entry: 72 -> 8 -> 80 without crushing part width or losing sync
    const step1 = computeSyncedEqualBhagOnDimChange({
      oldW: 72,
      oldH: 26,
      nextW: 8,
      nextH: 26,
      bhagPartWidth: '6',
      bhagPartHeight: '26',
      bhagCount: '12',
    });
    expect(step1.bhagPartWidth).toBeUndefined();
    expect(step1.bhagCount).toBe('1');

    const step2 = computeSyncedEqualBhagOnDimChange({
      oldW: 8,
      oldH: 26,
      nextW: 80,
      nextH: 26,
      bhagPartWidth: '6',
      bhagPartHeight: step1.bhagPartHeight || '26',
      bhagCount: step1.bhagCount,
    });
    expect(Number(step2.bhagCount)).toBeGreaterThanOrEqual(10);
    expect(
      Number(step2.bhagPartWidth || '6') * Number(step2.bhagCount)
    ).toBeCloseTo(80, 0);
  });
});
