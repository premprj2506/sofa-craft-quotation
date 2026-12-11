import { CURTAIN_CONFIG } from '../constants/curtainConfig.js';
import { REUPHOLSTERY_ITEMS } from '../constants/services.js';
import { getLocalDateStr } from './formatters.js';
import {
  DEFAULT_MATERIAL_DEFAULTS,
  DEFAULT_SETTINGS,
  getMattressCompanies,
  getSofaCompanies,
  normalizeSettings,
} from './settings.js';
import { buildXlsxBlob, parseXlsxBuffer } from './xlsxCodec.js';

export const SETTINGS_TAB_LABELS = {
  shop: 'દુકાનની વિગત',
  sofa: 'સોફા અને કવર દરો',
  bed: 'બેડ / હેડબોર્ડ દરો',
  mattress: 'ગાદલા કંપની દરો',
  curtains: 'પડદા દરો',
};

const SHEET_NAMES = {
  shop: '1_દુકાન_વિગત',
  sofa: '2_સોફા_કવર_દરો',
  bed: '3_બેડ_હેડબોર્ડ',
  mattress: '4_ગાદલા_કંપની',
  curtains: '5_પડદા_દરો',
};

const BED_FIELDS = [
  { key: 'kapad_rate', label: 'કાપડ દર', unit: '₹ / મીટર' },
  { key: 'leather_rate', label: 'લેધર દર', unit: '₹ / મીટર' },
  { key: 'foam2_3x6_rate', label: '2" ફોમ 3×6 શીટ', unit: '₹ / શીટ' },
  { key: 'foam2_6x5_rate', label: '2" ફોમ 6×5 શીટ', unit: '₹ / શીટ' },
  { key: 'foam2_6x6_rate', label: '2" ફોમ 6×6 શીટ', unit: '₹ / શીટ' },
  { key: 'foam1_rate', label: '1" ની સીટ 3×6', unit: '₹ / શીટ' },
  { key: 'fevicol_rate', label: 'ફેવિકોલ દર', unit: '₹ / લિટર' },
  { key: 'stapler_rate', label: 'સ્ટેપલર પિન બોક્સ', unit: '₹ / નંગ' },
  { key: 'bedLabour', label: 'ડિફોલ્ટ બેડ મજૂરી', unit: '₹' },
  { key: 'bedbackLabour', label: 'ડિફોલ્ટ બેડ-બેક મજૂરી', unit: '₹' },
  { key: 'labour', label: 'બેડ મજૂરી', unit: '₹' },
];

const MATERIAL_DEFAULT_FIELDS = [
  { key: 'madarpatPano', label: 'માદરપાટ ડિફોલ્ટ પનો (60 અથવા 90)', unit: 'ઇંચ' },
  { key: 'seatDepthInches', label: '4" બેઠક પહોળાઈ', unit: 'ઇંચ' },
  { key: 'tekoHeightInches', label: '2" ટેકો ઊંચાઈ', unit: 'ઇંચ' },
  { key: 'foam1TekoWidthInches', label: '1" ટેકો પટ્ટો પહોળાઈ', unit: 'ઇંચ' },
  { key: 'madarpatHandleInches', label: 'માદરપાટ હેન્ડલ', unit: 'ઇંચ' },
  { key: 'loungerCornerLenInches', label: 'લોન્જર ખૂણા લંબાઈ', unit: 'ઇંચ' },
  { key: 'loungerCornerWidthInches', label: 'લોન્જર ખૂણા પહોળાઈ', unit: 'ઇંચ' },
  { key: 'coverHandleInches', label: 'કવર હેન્ડલ લંબાઈ', unit: 'ઇંચ' },
];

const SHOP_FIELDS = [
  { key: 'shopName', label: 'દુકાનનું નામ' },
  { key: 'shopTagline', label: 'ટેગલાઇન' },
  { key: 'shopPhone', label: 'ફોન નંબર (બિલ પર)' },
  { key: 'shopAddress', label: 'સરનામું / શહેર' },
  { key: 'quoteNote', label: 'બિલ નીચેની નોંધ (શરતો)' },
];

