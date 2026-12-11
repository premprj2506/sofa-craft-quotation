import { generateId } from './id.js';
import { getLocalDateStr } from './formatters.js';
import { logError } from './logger.js';

const SOFA_STORAGE_KEY = 'sofa_quotations_v3';
const CURTAIN_STORAGE_KEY = 'curtainQuotations';
const DRAFT_STORAGE_KEY = 'sofa_quote_draft_v1';
export const CURTAIN_DRAFT_KEY = 'curtain_calc_draft_v1';
export const MATERIAL_DRAFT_KEY = 'sofa_material_draft_v1';
export const BED_MATERIAL_DRAFT_KEY = 'bed_material_draft_v1';
export const BACKUP_META_KEY = 'sofa_craft_backup_meta_v1';
export const LAST_UID_KEY = 'sofa_craft_last_uid_v1';
export const PROFILE_PING_KEY = 'sofa_craft_profile_ping_v1';
const BACKUP_REMINDER_DAYS = 15;
const BACKUP_REMINDER_QUOTE_DELTA = 10;
const BACKUP_SNOOZE_DAYS = 7;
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
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SOFA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
          .map((item) => sanitizeParsedJson(item))
      : [];
  } catch (e) {
    logError('Failed to load sofa quotations', e);
    return [];
  }
}

export function saveSofaQuotations(list) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(
      SOFA_STORAGE_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    );
    return true;
  } catch (e) {
    logError('Failed to save sofa quotations', e);
    return false;
  }
}

export function loadCurtainQuotations() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CURTAIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
          .map((item) => sanitizeParsedJson(item))
      : [];
  } catch (e) {
    logError('Failed to load curtain quotations', e);
    return [];
  }
}

export function saveCurtainQuotations(list) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(
      CURTAIN_STORAGE_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    );
    return true;
  } catch (e) {
    logError('Failed to save curtain quotations', e);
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

export function getLastSignedInUid() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(LAST_UID_KEY) || null;
  } catch {
    return null;
  }
}

export function setLastSignedInUid(uid) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (uid) {
      localStorage.setItem(LAST_UID_KEY, String(uid));
    } else {
      localStorage.removeItem(LAST_UID_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Clears all user-scoped quotes, drafts, and backup metadata from localStorage
 * to prevent cross-account leakage on shared browsers/devices.
 */
export function clearUserLocalSessionData() {
  [
    SOFA_STORAGE_KEY,
    CURTAIN_STORAGE_KEY,
    DRAFT_STORAGE_KEY,
    CURTAIN_DRAFT_KEY,
    MATERIAL_DRAFT_KEY,
    BED_MATERIAL_DRAFT_KEY,
    BACKUP_META_KEY,
    PROFILE_PING_KEY,
  ].forEach((key) => clearStorageDraft(key));
}

export function loadBackupMeta() {
  try {
    if (typeof localStorage === 'undefined') {
      return { lastBackupAt: null, countAtBackup: 0, snoozedUntil: null };
    }
    const raw = localStorage.getItem(BACKUP_META_KEY);
    if (!raw) return { lastBackupAt: null, countAtBackup: 0, snoozedUntil: null };
    const parsed = sanitizeParsedJson(JSON.parse(raw));
    return {
      lastBackupAt: parsed?.lastBackupAt || null,
      countAtBackup: Number(parsed?.countAtBackup || 0),
      snoozedUntil: parsed?.snoozedUntil || null,
    };
  } catch {
    return { lastBackupAt: null, countAtBackup: 0, snoozedUntil: null };
  }
}

export function recordBackupMeta({ totalCount = 0, now = Date.now() } = {}) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const meta = {
      lastBackupAt: new Date(now).toISOString(),
      countAtBackup: Math.max(0, Number(totalCount) || 0),
      snoozedUntil: null,
    };
    localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}

export function snoozeBackupReminder({ now = Date.now() } = {}) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const cur = loadBackupMeta();
    const snoozedUntil = new Date(
      now + BACKUP_SNOOZE_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();
    localStorage.setItem(
      BACKUP_META_KEY,
      JSON.stringify({ ...cur, snoozedUntil })
    );
    return true;
  } catch {
    return false;
  }
}

export function shouldSuggestBackup({ totalCount = 0, now = Date.now() } = {}) {
  if (totalCount < 5) {
    return { suggest: false, reason: null, daysSince: 0, newQuotesSince: 0 };
  }
  const meta = loadBackupMeta();
  if (meta.snoozedUntil) {
    const snoozeMs = Date.parse(meta.snoozedUntil);
    if (!Number.isNaN(snoozeMs) && now < snoozeMs) {
      return { suggest: false, reason: 'snoozed', daysSince: 0, newQuotesSince: 0 };
    }
  }
  if (!meta.lastBackupAt) {
    return { suggest: true, reason: 'never', daysSince: null, newQuotesSince: totalCount };
  }
  const lastMs = Date.parse(meta.lastBackupAt);
  const daysSince = Number.isNaN(lastMs)
    ? BACKUP_REMINDER_DAYS
    : Math.floor((now - lastMs) / (24 * 60 * 60 * 1000));
  const newQuotesSince = Math.max(0, totalCount - (meta.countAtBackup || 0));

  if (daysSince >= BACKUP_REMINDER_DAYS) {
    return { suggest: true, reason: 'days', daysSince, newQuotesSince };
  }
  if (newQuotesSince >= BACKUP_REMINDER_QUOTE_DELTA) {
    return { suggest: true, reason: 'count', daysSince, newQuotesSince };
  }
  return { suggest: false, reason: null, daysSince, newQuotesSince };
}

export function buildBackupPayload({ sofaQuotations, curtainQuotations, settings }) {
  const payload = {
    app: 'sofa-curtain-craft',
    version: 1,
    exportedAt: new Date().toISOString(),
    sofaQuotations: sofaQuotations || [],
    curtainQuotations: curtainQuotations || [],
    settings: settings || null,
  };
  const dateStr = getLocalDateStr();
  const fileName = `sofa-nirman-backup-${dateStr}.json`;
  const json = JSON.stringify(payload, null, 2);
  const totalCount =
    (Array.isArray(sofaQuotations) ? sofaQuotations.length : 0) +
    (Array.isArray(curtainQuotations) ? curtainQuotations.length : 0);
  return { fileName, json, totalCount };
}

export function exportBackupData({ sofaQuotations, curtainQuotations, settings }) {
  const { fileName, json, totalCount } = buildBackupPayload({
    sofaQuotations,
    curtainQuotations,
    settings,
  });
  const blob = new Blob([json], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  recordBackupMeta({ totalCount });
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
