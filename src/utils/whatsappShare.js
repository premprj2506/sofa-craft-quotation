import { fmt, fmtCurtain, num } from './formatters.js';
import { getStatusMeta } from '../constants/orderStatus.js';
import { buildKarigarSheetData } from './karigarSheet.js';
import { formatMattressWarrantyLabel } from './settings.js';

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
  const shopName = settings?.shopName || 'Sofa Craft';
  const shopPhone = settings?.shopPhone ? `\n📞 ${settings.shopPhone}` : '';
  const t = quote.totals || {};

  const lines = [
    `*${shopName}* — કોટેશન`,
    `📅 તારીખ: ${quote.date || '—'}`,
    `👤 ગ્રાહક: ${quote.customerName || '—'}`,
    `🛠️ સેવા: ${quote.serviceLabel || quote.serviceType || '—'}`,
  ];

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
  const shopName = settings?.shopName || 'Sofa Craft';
  const isMulti = Array.isArray(quote.windows) && quote.windows.length > 0;

  const lines = [
    `*${shopName}* — પડદા કોટેશન`,
    `📅 તારીખ: ${quote.customer?.date || '—'}`,
    `👤 ગ્રાહક: ${quote.customer?.name || '—'}`,
    `🪟 પ્રકાર: ${quote.typeName || 'Curtains'}`,
  ];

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

export function buildKarigarWhatsAppMessage(params) {
  const sheet = buildKarigarSheetData(params);
  const lines = [
    `*${sheet.shopName} — કારીગર શીટ*`,
    ...(sheet.customerName ? [`👤 ગ્રાહક: ${sheet.customerName}`] : []),
    `કામ: ${sheet.workTitle} · ${sheet.sizeLine}`,
    `ટેકો: ${sheet.caseLabel}`,
    '',
    '*સોફાના ભાગ:*',
    ...sheet.parts.map((p) => `• ${p}`),
    '',
    sheet.isCover
      ? `*૧) કાપડ કટિંગ (કુલ ${sheet.totalMetersText}):*`
      : `*૧) કાપડ કટિંગ (કુલ ${sheet.totalMetersText}):*`,
  ];

  sheet.cuttingGroups.forEach((grp) => {
    if (grp.compactOneLine) {
      lines.push(`• *${grp.title}* — *${grp.totalMeters}* (${grp.compactOneLine})`);
      return;
    }
    lines.push(`• *${grp.title}* — *${grp.totalMeters}*`);
    grp.rows.forEach((row) => {
      const mText = row.meters && grp.rows.length > 1 ? ` (${row.meters})` : '';
      lines.push(`  - ${row.label}: ${row.detail}${mText}`);
    });
  });

  if (sheet.materialRows.length > 0) {
    lines.push('', '*૨) જરૂરી મટિરિયલ:*');
    sheet.materialRows.forEach((item) => {
      const note = item.spec ? ` (${item.spec})` : '';
      lines.push(`• ${item.label}: *${item.qty}*${note}`);
    });
  } else {
    lines.push('', `✅ *${sheet.totalMetersLabel}: ${sheet.totalMetersText}*`);
  }

  return lines.join('\n');
}

