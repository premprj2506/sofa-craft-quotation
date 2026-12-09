import { describe, expect, it } from 'vitest';
import {
  generatePresetSections,
  calculateAllMaterials,
} from '../src/utils/sofaMaterialCalculator.js';
import { buildKarigarSheetData } from '../src/utils/karigarSheet.js';
import { buildKarigarWhatsAppMessage } from '../src/utils/whatsappShare.js';

describe('karigarSheet & WhatsApp formatting', () => {
  it('builds simple, readable cutting & material rows in full_sofa mode', () => {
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

    const byId = Object.fromEntries(sheet.materialRows.map((r) => [r.id, r]));
    expect(byId.foam4.qty).toContain('શીટ');
    expect(byId.foam2.qty).toContain('શીટ');
    expect(byId.foam1.qty).toContain('સીટ');
    expect(byId.stanzo.qty).toContain('m');
    expect(byId.madarpat.qty).toContain('m');
    expect(byId.recron.qty).toContain('m');
    expect(byId.fevicol.qty).toBe('4 લિટર');
    expect(byId.stapler.qty).toBe('4 નંગ');

    const msg = buildKarigarWhatsAppMessage(params);
    expect(msg).toContain('*સોફાનું માપ : 16 ફૂટ · 4 હેન્ડલ*');
    expect(msg).toContain('જરૂરી મટિરિયલ:\n* કુલ કાપડ : ');
    expect(msg).toContain('* 4" સ્પંચ:');
    expect(msg).toContain('* ફેવિકોલ: 4 લિટર');
    expect(msg).toContain('* સ્ટેપલર પિન: 4 નંગ');
    expect(msg).not.toContain('ખાલી');
    expect(msg).not.toContain('અ)');
    expect(msg).not.toContain('*૧) કાપડ કટિંગ');
  });

  it('omits empty materials cleanly in sofa_cover mode', () => {
    const s16 = generatePresetSections(16, 'straight');
    const calc = calculateAllMaterials(s16.sections, s16.handleCount, {
      coverSubType: 'simple',
    });

    const params = {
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
    };

    const sheet = buildKarigarSheetData(params);
    expect(sheet.isCover).toBe(true);
    expect(sheet.materialRows).toEqual([]);

    const msg = buildKarigarWhatsAppMessage(params);
    expect(msg).toBe(
      [
        '*સોફાનું માપ : 16 ફૂટ · 4 હેન્ડલ*',
        'જરૂરી મટિરિયલ:',
        `* કુલ કવર કાપડ : ${calc.coverKapad.totalMeters.toFixed(2)} મીટર`,
      ].join('\n')
    );
  });
});
