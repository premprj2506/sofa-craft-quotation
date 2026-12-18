import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  startAfter,
  waitForPendingWrites,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebaseClient.js';
import { PROFILE_PING_KEY, sanitizeParsedJson } from '../utils/storage.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../utils/settings.js';
import { calcQuotationProfit } from '../utils/calculations.js';
import { num } from '../utils/formatters.js';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
export const PRIMARY_ADMIN_EMAIL = String(env.VITE_PRIMARY_ADMIN_EMAIL || '')
  .trim()
  .toLowerCase();
const VALID_STATUSES = new Set(['pending', 'confirmed', 'done']);
const BATCH_CHUNK_LIMIT = 400;
const PROFILE_PING_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const ADMIN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const PENDING_WRITES_FLUSH_TIMEOUT_MS = 12000;
export const ADMIN_FETCH_BATCH_SIZE = 25;

let adminUsersCache = { data: null, fetchedAt: 0 };
const adminQuotesCache = new Map();

const SOFA_ALLOWED_KEYS = [
  'id',
  'customerName',
  'customerPhone',
  'date',
  'deliveryDate',
  'fabricCode',
  'serviceType',
  'serviceLabel',
  'status',
  'advance',
  'commission',
  'gst',
  'discount',
  'totals',
  'breakdown',
  'formData',
  'cartItems',
  'karigarSnapshots',
  'updatedAt',
  'sofaType',
  'sofaCompany',
  'sofaCompanyName',
  'coverType',
  'bedType',
  'mattressCompany',
  'mattressCompanyName',
  'mattressThickness',
  'mattressWarranty',
  'mattressWarrantyLabel',
  'actualCost',
  'costNote',
];

const CURTAIN_ALLOWED_KEYS = [
  'id',
  'type',
  'typeName',
  'roomName',
  'customer',
  'status',
  'advance',
  'subtotal',
  'grandTotal',
  'items',
  'windows',
  'measurements',
  'dynamicValues',
  'adjustments',
  'commissionAmt',
  'gstAmt',
  'discount',
  'deliveryDate',
  'fabricCode',
  'actualCost',
  'costNote',
  'updatedAt',
];

const RATES_ALLOWED_KEYS = [
  'structureRate',
  'upholsteryRate',
  'coverKapadRate',
  'coverStanzoRate',
  'coverFevicolRate',
  'coverLabour',
  'sofaLabourPerFoot',
  'reupholstery',
  'bed',
  'mattress',
  'mattressCompanies',
  'sofaCompanies',
  'curtains',
];

const MATERIAL_DEFAULT_KEYS = [
  'madarpatPano',
  'seatDepthInches',
  'tekoHeightInches',
  'foam1TekoWidthInches',
  'madarpatHandleInches',
  'loungerCornerLenInches',
  'loungerCornerWidthInches',
  'coverHandleInches',
];

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function clampString(val, maxLen, fallback = '') {
  if (val === undefined || val === null) return fallback;
  return String(val).slice(0, maxLen);
}

function clampOptionalStringOrNull(val, maxLen) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  return String(val).slice(0, maxLen);
}

function clampNonNeg(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

/**
 * Checks whether an email matches the bootstrapped primary shop Admin.
 */
export function isPrimaryAdminEmail(email) {
  if (!PRIMARY_ADMIN_EMAIL) return false;
  return String(email || '').trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
}

/**
 * Resolves the effective RBAC role ('admin' | 'user' | null) for a user.
 */
export function resolveUserRole(user, roleDocData = null) {
  if (!user || !user.uid) return null;
  if (isPrimaryAdminEmail(user.email)) return 'admin';
  if (roleDocData?.role === 'admin') return 'admin';
  return 'user';
}

/**
 * Recursively strips undefined values and forbidden prototype keys so payloads
 * remain safe and Firestore-serializable.
 */
export function stripUndefinedDeep(value) {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach((key) => {
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        return;
      }
      const nextVal = value[key];
      if (nextVal !== undefined) {
        out[key] = stripUndefinedDeep(nextVal);
      }
    });
    return out;
  }
  return value;
}

function normalizeOptionalCostFields(out, clean) {
  if (clean.actualCost === null) {
    out.actualCost = null;
  } else if (clean.actualCost !== undefined && clean.actualCost !== '') {
    out.actualCost = clampNonNeg(clean.actualCost, 0);
  } else {
    delete out.actualCost;
  }

  if (out.costNote !== undefined) {
    const trimmed = typeof out.costNote === 'string' ? out.costNote.trim() : out.costNote;
    out.costNote = clampOptionalStringOrNull(trimmed, 300);
  }
}

/**
 * Normalizes a sofa/multi quotation document to satisfy firestore.rules strictly.
 */
