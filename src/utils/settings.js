import {
  DEFAULTS,
  MATTRESS_RATES,
  DEFAULT_MATTRESS_COMPANIES,
  DEFAULT_SOFA_COMPANIES,
} from '../constants/services.js';
import { CURTAIN_CONFIG } from '../constants/curtainConfig.js';
import { logError } from './logger.js';

const SETTINGS_KEY = 'sofa_app_settings_v1';

export const DEFAULT_MATERIAL_DEFAULTS = {
  madarpatPano: '60',
  seatDepthInches: 24,
  tekoHeightInches: 15,
  foam1TekoWidthInches: 22,
  madarpatHandleInches: 10,
  loungerCornerLenInches: 18,
  loungerCornerWidthInches: 30,
  coverHandleInches: 28,
};

function buildDefaultCurtainRates() {
  const out = {};
  Object.keys(CURTAIN_CONFIG).forEach((typeKey) => {
    out[typeKey] = {};
    CURTAIN_CONFIG[typeKey].fields.forEach((f) => {
      out[typeKey][f.key] = f.def;
    });
  });
  return out;
}

function mergeCurtainRates(savedCurtains) {
  const defaults = buildDefaultCurtainRates();
  if (!savedCurtains || typeof savedCurtains !== 'object') return defaults;
  Object.keys(defaults).forEach((typeKey) => {
    if (savedCurtains[typeKey] && typeof savedCurtains[typeKey] === 'object') {
      defaults[typeKey] = {
        ...defaults[typeKey],
        ...savedCurtains[typeKey],
      };
    }
  });
  return defaults;
}

function cloneDefaultSofaCompanies() {
  return DEFAULT_SOFA_COMPANIES.map((c) => ({ ...c }));
}

function normalizeSofaCompanies(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return cloneDefaultSofaCompanies();
  }
  const normalized = list
    .filter((c) => c && typeof c === 'object')
    .map((c, idx) => ({
      id: String(c.id || `sofa_comp_${idx}`),
      name: String(c.name ?? `કંપની ${idx + 1}`),
      structureRate: Math.max(0, Number(c.structureRate) || 0),
      upholsteryRate: Math.max(0, Number(c.upholsteryRate) || 0),
    }));
  return normalized.length > 0 ? normalized : cloneDefaultSofaCompanies();
}

function cloneDefaultCompanies() {
  return DEFAULT_MATTRESS_COMPANIES.map((c) => ({
    ...c,
    warranties: c.warranties.map((w) => ({ ...w })),
  }));
}

function normalizeMattressCompanies(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return cloneDefaultCompanies();
  }
  const normalized = list
    .filter((c) => c && typeof c === 'object')
    .map((c, cIdx) => {
      const warranties =
        Array.isArray(c.warranties) && c.warranties.length > 0
          ? c.warranties.map((w, wIdx) => ({
              id: String(w?.id || `war_${cIdx}_${wIdx}`),
              label: String(w?.label ?? `${10 + wIdx * 5} વર્ષ`),
              rate4: Math.max(0, Number(w?.rate4) || 0),
              rate6: Math.max(0, Number(w?.rate6) || 0),
            }))
          : [
              { id: '10year', label: '10 વર્ષ (10-Year)', rate4: 240, rate6: 310 },
              { id: '15year', label: '15 વર્ષ (15-Year)', rate4: 290, rate6: 360 },
            ];
      return {
        id: String(c.id || `comp_${cIdx}`),
        name: String(c.name ?? `કંપની ${cIdx + 1}`),
        warranties,
      };
    });
  return normalized.length > 0 ? normalized : cloneDefaultCompanies();
}

