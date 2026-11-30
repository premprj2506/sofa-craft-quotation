import { describe, expect, it } from 'vitest';
import {
  generatePresetSections,
  calculateAllMaterials,
} from '../src/utils/sofaMaterialCalculator.js';
import { buildKarigarSheetData } from '../src/utils/karigarSheet.js';
import { buildKarigarWhatsAppMessage } from '../src/utils/whatsappShare.js';

describe('karigarSheet & WhatsApp formatting', () => {
  it('builds complete cutting & material summaries in full_sofa mode', () => {
    const s16 = generatePresetSections(16, 'straight');
    const calc = calculateAllMaterials(s16.sections, s16.handleCount, {
      tekoMode: 'lining12mm',
      madarpatPano: '60',
    });

    const params = {
      purpose: 'full_sofa',
      sections: s16.sections,
      handleCount: s16.handleCount,
      totalSofaFeet: calc.totalSofaFeet,
      kapad: calc.kapad,
      coverKapad: calc.coverKapad,
      foam4: calc.foam4,
      foam2: calc.foam2,
      foam1: calc.foam1,
      stanzo: calc.stanzo,
      fevicol: calc.fevicol,
      madarpat: calc.madarpat,
      recron: calc.recron,
      stapler: calc.stapler,
    };

    const sheet = buildKarigarSheetData(params);
    expect(sheet.isCover).toBe(false);
    expect(sheet.cuttingGroups).toHaveLength(3);
    expect(sheet.foamSummary).toContain('શીટ');
    expect(sheet.foam2Summary).toContain('શીટ');
    expect(sheet.foam1Summary).toContain('સીટ');
    expect(sheet.stanzoSummary).toContain('મીટર');
    expect(sheet.fevicolSummary).toContain('4 લિટર');
    expect(sheet.madarpatSummary).toContain('મીટર');
    expect(sheet.recronSummary).toContain('મીટર');
    expect(sheet.staplerSummary).toContain('4 નંગ');

    const msg = buildKarigarWhatsAppMessage(params);
    expect(msg).toContain('▸ *ઘ) 4" સ્પંચ શીટ*');
    expect(msg).toContain('▸ *ઝ) ફેવિકોલ*');
    expect(msg).toContain('▸ *ટ) માદરપાટ*');
    expect(msg).toContain('▸ *ઠ) રેકરોન*');
    expect(msg).toContain('▸ *ડ) સ્ટેપલર પિન*');
  });

  it('omits foam, stanzo, fevicol, madarpat, recron & stapler in sofa_cover mode', () => {
    const s16 = generatePresetSections(16, 'straight');
    const calc = calculateAllMaterials(s16.sections, s16.handleCount, {
      coverSubType: 'simple',
    });

    const sheet = buildKarigarSheetData({
      purpose: 'sofa_cover',
      sections: s16.sections,
      handleCount: s16.handleCount,
      totalSofaFeet: calc.totalSofaFeet,
      kapad: calc.kapad,
      coverKapad: calc.coverKapad,
      foam4: calc.foam4,
      foam2: calc.foam2,
      foam1: calc.foam1,
      stanzo: calc.stanzo,
      fevicol: calc.fevicol,
      madarpat: calc.madarpat,
      recron: calc.recron,
      stapler: calc.stapler,
    });

    expect(sheet.isCover).toBe(true);
    expect(sheet.foamSummary).toBe('');
    expect(sheet.fevicolSummary).toBe('');
    expect(sheet.madarpatSummary).toBe('');
    expect(sheet.recronSummary).toBe('');
    expect(sheet.staplerSummary).toBe('');
  });
});
