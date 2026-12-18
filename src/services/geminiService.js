import { auth } from './firebaseClient.js';
import { CURTAIN_CONFIG } from '../constants/curtainConfig.js';
import { generatePresetSections } from '../utils/sofaMaterialCalculator.js';
import { suggestBedbackParts } from '../utils/bedMaterialCalculator.js';
import { DEFAULT_MATERIAL_DEFAULTS } from '../utils/settings.js';
import { getLocalDateStr, num } from '../utils/formatters.js';
import { generateId } from '../utils/id.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (ઝડપી અને શ્રેષ્ઠ)' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (અદ્યતન)' },
];

const DEPRECATED_MODELS = new Map([
  ['gemini-2.5-flash', 'gemini-3.5-flash-lite'],
  ['gemini-2.5-pro', 'gemini-3.6-flash'],
  ['gemini-2.0-flash', 'gemini-3.5-flash-lite'],
]);

export function resolveActiveGeminiModel(model) {
  const clean = String(model || DEFAULT_GEMINI_MODEL).trim();
  if (!clean) return DEFAULT_GEMINI_MODEL;
  return DEPRECATED_MODELS.get(clean) || clean;
}

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
const GEMINI_ENDPOINT_BASE = String(
  env.VITE_GEMINI_API_BASE_URL ||
    'https://generativelanguage.googleapis.com/v1beta/models'
)
  .trim()
  .replace(/\/+$/, '');
const GEMINI_PROXY_URL = String(
  env.VITE_GEMINI_PROXY_URL || '/.netlify/functions/gemini'
).trim();

export const AI_QUOTA_STORAGE_KEY = 'sofa_ai_quota_state_v1';
export const AI_QUOTA_EVENT = 'sofa-ai-quota-changed';
export const DEFAULT_AI_DAILY_LIMIT = (() => {
  const raw = Number(env.VITE_AI_DAILY_LIMIT);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 20;
})();

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readQuotaStore() {
  const storage = getSafeStorage();
  const today = getLocalDateStr();
  const fallback = { date: today, used: 0, exhaustedDate: '', expired: false, reason: '' };
  if (!storage || typeof storage.getItem !== 'function') return fallback;
  try {
    const raw = storage.getItem(AI_QUOTA_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const expired = Boolean(parsed.expired);
    if (parsed.date !== today) {
      return {
        date: today,
        used: 0,
        exhaustedDate: expired ? String(parsed.exhaustedDate || today) : '',
        expired,
        reason: expired ? String(parsed.reason || '') : '',
      };
    }
    return {
      date: today,
      used: Math.max(0, Number(parsed.used) || 0),
      exhaustedDate: String(parsed.exhaustedDate || ''),
      expired,
      reason: String(parsed.reason || ''),
    };
  } catch {
    return fallback;
  }
}

function notifyQuotaChanged() {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(AI_QUOTA_EVENT));
    }
  } catch {
    // Ignore in non-DOM test environments
  }
}