export function prepareSofaQuotationForCloud(quote) {
  if (!isPlainObject(quote)) return null;
  const clean = stripUndefinedDeep(sanitizeParsedJson(quote));
  const id = clampString(clean.id, 100).trim();
  if (!id) return null;

  const out = {};
  SOFA_ALLOWED_KEYS.forEach((k) => {
    if (clean[k] !== undefined) out[k] = clean[k];
  });

  out.id = id;
  out.customerName = clampString(clean.customerName, 200, 'Unknown');
  if (out.customerPhone !== undefined) {
    out.customerPhone = clampOptionalStringOrNull(out.customerPhone, 50);
  }
  if (out.date !== undefined) {
    out.date = clampOptionalStringOrNull(out.date, 40);
  }
  out.serviceType = clampString(clean.serviceType, 50) || 'sofa';
  if (out.serviceLabel !== undefined) {
    out.serviceLabel = clampOptionalStringOrNull(out.serviceLabel, 200);
  }
  out.status = VALID_STATUSES.has(clean.status) ? clean.status : 'pending';
  out.advance = clampNonNeg(clean.advance, 0);
  out.commission = clampNonNeg(clean.commission, 0);
  out.gst = clampNonNeg(clean.gst, 0);
  out.discount = clampNonNeg(clean.discount, 0);
  out.totals = isPlainObject(clean.totals) ? clean.totals : {};
  out.breakdown = Array.isArray(clean.breakdown) ? clean.breakdown.slice(0, 100) : [];
  out.formData = isPlainObject(clean.formData) ? clean.formData : {};
  if (Array.isArray(clean.cartItems)) {
    out.cartItems = clean.cartItems.slice(0, 50);
  } else if (clean.cartItems === null) {
    out.cartItems = null;
  } else {
    delete out.cartItems;
  }
  if (Array.isArray(clean.karigarSnapshots)) {
    out.karigarSnapshots = clean.karigarSnapshots.slice(0, 50);
  } else if (clean.karigarSnapshots === null) {
    out.karigarSnapshots = null;
  } else {
    delete out.karigarSnapshots;
  }

  [
    ['deliveryDate', 40],
    ['fabricCode', 200],
    ['sofaType', 50],
    ['sofaCompany', 100],
    ['sofaCompanyName', 150],
    ['coverType', 50],
    ['bedType', 50],
    ['mattressCompany', 100],
    ['mattressCompanyName', 150],
    ['mattressThickness', 50],
    ['mattressWarranty', 100],
    ['mattressWarrantyLabel', 150],
  ].forEach(([field, maxLen]) => {
    if (out[field] !== undefined) {
      out[field] = clampOptionalStringOrNull(out[field], maxLen);
    }
  });

  normalizeOptionalCostFields(out, clean);
  out.updatedAt = Number(clean.updatedAt) > 0 ? Number(clean.updatedAt) : Date.now();
  return out;
}

/**
 * Normalizes a curtain quotation document to satisfy firestore.rules strictly.
 */
export function prepareCurtainQuotationForCloud(quote) {
  if (!isPlainObject(quote)) return null;
  const clean = stripUndefinedDeep(sanitizeParsedJson(quote));
  const id = clampString(clean.id, 100).trim();
  if (!id) return null;

  const out = {};
  CURTAIN_ALLOWED_KEYS.forEach((k) => {
    if (clean[k] !== undefined) out[k] = clean[k];
  });

  const rawCust = isPlainObject(clean.customer) ? clean.customer : {};
  out.id = id;
  out.type = clampString(clean.type, 50) || 'eyelet';
  if (out.typeName !== undefined) {
    out.typeName = clampOptionalStringOrNull(out.typeName, 200);
  }
  if (out.roomName !== undefined) {
    out.roomName = clampOptionalStringOrNull(out.roomName, 200);
  }
  out.customer = {
    name: clampString(rawCust.name, 200, ''),
    phone: clampString(rawCust.phone, 50, ''),
    date: clampString(rawCust.date, 40, ''),
  };
  out.status = VALID_STATUSES.has(clean.status) ? clean.status : 'pending';
  out.advance = clampNonNeg(clean.advance, 0);
  out.subtotal = clampNonNeg(clean.subtotal, 0);
  out.grandTotal = clampNonNeg(clean.grandTotal, 0);
  out.items = Array.isArray(clean.items) ? clean.items.slice(0, 100) : [];

  if (Array.isArray(clean.windows)) {
    out.windows = clean.windows.slice(0, 50);
  } else if (clean.windows === null) {
    out.windows = null;
  } else {
    delete out.windows;
  }

  ['measurements', 'dynamicValues', 'adjustments'].forEach((field) => {
    if (isPlainObject(clean[field])) {
      out[field] = clean[field];
    } else if (clean[field] === null) {
      out[field] = null;
    } else {
      delete out[field];
    }
  });

  ['commissionAmt', 'gstAmt', 'discount'].forEach((field) => {
    if (clean[field] !== undefined && clean[field] !== null) {
      out[field] = clampNonNeg(clean[field], 0);
    }
  });

  if (out.deliveryDate !== undefined) {
    out.deliveryDate = clampOptionalStringOrNull(out.deliveryDate, 40);
  }
  if (out.fabricCode !== undefined) {
    out.fabricCode = clampOptionalStringOrNull(out.fabricCode, 200);
  }

  normalizeOptionalCostFields(out, clean);
  out.updatedAt = Number(clean.updatedAt) > 0 ? Number(clean.updatedAt) : Date.now();
  return out;
}

