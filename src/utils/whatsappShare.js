import { fmt, fmtCurtain, num } from './formatters.js';
import { getStatusMeta } from '../constants/orderStatus.js';
import { buildKarigarSheetData } from './karigarSheet.js';
import { formatMattressWarrantyLabel } from './settings.js';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
const WHATSAPP_BASE_URL = String(env.VITE_WHATSAPP_BASE_URL || 'https://wa.me')
  .trim()
  .replace(/\/+$/, '');

function cleanWhatsAppPhone(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) return '91' + digits;
  return digits;
}

export function buildSofaWhatsAppMessage(quote, settings) {
  const shopName = settings?.shopName || 'Sofa Nirman';
  const shopPhone = settings?.shopPhone ? `\n📞 ${settings.shopPhone}` : '';
  const t = quote.totals || {};

  const lines = [
    `*${shopName}* — કોટેશન`,
    `📅 તારીખ: ${quote.date || '—'}`,
    `👤 ગ્રાહક: ${quote.customerName || '—'}`,
    `🛠️ સેવા: ${quote.serviceLabel || quote.serviceType || '—'}`,
  ];
  if (quote.deliveryDate) {
    lines.push(`🚚 ડિલિવરી તારીખ: ${quote.deliveryDate}`);
  }
  if (quote.fabricCode) {
    lines.push(`🧵 કાપડ / કલર કોડ: ${quote.fabricCode}`);
  }

  if (quote.serviceType === 'mattress') {
    const comp = quote.mattressCompanyName ? `${quote.mattressCompanyName} · ` : '';
    const thk = quote.mattressThickness === '4inch' ? '4 Inch' : '6 Inch';
    const war =
      quote.mattressWarrantyLabel ||
      formatMattressWarrantyLabel(quote.mattressWarranty, quote.mattressCompany, settings);
    lines.push(`🛏️ ગાદલું: ${comp}${thk} | વોરંટી: ${war}`);
  }

  lines.push('', '*વિગતવાર ખર્ચ:*');
  (quote.breakdown || []).forEach((item) => {
    if (item.header) {
      lines.push(`\n▸ *${item.label}*`);
      return;
    }
    const amt = item.amount != null ? ` = ₹${fmt(item.amount)}` : '';
    lines.push(`• ${item.label}: ${item.value}${amt}`);
  });

  lines.push('');
  lines.push(`પેટા-કુલ (Subtotal): ₹${fmt(t.sub)}`);
  if (Number(quote.commission) > 0) {
    lines.push(`કમિશન (${quote.commission}%): ₹${fmt(t.commission)}`);
  }
  if (Number(t.disc || quote.discount) > 0) {
    lines.push(`ડિસ્કાઉન્ટ: -₹${fmt(t.disc || quote.discount)}`);
  }
  if (Number(quote.gst) > 0) {
    lines.push(`જીએસટી (GST ${quote.gst}%): ₹${fmt(t.gstAmt)}`);
  }
  lines.push(`*કુલ રકમ (Grand Total): ₹${fmt(t.grand)}*`);
  const adv = num(quote.advance);
  if (adv > 0) {
    const balance = Math.max(0, num(t.grand) - adv);
    lines.push(`💵 એડવાન્સ / બાનું: ₹${fmt(adv)}`);
    lines.push(`📌 *બાકી રકમ (Balance): ₹${fmt(balance)}*`);
  }
  if (quote.status && quote.status !== 'pending') {
    lines.push(`📋 સ્ટેટસ: ${getStatusMeta(quote.status).label}`);
  }

  if (settings?.quoteNote) {
    lines.push('', `_${settings.quoteNote}_`);
  }
  if (shopPhone) {
    lines.push(shopPhone);
  }

  return lines.join('\n');
}