export const DEFAULT_SETTINGS = {
  shopName: 'Sofa Nirman',
  shopTagline: 'સોફા, બેડ અને પડદાનું વિશ્વસનીય ફર્નિશિંગ',
  shopPhone: '',
  shopAddress: '',
  quoteNote: 'આ કોટેશન અંદાજિત છે. કામ શરૂ કરતા પહેલા માપ અને ડિઝાઇન કન્ફર્મ કરવામાં આવશે.',
  rates: {
    structureRate: DEFAULTS.structure.rate,
    upholsteryRate: DEFAULTS.upholstery.rate,
    coverKapadRate: DEFAULTS.cover_simple.kapad_rate,
    coverStanzoRate: DEFAULTS.cover_sponge.stanzo_rate,
    coverFevicolRate: DEFAULTS.cover_sponge.fevicol_rate,
    coverLabour: DEFAULTS.cover_simple.labour,
    sofaLabourPerFoot: 150,
    reupholstery: {
      sponge4_rate: DEFAULTS.reupholstery.sponge4_rate,
      sponge2_rate: DEFAULTS.reupholstery.sponge2_rate,
      sponge1_rate: DEFAULTS.reupholstery.sponge1_rate,
      stanzo_rate: DEFAULTS.reupholstery.stanzo_rate,
      fevicol_rate: DEFAULTS.reupholstery.fevicol_rate,
      madarpate_rate: DEFAULTS.reupholstery.madarpate_rate,
      kapad_rate: DEFAULTS.reupholstery.kapad_rate,
      recron_rate: DEFAULTS.reupholstery.recron_rate,
      stapler_rate: DEFAULTS.reupholstery.stapler_rate,
    },
    bed: {
      kapad_rate: DEFAULTS.bed.kapad_rate,
      leather_rate: 550,
      foam2_3x6_rate: 1200,
      foam2_6x5_rate: 1900,
      foam2_6x6_rate: 2300,
      foam1_rate: DEFAULTS.bed.foam1_rate,
      fevicol_rate: DEFAULTS.bed.fevicol_rate,
      stapler_rate: DEFAULTS.bed.stapler_rate,
      bedLabour: 2000,
      bedbackLabour: 800,
      labour: DEFAULTS.bed.labour,
    },
    mattress: {
      '4inch_10year': MATTRESS_RATES['4inch']['10year'],
      '4inch_15year': MATTRESS_RATES['4inch']['15year'],
      '6inch_10year': MATTRESS_RATES['6inch']['10year'],
      '6inch_15year': MATTRESS_RATES['6inch']['15year'],
    },
    mattressCompanies: cloneDefaultCompanies(),
    sofaCompanies: cloneDefaultSofaCompanies(),
    curtains: buildDefaultCurtainRates(),
  },
  materialDefaults: { ...DEFAULT_MATERIAL_DEFAULTS },
  ai: {
    geminiApiKey: '',
    model: 'gemini-3.5-flash-lite',
  },
};