/**
 * Strips the device-local AI config and restricts keys strictly to match firestore.rules.
 */
export function sanitizeSettingsForCloud(settings) {
  const normalized = normalizeSettings(settings);
  const clean = stripUndefinedDeep(normalized);

  const rates = {};
  RATES_ALLOWED_KEYS.forEach((k) => {
    if (clean.rates && clean.rates[k] !== undefined) {
      rates[k] = clean.rates[k];
    }
  });

  const materialDefaults = {};
  MATERIAL_DEFAULT_KEYS.forEach((k) => {
    if (clean.materialDefaults && clean.materialDefaults[k] !== undefined) {
      materialDefaults[k] =
        k === 'madarpatPano'
          ? clampString(clean.materialDefaults[k], 20, '60')
          : clampNonNeg(clean.materialDefaults[k], 0);
    }
  });

  const rawShopName = clampString(clean.shopName, 200).trim();
  const safeShopName =
    !rawShopName || rawShopName.toLowerCase() === 'sofa craft'
      ? 'Sofa Nirman'
      : rawShopName;

  return {
    shopName: safeShopName,
    shopTagline: clampString(clean.shopTagline, 300, ''),
    shopPhone: clampString(clean.shopPhone, 50, ''),
    shopAddress: clampString(clean.shopAddress, 500, ''),
    quoteNote: clampString(clean.quoteNote, 1000, ''),
    rates,
    materialDefaults,
    updatedAt: Date.now(),
  };
}

/**
 * Merges cloud settings with the current device's local AI settings (API key + model).
 */
export function mergeCloudSettingsWithLocal(cloudSettings, localSettings) {
  const localAi = localSettings?.ai || {};
  const base = normalizeSettings(cloudSettings || DEFAULT_SETTINGS);
  return normalizeSettings({
    ...base,
    ai: {
      geminiApiKey: String(localAi.geminiApiKey || '').trim(),
      model: localAi.model || DEFAULT_SETTINGS.ai.model,
    },
  });
}

/**
 * Sorts quotation documents newest-first by numeric ID.
 */
export function sortQuotationsDesc(list = []) {
  return [...list].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
}

function sofaCollection(uid) {
  return collection(db, 'users', uid, 'sofaQuotations');
}

function curtainCollection(uid) {
  return collection(db, 'users', uid, 'curtainQuotations');
}

function appSettingsDocRef() {
  return doc(db, 'appConfig', 'settings');
}

function legacySettingsDocRef(uid) {
  return doc(db, 'users', uid, 'config', 'settings');
}

export function clearAdminCaches() {
  adminUsersCache = { data: null, fetchedAt: 0 };
  adminQuotesCache.clear();
}

/**
 * Throttles /userProfiles/{uid} writes to once per 24h unless profile fields changed.
 */
export async function upsertUserProfile(user) {
  if (!db || !user?.uid) return false;
  const payload = {
    uid: clampString(user.uid, 128),
    email: clampString(user.email, 200, ''),
    displayName: clampString(user.displayName, 200, ''),
    photoURL: clampString(user.photoURL, 500, ''),
    lastLoginAt: Date.now(),
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(PROFILE_PING_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (
          cached?.uid === payload.uid &&
          cached?.email === payload.email &&
          cached?.displayName === payload.displayName &&
          cached?.photoURL === payload.photoURL &&
          Date.now() - Number(cached?.ts || 0) < PROFILE_PING_TTL_MS
        ) {
          return false;
        }
      }
    }
  } catch {
    // Ignore localStorage parse errors
  }

  await setDoc(doc(db, 'userProfiles', user.uid), payload, { merge: true });

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        PROFILE_PING_KEY,
        JSON.stringify({
          uid: payload.uid,
          email: payload.email,
          displayName: payload.displayName,
          photoURL: payload.photoURL,
          ts: Date.now(),
        })
      );
    }
  } catch {
    // Ignore localStorage write errors
  }
  return true;
}