export function buildCurtainWhatsAppMessage(quote, settings) {
  const shopName = settings?.shopName || 'Sofa Nirman';
  const isMulti = Array.isArray(quote.windows) && quote.windows.length > 0;

  const lines = [
    `*${shopName}* — પડદા કોટેશન`,
    `📅 તારીખ: ${quote.customer?.date || '—'}`,
    `👤 ગ્રાહક: ${quote.customer?.name || '—'}`,
    `🪟 પ્રકાર: ${quote.typeName || 'Curtains'}`,
  ];
  if (quote.deliveryDate) {
    lines.push(`🚚 ડિલિવરી તારીખ: ${quote.deliveryDate}`);
  }
  if (quote.fabricCode) {
    lines.push(`🧵 કાપડ / કલર કોડ: ${quote.fabricCode}`);
  }

  if (isMulti) {
    lines.push('', `*બારી / રૂમ મુજબ વિગત (${quote.windows.length} પડદા):*`);
    quote.windows.forEach((win, idx) => {
      lines.push(
        `\n▸ *${idx + 1}. ${win.roomName || `બારી ${idx + 1}`}* — ${win.typeName} (${win.measurements?.height || 0}" × ${win.measurements?.width || 0}")`
      );
      (win.items || []).forEach((item) => {
        lines.push(`  • ${item.label}: ${fmtCurtain(item.value)}`);
      });
      lines.push(`  *પેટા-કુલ: ${fmtCurtain(win.subtotal)}*`);
    });
  } else {
    if (quote.measurements) {
      lines.push(
        `📏 માપ: ઊંચાઈ ${quote.measurements.height || 0}" × પહોળાઈ ${quote.measurements.width || 0}"`
      );
    }

    lines.push('', '*વિગતવાર ખર્ચ:*');
    (quote.items || []).forEach((item) => {
      lines.push(`• ${item.label}: ${fmtCurtain(item.value)}`);
    });
  }

  lines.push('');
  lines.push(`પેટા-કુલ (Subtotal): ${fmtCurtain(quote.subtotal)}`);
  if (Number(quote.commissionAmt) > 0) {
    lines.push(`+ કમિશન: ${fmtCurtain(quote.commissionAmt)}`);
  }
  if (Number(quote.gstAmt) > 0) {
    lines.push(`+ જીએસટી (GST): ${fmtCurtain(quote.gstAmt)}`);
  }
  if (Number(quote.discount) > 0) {
    lines.push(`− ડિસ્કાઉન્ટ: ${fmtCurtain(quote.discount)}`);
  }
  lines.push(`*કુલ રકમ (Grand Total): ${fmtCurtain(quote.grandTotal)}*`);
  const adv = num(quote.advance);
  if (adv > 0) {
    const balance = Math.max(0, num(quote.grandTotal) - adv);
    lines.push(`💵 એડવાન્સ / બાનું: ${fmtCurtain(adv)}`);
    lines.push(`📌 *બાકી રકમ (Balance): ${fmtCurtain(balance)}*`);
  }
  if (quote.status && quote.status !== 'pending') {
    lines.push(`📋 સ્ટેટસ: ${getStatusMeta(quote.status).label}`);
  }

  if (settings?.quoteNote) {
    lines.push('', `_${settings.quoteNote}_`);
  }
  if (settings?.shopPhone) {
    lines.push(`\n📞 ${settings.shopPhone}`);
  }

  return lines.join('\n');
}

function buildMaterialHeader(customerName) {
  const cleanName = String(customerName || '').trim();
  return cleanName ? `જરૂરી મટિરિયલ (${cleanName}):` : 'જરૂરી મટિરિયલ:';
}

function formatMaterialBullet(label, qty, spec = '') {
  const note = spec ? ` (${spec})` : '';
  return `* ${label}: ${qty}${note}`;
}

export function buildKarigarWhatsAppMessage(params) {
  const sheet = buildKarigarSheetData(params);
  const lines = [
    `*સોફાનું માપ : ${sheet.sizeLine}*`,
    buildMaterialHeader(sheet.customerName),
    sheet.isCover
      ? `* કુલ કવર કાપડ : ${sheet.totalMetersText}`
      : `* કુલ કાપડ : ${sheet.totalMetersText}`,
  ];

  sheet.materialRows.forEach((item) => {
    lines.push(formatMaterialBullet(item.label, item.qty, item.spec));
  });

  return lines.join('\n');
}