function buildShopSheet(s) {
  const rows = [
    ['કોડ (બદલવું નહીં)', 'વિગત', 'હાલની માહિતી', 'નવી માહિતી (અહીં લખો)'],
    ...SHOP_FIELDS.map((f) => [`shop.${f.key}`, f.label, s[f.key] || '', '']),
  ];
  return {
    id: 'shop',
    title: SETTINGS_TAB_LABELS.shop,
    name: SHEET_NAMES.shop,
    rows,
    colWidths: [20, 26, 36, 36],
    editableCols: [3],
  };
}

function buildSofaSheet(s) {
  const rates = s.rates || {};
  const reup = rates.reupholstery || {};
  const md = { ...DEFAULT_MATERIAL_DEFAULTS, ...(s.materialDefaults || {}) };
  const sofaCompanies = getSofaCompanies(s);

  const rows = [
    ['કોડ (બદલવું નહીં)', 'વિભાગ', 'વિગત', 'એકમ', 'હાલનો દર', 'નવો દર (અહીં લખો)'],
  ];

  sofaCompanies.forEach((c) => {
    rows.push([
      `sofaCompany:${c.id}:name`,
      'નવા સોફા કંપની',
      `${c.name} — કંપની નામ`,
      'નામ',
      c.name,
      '',
    ]);
    rows.push([
      `sofaCompany:${c.id}:structureRate`,
      'નવા સોફા કંપની',
      `${c.name} — સ્ટ્રક્ચર સાથે`,
      '₹ / ફૂટ',
      Number(c.structureRate) || 0,
      '',
    ]);
    rows.push([
      `sofaCompany:${c.id}:upholsteryRate`,
      'નવા સોફા કંપની',
      `${c.name} — માલસામાન સાથે`,
      '₹ / ફૂટ',
      Number(c.upholsteryRate) || 0,
      '',
    ]);
  });

  rows.push(
    ['rate.coverKapadRate', 'સોફા કવર', 'કાપડ દર', '₹ / મીટર', Number(rates.coverKapadRate) || 0, ''],
    ['rate.coverLabour', 'સોફા કવર', 'કવર મજૂરી', '₹', Number(rates.coverLabour) || 0, ''],
    ['rate.coverStanzoRate', 'સોફા કવર', '15mm સ્ટેન્ઝો દર', '₹ / મીટર', Number(rates.coverStanzoRate) || 0, ''],
    ['rate.coverFevicolRate', 'સોફા કવર', 'ફેવિકોલ દર', '₹ / લિટર', Number(rates.coverFevicolRate) || 0, '']
  );

  REUPHOLSTERY_ITEMS.forEach((item) => {
    rows.push([
      `reup.${item.key}_rate`,
      'જૂના સોફા રિપેર',
      item.label,
      `₹ / ${item.unit}`,
      Number(reup[`${item.key}_rate`]) || 0,
      '',
    ]);
  });

  rows.push([
    'rate.sofaLabourPerFoot',
    'જૂના સોફા રિપેર',
    'સોફા મજૂરી (ડિફોલ્ટ)',
    '₹ / ફૂટ',
    Number(rates.sofaLabourPerFoot ?? 150),
    '',
  ]);

  MATERIAL_DEFAULT_FIELDS.forEach((f) => {
    const val = f.key === 'madarpatPano' ? String(md[f.key] || '60') : Number(md[f.key] ?? 0);
    rows.push([`material.${f.key}`, 'મટિરિયલ ડિફોલ્ટ માપ', f.label, f.unit, val, '']);
  });

  return {
    id: 'sofa',
    title: SETTINGS_TAB_LABELS.sofa,
    name: SHEET_NAMES.sofa,
    rows,
    colWidths: [28, 22, 32, 14, 16, 20],
    editableCols: [5],
  };
}

function buildBedSheet(s) {
  const bed = s.rates?.bed || {};
  const rows = [
    ['કોડ (બદલવું નહીં)', 'વિગત', 'એકમ', 'હાલનો દર (₹)', 'નવો દર (અહીં લખો)'],
    ...BED_FIELDS.map((f) => [
      `bed.${f.key}`,
      f.label,
      f.unit,
      Number(bed[f.key]) || 0,
      '',
    ]),
  ];
  return {
    id: 'bed',
    title: SETTINGS_TAB_LABELS.bed,
    name: SHEET_NAMES.bed,
    rows,
    colWidths: [22, 28, 14, 16, 20],
    editableCols: [4],
  };
}

