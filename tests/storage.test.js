import { beforeEach, describe, expect, it } from 'vitest';
import {
  sanitizeParsedJson,
  parseBackupFile,
  loadQuoteDraft,
  saveQuoteDraft,
  clearQuoteDraft,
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
});