export function normalizeSettings(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return structuredClone(DEFAULT_SETTINGS);
  }

  let companies;
  if (
    Array.isArray(parsed.rates?.mattressCompanies) &&
    parsed.rates.mattressCompanies.length > 0
  ) {
    companies = normalizeMattressCompanies(parsed.rates.mattressCompanies);
  } else {
    companies = cloneDefaultCompanies();
    // Preserve any legacy customized mattress rates on Kurlon if user edited them before companies existed
    if (parsed.rates?.mattress) {
      const legacy = parsed.rates.mattress;
      const kurlon = companies.find((c) => c.id === 'kurlon');
      if (kurlon) {
        const w10 = kurlon.warranties.find((w) => w.id === '10year');
        const w15 = kurlon.warranties.find((w) => w.id === '15year');
        if (w10) {
          if (legacy['4inch_10year'] != null) w10.rate4 = Number(legacy['4inch_10year']) || w10.rate4;
          if (legacy['6inch_10year'] != null) w10.rate6 = Number(legacy['6inch_10year']) || w10.rate6;
        }
        if (w15) {
          if (legacy['4inch_15year'] != null) w15.rate4 = Number(legacy['4inch_15year']) || w15.rate4;
          if (legacy['6inch_15year'] != null) w15.rate6 = Number(legacy['6inch_15year']) || w15.rate6;
        }
      }
    }
  }

  let sofaCompanies;
  if (
    Array.isArray(parsed.rates?.sofaCompanies) &&
    parsed.rates.sofaCompanies.length > 0
  ) {
    sofaCompanies = normalizeSofaCompanies(parsed.rates.sofaCompanies);
  } else {
    sofaCompanies = cloneDefaultSofaCompanies();
    // Preserve any legacy customized structureRate / upholsteryRate on Kurlon
    const kurlon = sofaCompanies.find((c) => c.id === 'kurlon');
    if (kurlon) {
      if (parsed.rates?.structureRate != null) {
        kurlon.structureRate = Math.max(0, Number(parsed.rates.structureRate) || 0);
      }
      if (parsed.rates?.upholsteryRate != null) {
        kurlon.upholsteryRate = Math.max(0, Number(parsed.rates.upholsteryRate) || 0);
      }
    }
  }

  const rawShopName = String(parsed.shopName || '').trim();
  const normalizedShopName =
    !rawShopName || rawShopName.toLowerCase() === 'sofa craft'
      ? DEFAULT_SETTINGS.shopName
      : rawShopName;

  const rawShopTagline = String(parsed.shopTagline || '').trim();
  const normalizedShopTagline =
    !rawShopTagline || rawShopTagline === 'સોફા અને પડદા કોટેશન સિસ્ટમ'
      ? DEFAULT_SETTINGS.shopTagline
      : rawShopTagline;

  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    shopName: normalizedShopName,
    shopTagline: normalizedShopTagline,
    rates: {
      ...DEFAULT_SETTINGS.rates,
      ...(parsed.rates || {}),
      coverLabour:
        parsed.rates?.coverLabour != null
          ? Math.max(0, Number(parsed.rates.coverLabour) || 0)
          : DEFAULT_SETTINGS.rates.coverLabour,
      sofaLabourPerFoot:
        parsed.rates?.sofaLabourPerFoot != null && parsed.rates?.sofaLabourPerFoot !== ''
          ? Math.max(0, Number(parsed.rates.sofaLabourPerFoot) || 0)
          : DEFAULT_SETTINGS.rates.sofaLabourPerFoot,
      reupholstery: {
        ...DEFAULT_SETTINGS.rates.reupholstery,
        ...(parsed.rates?.reupholstery || {}),
      },
      bed: {
        ...DEFAULT_SETTINGS.rates.bed,
        ...(parsed.rates?.bed || {}),
        bedLabour:
          parsed.rates?.bed?.bedLabour != null && parsed.rates?.bed?.bedLabour !== ''
            ? Math.max(0, Number(parsed.rates.bed.bedLabour) || 0)
            : DEFAULT_SETTINGS.rates.bed.bedLabour,
        bedbackLabour:
          parsed.rates?.bed?.bedbackLabour != null && parsed.rates?.bed?.bedbackLabour !== ''
            ? Math.max(0, Number(parsed.rates.bed.bedbackLabour) || 0)
            : DEFAULT_SETTINGS.rates.bed.bedbackLabour,
      },
      mattress: {
        ...DEFAULT_SETTINGS.rates.mattress,
        ...(parsed.rates?.mattress || {}),
      },
      mattressCompanies: companies,
      sofaCompanies,
      curtains: mergeCurtainRates(parsed.rates?.curtains),
    },
    materialDefaults: {
      ...DEFAULT_MATERIAL_DEFAULTS,
      ...(parsed.materialDefaults || {}),
      madarpatPano: parsed.materialDefaults?.madarpatPano === '90' ? '90' : '60',
    },
    ai: {
      geminiApiKey: String(parsed.ai?.geminiApiKey || '').trim(),
      model: (() => {
        const raw = String(parsed.ai?.model || 'gemini-3.5-flash-lite').trim();
        if (raw === 'gemini-2.5-flash' || raw === 'gemini-2.0-flash' || !raw) {
          return 'gemini-3.5-flash-lite';
        }
        if (raw === 'gemini-2.5-pro') return 'gemini-3.6-flash';
        return raw;
      })(),
    },
  };
}

export function loadSettings() {
  try {
    if (typeof localStorage === 'undefined') {
      return structuredClone(DEFAULT_SETTINGS);
    }
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw);
    return normalizeSettings(parsed);
  } catch (e) {
    logError('Failed to load settings', e);
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch (e) {
    logError('Failed to save settings', e);
    return false;
  }
}

/**
 * Clears device-local sensitive credentials (such as Gemini API key) and resets
 * cached shop settings on sign-out or account switch.
 */
export function clearSensitiveLocalSettings() {
  const clean = structuredClone(DEFAULT_SETTINGS);
  saveSettings(clean);
  return clean;
}

export function getServiceDefaultsFromSettings(
  serviceId,
  settings,
  subType = 'simple',
  companyId
) {
  const s = settings || DEFAULT_SETTINGS;
  const r = s.rates || DEFAULT_SETTINGS.rates;

  if (serviceId === 'sofa') {
    return {
      rate: getSofaRateFromSettings(subType, s, companyId),
      feet: '',
    };
  }
  if (serviceId === 'structure') {
    return { rate: getSofaRateFromSettings('structure', s, companyId), feet: '' };
  }
  if (serviceId === 'upholstery') {
    return { rate: getSofaRateFromSettings('upholstery', s, companyId), feet: '' };
  }
  if (serviceId === 'reupholstery') {
    return {
      ...DEFAULTS.reupholstery,
      ...r.reupholstery,
    };
  }
  if (serviceId === 'bed') {
    const bedRates = getBedRatePresetsFromSettings(s);
    return {
      ...DEFAULTS.bed,
      kapad_rate: bedRates.kapad_rate,
      foam2_rate: bedRates.foam2_3x6_rate,
      foam1_rate: bedRates.foam1_rate,
      fevicol_rate: bedRates.fevicol_rate,
      stapler_rate: bedRates.stapler_rate,
      labour: bedRates.labour,
    };
  }
  if (serviceId === 'cover') {
    if (subType === 'sponge') {
      return {
        ...DEFAULTS.cover_sponge,
        kapad_rate: r.coverKapadRate,
        stanzo_rate: r.coverStanzoRate,
        fevicol_rate: r.coverFevicolRate,
        labour: r.coverLabour,
      };
    }
    return {
      ...DEFAULTS.cover_simple,
      kapad_rate: r.coverKapadRate,
      labour: r.coverLabour,
    };
  }
  return {};
}

