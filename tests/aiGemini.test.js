import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  analyzeProjectSlipOrVoice,
  analyzeRoomInterior,
  buildBedMaterialDraftFromAi,
  buildCurtainDraftFromAi,
  buildSofaMaterialDraftFromAi,
  getDemoProjectSampleText,
  getDemoRoomInteriorAdvice,
  parseQuickProjectTextOffline,
} from '../src/utils/aiGemini.js';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/utils/settings.js';

describe('AI Assistant (Gemini + offline parser & draft builders)', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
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
});