export function buildBedMaterialWhatsAppMessage(payload) {
  const cleanCustomer = String(payload?.customerName || '').trim();
  const mode = payload?.mode || 'bed';
  const header = buildMaterialHeader(cleanCustomer);

  if (mode === 'multi') {
    const entries = Array.isArray(payload?.entries) ? payload.entries : [];
    const summary = payload?.summary || {};
    const lines = [
      `*બેડ / હેડબોર્ડ માપ : ${entries.length} ભાગ*`,
      header,
    ];

    if (summary.totalKapadOnlyMeters > 0) {
      lines.push(`* કુલ કાપડ : ${summary.totalKapadOnlyMeters.toFixed(2)} મીટર`);
    }
    if (summary.totalLeatherMeters > 0) {
      lines.push(`* કુલ લેધર : ${summary.totalLeatherMeters.toFixed(2)} મીટર`);
    }
    if (entries.length > 1) {
      entries.forEach((entry, idx) => {
        const matWord = entry.materialType === 'leather' ? 'લેધર' : 'કાપડ';
        lines.push(
          `* ${idx + 1}. ${entry.roomName || entry.workLabel}: ${Number(entry.kapadMeters || 0).toFixed(2)} મીટર ${matWord} (${entry.sizeSummary})`
        );
      });
    }
    if (summary.totalFoam1Sheets > 0) {
      lines.push(formatMaterialBullet('1" સ્પંચ', `${summary.totalFoam1Sheets} શીટ`, '3×6'));
    }
    if (summary.totalFoam2Sheets > 0) {
      lines.push(formatMaterialBullet('2" ફોમ', `${summary.totalFoam2Sheets} શીટ`));
    }
    lines.push(formatMaterialBullet('ફેવિકોલ', `${summary.totalFevicolLiters || 0} લિટર`));
    lines.push(formatMaterialBullet('સ્ટેપલર પિન', `${summary.totalStaplerBoxes || 0} બોક્સ`));
    return lines.join('\n');
  }

  if (mode === 'bedback') {
    const bb = payload.bedback || {};
    const matWord = bb.materialType === 'leather' ? 'લેધર' : 'કાપડ';
    const best = bb.foam2?.bestSheet;
    const dimsNote = `${bb.widthInches || 0}" × ${bb.heightInches || 0}" · ${bb.bedbackCount || 1} નંગ`;
    const lines = [
      `*બેડ-બેક માપ : ${dimsNote}*`,
      header,
      `* કુલ ${matWord} : ${Number(bb.kapadMeters || 0).toFixed(2)} મીટર`,
    ];
    if (best) {
      lines.push(
        formatMaterialBullet(
          '2" ફોમ',
          `${best.sheetsNeeded} શીટ`,
          `${best.label} · ${bb.foam2?.totalFoamSqft || 0} ચો.ફૂટ`
        )
      );
    }
    lines.push(formatMaterialBullet('ફેવિકોલ', `${bb.fevicolLiters || 0} લિટર`));
    lines.push(formatMaterialBullet('સ્ટેપલર પિન', `${bb.staplerBoxes || 0} બોક્સ`));
    return lines.join('\n');
  }

  if (mode === 'combine') {
    const c = payload.combine || {};
    const b = c.bed || {};
    const bb = c.bedback || {};
    const matWord = c.materialType === 'leather' ? 'લેધર' : 'કાપડ';
    const best = c.foam2?.bestSheet;
    const lines = [
      `*બેડ + બેડ-બેક : બેડ ${b.lengthFt || 0}×${b.widthFt || 0}' · ટેકો ${bb.widthInches || 0}"×${bb.heightInches || 0}"*`,
      header,
      `* કુલ ${matWord} : ${Number(c.combinedKapadMeters || 0).toFixed(2)} મીટર`,
    ];
    if ((c.foam1Sheets || 0) > 0) {
      lines.push(formatMaterialBullet('1" સ્પંચ', `${c.foam1Sheets} શીટ`, '3×6 · બેડ'));
    }
    if (best) {
      lines.push(
        formatMaterialBullet(
          '2" ફોમ',
          `${best.sheetsNeeded} શીટ`,
          `${best.label} · ${c.foam2?.totalFoamSqft || 0} ચો.ફૂટ`
        )
      );
    }
    lines.push(formatMaterialBullet('ફેવિકોલ', `${c.fevicolLiters || 0} લિટર`));
    lines.push(formatMaterialBullet('સ્ટેપલર પિન', `${c.staplerBoxes || 0} બોક્સ`));
    return lines.join('\n');
  }

  // Default: 'bed'
  const r = payload?.bed || payload || {};
  const bedWord = r.bedCount > 1 ? ` · ${r.bedCount} બેડ` : '';
  const lines = [
    `*બેડનું માપ : ${r.lengthFt || 0}×${r.widthFt || 0} ફૂટ${bedWord}*`,
    header,
    `* કુલ કાપડ : ${Number(r.kapadMeters || 0).toFixed(2)} મીટર`,
    formatMaterialBullet('1" સ્પંચ', `${r.foam1Sheets || 0} શીટ`, '3×6'),
    formatMaterialBullet('ફેવિકોલ', `${r.fevicolLiters || 0} લિટર`),
    formatMaterialBullet('સ્ટેપલર પિન', `${r.staplerBoxes || 0} બોક્સ`),
  ];

  return lines.join('\n');
}