export function subscribeUserRole(user, { onRoleChange, onError } = {}) {
  if (!db || !user?.uid) {
    onRoleChange?.(null);
    return () => {};
  }

  const roleRef = doc(db, 'roles', user.uid);
  return onSnapshot(
    roleRef,
    (snap) => {
      const data = snap.exists() ? sanitizeParsedJson(snap.data()) : null;
      const resolved = resolveUserRole(user, data);
      if (isPrimaryAdminEmail(user.email) && (!snap.exists() || data?.role !== 'admin')) {
        setDoc(roleRef, {
          role: 'admin',
          email: clampString(user.email, 200, ''),
          displayName: clampString(user.displayName, 200, ''),
          updatedAt: Date.now(),
          updatedBy: user.uid,
        }).catch(() => undefined);
      }
      onRoleChange?.(resolved);
    },
    (err) => {
      onRoleChange?.(resolveUserRole(user, null));
      onError?.(err);
    }
  );
}

/**
 * Fetches userProfiles + roles on demand with a 5-minute TTL cache to avoid
 * keeping continuous admin listeners open.
 */
export async function fetchAdminUsersAndRoles({ forceRefresh = false } = {}) {
  if (!db) return [];
  const now = Date.now();
  if (
    !forceRefresh &&
    Array.isArray(adminUsersCache.data) &&
    now - adminUsersCache.fetchedAt < ADMIN_CACHE_TTL_MS
  ) {
    return adminUsersCache.data;
  }

  const [profilesSnap, rolesSnap] = await Promise.all([
    getDocs(collection(db, 'userProfiles')),
    getDocs(collection(db, 'roles')),
  ]);

  const mergedMap = new Map();
  profilesSnap.docs.forEach((d) => {
    const p = sanitizeParsedJson({ ...d.data(), uid: d.id });
    if (p?.uid) mergedMap.set(p.uid, p);
  });

  const rolesMap = new Map();
  rolesSnap.docs.forEach((d) => {
    const r = sanitizeParsedJson(d.data());
    rolesMap.set(d.id, r);
    if (!mergedMap.has(d.id)) {
      mergedMap.set(d.id, {
        uid: d.id,
        email: r.email || '',
        displayName: r.displayName || '',
        photoURL: '',
        lastLoginAt: r.updatedAt || 0,
      });
    }
  });

  const list = Array.from(mergedMap.values())
    .map((p) => {
      const roleDoc = rolesMap.get(p.uid) || null;
      return {
        ...p,
        role: resolveUserRole(p, roleDoc),
        isPrimaryAdmin: isPrimaryAdminEmail(p.email),
      };
    })
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return Number(b.lastLoginAt || 0) - Number(a.lastLoginAt || 0);
    });

  adminUsersCache = { data: list, fetchedAt: now };
  return list;
}

export async function setUserRoleInCloud({
  targetUid,
  targetEmail = '',
  targetDisplayName = '',
  role,
  adminUid,
}) {
  if (!db || !targetUid || !adminUid) return false;
  if (isPrimaryAdminEmail(targetEmail) && role !== 'admin') {
    throw new Error('Primary admin role cannot be removed.');
  }
  const nextRole = role === 'admin' ? 'admin' : 'user';
  await setDoc(doc(db, 'roles', String(targetUid)), {
    role: nextRole,
    email: clampString(targetEmail, 200, ''),
    displayName: clampString(targetDisplayName, 200, ''),
    updatedAt: Date.now(),
    updatedBy: clampString(adminUid, 128, ''),
  });
  adminUsersCache = { data: null, fetchedAt: 0 };
  return true;
}

