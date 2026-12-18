/**
 * Netlify Serverless Proxy for Google Gemini API.
 * Keeps `GEMINI_API_KEY` strictly on the server instead of storing it in browser localStorage.
 */

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_MODEL_RE = /^gemini-[a-z0-9.-]+$/i;
const GEMINI_API_BASE = (
  process.env.VITE_GEMINI_API_BASE_URL ||
  'https://generativelanguage.googleapis.com/v1beta/models'
)
  .trim()
  .replace(/\/+$/, '');

function getServerDailyLimit() {
  const parsed = Number(process.env.GEMINI_DAILY_LIMIT);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 40;
}

function getTodayUtcDateStr() {
  return new Date().toISOString().slice(0, 10);
}

const serverQuotaState = {
  date: getTodayUtcDateStr(),
  count: 0,
  exhausted: false,
  expired: false,
  reason: '',
};

function syncServerQuotaDay() {
  const today = getTodayUtcDateStr();
  if (serverQuotaState.date !== today) {
    serverQuotaState.date = today;
    serverQuotaState.count = 0;
    if (!serverQuotaState.expired) {
      serverQuotaState.exhausted = false;
      serverQuotaState.reason = '';
    }
  }
}

export function _resetProxyQuotaForTests() {
  serverQuotaState.date = getTodayUtcDateStr();
  serverQuotaState.count = 0;
  serverQuotaState.exhausted = false;
  serverQuotaState.expired = false;
  serverQuotaState.reason = '';
}

function isUpstreamQuotaOrExpired(status, msg = '') {
  const lower = String(msg || '').toLowerCase();
  const expiredMatch =
    lower.includes('expired') ||
    lower.includes('api_key_invalid') ||
    lower.includes('billing') ||
    lower.includes('trial');
  const quotaMatch =
    status === 429 ||
    status === 402 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('free tier') ||
    lower.includes('limit exceeded') ||
    lower.includes('credit') ||
    lower.includes('exhausted');

  if (quotaMatch) return { hit: true, expired: expiredMatch };
  if ((status === 400 || status === 403) && expiredMatch) {
    return { hit: true, expired: true };
  }
  return { hit: false, expired: false };
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

async function fetchWithTimeout(url, init, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return fetch(url, init);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function verifyFirebaseIdTokenIfConfigured(authHeader) {
  const firebaseWebKey = String(
    process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || ''
  ).trim();
  if (!firebaseWebKey) {
    return { ok: true };
  }

  const header = String(authHeader || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return { ok: false, status: 401, message: 'સુરક્ષિત AI એક્સેસ માટે Google લોગિન જરૂરી છે.' };
  }

  try {
    const verifyRes = await fetchWithTimeout(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      },
      4500
    );
    if (!verifyRes.ok) {
      return { ok: false, status: 401, message: 'અમાન્ય અથવા એક્સપાયર્ડ લોગિન સેશન.' };
    }
    const verifyJson = await verifyRes.json().catch(() => null);
    if (!Array.isArray(verifyJson?.users) || verifyJson.users.length === 0) {
      return { ok: false, status: 401, message: 'યુઝર ઓળખ ચકાસી શકાઈ નથી.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 502, message: 'ઓળખ ચકાસવામાં નેટવર્ક ભૂલ આવી.' };
  }
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: { message: 'Method Not Allowed' } });
  }

  const serverApiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!serverApiKey) {
    return jsonResponse(503, {
      error: { message: 'Server GEMINI_API_KEY is not configured.' },
    });
  }

  syncServerQuotaDay();
  const dailyLimit = getServerDailyLimit();
  if (serverQuotaState.exhausted || serverQuotaState.count >= dailyLimit) {
    serverQuotaState.exhausted = true;
    const msg =
      serverQuotaState.reason ||
      `AI ફ્રી-ટાયર દૈનિક લિમિટ (${dailyLimit} વિનંતી) પૂરી થઈ ગઈ છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા બંધ કરવામાં આવી છે.`;
    return jsonResponse(429, {
      error: {
        code: 'AI_QUOTA_EXHAUSTED',
        expired: serverQuotaState.expired,
        used: serverQuotaState.count,
        limit: dailyLimit,
        resetDate: serverQuotaState.date,
        message: msg,
      },
    });
  }

  const authCheck = await verifyFirebaseIdTokenIfConfigured(
    event.headers?.authorization || event.headers?.Authorization
  );
  if (!authCheck.ok) {
    return jsonResponse(authCheck.status || 401, {
      error: { message: authCheck.message },
    });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResponse(400, { error: { message: 'Invalid JSON request body.' } });
  }

  const rawModel = String(body?.model || DEFAULT_MODEL).trim();
  const model = ALLOWED_MODEL_RE.test(rawModel) ? rawModel : DEFAULT_MODEL;
  const parts = Array.isArray(body?.parts) ? body.parts.slice(0, 5) : [];

  if (parts.length === 0) {
    return jsonResponse(400, { error: { message: 'Request parts are required.' } });
  }

  const upstreamUrl = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
  serverQuotaState.count += 1;

  try {
    const upstreamRes = await fetchWithTimeout(
      upstreamUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': serverApiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      },
      9000
    );

    const data = await upstreamRes.json().catch(() => null);
    const upstreamMsg = String(data?.error?.message || '');
    const quotaCheck = isUpstreamQuotaOrExpired(upstreamRes.status, upstreamMsg);
    if (!upstreamRes.ok && quotaCheck.hit) {
      serverQuotaState.exhausted = true;
      serverQuotaState.expired = quotaCheck.expired;
      serverQuotaState.reason = quotaCheck.expired
        ? 'Gemini ફ્રી-ટાયર Key ની સમયમર્યાદા પૂરી થઈ ગઈ છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા બંધ કરવામાં આવી છે.'
        : 'Gemini API નો ફ્રી-ટાયર ક્વોટા પૂર્ણ થઈ ગયો છે. વધારાનો ચાર્જ ટાળવા AI સુવિધા આપમેળે બંધ કરવામાં આવી છે.';
      return jsonResponse(429, {
        error: {
          code: 'AI_QUOTA_EXHAUSTED',
          expired: serverQuotaState.expired,
          used: serverQuotaState.count,
          limit: dailyLimit,
          resetDate: serverQuotaState.date,
          message: serverQuotaState.reason,
        },
      });
    }

    return jsonResponse(upstreamRes.status, data || { error: { message: 'Empty upstream response' } });
  } catch {
    return jsonResponse(502, {
      error: { message: 'Failed to reach Google Gemini API.' },
    });
  }
}