export function buildCombinedCustomerWhatsAppMessage(group, settings) {
  const shopName = settings?.shopName || 'Sofa Nirman';
  const lines = [
    `*${shopName} — સંયુક્ત ગ્રાહક કોટેશન*`,
    `ગ્રાહક: *${group?.name || '—'}*`,
    ...(group?.phone ? [`ફોન: ${group.phone}`] : []),
    '──────────────────────',
    '📋 *સેવાઓની વિગત:*',
  ];

  (group?.items || []).forEach((item, idx) => {
    const kindLabel = item._kind === 'curtain' ? 'પડદા' : 'સોફા/બેડ';
    lines.push(
      `${idx + 1}) ${item._service} [${kindLabel}]${item._date ? ` (${item._date})` : ''}: *₹ ${fmt(item._amount)}*`
    );
  });

  lines.push('──────────────────────');
  lines.push(`*કુલ રકમ: ₹ ${fmt(group?.total || 0)}*`);
  if (num(group?.advance) > 0) {
    lines.push(`મળેલ એડવાન્સ / બાનું: - ₹ ${fmt(group.advance)}`);
    lines.push(`*બાકી રકમ: ₹ ${fmt(group.balance || 0)}*`);
  }

  if (settings?.quoteNote) {
    lines.push('', `_${settings.quoteNote}_`);
  }

  return lines.join('\n');
}

export function shareOnWhatsApp({ phone, message, showToast }) {
  const cleanPhone = cleanWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  const url = cleanPhone
    ? `${WHATSAPP_BASE_URL}/${cleanPhone}?text=${encoded}`
    : `${WHATSAPP_BASE_URL}/?text=${encoded}`;

  window.open(url, '_blank', 'noopener,noreferrer');
  if (showToast) showToast('WhatsApp ખુલી રહ્યું છે...');
}

let shareSheetHandler = null;

/**
 * Registers the UI Share Options Modal handler used as fallback when native
 * Web Share API (`navigator.share`) is unsupported (e.g., desktop browsers).
 */
export function registerShareSheetHandler(handler) {
  shareSheetHandler = typeof handler === 'function' ? handler : null;
  return () => {
    if (shareSheetHandler === handler) {
      shareSheetHandler = null;
    }
  };
}

/**
 * Shares a text payload (or files) via the native OS multi-app share sheet
 * when supported; otherwise opens the in-app multi-option Share Modal
 * (WhatsApp, Copy, SMS, Email, Download), falling back to WhatsApp if no UI
 * handler is mounted.
 */
export async function shareWithOptions({
  title = 'મટિરિયલ લિસ્ટ',
  message = '',
  files = null,
  downloadFallback = null,
  showToast,
}) {
  const hasFiles = Array.isArray(files) && files.length > 0;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (hasFiles) {
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files });
        if (canShareFiles) {
          await navigator.share({
            title,
            ...(message ? { text: message } : {}),
            files,
          });
          return true;
        }
      } else {
        await navigator.share({ title, text: message });
        return true;
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        return false;
      }
    }
  }

  if (shareSheetHandler) {
    shareSheetHandler({ title, message, files, downloadFallback, showToast });
    return true;
  }

  if (typeof downloadFallback === 'function') {
    downloadFallback();
    return true;
  }

  shareOnWhatsApp({ phone: '', message, showToast });
  return true;
}