export function normalizeAdminQuotationRow(raw, kind, ownerUid = '', userMap = null) {
  const q = sanitizeParsedJson(raw || {});
  const creatorProfile = ownerUid && userMap ? userMap.get(ownerUid) : null;
  const isCurtain = kind === 'curtain';
  const amount = isCurtain ? num(q.grandTotal) : num(q.totals?.grand);
  const advance = Math.max(0, num(q.advance));
  const balance = Math.max(0, amount - advance);
  const status = VALID_STATUSES.has(q.status) ? q.status : 'pending';
  const customerName = isCurtain
    ? String(q.customer?.name || 'નામ વગર')
    : String(q.customerName || 'નામ વગર');
  const customerPhone = isCurtain
    ? String(q.customer?.phone || '')
    : String(q.customerPhone || '');
  const quoteDate = isCurtain
    ? String(q.customer?.date || '')
    : String(q.date || '');
  const serviceLabel = isCurtain
    ? String(q.typeName || 'પડદા')
    : String(q.serviceLabel || q.serviceType || 'Sofa');
  const sub = isCurtain ? (q.subtotal ?? amount) : (q.totals?.sub ?? amount);
  const disc = isCurtain ? (q.discount ?? 0) : (q.totals?.disc ?? q.discount ?? 0);
  const profitInfo = calcQuotationProfit({
    subtotal: sub,
    discount: disc,
    actualCost: q.actualCost,
  });

  return {
    ...q,
    _kind: isCurtain ? 'curtain' : 'sofa',
    _rowKey: `${isCurtain ? 'curtain' : 'sofa'}:${ownerUid}:${String(q.id || '')}`,
    _creatorUid: ownerUid || '',
    _creatorName:
      creatorProfile?.displayName ||
      creatorProfile?.email ||
      (ownerUid ? `User (${ownerUid.slice(0, 6)})` : '—'),
    _creatorEmail: creatorProfile?.email || '',
    _name: customerName,
    _phone: customerPhone,
    _date: quoteDate,
    _deliveryDate: String(q.deliveryDate || ''),
    _fabricCode: String(q.fabricCode || ''),
    _service: serviceLabel,
    _amount: amount,
    _advance: advance,
    _balance: balance,
    _status: status,
    _netRevenue: profitInfo.netRevenue,
    _actualCost: profitInfo.actualCost,
    _hasCost: profitInfo.hasCost,
    _profit: profitInfo.profit,
    _marginPct: profitInfo.marginPct,
    _costNote: String(q.costNote || '').trim(),
    _sortTs: Number(q.updatedAt || q.id || 0),
  };
}

async function runCollectionGroupBatch({
  groupName,
  statusFilter = 'all',
  cursorDoc = null,
  batchSize = ADMIN_FETCH_BATCH_SIZE,
  forceRefresh = false,
}) {
  const readSnap = (q) =>
    forceRefresh && typeof getDocsFromServer === 'function'
      ? getDocsFromServer(q)
      : getDocs(q);

  const baseRef = collectionGroup(db, groupName);
  const constraints = [];
  if (statusFilter && statusFilter !== 'all') {
    constraints.push(where('status', '==', statusFilter));
  }
  constraints.push(orderBy('updatedAt', 'desc'));
  if (cursorDoc) {
    constraints.push(startAfter(cursorDoc));
  }
  constraints.push(limit(batchSize));

  try {
    const snap = await readSnap(query(baseRef, ...constraints));
    if (!snap.empty || cursorDoc) {
      return snap;
    }
    // Fallback when initial ordered query returns 0 (e.g. legacy docs without updatedAt)
    const unorderedConstraints = [];
    if (statusFilter && statusFilter !== 'all') {
      unorderedConstraints.push(where('status', '==', statusFilter));
    }
    unorderedConstraints.push(limit(batchSize));
    return await readSnap(query(baseRef, ...unorderedConstraints));
  } catch (err) {
    // Graceful fallback if collection-group composite index is still building
    if (err?.code === 'failed-precondition') {
      const fallbackConstraints = [];
      if (statusFilter && statusFilter !== 'all') {
        fallbackConstraints.push(where('status', '==', statusFilter));
      }
      fallbackConstraints.push(limit(batchSize));
      return readSnap(query(baseRef, ...fallbackConstraints));
    }
    throw err;
  }
}

/**
 * Fetches paginated cross-user quotations for Admins with a 5-minute in-memory cache
 * to minimize Firestore reads.
 */