function writeQuotaStore(next) {
  const storage = getSafeStorage();
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(AI_QUOTA_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  notifyQuotaChanged();
}

export function getAiQuotaStatus({ apiKey = '' } = {}) {
  const store = readQuotaStore();
  const today = getLocalDateStr();
  const limit = DEFAULT_AI_DAILY_LIMIT;
  const used = Math.max(0, store.used);
  const expired = Boolean(store.expired);
  const exhausted = Boolean(expired || store.exhaustedDate === today || used >= limit);
  const remaining = Math.max(0, limit - used);
  const mode = String(apiKey || '').trim() ? 'personal' : 'server';
  const defaultExhaustedMsg = expired
    ? 'AI ફ્રી-ટાયર કીની સમયમર્યાદા સમાપ્ત થઈ ગઈ છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા બંધ કરવામાં આવી છે.'
    : `આજની ફ્રી AI ટેસ્ટ લિમિટ (${limit}/${limit}) પૂરી થઈ ગઈ છે. કોઈ પેઇડ ચાર્જ ન લાગે તે માટે AI સુવિધા આપમેળે બંધ કરવામાં આવી છે.`;

  return {
    date: today,
    used,
    limit,
    remaining,
    exhausted,
    expired,
    mode,
    reason: exhausted ? store.reason || defaultExhaustedMsg : '',
  };
}

export function markAiQuotaExhausted({ reason = '', expired = false } = {}) {
  const store = readQuotaStore();
  const today = getLocalDateStr();
  const cleanReason =
    String(reason || '').trim() ||
    (expired
      ? 'Gemini ફ્રી-ટાયર કીની સમયમર્યાદા પૂરી થઈ ગઈ છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા બંધ કરવામાં આવી છે.'
      : 'Gemini API નો ફ્રી-ટાયર ક્વોટા પૂર્ણ થઈ ગયો છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા આપમેળે બંધ કરવામાં આવી છે.');

  writeQuotaStore({
    ...store,
    date: today,
    exhaustedDate: today,
    expired: Boolean(expired || store.expired),
    reason: cleanReason,
  });
}

export function recordAiUsage() {
  const store = readQuotaStore();
  const today = getLocalDateStr();
  const nextUsed = store.used + 1;
  const reachedCap = nextUsed >= DEFAULT_AI_DAILY_LIMIT;
  writeQuotaStore({
    ...store,
    date: today,
    used: nextUsed,
    exhaustedDate: reachedCap ? today : store.exhaustedDate,
    reason:
      reachedCap && !store.reason
        ? `આજની ફ્રી AI ટેસ્ટ લિમિટ (${DEFAULT_AI_DAILY_LIMIT}/${DEFAULT_AI_DAILY_LIMIT}) પૂરી થઈ ગઈ છે. કોઈ પેઇડ ચાર્જ ન લાગે તે માટે AI સુવિધા આપમેળે બંધ કરવામાં આવી છે.`
        : store.reason,
  });
  return nextUsed;
}

export function resetAiQuotaState() {
  const today = getLocalDateStr();
  writeQuotaStore({
    date: today,
    used: 0,
    exhaustedDate: '',
    expired: false,
    reason: '',
  });
}

function createAiQuotaError(message, expired = false) {
  const err = new Error(message);
  err.code = 'AI_QUOTA_EXHAUSTED';
  err.isQuotaError = true;
  err.expired = expired;
  return err;
}

function detectQuotaOrExpiredResponse(status, payload) {
  const errCode = String(payload?.error?.code || '').trim();
  const apiMsg = String(payload?.error?.message || '').trim();
  const lower = apiMsg.toLowerCase();
  const expiredFlag =
    Boolean(payload?.error?.expired) ||
    lower.includes('expired') ||
    lower.includes('api_key_invalid') ||
    lower.includes('billing') ||
    lower.includes('trial');
  const quotaFlag =
    errCode === 'AI_QUOTA_EXHAUSTED' ||
    status === 429 ||
    status === 402 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('free tier') ||
    lower.includes('limit exceeded') ||
    lower.includes('credit') ||
    lower.includes('exhausted');

  if (quotaFlag) return { isQuota: true, expired: expiredFlag, apiMsg };
  if ((status === 400 || status === 403) && expiredFlag) {
    return { isQuota: true, expired: true, apiMsg };
  }
  return { isQuota: false, expired: false, apiMsg };
}

const VALID_SHAPES = new Set([
  'single_straight',
  'straight',
  'l_shape',
  'l_lounger',
  'c_shape',
  'custom',
]);
const VALID_TEKO_MODES = new Set(['normal', 'bhag', 'lining12mm']);
const VALID_CURTAIN_TYPES = new Set(['eyelet', 'arabian', 'flatPleat']);

function clampPositive(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : fallback;
}

function sanitizeHexColor(hex, fallback = '#475569') {
  const s = String(hex || '').trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : fallback;
}

/**
 * Downscales large images cleanly before base64 encoding; audio/PDF/other blobs encode as-is.
 */
export async function fileToInlineData(file) {
  if (!file) throw new Error('ફાઈલ મળી નથી.');
  const mimeType = file.type || 'application/octet-stream';

  if (
    mimeType.startsWith('image/') &&
    typeof document !== 'undefined' &&
    typeof createImageBitmap === 'function'
  ) {
    try {
      const bitmap = await createImageBitmap(file);
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close?.();
      const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      const base64 = dataUrl.split(',')[1] || '';
      return { mimeType: 'image/jpeg', data: base64, previewUrl: dataUrl };
    } catch {
      // Fallback to FileReader below
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({
        mimeType: mimeType || 'audio/webm',
        data: base64,
        previewUrl: mimeType.startsWith('image/') ? result : '',
      });
    };
    reader.onerror = () => reject(new Error('ફાઈલ વાંચવામાં ભૂલ આવી.'));
    reader.readAsDataURL(file);
  });
}

function parseJsonFromGeminiResponse(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

const AI_FETCH_TIMEOUT_MS = 25000;

async function fetchAiWithTimeout(url, init) {
  if (typeof AbortController === 'undefined') {
    return fetch(url, init);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function callGeminiJson({
  apiKey,
  model = DEFAULT_GEMINI_MODEL,
  promptText,
  imageData = null,
  audioData = null,
}) {
  const key = String(apiKey || '').trim();
  const quotaBefore = getAiQuotaStatus({ apiKey: key });
  if (quotaBefore.exhausted) {
    throw createAiQuotaError(quotaBefore.reason, quotaBefore.expired);
  }

  const parts = [{ text: promptText }];
  if (imageData?.data) {
    parts.push({
      inlineData: {
        mimeType: imageData.mimeType || 'image/jpeg',
        data: imageData.data,
      },
    });
  }
  if (audioData?.data) {
    parts.push({
      inlineData: {
        mimeType: audioData.mimeType || 'audio/webm',
        data: audioData.data,
      },
    });
  }

  const targetModel = resolveActiveGeminiModel(model);
  const canUseProxy =
    typeof window !== 'undefined' || Boolean(env.VITE_GEMINI_PROXY_URL);

  let res;
  if (key) {
    const url = `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(targetModel)}:generateContent`;
    recordAiUsage();
    try {
      res = await fetchAiWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      });
    } catch {
      throw new Error('ઇન્ટરનેટ કનેક્શન નથી અથવા Gemini સર્વર સુધી પહોંચી શકાયું નહીં.');
    }
  } else if (canUseProxy && GEMINI_PROXY_URL) {
    let idToken = '';
    try {
      if (auth?.currentUser?.getIdToken) {
        idToken = await auth.currentUser.getIdToken();
      }
    } catch {
      idToken = '';
    }
    recordAiUsage();
    try {
      res = await fetchAiWithTimeout(GEMINI_PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          model: targetModel,
          parts,
        }),
      });
    } catch {
      throw new Error('ઇન્ટરનેટ કનેક્શન નથી અથવા Gemini Proxy સુધી પહોંચી શકાયું નહીં.');
    }
    if (res.status === 404 || res.status === 405 || res.status === 503) {
      throw new Error('કૃપા કરીને સેટિંગ્સમાં Gemini API Key દાખલ કરો.');
    }
  } else {
    throw new Error('કૃપા કરીને સેટિંગ્સમાં Gemini API Key દાખલ કરો.');
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const { isQuota, expired, apiMsg } = detectQuotaOrExpiredResponse(res.status, payload);
    if (isQuota) {
      const exhaustedMsg = expired
        ? 'Gemini ફ્રી-ટાયર Key ની સમયમર્યાદા સમાપ્ત થઈ ગઈ છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા આપમેળે બંધ કરવામાં આવી છે.'
        : 'Gemini API નો ફ્રી-ટાયર ક્વોટા પૂર્ણ થઈ ગયો છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા આપમેળે બંધ કરવામાં આવી છે.';
      markAiQuotaExhausted({ reason: exhaustedMsg, expired });
      throw createAiQuotaError(exhaustedMsg, expired);
    }
    const cleanErr = apiMsg || `HTTP ${res.status}`;
    if (res.status === 400 || res.status === 403 || cleanErr.toLowerCase().includes('api key')) {
      throw new Error(`Gemini API Key માન્ય નથી અથવા પ્રતિબંધિત છે (${cleanErr}).`);
    }
    throw new Error(`AI વિશ્લેષણ નિષ્ફળ ગયું: ${cleanErr}`);
  }

  const textPart = payload?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('\n');
  if (!textPart) {
    throw new Error('AI તરફથી કોઈ જવાબ મળ્યો નથી. કૃપા કરી ફરી પ્રયાસ કરો.');
  }

  try {
    return parseJsonFromGeminiResponse(textPart);
  } catch {
    throw new Error('AI નો જવાબ યોગ્ય ફોર્મેટમાં નથી. વધુ સ્પષ્ટ ફોટો કે નોટ નાખો.');
  }
}