export function getBedRatePresetsFromSettings(settings) {
  const r = settings?.rates?.bed || DEFAULT_SETTINGS.rates.bed;
  return {
    ...DEFAULT_SETTINGS.rates.bed,
    ...r,
  };
}

export function getSofaCompanies(settings) {
  const s = settings || DEFAULT_SETTINGS;
  return normalizeSofaCompanies(s.rates?.sofaCompanies);
}

export function getSofaCompany(companyIdOrName, settings) {
  const companies = getSofaCompanies(settings);
  if (!companyIdOrName) return companies[0];
  const target = String(companyIdOrName).trim().toLowerCase();
  return (
    companies.find(
      (c) => c.id.toLowerCase() === target || c.name.trim().toLowerCase() === target
    ) || companies[0]
  );
}

export function getSofaRateFromSettings(sofaType = 'structure', settings, companyId) {
  const s = settings || DEFAULT_SETTINGS;
  const companies = getSofaCompanies(s);
  if (companies.length > 0) {
    const comp = companyId ? getSofaCompany(companyId, s) : companies[0];
    return sofaType === 'upholstery' ? comp.upholsteryRate : comp.structureRate;
  }
  return sofaType === 'upholstery'
    ? s.rates?.upholsteryRate ?? DEFAULTS.upholstery.rate
    : s.rates?.structureRate ?? DEFAULTS.structure.rate;
}

export function getMattressCompanies(settings) {
  const s = settings || DEFAULT_SETTINGS;
  return normalizeMattressCompanies(s.rates?.mattressCompanies);
}

export function getMattressCompany(companyIdOrName, settings) {
  const companies = getMattressCompanies(settings);
  if (!companyIdOrName) return companies[0];
  const target = String(companyIdOrName).trim().toLowerCase();
  return (
    companies.find(
      (c) => c.id.toLowerCase() === target || c.name.trim().toLowerCase() === target
    ) || companies[0]
  );
}

export function getMattressWarrantyObj(companyIdOrName, warrantyIdOrLabel, settings) {
  const company = getMattressCompany(companyIdOrName, settings);
  if (!warrantyIdOrLabel) return company.warranties[0];
  const target = String(warrantyIdOrLabel).trim().toLowerCase();
  return (
    company.warranties.find(
      (w) => w.id.toLowerCase() === target || w.label.trim().toLowerCase() === target
    ) || company.warranties[0]
  );
}

export function getMattressRateFromSettings(
  thickness,
  warranty,
  settings,
  companyId
) {
  const s = settings || DEFAULT_SETTINGS;
  const companies = getMattressCompanies(s);
  if (companies.length > 0) {
    const comp = companyId ? getMattressCompany(companyId, s) : companies[0];
    const warObj = comp.warranties.find(
      (w) => w.id === warranty || w.label === warranty
    );
    if (warObj) {
      return thickness === '4inch' ? warObj.rate4 : warObj.rate6;
    }
  }
  const key = `${thickness}_${warranty}`;
  return (
    s.rates?.mattress?.[key] ??
    MATTRESS_RATES[thickness]?.[warranty] ??
    240
  );
}

export function formatMattressWarrantyLabel(warrantyIdOrLabel, companyId, settings) {
  if (!warrantyIdOrLabel) return '—';
  if (companyId) {
    const comp = getMattressCompany(companyId, settings);
    const match = comp.warranties.find(
      (w) => w.id === warrantyIdOrLabel || w.label === warrantyIdOrLabel
    );
    if (match) return match.label;
  }
  if (warrantyIdOrLabel === '10year') return '10-Year';
  if (warrantyIdOrLabel === '15year') return '15-Year';
  return String(warrantyIdOrLabel);
}