export async function fetchAdminAllQuotations({
  typeFilter = 'all',
  statusFilter = 'all',
  batchSize = ADMIN_FETCH_BATCH_SIZE,
  cursorSofa = null,
  cursorCurtain = null,
  appendTo = null,
  forceRefresh = false,
} = {}) {
  if (!db) {
    return {
      rows: [],
      cursorSofa: null,
      cursorCurtain: null,
      hasMoreSofa: false,
      hasMoreCurtain: false,
      fromCache: false,
    };
  }

  const cacheKey = `${typeFilter}:${statusFilter}`;
  const isInitialPage = !cursorSofa && !cursorCurtain && !appendTo;
  const now = Date.now();

  if (isInitialPage && !forceRefresh && adminQuotesCache.has(cacheKey)) {
    const cached = adminQuotesCache.get(cacheKey);
    if (now - cached.fetchedAt < ADMIN_CACHE_TTL_MS) {
      return { ...cached.payload, fromCache: true };
    }
  }

  const usersList = await fetchAdminUsersAndRoles({ forceRefresh });
  const userMap = new Map(usersList.map((u) => [u.uid, u]));

  const needSofa =
    (typeFilter === 'all' || typeFilter === 'sofa') &&
    (!appendTo || Boolean(cursorSofa));
  const needCurtain =
    (typeFilter === 'all' || typeFilter === 'curtain') &&
    (!appendTo || Boolean(cursorCurtain));

  const [sofaSnap, curtainSnap] = await Promise.all([
    needSofa
      ? runCollectionGroupBatch({
          groupName: 'sofaQuotations',
          statusFilter,
          cursorDoc: cursorSofa,
          batchSize,
          forceRefresh,
        })
      : Promise.resolve(null),
    needCurtain
      ? runCollectionGroupBatch({
          groupName: 'curtainQuotations',
          statusFilter,
          cursorDoc: cursorCurtain,
          batchSize,
          forceRefresh,
        })
      : Promise.resolve(null),
  ]);

  const freshRows = [];
  if (sofaSnap) {
    sofaSnap.docs.forEach((d) => {
      const ownerUid = d.ref.parent?.parent?.id || '';
      freshRows.push(
        normalizeAdminQuotationRow({ ...d.data(), id: d.id }, 'sofa', ownerUid, userMap)
      );
    });
  }
  if (curtainSnap) {
    curtainSnap.docs.forEach((d) => {
      const ownerUid = d.ref.parent?.parent?.id || '';
      freshRows.push(
        normalizeAdminQuotationRow({ ...d.data(), id: d.id }, 'curtain', ownerUid, userMap)
      );
    });
  }

  const mergedMap = new Map();
  (appendTo || []).forEach((r) => mergedMap.set(r._rowKey, r));
  freshRows.forEach((r) => mergedMap.set(r._rowKey, r));
  const rows = Array.from(mergedMap.values()).sort((a, b) => b._sortTs - a._sortTs);

  const nextCursorSofa =
    sofaSnap && sofaSnap.docs.length > 0
      ? sofaSnap.docs[sofaSnap.docs.length - 1]
      : cursorSofa;
  const nextCursorCurtain =
    curtainSnap && curtainSnap.docs.length > 0
      ? curtainSnap.docs[curtainSnap.docs.length - 1]
      : cursorCurtain;

  const hasMoreSofa = sofaSnap ? sofaSnap.docs.length >= batchSize : false;
  const hasMoreCurtain = curtainSnap ? curtainSnap.docs.length >= batchSize : false;

  const result = {
    rows,
    cursorSofa: nextCursorSofa,
    cursorCurtain: nextCursorCurtain,
    hasMoreSofa,
    hasMoreCurtain,
    fromCache: false,
  };

  adminQuotesCache.set(cacheKey, { payload: result, fetchedAt: now });
  return result;
}

/**
 * Merges cloud Admin quotation rows with the current Admin's own local/pending
 * quotations so unsynced drafts or newly created quotes are visible immediately.
 */
export function mergeAdminCloudAndLocalRows({
  cloudRows = [],
  localSofa = [],
  localCurtains = [],
  currentUser = null,
} = {}) {
  const mergedMap = new Map();
  (cloudRows || []).forEach((row) => {
    if (row?._rowKey) mergedMap.set(row._rowKey, row);
  });

  const uid = currentUser?.uid || '';
  if (!uid) {
    return Array.from(mergedMap.values()).sort((a, b) => b._sortTs - a._sortTs);
  }

  const userMap = new Map([
    [
      uid,
      {
        uid,
        displayName: currentUser.displayName || '',
        email: currentUser.email || '',
      },
    ],
  ]);

  const appendMissing = (items, kind) => {
    (items || []).forEach((q) => {
      if (!q || q.id == null) return;
      const key = `${kind}:${uid}:${String(q.id)}`;
      if (!mergedMap.has(key)) {
        const normalized = normalizeAdminQuotationRow(q, kind, uid, userMap);
        mergedMap.set(key, { ...normalized, _pendingSync: true });
      }
    });
  };

  appendMissing(localSofa, 'sofa');
  appendMissing(localCurtains, 'curtain');

  return Array.from(mergedMap.values()).sort((a, b) => b._sortTs - a._sortTs);
}

/**
 * Pure filter helper for Admin quotations table (search, type, status, creator UID).
 */
export function filterAdminQuotationRows(
  rows = [],
  { searchQuery = '', typeFilter = 'all', statusFilter = 'all', creatorUid = 'all' } = {}
) {
  const term = String(searchQuery || '').trim().toLowerCase();
  return (rows || []).filter((r) => {
    if (typeFilter !== 'all' && r._kind !== typeFilter) return false;
    if (statusFilter !== 'all' && r._status !== statusFilter) return false;
    if (creatorUid !== 'all' && r._creatorUid !== creatorUid) return false;
    if (!term) return true;
    return (
      String(r._name || '').toLowerCase().includes(term) ||
      String(r._phone || '').toLowerCase().includes(term) ||
      String(r._service || '').toLowerCase().includes(term) ||
      String(r._creatorName || '').toLowerCase().includes(term) ||
      String(r._creatorEmail || '').toLowerCase().includes(term) ||
      String(r.id || '').toLowerCase().includes(term)
    );
  });
}