export async function testGeminiConnection(apiKey, model = DEFAULT_GEMINI_MODEL) {
  const result = await callGeminiJson({
    apiKey,
    model,
    promptText: 'Return JSON strictly: {"ok": true, "message": "કનેક્શન સફળ"}',
  });
  return Boolean(result?.ok);
}

/**
 * Offline rule-based quick parser for Gujarati/Hinglish/English diary notes or voice transcripts.
 * Works with zero API key when text is provided.
 */
export function parseQuickProjectTextOffline(rawText = '') {
  const text = String(rawText || '').trim();
  const out = {
    customerName: '',
    customerPhone: '',
    notes: '',
    sofa: null,
    bedMaterial: null,
    curtains: [],
  };
  if (!text) return out;

  // Phone: 10-digit Indian mobile
  const phoneMatch = text.match(/(?:\+91[\s-]?)?([6-9]\d{9})\b/);
  if (phoneMatch) {
    out.customerPhone = phoneMatch[1];
  }

  // Customer name: look for first segment with ભાઈ/બેન or leading name token before comma/number
  const gujNameMatch = text.match(/^([^\n,0-9]+?(?:ભાઈ|બેન|પટેલ|શાહ|મહેતા|શર્મા|જી)?)(?:,|\s+[6-9]\d{9}|\s+ફોન|$)/i);
  if (gujNameMatch && gujNameMatch[1]) {
    const candidate = gujNameMatch[1]
      .replace(/^(?:ગ્રાહક|નામ|mr\.?|mrs\.?)\s*[:-]?\s*/i, '')
      .trim();
    if (
      candidate.length >= 2 &&
      candidate.length <= 36 &&
      !/સોફા|બેડ|પડદ|બારી|હેન્ડલ|ટેકો/i.test(candidate)
    ) {
      out.customerName = candidate;
    }
  }

  const lower = text.toLowerCase();

  // Sofa parsing
  if (/સોફ|sofa|l-આકાર|l\s*shape|l-શેપ|લોન્જર|lounger|c-આકાર|c\s*shape/i.test(text)) {
    const handleMatch = text.match(/(\d+)\s*(?:હેન્ડલ|handle|h\b)/i);
    const handleCount = handleMatch ? Number(handleMatch[1]) : 2;
    const isCover = /કવર|cover/i.test(text);
    let tekoMode = 'normal';
    if (/લાઇનિંગ|લાઈનિંગ|lining|12mm/i.test(text)) tekoMode = 'lining12mm';
    else if (/ભાગ|bhag|સ્ટેન્ઝો|stanzo/i.test(text)) tekoMode = 'bhag';

    let shape = 'straight';
    if (/c[\s-]*(?:આકાર|શેપ|shape)/i.test(text)) shape = 'c_shape';
    else if (/લોન્જર|lounger/i.test(text)) shape = 'l_lounger';
    else if (/l[\s-]*(?:આકાર|શેપ|shape)|(?:\d+\s*\+\s*\d+\s*l)/i.test(text)) shape = 'l_shape';

    const plusPair = text.match(/(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)/);
    const feetSingle = text.match(/(?:સોફ[ોા]|sofa)[^0-9]{0,16}(\d+(?:\.\d+)?)\s*(?:ફૂટ|ft|')?/i);

    let sections;
    if (plusPair) {
      const a = clampPositive(plusPair[1], 8);
      const b = clampPositive(plusPair[2], 6);
      if (shape === 'l_shape') {
        sections = [
          { type: 'l_corner', label: 'L-ભાગ', mainFt: a, cornerFt: b },
          { type: 'straight', label: 'સીધો ભાગ', seatFt: b },
        ];
      } else if (shape === 'l_lounger') {
        sections = [
          { type: 'l_corner', label: 'L-ભાગ', mainFt: a, cornerFt: 3 },
          { type: 'lounger', label: 'લોન્જર', seatFt: b, cornerLenInches: 18, cornerWidthInches: 30 },
        ];
      } else {
        sections = [
          { type: 'straight', label: 'સોફો ૧', seatFt: a },
          { type: 'straight', label: 'સોફો ૨', seatFt: b },
        ];
      }
    } else {
      const totalFt = clampPositive(feetSingle?.[1], 14);
      if (totalFt <= 9 && !/c_shape|l_shape|l_lounger/.test(shape)) {
        shape = 'single_straight';
      }
      sections = generatePresetSections(totalFt, shape, handleCount).sections;
    }

    out.sofa = {
      found: true,
      purpose: isCover ? 'sofa_cover' : 'full_sofa',
      shape,
      tekoMode,
      sections,
      handleCount,
      dimUnit: 'ft',
    };
  }

  // Bed + Bed-Back parsing
  const hasBed = /બેડ|bed|માસ્ટર\s*બેડ/i.test(lower);
  const hasBedback = /બેડ[-\s]?બેક|હેડબોર્ડ|ટેકો|bedback|headboard/i.test(lower);
  if (hasBed || hasBedback) {
    const bedDims = text.match(/(?:માસ્ટર\s+|ગેસ્ટ\s+)?(?:બેડ|bed)\s*[:-]?\s*(\d+(?:\.\d+)?)\s*[×x*]\s*(\d+(?:\.\d+)?)/i);
    const bbDims = text.match(/(?:ટેકો|બેડ[-\s]?બેક|હેડબોર્ડ|bedback|headboard)\s*[:-]?\s*(\d+(?:\.\d+)?)\s*[×x*]\s*(\d+(?:\.\d+)?)/i);
    const workType = hasBed && hasBedback ? 'combine' : hasBedback ? 'bedback' : 'bed';
    const isLeather = /લેધર|leather/i.test(text);
    const bbType = /ટાંકા|tanka|tuft/i.test(text)
      ? 'tanka'
      : /ભાગ|bhag|પેનલ|panel/i.test(text)
      ? 'bhag'
      : 'sidho';

    out.bedMaterial = {
      found: true,
      workType,
      roomName: /માસ્ટર|master/i.test(text)
        ? 'માસ્ટર બેડરૂમ'
        : /ગેસ્ટ|guest/i.test(text)
        ? 'ગેસ્ટ રૂમ'
        : '',
      materialType: isLeather ? 'leather' : 'kapad',
      lengthFt: clampPositive(bedDims?.[1], 6),
      widthFt: clampPositive(bedDims?.[2], 5),
      pattaHeightInches: 13,
      designType: /લાઇનર|liner/i.test(text) ? 'liner' : 'simple',
      bedCount: 1,
      bedbackType: bbType,
      bedbackWidthIn: clampPositive(bbDims?.[1], 72),
      bedbackHeightIn: clampPositive(bbDims?.[2], 24),
      bedbackCount: 1,
    };
  }

  // Curtains parsing (supports multiple windows split by comma/newline)
  const segments = text.split(/[\n,;]+/);
  segments.forEach((seg) => {
    if (!/બારી|પડદ|window|curtain|આઈલેટ|આઇલેટ|eyelet|અરેબિયન|arabian|ચપટી|flat/i.test(seg)) {
      return;
    }
    const dimMatch = seg.match(/(\d+(?:\.\d+)?)\s*[×x*]\s*(\d+(?:\.\d+)?)/i);
    if (!dimMatch) return;
    let cType = 'eyelet';
    if (/ચપટી|flat/i.test(seg)) cType = 'flatPleat';
    else if (/અરેબિયન|arabian/i.test(seg)) cType = 'arabian';

    const roomPart = seg
      .replace(/(\d+(?:\.\d+)?)\s*[×x*]\s*(\d+(?:\.\d+)?).*/i, '')
      .replace(/(?:ચપટીવાળા|ચપટી|અરેબિયન|આઈલેટ|આઇલેટ|પડદા|eyelet|arabian|flat)/gi, '')
      .trim();

    out.curtains.push({
      roomName: roomPart || `બારી ${out.curtains.length + 1}`,
      type: cType,
      heightInches: clampPositive(dimMatch[1], 84),
      widthInches: clampPositive(dimMatch[2], 60),
      fullness: CURTAIN_CONFIG[cType]?.fullness || 2,
    });
  });

  return out;
}

export function normalizeParsedProjectPayload(raw = {}) {
  const safe = raw && typeof raw === 'object' ? raw : {};

  let sofa = null;
  if (safe.sofa && safe.sofa.found !== false && Array.isArray(safe.sofa.sections) && safe.sofa.sections.length > 0) {
    const shape = VALID_SHAPES.has(safe.sofa.shape) ? safe.sofa.shape : 'custom';
    const tekoMode = VALID_TEKO_MODES.has(safe.sofa.tekoMode) ? safe.sofa.tekoMode : 'normal';
    const handleCount = Math.max(0, Math.round(num(safe.sofa.handleCount) || 2));
    const dimUnit = safe.sofa.dimUnit === 'in' ? 'in' : 'ft';

    const sections = safe.sofa.sections.map((sec, idx) => {
      const sType =
        sec.type === 'l_corner' || sec.type === 'lounger' ? sec.type : 'straight';
      if (sType === 'l_corner') {
        return {
          id: generateId(),
          type: 'l_corner',
          label: String(sec.label || `L-ભાગ ${idx + 1}`),
          mainFt: clampPositive(sec.mainFt, 6),
          cornerFt: clampPositive(sec.cornerFt, 3),
        };
      }
      if (sType === 'lounger') {
        return {
          id: generateId(),
          type: 'lounger',
          label: String(sec.label || 'લોન્જર'),
          seatFt: clampPositive(sec.seatFt, 6),
          cornerLenInches: clampPositive(sec.cornerLenInches, 18),
          cornerWidthInches: clampPositive(sec.cornerWidthInches, 30),
        };
      }
      return {
        id: generateId(),
        type: 'straight',
        label: String(sec.label || `સોફો ${idx + 1}`),
        seatFt: clampPositive(sec.seatFt ?? sec.mainFt, 6),
      };
    });

    sofa = {
      found: true,
      purpose: safe.sofa.purpose === 'sofa_cover' ? 'sofa_cover' : 'full_sofa',
      shape,
      tekoMode,
      sections,
      handleCount,
      dimUnit,
    };
  }

  let bedMaterial = null;
  if (safe.bedMaterial && safe.bedMaterial.found !== false) {
    const bm = safe.bedMaterial;
    const workType = ['bed', 'bedback', 'combine'].includes(bm.workType)
      ? bm.workType
      : 'bed';
    const rawBbType = bm.bedbackType === 'plain' ? 'sidho' : bm.bedbackType;
    bedMaterial = {
      found: true,
      workType,
      roomName: String(bm.roomName || '').trim(),
      materialType: bm.materialType === 'leather' ? 'leather' : 'kapad',
      lengthFt: clampPositive(bm.lengthFt, 6),
      widthFt: clampPositive(bm.widthFt, 5),
      pattaHeightInches: clampPositive(bm.pattaHeightInches, 13),
      designType: bm.designType === 'liner' ? 'liner' : 'simple',
      bedCount: Math.max(1, Math.round(num(bm.bedCount) || 1)),
      bedbackType: ['sidho', 'bhag', 'tanka', 'custom'].includes(rawBbType)
        ? rawBbType
        : 'sidho',
      bedbackWidthIn: clampPositive(bm.bedbackWidthIn, 72),
      bedbackHeightIn: clampPositive(bm.bedbackHeightIn, 24),
      bedbackCount: Math.max(1, Math.round(num(bm.bedbackCount) || 1)),
    };
  }

  const curtains = Array.isArray(safe.curtains)
    ? safe.curtains
        .filter((c) => c && (num(c.heightInches) > 0 || num(c.widthInches) > 0))
        .map((c, idx) => {
          const type = VALID_CURTAIN_TYPES.has(c.type) ? c.type : 'eyelet';
          return {
            roomName: String(c.roomName || `બારી ${idx + 1}`).trim(),
            type,
            heightInches: clampPositive(c.heightInches, 84),
            widthInches: clampPositive(c.widthInches, 60),
            fullness: clampPositive(c.fullness, CURTAIN_CONFIG[type].fullness),
          };
        })
    : [];

  return {
    customerName: String(safe.customerName || '').trim(),
    customerPhone: String(safe.customerPhone || '').replace(/\D/g, '').slice(-10),
    notes: String(safe.notes || '').trim(),
    sofa,
    bedMaterial,
    curtains,
  };
}

export async function analyzeProjectSlipOrVoice({
  text = '',
  imageData = null,
  audioData = null,
  apiKey = '',
  model = DEFAULT_GEMINI_MODEL,
  offlineOnly = false,
}) {
  const cleanText = String(text || '').trim();
  const hasApiKey = String(apiKey || '').trim().length > 0;
  const canUseProxy =
    typeof window !== 'undefined' || Boolean(env.VITE_GEMINI_PROXY_URL);
  const isOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (
    offlineOnly ||
    (!hasApiKey && (!canUseProxy || isOffline) && !imageData && !audioData)
  ) {
    return {
      source: 'offline_parser',
      data: normalizeParsedProjectPayload(parseQuickProjectTextOffline(cleanText)),
    };
  }

  const promptText = `You are an expert workshop estimator assistant for an Indian Sofa, Bed/Headboard & Curtain shop ("Sofa Nirman" in Gujarat).
Extract ALL measurements and details from the provided Gujarati/Hindi/English text, handwritten diary slip photo, or voice recording.
Workshop conventions:
- Sofa dimensions are usually in feet unless marked inches ("). "L" or "L-shape" = l_corner + straight section. "8+6 L" means mainFt=8, cornerFt=3 (or 6ft return -> l_corner + straight). "lounger" = l_corner + lounger. "cover" / "કવર" = sofa_cover. "bhag" / "ભાગવાળો" / "stanzo" = tekoMode "bhag". "lining" / "12mm" = "lining12mm".
- Bed sizes like "6x5" are lengthFt=6, widthFt=5. Bedback/Headboard sizes like "72x24" are bedbackWidthIn=72, bedbackHeightIn=24 (inches). "B" can mean bed, "BB" bedback, "W" / "પ" window/curtain.
- Curtains sizes like "84x60" are heightInches=84, widthInches=60. Types: "eyelet" (આઈલેટ), "arabian" (અરેબિયન), "flatPleat" (ચપટીવાળા).
Return strictly ONE JSON object matching this exact schema (use null if sofa or bedMaterial is not mentioned, and [] if no curtains):
{
  "customerName": "",
  "customerPhone": "",
  "notes": "short Gujarati summary of what was understood",
  "sofa": null or {
    "found": true,
    "purpose": "full_sofa" | "sofa_cover",
    "shape": "single_straight" | "straight" | "l_shape" | "l_lounger" | "c_shape" | "custom",
    "tekoMode": "normal" | "bhag" | "lining12mm",
    "handleCount": 2,
    "dimUnit": "ft",
    "sections": [
      { "type": "straight" | "l_corner" | "lounger", "label": "ભાગ ૧", "seatFt": 8, "mainFt": 8, "cornerFt": 3 }
    ]
  },
  "bedMaterial": null or {
    "found": true,
    "workType": "bed" | "bedback" | "combine",
    "roomName": "",
    "materialType": "kapad" | "leather",
    "lengthFt": 6,
    "widthFt": 5,
    "pattaHeightInches": 13,
    "designType": "simple" | "liner",
    "bedCount": 1,
    "bedbackType": "plain" | "bhag" | "tanka" | "custom",
    "bedbackWidthIn": 72,
    "bedbackHeightIn": 24,
    "bedbackCount": 1
  },
  "curtains": [
    { "roomName": "હોલ બારી ૧", "type": "eyelet" | "arabian" | "flatPleat", "heightInches": 84, "widthInches": 60, "fullness": 2 }
  ]
}
${cleanText ? `User text/notes: """${cleanText}"""` : 'Analyze the attached image and/or audio accurately.'}`;

  const rawJson = await callGeminiJson({
    apiKey,
    model,
    promptText,
    imageData,
    audioData,
  });

  return {
    source: hasApiKey ? 'gemini' : 'gemini_proxy',
    data: normalizeParsedProjectPayload(rawJson),
  };
}

export async function analyzeRoomInterior({
  imageData,
  roomType = 'હોલ (Living Room)',
  notes = '',
  apiKey = '',
  model = DEFAULT_GEMINI_MODEL,
}) {
  if (!imageData?.data) {
    throw new Error('કૃપા કરીને પહેલા રૂમનો ફોટો અપલોડ કરો.');
  }
  const promptText = `You are an expert Indian interior & upholstery consultant helping a Sofa & Curtain shop owner ("Sofa Nirman") advise their customer in simple, natural, persuasive Gujarati.
Room context: ${roomType}. ${notes ? `Customer preference/note: ${notes}` : ''}
Inspect the wall paint color, floor tiles/wood tone, daylight, and existing furniture in this room photo.
Recommend 3 tasteful sofa/headboard fabric or leatherette combinations AND the best matching curtain style & shade from ("આઇલેટ પડદા", "અરેબિયન પડદા", "ચપટીવાળા અરેબિયન પડદા").
Return strictly ONE JSON object:
{
  "roomSummary": "2-line Gujarati observation of walls, tiles, and lighting",
  "wallTone": "e.g. ક્રીમ / ઓફ-વ્હાઈટ",
  "floorTone": "e.g. વુડન / ગ્રે માર્બલ",
  "sofaRecommendations": [
    {
      "title": "short catchy Gujarati title",
      "material": "કાપડ (ટેક્ષ્ચર) / સ્વેડ / લેધરેટ",
      "mainColor": "e.g. વોર્મ ટોપ (Warm Taupe)",
      "mainHex": "#8C7A6B",
      "cushionColor": "e.g. મસ્ટર્ડ ગોલ્ડ + ક્રીમ પાઇપિંગ",
      "cushionHex": "#C89B3C",
      "whyItFits": "1 concise Gujarati sentence why this looks rich in their room"
    }
  ],
  "curtainRecommendation": {
    "type": "આઇલેટ પડદા" | "અરેબિયન પડદા" | "ચપટીવાળા અરેબિયન પડદા",
    "primaryShade": "e.g. શીયર વ્હાઈટ + કોફી બ્લેકઆઉટ",
    "primaryHex": "#6F5849",
    "sheerShade": "આઇવરી શીયર",
    "reason": "1-2 Gujarati sentences on height, light balance, and matching wall color"
  },
  "customerPitch": "Ready-to-send polite Gujarati WhatsApp message from the shop owner recommending top sofa & curtain combination for their home"
}`;

  const raw = await callGeminiJson({
    apiKey,
    model,
    promptText,
    imageData,
  });

  const recs = Array.isArray(raw?.sofaRecommendations)
    ? raw.sofaRecommendations.slice(0, 3).map((r, idx) => ({
        title: String(r?.title || `વિકલ્પ ${idx + 1}`),
        material: String(r?.material || 'કાપડ'),
        mainColor: String(r?.mainColor || 'વોર્મ બેજ'),
        mainHex: sanitizeHexColor(r?.mainHex, '#8B7968'),
        cushionColor: String(r?.cushionColor || 'કોન્ટ્રાસ્ટ કુશન'),
        cushionHex: sanitizeHexColor(r?.cushionHex, '#3D5A58'),
        whyItFits: String(r?.whyItFits || ''),
      }))
    : [];

  return {
    roomSummary: String(raw?.roomSummary || ''),
    wallTone: String(raw?.wallTone || '—'),
    floorTone: String(raw?.floorTone || '—'),
    sofaRecommendations: recs,
    curtainRecommendation: {
      type: String(raw?.curtainRecommendation?.type || 'ચપટીવાળા અરેબિયન પડદા'),
      primaryShade: String(raw?.curtainRecommendation?.primaryShade || 'આઇવરી + ટોપ'),
      primaryHex: sanitizeHexColor(raw?.curtainRecommendation?.primaryHex, '#7D6E63'),
      sheerShade: String(raw?.curtainRecommendation?.sheerShade || 'વ્હાઈટ શીયર'),
      reason: String(raw?.curtainRecommendation?.reason || ''),
    },
    customerPitch: String(raw?.customerPitch || ''),
  };
}

/**
 * Converts AI-parsed sofa into a ready MaterialCalculator draft object.
 */
export function buildSofaMaterialDraftFromAi(parsedSofa, settings) {
  if (!parsedSofa) return null;
  const savedMd = settings?.materialDefaults || DEFAULT_MATERIAL_DEFAULTS;
  const sections =
    Array.isArray(parsedSofa.sections) && parsedSofa.sections.length > 0
      ? parsedSofa.sections
      : generatePresetSections(16, parsedSofa.shape || 'straight', parsedSofa.handleCount || 2).sections;

  return {
    purpose: parsedSofa.purpose === 'sofa_cover' ? 'sofa_cover' : 'full_sofa',
    mode: VALID_SHAPES.has(parsedSofa.shape) && parsedSofa.shape !== 'custom' ? 'total' : 'custom',
    dimUnit: parsedSofa.dimUnit === 'in' ? 'in' : 'ft',
    shape: parsedSofa.shape && parsedSofa.shape !== 'custom' ? parsedSofa.shape : 'custom',
    tekoMode: VALID_TEKO_MODES.has(parsedSofa.tekoMode) ? parsedSofa.tekoMode : 'normal',
    madarpatPano: savedMd.madarpatPano === '90' ? '90' : '60',
    seatDepthInches: num(savedMd.seatDepthInches) || 24,
    tekoHeightInches: num(savedMd.tekoHeightInches) || 15,
    foam1TekoWidthInches: num(savedMd.foam1TekoWidthInches) || 22,
    madarpatHandleInches: num(savedMd.madarpatHandleInches) || 10,
    handleInches: num(savedMd.coverHandleInches) || 28,
    sections,
    handleCount: Math.max(0, Math.round(num(parsedSofa.handleCount) || 2)),
  };
}

/**
 * Converts AI-parsed bed/headboard into a ready BedMaterialCalculator draft object.
 */
export function buildBedMaterialDraftFromAi(parsedBed) {
  if (!parsedBed) return null;
  const wIn = clampPositive(parsedBed.bedbackWidthIn, 72);
  const hIn = clampPositive(parsedBed.bedbackHeightIn, 24);
  const normalizedBbType =
    parsedBed.bedbackType === 'plain' ? 'sidho' : parsedBed.bedbackType || 'sidho';
  const suggestions = suggestBedbackParts({
    widthInches: wIn,
    heightInches: hIn,
    bedbackType: 'bhag',
    bhagMode: 'equal',
  });
  const suggested = suggestions?.[0];

  return {
    workType: parsedBed.workType || 'bed',
    roomName: parsedBed.roomName || '',
    addedEntries: [],
    bedUnit: 'ft',
    lengthFt: String(clampPositive(parsedBed.lengthFt, 6)),
    widthFt: String(clampPositive(parsedBed.widthFt, 5)),
    lengthInches: String(Math.round(clampPositive(parsedBed.lengthFt, 6) * 12)),
    widthInches: String(Math.round(clampPositive(parsedBed.widthFt, 5) * 12)),
    pattaHeightInches: String(clampPositive(parsedBed.pattaHeightInches, 13)),
    designType: parsedBed.designType === 'liner' ? 'liner' : 'simple',
    bedCount: String(Math.max(1, Math.round(num(parsedBed.bedCount) || 1))),
    bedbackState: {
      bedbackType: normalizedBbType,
      materialType: parsedBed.materialType === 'leather' ? 'leather' : 'kapad',
      widthInches: String(wIn),
      heightInches: String(hIn),
      bedbackCount: String(Math.max(1, Math.round(num(parsedBed.bedbackCount) || 1))),
      sidhoMultiPart: false,
      sidhoParts: [
        { id: 's1', width: String(Math.round(wIn / 2)), height: String(hIn) },
        { id: 's2', width: String(wIn - Math.round(wIn / 2)), height: String(hIn) },
      ],
      bhagMode: 'equal',
      bhagPartWidth: suggested?.partWidth || '6',
      bhagPartHeight: suggested?.partHeight || String(hIn),
      bhagCount: suggested?.count || '12',
      bhagGroups: [
        { id: 'g1', count: '6', width: '6', height: String(hIn) },
        { id: 'g2', count: '1', width: '36', height: String(hIn) },
      ],
      tankaBoxWidth: '6',
      tankaBoxHeight: '6.5',
      customKapadMeters: '2',
      customFoamAllowance: 5,
    },
  };
}

/**
 * Converts AI-parsed curtain windows into a ready CurtainCalculator draft object.
 */
export function buildCurtainDraftFromAi(curtainsList = [], customer = {}, settings = null) {
  const list = Array.isArray(curtainsList) ? curtainsList : [];
  if (list.length === 0) return null;

  const curtainDefaults = settings?.rates?.curtains || {};
  const dynamicValues = {};
  Object.keys(CURTAIN_CONFIG).forEach((k) => {
    dynamicValues[k] = {};
    CURTAIN_CONFIG[k].fields.forEach((f) => {
      dynamicValues[k][f.key] =
        curtainDefaults[k]?.[f.key] !== undefined ? curtainDefaults[k][f.key] : f.def;
    });
  });

  const buildWinObj = (w, idx) => {
    const type = VALID_CURTAIN_TYPES.has(w.type) ? w.type : 'eyelet';
    const cfg = CURTAIN_CONFIG[type];
    const dyn = { ...(dynamicValues[type] || {}) };
    const meas = {
      height: String(clampPositive(w.heightInches, 84)),
      width: String(clampPositive(w.widthInches, 60)),
      fullness: clampPositive(w.fullness, cfg.fullness),
    };
    const items = cfg.calc({
      height: num(meas.height),
      width: num(meas.width),
      fullness: num(meas.fullness),
      ...dyn,
    });
    const subtotal = items.reduce((s, it) => s + (it.value || 0), 0);
    return {
      id: generateId(),
      roomName: w.roomName || `બારી ${idx + 1}`,
      type,
      typeName: cfg.name,
      measurements: meas,
      dynamicValues: dyn,
      items,
      subtotal,
    };
  };

  const builtAll = list.map(buildWinObj);
  const lastWin = builtAll[builtAll.length - 1];
  const earlierWins = builtAll.slice(0, -1);

  return {
    customer: {
      name: String(customer?.name || ''),
      phone: String(customer?.phone || ''),
      date: customer?.date || getLocalDateStr(),
    },
    roomName: lastWin.roomName,
    currentType: lastWin.type,
    measurements: lastWin.measurements,
    dynamicValues,
    addedWindows: earlierWins,
    adjustments: { commission: 0, gst: 0, discount: 0, advance: 0, status: 'pending' },
  };
}

export function getDemoProjectSampleText() {
  return 'નરેશભાઈ, ફોન 9876543210, હોલ L-આકાર સોફો 8+6 2 હેન્ડલ ભાગવાળો ટેકો, માસ્ટર બેડ 6×5 અને ટેકો 72×24 ભાગવાળો, હોલ બારી 84×60 ચપટી, બેડરૂમ બારી 84×48 આઈલેટ';
}

export function getDemoRoomInteriorAdvice() {
  return {
    roomSummary:
      'રૂમમાં લાઇટ ક્રીમ/આઇવરી દિવાલો, ગ્લોસી બેજ ટાઇલ્સ અને પૂરતો કુદરતી પ્રકાશ છે — વોર્મ અર્થ-ટોન અને ટેક્ષ્ચર્ડ કાપડ અહીં ખૂબ ભવ્ય લાગશે.',
    wallTone: 'લાઇટ ક્રીમ / આઇવરી',
    floorTone: 'વોર્મ બેજ ટાઇલ્સ',
    sofaRecommendations: [
      {
        title: 'વોર્મ ટોપ & મસ્ટર્ડ કોન્ટ્રાસ્ટ (સૌથી બેસ્ટ)',
        material: 'સોફ્ટ ટેક્ષ્ચર કાપડ (54" પનો)',
        mainColor: 'વોર્મ ટોપ / ગ્રે-બ્રાઉન',
        mainHex: '#8C7B6B',
        cushionColor: 'મસ્ટર્ડ ગોલ્ડ કુશન + આઇવરી પાઇપિંગ',
        cushionHex: '#C5933A',
        whyItFits: 'હળવી દિવાલો સામે ટોપ કલર સોફાને ઉઠાવ આપે છે અને ડાઘા પણ ઓછા દેખાય છે.',
      },
      {
        title: 'ફોરેસ્ટ સેજ ગ્રીન & બેજ કોમ્બો',
        material: 'વેલ્વેટ ટચ સ્વેડ કાપડ',
        mainColor: 'ઓલિવ / સેજ ગ્રીન',
        mainHex: '#4F6A5B',
        cushionColor: 'વોર્મ બેજ + વુડન લેગ્સ',
        cushionHex: '#D8CDBF',
        whyItFits: 'કુદરતી પ્રકાશમાં સેજ ગ્રીન રૂમને ફ્રેશ અને લક્ઝરી મોડર્ન લુક આપે છે.',
      },
      {
        title: 'ટેન બ્રાઉન લેધરેટ (સરળ સફાઈ)',
        material: 'મેટ લેધરેટ + કોન્ટ્રાસ્ટ સ્ટિચ',
        mainColor: 'કેમલ / ટેન બ્રાઉન',
        mainHex: '#9C6B43',
        cushionColor: 'ક્રીમ અને કોફી ચેક્સ કુશન',
        cushionHex: '#5C4332',
        whyItFits: 'જો ઘરમાં નાના બાળકો હોય તો લેધરેટ સાફ કરવામાં સૌથી સરળ અને ક્લાસી રહે છે.',
      },
    ],
    curtainRecommendation: {
      type: 'ચપટીવાળા અરેબિયન પડદા',
      primaryShade: 'આઇવરી શીયર + કોફી મોકા બ્લેકઆઉટ',
      primaryHex: '#6E5A4F',
      sheerShade: 'સોફ્ટ આઇવરી શીયર',
      reason:
        'દિવાલ કરતાં ૨ શેડ ઘાટા મોકા પડદા બારીને ઊંચો રોયલ લુક આપશે અને ચપટીવાળી ફોલ્ડ સોફાના ટોપ શેડ સાથે પરફેક્ટ મેચ થશે.',
    },
    customerPitch:
      'નમસ્તે! તમારા હોલની આઇવરી દિવાલ અને ફ્લોર ટાઇલ્સ સાથે *વોર્મ ટોપ (Warm Taupe)* ટેક્ષ્ચર કાપડનો સોફો અને મસ્ટર્ડ કુશન કોમ્બિનેશન સૌથી સુંદર લાગશે. તેની સાથે *ચપટીવાળા અરેબિયન પડદા* (આઇવરી શીયર + મોકા શેડ) લેવાથી આખો હોલ ડિઝાઇનર લુક આપશે!',
  };
}