function buildMattressSheet(s) {
  const companies = getMattressCompanies(s);
  const rows = [
    [
      'કોડ (બદલવું નહીં)',
      'કંપની',
      'વોરંટી',
      'હાલનો 4" દર (₹)',
      'નવો 4" દર (₹)',
      'હાલનો 6" દર (₹)',
      'નવો 6" દર (₹)',
    ],
  ];
  companies.forEach((c) => {
    (c.warranties || []).forEach((w) => {
      rows.push([
        `mattress:${c.id}:${w.id}`,
        c.name,
        w.label,
        Number(w.rate4) || 0,
        '',
        Number(w.rate6) || 0,
        '',
      ]);
    });
  });

  return {
    id: 'mattress',
    title: SETTINGS_TAB_LABELS.mattress,
    name: SHEET_NAMES.mattress,
    rows,
    colWidths: [28, 18, 14, 16, 18, 16, 18],
    editableCols: [4, 6],
  };
}

function buildCurtainsSheet(s) {
  const curtainRates = s.rates?.curtains || {};
  const rows = [
    ['કોડ (બદલવું નહીં)', 'પડદા પ્રકાર', 'વિગત', 'હાલનો દર (₹)', 'નવો દર (અહીં લખો)'],
  ];
  Object.keys(CURTAIN_CONFIG).forEach((typeKey) => {
    const cfg = CURTAIN_CONFIG[typeKey];
    (cfg.fields || []).forEach((f) => {
      const val =
        curtainRates?.[typeKey]?.[f.key] !== undefined
          ? Number(curtainRates[typeKey][f.key])
          : Number(f.def);
      rows.push([
        `curtain:${typeKey}:${f.key}`,
        cfg.name,
        f.label,
        val,
        '',
      ]);
    });
  });

  return {
    id: 'curtains',
    title: SETTINGS_TAB_LABELS.curtains,
    name: SHEET_NAMES.curtains,
    rows,
    colWidths: [28, 24, 34, 16, 20],
    editableCols: [4],
  };
}

/**
 * Builds Excel sheets for either all 5 Settings tabs (`tabId = 'all'`) or a single tab.
 */
export function buildSettingsSheets(settings, tabId = 'all') {
  const normalized = normalizeSettings(settings || DEFAULT_SETTINGS);
  const builders = {
    shop: () => buildShopSheet(normalized),
    sofa: () => buildSofaSheet(normalized),
    bed: () => buildBedSheet(normalized),
    mattress: () => buildMattressSheet(normalized),
    curtains: () => buildCurtainsSheet(normalized),
  };

  if (tabId !== 'all' && builders[tabId]) {
    return [builders[tabId]()];
  }
  return ['shop', 'sofa', 'bed', 'mattress', 'curtains'].map((id) => builders[id]());
}

/**
 * Downloads `.xlsx` for either all 5 tabs or a specific tab.
 */