/**
 * Pure pagination helper for Admin quotations table.
 */
export function paginateAdminQuotationRows(rows = [], page = 1, pageSize = 10) {
  const safeSize = Math.max(1, Number(pageSize) || 10);
  const totalItems = (rows || []).length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const start = (safePage - 1) * safeSize;
  return {
    items: (rows || []).slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
  };
}

export async function saveSofaQuoteToCloud(uid, quote) {
  if (!db || !uid) return false;
  const payload = prepareSofaQuotationForCloud(quote);
  if (!payload) return false;
  await setDoc(doc(sofaCollection(uid), payload.id), {
    ...payload,
    updatedAt: Date.now(),
  });
  adminQuotesCache.clear();
  return true;
}

export async function deleteSofaQuoteFromCloud(uid, quoteId) {
  if (!db || !uid || quoteId == null) return false;
  await deleteDoc(doc(sofaCollection(uid), String(quoteId)));
  adminQuotesCache.clear();
  return true;
}

export async function saveCurtainQuoteToCloud(uid, quote) {
  if (!db || !uid) return false;
  const payload = prepareCurtainQuotationForCloud(quote);
  if (!payload) return false;
  await setDoc(doc(curtainCollection(uid), payload.id), {
    ...payload,
    updatedAt: Date.now(),
  });
  adminQuotesCache.clear();
  return true;
}

export async function deleteCurtainQuoteFromCloud(uid, quoteId) {
  if (!db || !uid || quoteId == null) return false;
  await deleteDoc(doc(curtainCollection(uid), String(quoteId)));
  adminQuotesCache.clear();
  return true;
}

export async function saveSettingsToCloud(uid, settings, isAdmin = false) {
  if (!db || !uid || !isAdmin) return false;
  const payload = sanitizeSettingsForCloud(settings);
  await setDoc(appSettingsDocRef(), payload);
  return true;
}

export async function ensureAppSettingsSeeded(uid, localSettings = DEFAULT_SETTINGS) {
  if (!db || !uid) return false;
  const appSnap = await getDoc(appSettingsDocRef());
  if (appSnap.exists()) return false;

  let seedSettings = localSettings;
  try {
    const legacySnap = await getDoc(legacySettingsDocRef(uid));
    if (legacySnap.exists()) {
      seedSettings = sanitizeParsedJson(legacySnap.data());
    }
  } catch {
    // Fallback to localSettings
  }
  await setDoc(appSettingsDocRef(), sanitizeSettingsForCloud(seedSettings));
  return true;
}

async function commitBatchedWrites(ops) {
  if (!db || !Array.isArray(ops) || ops.length === 0) return 0;
  let written = 0;
  for (let i = 0; i < ops.length; i += BATCH_CHUNK_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_CHUNK_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach(({ ref, data }) => {
      batch.set(ref, data);
    });
    await batch.commit();
    written += chunk.length;
  }
  return written;
}

/**
 * Uploads only missing local quotes using IDs already received from onSnapshot
 * (avoids redundant startup getDocs reads).
 */
export async function uploadMissingLocalQuotes({
  uid,
  existingSofaIds = new Set(),
  existingCurtainIds = new Set(),
  localSofa = [],
  localCurtains = [],
}) {
  if (!db || !uid) return { uploadedSofa: 0, uploadedCurtains: 0 };
  const ops = [];
  let uploadedSofa = 0;
  let uploadedCurtains = 0;

  (localSofa || []).forEach((q) => {
    const payload = prepareSofaQuotationForCloud(q);
    if (payload && !existingSofaIds.has(payload.id)) {
      ops.push({ ref: doc(sofaCollection(uid), payload.id), data: payload });
      uploadedSofa += 1;
    }
  });

  (localCurtains || []).forEach((q) => {
    const payload = prepareCurtainQuotationForCloud(q);
    if (payload && !existingCurtainIds.has(payload.id)) {
      ops.push({ ref: doc(curtainCollection(uid), payload.id), data: payload });
      uploadedCurtains += 1;
    }
  });

  await commitBatchedWrites(ops);
  if (uploadedSofa + uploadedCurtains > 0) {
    adminQuotesCache.clear();
  }
  return { uploadedSofa, uploadedCurtains };
}

/**
 * Waits for queued local Firestore writes to flush to the server with a timeout guard.
 */
