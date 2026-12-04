import { generateId } from './id.js';
import { getLocalDateStr } from './formatters.js';

const SOFA_STORAGE_KEY = 'sofa_quotations_v3';
const CURTAIN_STORAGE_KEY = 'curtainQuotations';
const DRAFT_STORAGE_KEY = 'sofa_quote_draft_v1';
export const CURTAIN_DRAFT_KEY = 'curtain_calc_draft_v1';
export const MATERIAL_DRAFT_KEY = 'sofa_material_draft_v1';
export const BED_MATERIAL_DRAFT_KEY = 'bed_material_draft_v1';
const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strips prototype-pollution keys from untrusted JSON payloads.
 */
export function sanitizeParsedJson(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeParsedJson(item));
  }
  if (value && typeof value === 'object') {
    const clean = {};
    Object.keys(value).forEach((key) => {
      if (!FORBIDDEN_KEYS.has(key)) {
        clean[key] = sanitizeParsedJson(value[key]);
      }
    });
    return clean;
  }
  return value;
}

export function loadSofaQuotations() {
  try {
    const raw = localStorage.getItem(SOFA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
          .map((item) => sanitizeParsedJson(item))
      : [];
  } catch (e) {
    console.error('Failed to load sofa quotations:', e);
    return [];
  }
}

export function saveSofaQuotations(list) {
  try {
    localStorage.setItem(
      SOFA_STORAGE_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    );
    return true;
  } catch (e) {
    console.error('Failed to save sofa quotations:', e);
    return false;
  }
}

export function loadCurtainQuotations() {
  try {
    const raw = localStorage.getItem(CURTAIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
          .map((item) => sanitizeParsedJson(item))
      : [];
  } catch (e) {
    console.error('Failed to load curtain quotations:', e);
    return [];
  }
}

export function saveCurtainQuotations(list) {
  try {
    localStorage.setItem(
      CURTAIN_STORAGE_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    );
    return true;
  } catch (e) {
    console.error('Failed to save curtain quotations:', e);
    return false;
  }
}

export function loadStorageDraft(storageKey) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return sanitizeParsedJson(parsed);
  } catch {
    return null;
  }
}

export function saveStorageDraft(storageKey, draft) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(storageKey, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearStorageDraft(storageKey) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage removal errors
  }
}

export function loadQuoteDraft() {
  return loadStorageDraft(DRAFT_STORAGE_KEY);
}

export function saveQuoteDraft(draft) {
  return saveStorageDraft(DRAFT_STORAGE_KEY, draft);
}

export function clearQuoteDraft() {
  clearStorageDraft(DRAFT_STORAGE_KEY);
}

export function exportBackupData({ sofaQuotations, curtainQuotations, settings }) {
  const payload = {
    app: 'sofa-curtain-craft',
    version: 1,
    exportedAt: new Date().toISOString(),
    sofaQuotations: sofaQuotations || [],
    curtainQuotations: curtainQuotations || [],
    settings: settings || null,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = getLocalDateStr();
  a.href = url;
  a.download = `sofa-craft-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isPlainObj(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function normalizeImportedQuotes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((q) => isPlainObj(q))
    .map((q) => {
      const normalized = {
        ...q,
        id:
          q.id !== undefined &&
          q.id !== null &&
          String(q.id).trim() !== '' &&
          !FORBIDDEN_KEYS.has(String(q.id))
            ? q.id
            : generateId(),
      };
      if (normalized.breakdown !== undefined && !Array.isArray(normalized.breakdown)) {
        normalized.breakdown = [];
      }
      if (normalized.cartItems !== undefined && !Array.isArray(normalized.cartItems)) {
        normalized.cartItems = undefined;
      }
      if (normalized.windows !== undefined && !Array.isArray(normalized.windows)) {
        normalized.windows = undefined;
      }
      if (normalized.items !== undefined && !Array.isArray(normalized.items)) {
        normalized.items = [];
      }
      if (normalized.totals !== undefined && !isPlainObj(normalized.totals)) {
        normalized.totals = {};
      }
      if (normalized.customer !== undefined && !isPlainObj(normalized.customer)) {
        normalized.customer = {};
      }
      if (normalized.adjustments !== undefined && !isPlainObj(normalized.adjustments)) {
        normalized.adjustments = {};
      }
      return normalized;
    });
}

export function parseBackupFile(jsonText) {
  if (typeof jsonText !== 'string' || jsonText.length > MAX_BACKUP_BYTES) {
    throw new Error('Backup file is too large or invalid');
  }
  const rawParsed = JSON.parse(jsonText);
  if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
    throw new Error('Invalid backup format');
  }
  const parsed = sanitizeParsedJson(rawParsed);
  if (!Array.isArray(parsed.sofaQuotations) && !Array.isArray(parsed.curtainQuotations)) {
    throw new Error('No quotations found in backup file');
  }
  return {
    sofaQuotations: normalizeImportedQuotes(parsed.sofaQuotations),
    curtainQuotations: normalizeImportedQuotes(parsed.curtainQuotations),
    settings:
      parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? parsed.settings
        : null,
  };
}
