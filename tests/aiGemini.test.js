import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  DEFAULT_AI_DAILY_LIMIT,
  analyzeProjectSlipOrVoice,
  analyzeRoomInterior,
  buildBedMaterialDraftFromAi,
  buildCurtainDraftFromAi,
  buildSofaMaterialDraftFromAi,
  callGeminiJson,
  getAiQuotaStatus,
  getDemoProjectSampleText,
  getDemoRoomInteriorAdvice,
  parseQuickProjectTextOffline,
  recordAiUsage,
  resetAiQuotaState,
} from '../src/utils/aiGemini.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/utils/settings.js';
import {
  _resetProxyQuotaForTests,
  handler as geminiProxyHandler,
} from '../netlify/functions/gemini.js';

describe('AI Assistant (Gemini + offline parser & draft builders)', () => {
  const originalFetch = globalThis.fetch;
  const originalLocalStorage = globalThis.localStorage;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.localStorage = originalLocalStorage;
    resetAiQuotaState();
    _resetProxyQuotaForTests();
  });

  it('parses Gujarati/English diary note offline with customer, sofa, bed, and curtains', () => {
    const sample = getDemoProjectSampleText();
    const parsed = parseQuickProjectTextOffline(sample);

    expect(parsed.customerName).toContain('નરેશભાઈ');
    expect(parsed.customerPhone).toBe('9876543210');
    expect(parsed.sofa).not.toBeNull();
    expect(parsed.sofa.shape).toBe('l_shape');
    expect(parsed.sofa.tekoMode).toBe('bhag');
    expect(parsed.sofa.handleCount).toBe(2);
    expect(parsed.sofa.sections.length).toBe(2);

    expect(parsed.bedMaterial).not.toBeNull();
    expect(parsed.bedMaterial.workType).toBe('combine');
    expect(parsed.bedMaterial.lengthFt).toBe(6);
    expect(parsed.bedMaterial.widthFt).toBe(5);
    expect(parsed.bedMaterial.bedbackWidthIn).toBe(72);
    expect(parsed.bedMaterial.bedbackHeightIn).toBe(24);
    expect(parsed.bedMaterial.bedbackType).toBe('bhag');

    expect(parsed.curtains.length).toBe(2);
    expect(parsed.curtains[0].type).toBe('flatPleat');
    expect(parsed.curtains[0].heightInches).toBe(84);
    expect(parsed.curtains[0].widthInches).toBe(60);
    expect(parsed.curtains[1].type).toBe('eyelet');
    expect(parsed.curtains[1].widthInches).toBe(48);
  });

  it('builds valid MaterialCalculator, BedMaterialCalculator, and CurtainCalculator drafts from AI data', () => {
    const parsed = parseQuickProjectTextOffline(getDemoProjectSampleText());

    const sofaDraft = buildSofaMaterialDraftFromAi(parsed.sofa, DEFAULT_SETTINGS);
    expect(sofaDraft.tekoMode).toBe('bhag');
    expect(sofaDraft.sections.length).toBe(2);
    expect(sofaDraft.handleCount).toBe(2);

    const bedDraft = buildBedMaterialDraftFromAi(parsed.bedMaterial);
    expect(bedDraft.workType).toBe('combine');
    expect(bedDraft.lengthFt).toBe('6');
    expect(bedDraft.bedbackState.bedbackType).toBe('bhag');
    expect(bedDraft.bedbackState.widthInches).toBe('72');

    const curtainDraft = buildCurtainDraftFromAi(
      parsed.curtains,
      { name: parsed.customerName, phone: parsed.customerPhone },
      DEFAULT_SETTINGS
    );
    expect(curtainDraft.addedWindows.length).toBe(1);
    expect(curtainDraft.currentType).toBe('eyelet');
    expect(curtainDraft.measurements.width).toBe('48');
    expect(curtainDraft.customer.phone).toBe('9876543210');
  });

  it('calls Gemini API with x-goog-api-key header and parses room interior JSON advice cleanly', async () => {
    const fakeResponse = {
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify(getDemoRoomInteriorAdvice()),
              },
            ],
          },
        },
      ],
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => fakeResponse,
    });
    globalThis.fetch = fetchMock;

    const advice = await analyzeRoomInterior({
      imageData: { mimeType: 'image/jpeg', data: 'ZmFrZQ==' },
      roomType: 'હોલ (Living Room)',
      apiKey: 'AIzaTestKey123',
      model: 'gemini-3.5-flash-lite',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toContain('gemini-3.5-flash-lite:generateContent');
    expect(calledUrl).not.toContain('AIzaTestKey123');
    expect(calledInit.headers['x-goog-api-key']).toBe('AIzaTestKey123');

    expect(advice.sofaRecommendations.length).toBe(3);
    expect(advice.sofaRecommendations[0].mainHex).toBe('#8C7B6B');
    expect(advice.curtainRecommendation.type).toBe('ચપટીવાળા અરેબિયન પડદા');
  });

  it('requires API key for image/audio slip analysis and preserves ai settings in normalizeSettings', async () => {
    await expect(
      analyzeProjectSlipOrVoice({
        imageData: { mimeType: 'image/jpeg', data: 'abc' },
        apiKey: '',
      })
    ).rejects.toThrow(/Gemini API Key/);

    const normalized = normalizeSettings({
      ai: { geminiApiKey: '  AIzaDemo  ', model: 'gemini-2.5-flash' },
    });
    expect(normalized.ai.geminiApiKey).toBe('AIzaDemo');
    expect(normalized.ai.model).toBe('gemini-3.5-flash-lite');
  });

  it('Netlify Gemini proxy rejects non-POST and missing server GEMINI_API_KEY safely', async () => {
    const getRes = await geminiProxyHandler({ httpMethod: 'GET' });
    expect(getRes.statusCode).toBe(405);

    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const noKeyRes = await geminiProxyHandler({
        httpMethod: 'POST',
        body: JSON.stringify({ parts: [{ text: 'hi' }] }),
      });
      expect(noKeyRes.statusCode).toBe(503);
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('auto-disables AI when daily free-tier usage cap or upstream quota exhaustion/expiry hits', async () => {
    const mem = new Map();
    globalThis.localStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    };
    resetAiQuotaState();

    for (let i = 0; i < DEFAULT_AI_DAILY_LIMIT; i += 1) {
      recordAiUsage();
    }
    const capped = getAiQuotaStatus({ apiKey: 'AIzaTest' });
    expect(capped.exhausted).toBe(true);
    expect(capped.remaining).toBe(0);

    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;
    await expect(
      callGeminiJson({ apiKey: 'AIzaTest', promptText: 'hi' })
    ).rejects.toMatchObject({ code: 'AI_QUOTA_EXHAUSTED' });
    expect(fetchSpy).not.toHaveBeenCalled();

    resetAiQuotaState();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Quota exceeded for free tier' } }),
    });
    await expect(
      callGeminiJson({ apiKey: 'AIzaTest', promptText: 'hi' })
    ).rejects.toMatchObject({ code: 'AI_QUOTA_EXHAUSTED' });
    expect(getAiQuotaStatus({ apiKey: 'AIzaTest' }).exhausted).toBe(true);
  });

  it('Netlify Gemini proxy enforces daily request cap and locks immediately on upstream 429/expired', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    const prevLimit = process.env.GEMINI_DAILY_LIMIT;
    const prevFbWebKey = process.env.FIREBASE_WEB_API_KEY;
    const prevViteFbKey = process.env.VITE_FIREBASE_API_KEY;
    process.env.GEMINI_API_KEY = 'server-test-key';
    process.env.GEMINI_DAILY_LIMIT = '1';
    delete process.env.FIREBASE_WEB_API_KEY;
    delete process.env.VITE_FIREBASE_API_KEY;
    _resetProxyQuotaForTests();

    try {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
      });
      globalThis.fetch = fetchMock;

      const first = await geminiProxyHandler({
        httpMethod: 'POST',
        body: JSON.stringify({ parts: [{ text: 'ping' }] }),
      });
      expect(first.statusCode).toBe(200);

      // 2nd call exceeds GEMINI_DAILY_LIMIT=1 without hitting upstream fetch again
      const second = await geminiProxyHandler({
        httpMethod: 'POST',
        body: JSON.stringify({ parts: [{ text: 'ping' }] }),
      });
      expect(second.statusCode).toBe(429);
      expect(JSON.parse(second.body).error.code).toBe('AI_QUOTA_EXHAUSTED');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Simulate expired upstream key on fresh day/limit
      _resetProxyQuotaForTests();
      process.env.GEMINI_DAILY_LIMIT = '10';
      const expiredFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: 'API key expired. Please renew the API key.' } }),
      });
      globalThis.fetch = expiredFetch;

      const third = await geminiProxyHandler({
        httpMethod: 'POST',
        body: JSON.stringify({ parts: [{ text: 'ping' }] }),
      });
      expect(third.statusCode).toBe(429);
      const thirdJson = JSON.parse(third.body);
      expect(thirdJson.error.code).toBe('AI_QUOTA_EXHAUSTED');
      expect(thirdJson.error.expired).toBe(true);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevLimit === undefined) delete process.env.GEMINI_DAILY_LIMIT;
      else process.env.GEMINI_DAILY_LIMIT = prevLimit;
      if (prevFbWebKey === undefined) delete process.env.FIREBASE_WEB_API_KEY;
      else process.env.FIREBASE_WEB_API_KEY = prevFbWebKey;
      if (prevViteFbKey === undefined) delete process.env.VITE_FIREBASE_API_KEY;
      else process.env.VITE_FIREBASE_API_KEY = prevViteFbKey;
    }
  });
});