export async function waitForPendingCloudWrites(
  timeoutMs = PENDING_WRITES_FLUSH_TIMEOUT_MS,
  waitFn = waitForPendingWrites,
  targetDb = db
) {
  if (!targetDb || typeof waitFn !== 'function') {
    return { flushed: true, timedOut: false };
  }
  let timerId = null;
  let timedOut = false;
  try {
    const timeoutPromise = new Promise((resolve) => {
      timerId = setTimeout(() => {
        timedOut = true;
        resolve();
      }, timeoutMs);
    });
    await Promise.race([waitFn(targetDb), timeoutPromise]);
    return { flushed: !timedOut, timedOut };
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

async function fetchServerCollectionSnapshot(colRef) {
  if (typeof getDocsFromServer === 'function') {
    return getDocsFromServer(colRef);
  }
  return getDocs(colRef);
}

/**
 * Manual full sync used by "હમણાં સિંક કરો" button.
 * Flushes pending local Firestore writes, verifies server collection state,
 * and uploads any local quotations still missing on the server.
 */
export async function syncLocalDataToCloud({
  uid,
  isAdmin = false,
  localSofa = [],
  localCurtains = [],
  localSettings = DEFAULT_SETTINGS,
}) {
  if (!db || !uid) {
    return {
      uploadedSofa: 0,
      uploadedCurtains: 0,
      synced: false,
      hasPendingWrites: false,
      offline: false,
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      uploadedSofa: 0,
      uploadedCurtains: 0,
      synced: false,
      hasPendingWrites: true,
      offline: true,
    };
  }

  const firstFlush = await waitForPendingCloudWrites();

  const [sofaSnap, curtainSnap] = await Promise.all([
    fetchServerCollectionSnapshot(sofaCollection(uid)),
    fetchServerCollectionSnapshot(curtainCollection(uid)),
  ]);

  const existingSofaIds = new Set(sofaSnap.docs.map((d) => String(d.id)));
  const existingCurtainIds = new Set(curtainSnap.docs.map((d) => String(d.id)));

  const res = await uploadMissingLocalQuotes({
    uid,
    existingSofaIds,
    existingCurtainIds,
    localSofa,
    localCurtains,
  });

  let timedOut = firstFlush.timedOut;
  if (res.uploadedSofa + res.uploadedCurtains > 0) {
    const secondFlush = await waitForPendingCloudWrites();
    timedOut = timedOut || secondFlush.timedOut;
  }

  if (isAdmin) {
    await ensureAppSettingsSeeded(uid, localSettings);
  }

  return {
    ...res,
    synced: !timedOut,
    hasPendingWrites: timedOut,
    offline: false,
  };
}

/**
 * Batch-writes imported backup quotations (and shared settings if Admin) into Firestore.
 */
export async function pushBackupToCloud({
  uid,
  isAdmin = false,
  sofaQuotations = [],
  curtainQuotations = [],
  settings = null,
}) {
  if (!db || !uid) return 0;
  const ops = [];

  (sofaQuotations || []).forEach((q) => {
    const payload = prepareSofaQuotationForCloud(q);
    if (payload) {
      ops.push({ ref: doc(sofaCollection(uid), payload.id), data: payload });
    }
  });

  (curtainQuotations || []).forEach((q) => {
    const payload = prepareCurtainQuotationForCloud(q);
    if (payload) {
      ops.push({ ref: doc(curtainCollection(uid), payload.id), data: payload });
    }
  });

  if (isAdmin && settings && typeof settings === 'object') {
    ops.push({
      ref: appSettingsDocRef(),
      data: sanitizeSettingsForCloud(settings),
    });
  }

  const count = await commitBatchedWrites(ops);
  if (count > 0) adminQuotesCache.clear();
  return count;
}

/**
 * Subscribes to live Firestore updates for user quotes and shared shop settings.
 */
export function subscribeUserCloudData(
  uid,
  { onSofaChange, onCurtainsChange, onSettingsChange, onError }
) {
  if (!db || !uid) return () => {};

  const unsubSofa = onSnapshot(
    sofaCollection(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        sanitizeParsedJson({ ...d.data(), id: d.id })
      );
      onSofaChange?.(sortQuotationsDesc(list), {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (err) => onError?.(err)
  );

  const unsubCurtains = onSnapshot(
    curtainCollection(uid),
    { includeMetadataChanges: true },
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        sanitizeParsedJson({ ...d.data(), id: d.id })
      );
      onCurtainsChange?.(sortQuotationsDesc(list), {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (err) => onError?.(err)
  );

  const unsubSettings = onSnapshot(
    appSettingsDocRef(),
    (docSnap) => {
      if (docSnap.exists()) {
        onSettingsChange?.(sanitizeParsedJson(docSnap.data()));
      }
    },
    (err) => onError?.(err)
  );

  return () => {
    unsubSofa();
    unsubCurtains();
    unsubSettings();
  };
}