export function downloadSettingsExcel(settings, tabId = 'all', showToast) {
  const sheets = buildSettingsSheets(settings, tabId);
  const blob = buildXlsxBlob(sheets);
  const dateStr = getLocalDateStr();
  const suffix = tabId === 'all' ? 'all-settings' : `${tabId}-rates`;
  const fileName = `sofa-nirman-${suffix}-${dateStr}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  if (showToast) {
    showToast(
      tabId === 'all'
        ? '૫ ટેબની Excel શીટ ડાઉનલોડ થઈ!'
        : `${SETTINGS_TAB_LABELS[tabId] || ''} Excel શીટ ડાઉનલોડ થઈ!`
    );
  }
  return fileName;
}

function isCellFilled(val) {
  return val !== undefined && val !== null && String(val).trim() !== '';
}

function parseNonNegativeNumber(raw) {
  const cleaned = String(raw).replace(/[,₹\s]/g, '').trim();
  if (!cleaned) return { ok: false, num: 0 };
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return { ok: false, num: 0 };
  return { ok: true, num: n };
}

/**
 * Parses an uploaded 1-sheet or 5-sheet `.xlsx` buffer against `currentSettings`
 * and returns a preview diff (`changes`, `warnings`, `nextSettings`) without mutating inputs.
 * Blank "નવો દર" cells keep existing values untouched.
 */
export async function parseSettingsFromExcelBuffer(arrayBuffer, currentSettings) {
  const parsedWorkbook = await parseXlsxBuffer(arrayBuffer);
  const base = normalizeSettings(currentSettings || DEFAULT_SETTINGS);
  const next = structuredClone(base);

  const changes = [];
  const warnings = [];
  let matchedRows = 0;

  const pushChange = (section, label, oldValue, newValue) => {
    if (String(oldValue) === String(newValue)) return;
    changes.push({ section, label, oldValue, newValue });
  };

  for (const sheet of parsedWorkbook.sheets || []) {
    const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
    for (let r = 1; r < rows.length; r += 1) {
      const row = rows[r] || [];
      const code = String(row[0] || '').trim();
      if (!code) continue;

      // 1) Mattress rows: col 4 = new rate4, col 6 = new rate6
      if (code.startsWith('mattress:')) {
        matchedRows += 1;
        const [, companyId, warId] = code.split(':');
        const comp = next.rates.mattressCompanies?.find((c) => c.id === companyId);
        const war = comp?.warranties?.find((w) => w.id === warId);
        if (!war) {
          warnings.push(`અજાણ્યો ગાદલા કોડ મળ્યો: ${code}`);
          continue;
        }
        if (isCellFilled(row[4])) {
          const res = parseNonNegativeNumber(row[4]);
          if (res.ok) {
            pushChange('ગાદલા કંપની', `${comp.name} (${war.label}) 4"`, war.rate4, res.num);
            war.rate4 = res.num;
          } else {
            warnings.push(`${comp.name} (${war.label}) 4" માટે માન્ય સંખ્યા નથી.`);
          }
        }
        if (isCellFilled(row[6])) {
          const res = parseNonNegativeNumber(row[6]);
          if (res.ok) {
            pushChange('ગાદલા કંપની', `${comp.name} (${war.label}) 6"`, war.rate6, res.num);
            war.rate6 = res.num;
          } else {
            warnings.push(`${comp.name} (${war.label}) 6" માટે માન્ય સંખ્યા નથી.`);
          }
        }
        continue;
      }

      // 2) Shop details: col 3 = new text
      if (code.startsWith('shop.')) {
        matchedRows += 1;
        const fieldKey = code.slice('shop.'.length);
        const fieldMeta = SHOP_FIELDS.find((f) => f.key === fieldKey);
        if (!fieldMeta) continue;
        if (isCellFilled(row[3])) {
          const val = String(row[3]).trim();
          pushChange('દુકાનની વિગત', fieldMeta.label, next[fieldKey] || '—', val);
          next[fieldKey] = val;
        }
        continue;
      }

      // 3) Sofa sheet: col 5 = new value
      if (code.startsWith('sofaCompany:')) {
        matchedRows += 1;
        const [, companyId, field] = code.split(':');
        const comp = next.rates.sofaCompanies?.find((c) => c.id === companyId);
        if (!comp) {
          warnings.push(`અજાણ્યો સોફા કંપની કોડ: ${code}`);
          continue;
        }
        if (!isCellFilled(row[5])) continue;
        if (field === 'name') {
          const val = String(row[5]).trim();
          if (val) {
            pushChange('સોફા કંપની', `${comp.name} નામ`, comp.name, val);
            comp.name = val;
          }
        } else if (field === 'structureRate' || field === 'upholsteryRate') {
          const res = parseNonNegativeNumber(row[5]);
          if (res.ok) {
            const label =
              field === 'structureRate'
                ? `${comp.name} — સ્ટ્રક્ચર`
                : `${comp.name} — માલસામાન`;
            pushChange('સોફા કંપની', label, comp[field], res.num);
            comp[field] = res.num;
          } else {
            warnings.push(`${comp.name} (${field}) માટે માન્ય સંખ્યા નથી.`);
          }
        }
        continue;
      }

      if (code.startsWith('rate.')) {
        matchedRows += 1;
        const rateKey = code.slice('rate.'.length);
        if (
          ![
            'coverKapadRate',
            'coverLabour',
            'coverStanzoRate',
            'coverFevicolRate',
            'sofaLabourPerFoot',
          ].includes(rateKey)
        ) {
          continue;
        }
        if (!isCellFilled(row[5])) continue;
        const res = parseNonNegativeNumber(row[5]);
        if (res.ok) {
          pushChange('સોફા કવર', String(row[2] || rateKey), next.rates[rateKey], res.num);
          next.rates[rateKey] = res.num;
        } else {
          warnings.push(`${row[2] || rateKey} માટે માન્ય સંખ્યા નથી.`);
        }
        continue;
      }

      if (code.startsWith('reup.')) {
        matchedRows += 1;
        const reupKey = code.slice('reup.'.length);
        if (!Object.prototype.hasOwnProperty.call(next.rates.reupholstery, reupKey)) {
          continue;
        }
        if (!isCellFilled(row[5])) continue;
        const res = parseNonNegativeNumber(row[5]);
        if (res.ok) {
          pushChange(
            'જૂના સોફા રિપેર',
            String(row[2] || reupKey),
            next.rates.reupholstery[reupKey],
            res.num
          );
          next.rates.reupholstery[reupKey] = res.num;
        } else {
          warnings.push(`${row[2] || reupKey} માટે માન્ય સંખ્યા નથી.`);
        }
        continue;
      }

      if (code.startsWith('material.')) {
        matchedRows += 1;
        const mdKey = code.slice('material.'.length);
        if (!Object.prototype.hasOwnProperty.call(DEFAULT_MATERIAL_DEFAULTS, mdKey)) {
          continue;
        }
        if (!isCellFilled(row[5])) continue;
        if (mdKey === 'madarpatPano') {
          const panoStr = String(row[5]).replace(/\D/g, '');
          if (panoStr === '60' || panoStr === '90') {
            pushChange(
              'મટિરિયલ ડિફોલ્ટ',
              'માદરપાટ પનો',
              next.materialDefaults.madarpatPano,
              panoStr
            );
            next.materialDefaults.madarpatPano = panoStr;
          } else {
            warnings.push('માદરપાટ પનો ફક્ત 60 અથવા 90 હોવો જોઈએ.');
          }
        } else {
          const res = parseNonNegativeNumber(row[5]);
          if (res.ok) {
            pushChange(
              'મટિરિયલ ડિફોલ્ટ',
              String(row[2] || mdKey),
              next.materialDefaults[mdKey],
              res.num
            );
            next.materialDefaults[mdKey] = res.num;
          } else {
            warnings.push(`${row[2] || mdKey} માટે માન્ય સંખ્યા નથી.`);
          }
        }
        continue;
      }

      // 4) Bed rates: col 4 = new rate
      if (code.startsWith('bed.')) {
        matchedRows += 1;
        const bedKey = code.slice('bed.'.length);
        const bedField = BED_FIELDS.find((f) => f.key === bedKey);
        if (!bedField) continue;
        if (!isCellFilled(row[4])) continue;
        const res = parseNonNegativeNumber(row[4]);
        if (res.ok) {
          pushChange('બેડ / હેડબોર્ડ', bedField.label, next.rates.bed[bedKey], res.num);
          next.rates.bed[bedKey] = res.num;
        } else {
          warnings.push(`${bedField.label} માટે માન્ય સંખ્યા નથી.`);
        }
        continue;
      }

      // 5) Curtain rates: col 4 = new rate
      if (code.startsWith('curtain:')) {
        matchedRows += 1;
        const [, typeKey, fieldKey] = code.split(':');
        const cfg = CURTAIN_CONFIG[typeKey];
        const fieldMeta = cfg?.fields?.find((f) => f.key === fieldKey);
        if (!cfg || !fieldMeta) continue;
        if (!isCellFilled(row[4])) continue;
        const res = parseNonNegativeNumber(row[4]);
        if (res.ok) {
          const oldVal =
            next.rates.curtains?.[typeKey]?.[fieldKey] ?? fieldMeta.def;
          pushChange(cfg.name, fieldMeta.label, oldVal, res.num);
          next.rates.curtains[typeKey][fieldKey] = res.num;
        } else {
          warnings.push(`${cfg.name} (${fieldMeta.label}) માટે માન્ય સંખ્યા નથી.`);
        }
      }
    }
  }

  if (matchedRows === 0) {
    throw new Error('આ Excel ફાઈલમાં Settings ના કોઈ માન્ય કોડ મળ્યા નથી.');
  }

  return {
    nextSettings: normalizeSettings(next),
    changes,
    warnings,
    matchedRows,
  };
}
