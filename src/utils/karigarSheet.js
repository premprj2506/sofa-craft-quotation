import { num } from './formatters.js';

function shortenPieceLabel(rawLabel = '') {
  return String(rawLabel)
    .replace(/\s*\([^)]*\)/g, '')
    .replace('મોટો ભાગ', 'મોટો')
    .trim();
}

function formatLanePieces(pieces = []) {
  if (!pieces.length) return '';
  return pieces
    .map((p) => `${shortenPieceLabel(p.label)} ${p.totalInches}"`)
    .join(' + ');
}

function cleanTekoModeLabel(rawLabel = '') {
  const cleaned = String(rawLabel || '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
  return cleaned || 'સાદો ટેકો';
}

/**
 * Builds a clean, simple, workshop-ready Karigar cutting & material sheet
 * shared by both WhatsApp sharing and PDF export.
 */
export function buildKarigarSheetData({
  purpose,
  sections = [],
  handleCount = 0,
  totalSofaFeet = 0,
  kapad,
  coverKapad,
  foam4,
  foam2,
  foam1,
  stanzo,
  fevicol,
  madarpat,
  recron,
  stapler,
  tekoModeLabel = '',
  customerName = '',
  settings = {},
}) {
  const shopName = settings?.shopName || 'Sofa Nirman';
  const cleanCustomer = String(customerName || '').trim();
  const isCover = purpose === 'sofa_cover';
  const count = isCover ? coverKapad.handleCount : num(handleCount);

  const parts = (sections || []).map((sec) => {
    if (sec.type === 'l_corner') {
      return `${sec.label}: ${sec.mainFt} + ${sec.cornerFt} ફૂટ`;
    }
    if (sec.type === 'lounger') {
      const cLen = sec.cornerLenInches ?? 18;
      const cWidth = sec.cornerWidthInches ?? 30;
      return `${sec.label}: ${sec.seatFt} ફૂટ (લોન્જર · ખૂણો ${cLen}"×${cWidth}")`;
    }
    return `${sec.label}: ${sec.seatFt} ફૂટ`;
  });

  const compactParts = (sections || [])
    .map((sec) => {
      if (sec.type === 'l_corner') return `${sec.mainFt}+${sec.cornerFt}' L`;
      if (sec.type === 'lounger') {
        const cLen = sec.cornerLenInches ?? 18;
        const cWidth = sec.cornerWidthInches ?? 30;
        return `${sec.seatFt}' લોન્જર (${cLen}×${cWidth}")`;
      }
      return `${sec.seatFt}' સીધો`;
    })
    .join(', ');

  let workTitle = 'આખો સોફો (54" પનો)';
  let caseLabel = cleanTekoModeLabel(tekoModeLabel);
  const cuttingGroups = [];

  if (!isCover) {
    cuttingGroups.push({
      title: 'બેઠક કાપડ',
      totalMeters: `${kapad.bethakMeters.toFixed(2)} m`,
      rows: kapad.bethakItems.map((item) => ({
        label: item.label,
        detail: `${item.totalInches}"`,
        meters: `${item.meters.toFixed(2)} m`,
      })),
    });

    const tekoRows = [];
    if (kapad.tekoPacked.lane1.length > 0) {
      tekoRows.push({
        label: 'લાઈન ૧',
        detail: `${formatLanePieces(kapad.tekoPacked.lane1)} = ${kapad.tekoPacked.lane1Sum}"`,
        meters: kapad.tekoPacked.lane2.length === 0 ? `${kapad.tekoMeters.toFixed(2)} m` : '',
      });
    }
    if (kapad.tekoPacked.lane2.length > 0) {
      tekoRows.push({
        label: 'લાઈન ૨',
        detail: `${formatLanePieces(kapad.tekoPacked.lane2)} = ${kapad.tekoPacked.lane2Sum}"`,
        meters: '',
      });
    }
    if (tekoRows.length === 0) {
      tekoRows.push({ label: 'ટેકો', detail: '—', meters: '0.00 m' });
    }

    cuttingGroups.push({
      title: 'ટેકો કાપડ (2-લાઈન)',
      totalMeters: `${kapad.tekoMeters.toFixed(2)} m`,
      rows: tekoRows,
    });

    cuttingGroups.push({
      title: 'હેન્ડલ કાપડ',
      totalMeters: `${kapad.handleMeters.toFixed(2)} m`,
      compactOneLine:
        kapad.handleCount > 0
          ? `${kapad.handleCount} હેન્ડલ × 1 m`
          : 'હેન્ડલ નથી',
      rows: [
        {
          label: `${kapad.handleCount} હેન્ડલ`,
          detail: kapad.handleCount > 0 ? 'દરેક 1 મી.' : '—',
          meters: `${kapad.handleMeters.toFixed(2)} m`,
        },
      ],
    });
  } else {
    const coverLabel =
      coverKapad.coverSubType === 'sponge' ? 'સ્પંચવાળા' : 'સાદા';
    workTitle = `સોફાના કવર (${coverLabel})`;

    if (coverKapad.activeCase === 'case1_regular24') {
      caseLabel = 'સામાન્ય બેઠક (24" સુધી)';
      cuttingGroups.push({
        title: 'બેઠક કવર (2-લાઈન)',
        totalMeters: `${coverKapad.bethakMeters.toFixed(2)} m`,
        rows: [
          {
            label: 'લાઈન ૧ | ૨',
            detail: `${coverKapad.bethakPacked.lane1Sum}" | ${coverKapad.bethakPacked.lane2Sum}"`,
            meters: `${coverKapad.bethakMeters.toFixed(2)} m`,
          },
        ],
      });
      cuttingGroups.push({
        title: 'ટેકો કવર (2-લાઈન)',
        totalMeters: `${coverKapad.tekoMeters.toFixed(2)} m`,
        rows: [
          {
            label: 'લાઈન ૧ | ૨',
            detail: `${coverKapad.tekoPacked.lane1Sum}" | ${coverKapad.tekoPacked.lane2Sum}"`,
            meters: `${coverKapad.tekoMeters.toFixed(2)} m`,
          },
        ],
      });
    } else if (coverKapad.activeCase === 'case2_wide28') {
      caseLabel = 'મોટી બેઠક (25"-28")';
      cuttingGroups.push({
        title: 'બેઠક અને ટેકો (સામસામે)',
        totalMeters: `${coverKapad.pairedMeters.toFixed(2)} m`,
        rows: [
          { label: 'લાઈન ૧ (બેઠક)', detail: `${coverKapad.bethakSum}"`, meters: '' },
          { label: 'લાઈન ૨ (ટેકો)', detail: `${coverKapad.tekoSum}"`, meters: '' },
        ],
      });
    } else {
      caseLabel = 'લોન્જર + સીધો/L ભાગ';
      cuttingGroups.push({
        title: 'સીધો / L ભાગ (સામસામે)',
        totalMeters: `${coverKapad.pairedMeters.toFixed(2)} m`,
        rows: [
          { label: 'લાઈન ૧ (બેઠક)', detail: `${coverKapad.bethakSum}"`, meters: '' },
          { label: 'લાઈન ૨ (ટેકો)', detail: `${coverKapad.tekoSum}"`, meters: '' },
        ],
      });
      cuttingGroups.push({
        title: 'લોન્જર કવર',
        totalMeters: `${coverKapad.loungerMeters.toFixed(2)} m`,
        rows: coverKapad.loungerItems.map((item) => ({
          label: item.label,
          detail: `${item.totalInches}"`,
          meters: `${item.meters.toFixed(2)} m`,
        })),
      });
    }

    cuttingGroups.push({
      title: `હેન્ડલ કવર (${coverKapad.handleCount} નંગ)`,
      totalMeters: `${coverKapad.handleMeters.toFixed(2)} m`,
      rows:
        coverKapad.handleCount > 0
          ? [
              {
                label: `${coverKapad.handleCutInches}" / નંગ`,
                detail: `લાઈન ${coverKapad.handlePacked.lane1Sum}" | ${coverKapad.handlePacked.lane2Sum}"`,
                meters: `${coverKapad.handleMeters.toFixed(2)} m`,
              },
            ]
          : [{ label: 'હેન્ડલ', detail: '—', meters: '0.00 m' }],
    });
  }

  const materialRows = [];
  if (!isCover) {
    if (foam4 && foam4.totalSqft > 0) {
      materialRows.push({
        id: 'foam4',
        label: '4" સ્પંચ',
        spec: `${foam4.recommendedSheet.label} · ${foam4.totalSqft.toFixed(2)} ફૂટ`,
        qty: `${foam4.recommendedSheet.sheetsNeeded} શીટ`,
      });
    }
    if (foam2 && foam2.totalSqft > 0) {
      materialRows.push({
        id: 'foam2',
        label: '2" ટેકો સીટ',
        spec: `3×6 · ઊંચાઈ ${foam2.tekoHeightInches}"`,
        qty: `${foam2.sheetsNeeded} શીટ`,
      });
    }
    if (foam1 && foam1.totalSheets > 0) {
      materialRows.push({
        id: 'foam1',
        label: '1" ની સીટ',
        spec: `3×6 · ${foam1.isLining ? 'બેઠક + હેન્ડલ' : 'બેઠક + ટેકો + હેન્ડલ'}`,
        qty: `${foam1.totalSheets} સીટ`,
      });
    }
    if (stanzo && stanzo.active && stanzo.meters > 0) {
      materialRows.push({
        id: 'stanzo',
        label: '15mm સ્ટેન્ઝો',
        spec: `લાઈન ${stanzo.packed.lane1Sum}" | ${stanzo.packed.lane2Sum}"`,
        qty: `${stanzo.meters.toFixed(2)} m`,
      });
    }
    if (madarpat && madarpat.meters > 0) {
      materialRows.push({
        id: 'madarpat',
        label: 'માદરપાટ',
        spec: `${madarpat.pano}" પનો`,
        qty: `${madarpat.meters} m`,
      });
    }
    if (recron && recron.meters > 0) {
      materialRows.push({
        id: 'recron',
        label: 'રેકરોન',
        spec: `ફક્ત બેઠક ${recron.bethakFeet}'`,
        qty: `${recron.meters} m`,
      });
    }
    if (fevicol && fevicol.liters > 0) {
      materialRows.push({
        id: 'fevicol',
        label: 'ફેવિકોલ',
        spec: '',
        qty: `${fevicol.liters} લિટર`,
      });
    }
    if (stapler && stapler.boxes > 0) {
      materialRows.push({
        id: 'stapler',
        label: 'સ્ટેપલર પિન',
        spec: '',
        qty: `${stapler.boxes} નંગ`,
      });
    }
  }

  const totalMeters = isCover ? coverKapad.totalMeters : kapad.totalMeters;

  return {
    shopName,
    customerName: cleanCustomer,
    isCover,
    workTitle,
    caseLabel,
    sizeLine: `${totalSofaFeet} ફૂટ · ${count} હેન્ડલ`,
    parts,
    compactParts: compactParts || `${totalSofaFeet}'`,
    cuttingGroups,
    materialRows,
    totalMetersLabel: isCover ? 'કુલ કવર કાપડ' : 'કુલ જરૂરી કાપડ',
    totalMetersText: `${totalMeters.toFixed(2)} મીટર`,
  };
}