export function buildBedMaterialWhatsAppMessage(payload, settings) {
  const shopName = settings?.shopName || 'Sofa Craft';
  const customerLine = payload?.customerName
    ? [`👤 ગ્રાહક: ${String(payload.customerName).trim()}`]
    : [];
  const mode = payload?.mode || 'bed';

  if (mode === 'multi') {
    const entries = Array.isArray(payload?.entries) ? payload.entries : [];
    const summary = payload?.summary || {};
    const lines = [
      `*${shopName} — બેડ અને હેડબોર્ડ સંયુક્ત મટિરિયલ શીટ (${entries.length} ભાગ)*`,
      ...customerLine,
      '',
    ];
    entries.forEach((entry, idx) => {
      const matWord = entry.materialType === 'leather' ? 'લેધર' : 'કાપડ';
      lines.push(`*${idx + 1}. ${entry.roomName || entry.workLabel}* (${entry.workLabel})`);
      lines.push(`   • વિગત: ${entry.sizeSummary}`);
      lines.push(`   • ${matWord}: *${Number(entry.kapadMeters || 0).toFixed(2)} મી.*`);
      if (entry.foam1Sheets > 0) {
        lines.push(`   • 1" સ્પંચ: *${entry.foam1Sheets} શીટ*`);
      }
      if (entry.foam2Qty > 0) {
        lines.push(`   • 2" ફોમ (${entry.foam2SheetSize || '3x6'}): *${entry.foam2Qty} શીટ*`);
      }
    });
    lines.push('', '*કુલ જરૂરી મટિરિયલ સારાંશ:*');
    if (summary.totalKapadOnlyMeters > 0) {
      lines.push(`• કુલ કાપડ: *${summary.totalKapadOnlyMeters.toFixed(2)} મી.*`);
    }
    if (summary.totalLeatherMeters > 0) {
      lines.push(`• કુલ લેધર: *${summary.totalLeatherMeters.toFixed(2)} મી.*`);
    }
    if (summary.totalFoam1Sheets > 0) {
      lines.push(`• કુલ 1" સ્પંચ (3×6): *${summary.totalFoam1Sheets} શીટ*`);
    }
    if (summary.totalFoam2Sheets > 0) {
      lines.push(`• કુલ 2" ફોમ: *${summary.totalFoam2Sheets} શીટ*`);
    }
    lines.push(`• કુલ ફેવિકોલ: *${summary.totalFevicolLiters || 0} લિટર*`);
    lines.push(`• કુલ સ્ટેપલર પિન: *${summary.totalStaplerBoxes || 0} બોક્સ*`);
    return lines.join('\n');
  }

  if (mode === 'bedback') {
    const bb = payload.bedback || {};
    const matWord = bb.materialType === 'leather' ? 'લેધર' : 'કાપડ';
    const lines = [
      `*${shopName} — બેડ-બેક મટિરિયલ શીટ*`,
      ...customerLine,
      `🛏️ પ્રકાર: ${bb.typeLabel || ''} · ${bb.widthInches || 0}" × ${bb.heightInches || 0}" (${bb.bedbackCount || 1} નંગ)`,
      `🧵 મટિરિયલ: ${bb.materialLabel || matWord}`,
      '',
      `*૧) ${matWord} કટિંગ (54" પનો): ${bb.kapadMeters?.toFixed(2) || '0.00'} મી.*`,
    ];

    if (!bb.isCustomKapad) {
      const groups = bb.packed?.groupedRows || bb.packed?.cuttingRows || [];
      groups.forEach((grp) => {
        if (grp.repeatCount > 1) {
          lines.push(
            `• ${grp.repeatCount} પટ્ટી × ${grp.alongInches}": *${grp.totalMeters.toFixed(2)} મી.* (${grp.totalAlongInches}" ÷ 39)`
          );
          (grp.pieces || []).forEach((p) => {
            lines.push(
              `  - ${p.totalCount > 1 ? `${p.totalCount} × ભાગ` : p.label}: ${p.across}" × ${p.along}"${p.rotated ? ' (આડો)' : ''}`
            );
          });
        } else {
          lines.push(
            `• પટ્ટી ${grp.groupNo || grp.rowNo}: *${(grp.totalMeters ?? grp.meters).toFixed(2)} મી.* (${grp.alongInches}" ÷ 39)`
          );
          (grp.pieces || []).forEach((p) => {
            lines.push(
              `  - ${p.totalCount > 1 ? `${p.totalCount} × ભાગ` : p.label}: ${p.across}" × ${p.along}"${p.rotated ? ' (આડો)' : ''}`
            );
          });
        }
      });
    } else {
      lines.push(`• કસ્ટમ માપ: *${bb.kapadMeters?.toFixed(2) || '0.00'} મી.*`);
    }

    lines.push('', `*૨) ૨" ફોમ (${bb.foam2?.totalFoamSqft || 0} ચો.ફૂટ):*`);
    (bb.foam2?.sheets || []).forEach((s) => {
      lines.push(`• ${s.label} શીટ: *${s.sheetsNeeded} નંગ*`);
    });

    lines.push(
      '',
      '*૩) અન્ય સામગ્રી:*',
      `• ફેવિકોલ: *${bb.fevicolLiters || 0} લિટર*`,
      `• સ્ટેપલર પિન: *${bb.staplerBoxes || 0} બોક્સ*`
    );
    return lines.join('\n');
  }

  if (mode === 'combine') {
    const c = payload.combine || {};
    const b = c.bed || {};
    const bb = c.bedback || {};
    const matWord = c.materialType === 'leather' ? 'લેધર' : 'કાપડ';
    const lines = [
      `*${shopName} — બેડ + બેડ-બેક મટિરિયલ શીટ*`,
      ...customerLine,
      `🛏️ બેડ: ${b.lengthFt || 0}×${b.widthFt || 0} ફૂટ (${b.pattaHeightInches || 0}") · ${b.designLabel || ''}`,
      `🪟 બેડ-બેક: ${bb.typeLabel || ''} · ${bb.widthInches || 0}"×${bb.heightInches || 0}" · ${c.materialLabel || matWord}`,
      '',
      `*૧) કુલ ${matWord} (54" પનો): ${c.combinedKapadMeters?.toFixed(2) || '0.00'} મી.*`,
    ];

    if (c.savedMeters > 0) {
      lines.push(`✨ અલગ ${c.separateKapadMeters?.toFixed(2)}m કરતા *${c.savedMeters.toFixed(2)} મી. બચત*`);
    }

    (c.combinedPacked?.groupedRows || c.combinedPacked?.cuttingRows || []).forEach((grp) => {
      if (grp.repeatCount > 1) {
        lines.push(
          `• ${grp.repeatCount} પટ્ટી × ${grp.alongInches}": *${grp.totalMeters.toFixed(2)} મી.* (${grp.totalAlongInches}" ÷ 39)`
        );
      } else {
        lines.push(
          `• પટ્ટી ${grp.groupNo || grp.rowNo}: *${(grp.totalMeters ?? grp.meters).toFixed(2)} મી.* (${grp.alongInches}" ÷ 39)`
        );
      }
      (grp.pieces || []).forEach((p) => {
        const prefix = p.totalCount > 1
          ? `${p.totalCount} × ${p.source === 'bed' ? 'બેડ' : 'ભાગ'}`
          : `${p.source === 'bed' ? 'બેડ' : 'ટેકો'} (${p.label})`;
        lines.push(`  - ${prefix}: ${p.across}" × ${p.along}"${p.rotated ? ' (આડો)' : ''}`);
      });
    });

    lines.push(
      '',
      `*૨) સ્પંચ અને ફોમ:*`,
      `• બેડ ૧" સ્પંચ (3×6): *${c.foam1Sheets || 0} શીટ*`
    );
    (c.foam2?.sheets || []).forEach((s) => {
      lines.push(`• બેડ-બેક ૨" ફોમ (${s.label}): *${s.sheetsNeeded} શીટ*`);
    });

    lines.push(
      '',
      '*૩) અન્ય સામગ્રી:*',
      `• ફેવિકોલ: *${c.fevicolLiters || 0} લિટર*`,
      `• સ્ટેપલર પિન: *${c.staplerBoxes || 0} બોક્સ*`
    );
    return lines.join('\n');
  }

  // Default: 'bed'
  const r = payload?.bed || payload || {};
  const bedWord = r.bedCount > 1 ? ` (${r.bedCount} બેડ)` : '';
  const lines = [
    `*${shopName} — બેડ મટિરિયલ શીટ*`,
    ...customerLine,
    `🛏️ માપ: ${r.lengthFt || 0} × ${r.widthFt || 0} ફૂટ${bedWord}`,
    `📏 મઢવાનો પટ્ટો: ${r.pattaHeightInches || 0}" (3 બાજુ) · ${r.designLabel || ''}`,
    '',
    `*૧) કાપડ કટિંગ (${r.panoInches || 54}" પનો · ${r.kapadMeters?.toFixed(2) || '0.00'} મી.):*`,
  ];

  (r.kapadBatches || []).forEach((batch) => {
    lines.push(
      `• બેચ ${batch.batchNo}: *${batch.meters.toFixed(2)} મી.* (${batch.maxInches}" ÷ 39)`
    );
    batch.pieces.forEach((p) => {
      lines.push(
        `  - ${p.label}: ${r.stripWidthInches}" × (${p.baseInches}+${p.allowanceInches}) = ${p.totalInches}"`
      );
    });
  });

  lines.push(
    '',
    `*૨) ૧" સ્પંચ (3×6 શીટ): ${r.foam1Sheets || 0} શીટ*`
  );
  (r.foamPieces || []).forEach((p) => {
    lines.push(
      `  - ${p.label}: ${p.heightInches}" × (${p.baseInches}+${p.allowanceInches}) = ${p.heightInches}" × ${p.lengthInches}"`
    );
  });

  lines.push(
    '',
    '*૩) અન્ય સામગ્રી:*',
    `• ફેવિકોલ: *${r.fevicolLiters || 0} લિટર* (1 લિ./બેડ)`,
    `• સ્ટેપલર પિન: *${r.staplerBoxes || 0} બોક્સ* (2 બોક્સ/બેડ)`
  );

  return lines.join('\n');
}

export function buildCombinedCustomerWhatsAppMessage(group, settings) {
  const shopName = settings?.shopName || 'Sofa Craft';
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
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;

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
