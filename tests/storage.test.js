import { beforeEach, describe, expect, it } from 'vitest';
import {
  sanitizeParsedJson,
  parseBackupFile,
  loadQuoteDraft,
  saveQuoteDraft,
  clearQuoteDraft,
  loadStorageDraft,
  saveStorageDraft,
  clearStorageDraft,
  CURTAIN_DRAFT_KEY,
  MATERIAL_DRAFT_KEY,
  BED_MATERIAL_DRAFT_KEY,
  loadSofaQuotations,
  saveSofaQuotations,
  loadCurtainQuotations,
  saveCurtainQuotations,
  recordBackupMeta,
  snoozeBackupReminder,
  shouldSuggestBackup,
  buildBackupPayload,
} from '../src/utils/storage.js';
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  saveSettings,
  loadSettings,
  getSofaRateFromSettings,
} from '../src/utils/settings.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('storage & settings utilities', () => {
  beforeEach(() => {
    globalThis.localStorage = createMemoryStorage();
  });

  it('strips prototype-pollution keys recursively', () => {
    const malicious = JSON.parse(
      '{"ok":1,"__proto__":{"polluted":true},"nested":{"constructor":"bad","prototype":"x","safe":2}}'
    );
    const cleaned = sanitizeParsedJson(malicious);
    expect(cleaned.ok).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(cleaned, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(cleaned.nested, 'prototype')).toBe(false);
    expect(cleaned.nested.safe).toBe(2);
  });

  it('parses valid backup payloads and rejects malformed ones', () => {
    expect(() => parseBackupFile('[]')).toThrow();
    expect(() => parseBackupFile('{}')).toThrow();

    const parsed = parseBackupFile(
      JSON.stringify({
        sofaQuotations: [{ customerName: 'Amit' }],
        curtainQuotations: [],
        settings: { shopName: 'My Shop' },
      })
    );
    expect(parsed.sofaQuotations).toHaveLength(1);
    expect(parsed.sofaQuotations[0].id).toBeTruthy();
    expect(parsed.settings.shopName).toBe('My Shop');
  });

  it('persists and clears quote drafts safely', () => {
    expect(loadQuoteDraft()).toBeNull();
    expect(saveQuoteDraft({ selectedService: 'bed', customerName: 'Kiran' })).toBe(true);
    expect(loadQuoteDraft()?.customerName).toBe('Kiran');
    clearQuoteDraft();
    expect(loadQuoteDraft()).toBeNull();
  });

  it('normalizes and persists materialDefaults cleanly', () => {
    const normalized = normalizeSettings({
      materialDefaults: { madarpatPano: '90', seatDepthInches: 26 },
    });
    expect(normalized.materialDefaults.madarpatPano).toBe('90');
    expect(normalized.materialDefaults.seatDepthInches).toBe(26);
    expect(normalized.materialDefaults.tekoHeightInches).toBe(
      DEFAULT_SETTINGS.materialDefaults.tekoHeightInches
    );
    expect(saveSettings(normalized)).toBe(true);
    expect(loadSettings().materialDefaults.madarpatPano).toBe('90');
  });

  it('provides Kurlon and Sleepwell sofa rates and migrates legacy rates', () => {
    expect(getSofaRateFromSettings('structure', DEFAULT_SETTINGS, 'kurlon')).toBe(1950);
    expect(getSofaRateFromSettings('upholstery', DEFAULT_SETTINGS, 'kurlon')).toBe(1250);
    expect(getSofaRateFromSettings('structure', DEFAULT_SETTINGS, 'sleepwell')).toBe(2150);
    expect(getSofaRateFromSettings('upholstery', DEFAULT_SETTINGS, 'sleepwell')).toBe(1450);

    const migrated = normalizeSettings({
      rates: { structureRate: 2050, upholsteryRate: 1350 },
    });
    expect(getSofaRateFromSettings('structure', migrated, 'kurlon')).toBe(2050);
    expect(getSofaRateFromSettings('upholstery', migrated, 'kurlon')).toBe(1350);
    expect(getSofaRateFromSettings('structure', migrated, 'sleepwell')).toBe(2150);
    expect(getSofaRateFromSettings('upholstery', migrated, 'sleepwell')).toBe(1450);
  });

  it('sanitizes quotations loaded from storage and normalizes malformed backup nested fields', () => {
    const rawMalicious = '[{"id":"1","customerName":"A","__proto__":{"polluted":true}}]';
    localStorage.setItem('sofa_quotations_v3', rawMalicious);
    localStorage.setItem('curtainQuotations', rawMalicious);

    const sofaLoaded = loadSofaQuotations();
    const curtainLoaded = loadCurtainQuotations();
    expect(Object.prototype.hasOwnProperty.call(sofaLoaded[0], '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(curtainLoaded[0], '__proto__')).toBe(false);

    const parsed = parseBackupFile(
      JSON.stringify({
        sofaQuotations: [
          {
            id: '__proto__',
            breakdown: 'not-an-array',
            totals: 'bad-totals',
            cartItems: 123,
          },
        ],
        curtainQuotations: [
          {
            id: '50',
            windows: 'bad-windows',
            items: null,
            customer: 'bad-customer',
          },
        ],
      })
    );

    expect(parsed.sofaQuotations[0].id).not.toBe('__proto__');
    expect(parsed.sofaQuotations[0].breakdown).toEqual([]);
    expect(parsed.sofaQuotations[0].totals).toEqual({});
    expect(parsed.sofaQuotations[0].cartItems).toBeUndefined();
    expect(parsed.curtainQuotations[0].windows).toBeUndefined();
    expect(parsed.curtainQuotations[0].items).toEqual([]);
    expect(parsed.curtainQuotations[0].customer).toEqual({});
    expect(saveSofaQuotations(parsed.sofaQuotations)).toBe(true);
    expect(saveCurtainQuotations(parsed.curtainQuotations)).toBe(true);
  });

  it('persists, sanitizes, and clears calculator drafts generically', () => {
    expect(
      saveStorageDraft(CURTAIN_DRAFT_KEY, {
        addedWindows: [{ id: 'w1', roomName: 'હોલ' }],
      })
    ).toBe(true);
    expect(saveStorageDraft(MATERIAL_DRAFT_KEY, { totalFeet: 20 })).toBe(true);
    expect(saveStorageDraft(BED_MATERIAL_DRAFT_KEY, { roomName: 'માસ્ટર' })).toBe(true);

    expect(loadStorageDraft(CURTAIN_DRAFT_KEY).addedWindows).toHaveLength(1);
    expect(loadStorageDraft(MATERIAL_DRAFT_KEY).totalFeet).toBe(20);
    expect(loadStorageDraft(BED_MATERIAL_DRAFT_KEY).roomName).toBe('માસ્ટર');

    clearStorageDraft(CURTAIN_DRAFT_KEY);
    clearStorageDraft(MATERIAL_DRAFT_KEY);
    clearStorageDraft(BED_MATERIAL_DRAFT_KEY);

    expect(loadStorageDraft(CURTAIN_DRAFT_KEY)).toBeNull();
    expect(loadStorageDraft(MATERIAL_DRAFT_KEY)).toBeNull();
    expect(loadStorageDraft(BED_MATERIAL_DRAFT_KEY)).toBeNull();
  });

  it('tracks backup metadata, triggers timely backup nudges, and supports snooze', () => {
    const t0 = Date.UTC(2026, 11, 1);
    expect(shouldSuggestBackup({ totalCount: 3, now: t0 }).suggest).toBe(false);
    expect(shouldSuggestBackup({ totalCount: 5, now: t0 })).toMatchObject({
      suggest: true,
      reason: 'never',
    });

    recordBackupMeta({ totalCount: 6, now: t0 });
    expect(shouldSuggestBackup({ totalCount: 8, now: t0 + 2 * 86400000 }).suggest).toBe(false);

    // 10+ new quotes since backup -> nudge
    expect(shouldSuggestBackup({ totalCount: 16, now: t0 + 2 * 86400000 })).toMatchObject({
      suggest: true,
      reason: 'count',
    });

    // Snooze suppresses reminder for 7 days
    snoozeBackupReminder({ now: t0 + 2 * 86400000 });
    expect(shouldSuggestBackup({ totalCount: 16, now: t0 + 5 * 86400000 }).suggest).toBe(false);
    expect(shouldSuggestBackup({ totalCount: 16, now: t0 + 18 * 86400000 }).suggest).toBe(true);

    const payload = buildBackupPayload({ sofaQuotations: [{ id: '1' }], curtainQuotations: [] });
    expect(payload.totalCount).toBe(1);
    expect(payload.fileName).toMatch(/^sofa-nirman-backup-.*\.json$/);
  });
});
