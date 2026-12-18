import { fmt, fmtCurtain, num } from './formatters.js';
import { buildKarigarSheetData } from './karigarSheet.js';
import { formatMattressWarrantyLabel } from './settings.js';
import { shareWithOptions } from './whatsappShare.js';
import { logError } from './logger.js';

function splitGraphemes(str) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('gu', { granularity: 'grapheme' });
    return Array.from(seg.segment(str), (s) => s.segment);
  }
  return Array.from(str);
}

function truncateCanvasText(ctx, text, maxWidth) {
  const str = String(text || '');
  if (!str || ctx.measureText(str).width <= maxWidth) return str;
  const graphemes = splitGraphemes(str);
  let out = '';
  for (let i = 0; i < graphemes.length; i += 1) {
    const next = out + graphemes[i];
    if (ctx.measureText(`${next}…`).width > maxWidth) {
      return out ? `${out}…` : graphemes[0];
    }
    out = next;
  }
  return out;
}

function wrapCanvasText(ctx, text, maxWidth) {
  const str = String(text || '');
  if (!str) return [''];
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  words.forEach((word) => {
    const candidate = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      if (ctx.measureText(word).width <= maxWidth) {
        cur = word;
      } else {
        // Wrap overly long unspaced token at grapheme boundaries
        const graphemes = splitGraphemes(word);
        let chunk = '';
        graphemes.forEach((g) => {
          const next = chunk + g;
          if (ctx.measureText(next).width <= maxWidth) {
            chunk = next;
          } else {
            if (chunk) lines.push(chunk);
            chunk = g;
          }
        });
        cur = chunk;
      }
    }
  });
  if (cur) lines.push(cur);
  return lines.length > 0 ? lines : [str];
}

/**
 * Renders a structured quotation onto high-DPI HTML5 Canvas pages so that
 * Gujarati Unicode characters, English text, and ₹ symbols render crisply in jsPDF.
 */
async function renderInvoiceToPDF({
  title,
  subtitle,
  shopPhone,
  shopAddress,
  metaRows,
  tableHeaders,
  rows,
  totalLines,
  grandTotalLabel,
  grandTotalValue,
  accentHex,
  footerNote,
  fileName,
  showToast,
  outputMode = 'download',
  shareTitle = '',
  shareText = '',
}) {
  let JsPDF = typeof window !== 'undefined' && window.jspdf ? window.jspdf.jsPDF : null;
  if (!JsPDF) {
    try {
      const mod = await import('jspdf');
      JsPDF = mod.jsPDF || mod.default?.jsPDF || mod.default || null;
    } catch {
      JsPDF = null;
    }
  }
  if (!JsPDF) {
    if (showToast) {
      showToast('PDF લાઇબ્રેરી ઉપલબ્ધ નથી — પ્રિન્ટ પ્રિવ્યૂ ખૂલી રહ્યું છે.');
    }
    window.print();
    return;
  }

  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font readiness rejection and continue drawing
      }
    }
    // A4 at 150 DPI equivalent: 1240 x 1754 px
    const W = 1240;
    const H = 1754;
    const MARGIN_X = 80;
    const CONTENT_W = W - MARGIN_X * 2;
    const FONT_SANS = '"Noto Sans Gujarati", "Shruti", "Gujarati Sangam MN", "DM Sans", sans-serif';
    const FONT_SERIF = FONT_SANS;

    const pages = [];
    let canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    let ctx = canvas.getContext('2d');

    const initPage = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      // Top accent bar
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, W, 14);
    };

    const nextPage = () => {
      pages.push(canvas);
      canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      ctx = canvas.getContext('2d');
      initPage();
      return 80;
    };

    initPage();
    let y = 74;

    // Header Title
    ctx.fillStyle = accentHex;
    ctx.font = `700 44px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, W / 2, y);
    y += 34;

    ctx.fillStyle = '#6b6760';
    ctx.font = `500 20px ${FONT_SANS}`;
    ctx.fillText(subtitle, W / 2, y);

    if (shopPhone || shopAddress) {
      y += 28;
      ctx.fillStyle = '#8a857e';
      ctx.font = `400 18px ${FONT_SANS}`;
      const contactLine = [shopPhone, shopAddress].filter(Boolean).join('  ·  ');
      ctx.fillText(contactLine, W / 2, y);
    }

    y += 28;
    ctx.strokeStyle = '#e8e5de';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y);
    ctx.lineTo(W - MARGIN_X, y);
    ctx.stroke();
    y += 40;

    // Metadata box
    ctx.textAlign = 'left';
    const colW = CONTENT_W / 2;
    for (let i = 0; i < metaRows.length; i += 2) {
      const left = metaRows[i];
      const right = metaRows[i + 1];

      if (left) {
        ctx.fillStyle = '#8a857e';
        ctx.font = `500 17px ${FONT_SANS}`;
        ctx.fillText(left.label, MARGIN_X, y);
        ctx.fillStyle = '#1a1917';
        ctx.font = `600 22px ${FONT_SANS}`;
        ctx.fillText(truncateCanvasText(ctx, left.value || '—', colW - 20), MARGIN_X, y + 28);
      }

      if (right) {
        ctx.fillStyle = '#8a857e';
        ctx.font = `500 17px ${FONT_SANS}`;
        ctx.fillText(right.label, MARGIN_X + colW + 20, y);
        ctx.fillStyle = '#1a1917';
        ctx.font = `600 22px ${FONT_SANS}`;
        ctx.fillText(
          truncateCanvasText(ctx, right.value || '—', colW - 20),
          MARGIN_X + colW + 20,
          y + 28
        );
      }

      y += 66;
    }

    y += 12;

    // Table Header
    const drawTableHeader = (curY) => {
      ctx.fillStyle = '#f5f4f0';
      ctx.fillRect(MARGIN_X, curY, CONTENT_W, 46);
      ctx.fillStyle = '#6b6760';
      ctx.font = `600 18px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.fillText(tableHeaders[0], MARGIN_X + 16, curY + 30);
      ctx.fillText(tableHeaders[1], MARGIN_X + 430, curY + 30);
      ctx.textAlign = 'right';
      ctx.fillText(tableHeaders[2], W - MARGIN_X - 16, curY + 30);
      return curY + 56;
    };

    y = drawTableHeader(y);

    // Table Rows
    rows.forEach((row) => {
      if (y > H - 260) {
        y = nextPage();
        y = drawTableHeader(y);
      }

      if (row.header) {
        ctx.fillStyle = '#ecfdf5';
        ctx.fillRect(MARGIN_X, y - 4, CONTENT_W, 40);
        ctx.fillStyle = accentHex;
        ctx.font = `700 20px ${FONT_SANS}`;
        ctx.textAlign = 'left';
        ctx.fillText(truncateCanvasText(ctx, row.label || '', CONTENT_W - 32), MARGIN_X + 16, y + 24);
        y += 46;
        return;
      }

      ctx.font = '400 19px ' + FONT_SANS;
      const detailsText = String(row.details || '');
      const detailLines = wrapCanvasText(ctx, detailsText, 480);
      const rowHeight = Math.max(46, detailLines.length * 26 + 20);

      if (y + rowHeight > H - 220) {
        y = nextPage();
        y = drawTableHeader(y);
      }

      ctx.fillStyle = row.info ? '#8a857e' : '#1a1917';
      ctx.font = `${row.info ? '400' : '500'} 20px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.fillText(truncateCanvasText(ctx, row.label || '', 398), MARGIN_X + 16, y + 24);

      ctx.fillStyle = '#6b6760';
      ctx.font = `400 19px ${FONT_SANS}`;
      detailLines.forEach((dl, idx) => {
        ctx.fillText(dl, MARGIN_X + 430, y + 24 + idx * 26);
      });

      ctx.fillStyle = '#1a1917';
      ctx.font = `600 20px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText(row.amount || '', W - MARGIN_X - 16, y + 24);

      ctx.strokeStyle = '#efede8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y + rowHeight - 6);
      ctx.lineTo(W - MARGIN_X, y + rowHeight - 6);
      ctx.stroke();

      y += rowHeight;
    });

    const neededTotalsHeight = 24 + totalLines.length * 42 + 165;
    if (y > H - neededTotalsHeight) {
      y = nextPage();
    }

    y += 24;

    // Totals block
    const totalsBoxX = W - MARGIN_X - 500;
    const totalsBoxW = 500;

    totalLines.forEach(([label, val]) => {
      ctx.fillStyle = '#6b6760';
      ctx.font = `500 21px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.fillText(label, totalsBoxX, y);

      ctx.fillStyle = '#1a1917';
      ctx.font = `600 21px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText(val, W - MARGIN_X, y);

      ctx.strokeStyle = '#e8e5de';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(totalsBoxX, y + 14);
      ctx.lineTo(W - MARGIN_X, y + 14);
      ctx.stroke();
      y += 42;
    });

    // Grand Total Bar
    y += 6;
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(totalsBoxX - 20, y - 28, totalsBoxW + 20, 62);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(totalsBoxX - 20, y - 28, totalsBoxW + 20, 62);

    ctx.fillStyle = '#1a1917';
    ctx.font = `700 23px ${FONT_SERIF}`;
    ctx.textAlign = 'left';
    ctx.fillText(grandTotalLabel, totalsBoxX - 4, y + 12);

    ctx.fillStyle = accentHex;
    ctx.font = `700 27px ${FONT_SERIF}`;
    ctx.textAlign = 'right';
    ctx.fillText(grandTotalValue, W - MARGIN_X - 10, y + 12);

    // Footer Note
    if (footerNote) {
      ctx.fillStyle = '#8a857e';
      ctx.font = `400 17px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(truncateCanvasText(ctx, footerNote, CONTENT_W), W / 2, H - 64);
    }

    pages.push(canvas);

    const doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    pages.forEach((pgCanvas, idx) => {
      if (idx > 0) doc.addPage();
      const imgData = pgCanvas.toDataURL('image/jpeg', 0.92);
      doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    });

    if (outputMode === 'share') {
      const pdfBlob = doc.output('blob');
      const pdfFile =
        typeof File !== 'undefined'
          ? new File([pdfBlob], fileName, { type: 'application/pdf' })
          : pdfBlob;
      await shareWithOptions({
        title: shareTitle || subtitle || title,
        message: shareText,
        files: [pdfFile],
        downloadFallback: () => {
          doc.save(fileName);
          if (showToast) showToast('PDF ડાઉનલોડ થઈ ગયું!');
        },
        showToast,
      });
      return;
    }

    doc.save(fileName);
    if (showToast) showToast('PDF ડાઉનલોડ થઈ ગયું!');
  } catch (err) {
    logError('PDF export error', err);
    if (showToast) showToast('PDF બનવામાં ભૂલ આવી — પ્રિન્ટ ખૂલી રહ્યું છે.');
    window.print();
  }
}

function buildCustomerPdfTotals({
  sub = 0,
  commAmt = 0,
  discAmt = 0,
  gstPct = null,
  gstAmt = 0,
  grand = 0,
  advance = 0,
  formatMoney,
}) {
  // Never expose internal commission on customer PDFs; fold into displayed subtotal if non-zero
  const displaySub = Math.round((num(sub) + num(commAmt)) * 100) / 100;
  const hasDisc = num(discAmt) > 0;
  const hasGst = (gstPct != null && num(gstPct) > 0) || num(gstAmt) > 0;
  const adv = Math.max(0, num(advance));
  const totalLines = [];

  if (hasDisc || hasGst || adv > 0) {
    totalLines.push(['પેટા-કુલ (Subtotal)', formatMoney(displaySub)]);
  }
  if (hasDisc) {
    totalLines.push(['− ડિસ્કાઉન્ટ (Discount)', `- ${formatMoney(discAmt)}`]);
  }
  if (hasGst) {
    totalLines.push([
      `+ જીએસટી (GST${gstPct != null ? ` ${num(gstPct)}%` : ''})`,
      formatMoney(gstAmt),
    ]);
  }

  let finalLabel = 'કુલ રકમ (Grand Total)';
  let finalValue = formatMoney(grand);
  if (adv > 0) {
    const balance = Math.max(0, num(grand) - adv);
    totalLines.push(
      ['કુલ રકમ (Grand Total)', formatMoney(grand)],
      ['એડવાન્સ / બાનું (Advance)', `- ${formatMoney(adv)}`]
    );
    finalLabel = 'બાકી રકમ (Balance Due)';
    finalValue = formatMoney(balance);
  }

  return { totalLines, finalLabel, finalValue };
}

export function exportSofaPDF(quote, showToast, settings, options = {}) {
  const t = quote.totals || {};
  const shopName = settings?.shopName || 'Sofa Nirman';
  const shopTagline = settings?.shopTagline || 'સોફા, બેડ અને પડદાનું વિશ્વસનીય ફર્નિશિંગ';

  const metaRows = [
    { label: 'ગ્રાહક (Customer)', value: quote.customerName || '—' },
    { label: 'તારીખ (Date)', value: quote.date || '—' },
    { label: 'ફોન નંબર (Phone)', value: quote.customerPhone || '—' },
    { label: 'સેવા (Service)', value: quote.serviceLabel || quote.serviceType || '—' },
  ];
  if (quote.deliveryDate) {
    metaRows.push({ label: 'ડિલિવરી તારીખ', value: quote.deliveryDate });
  }
  if (quote.fabricCode) {
    metaRows.push({ label: 'કાપડ / કલર કોડ', value: quote.fabricCode });
  }

  if (quote.serviceType === 'mattress') {
    if (quote.mattressCompanyName) {
      metaRows.push({
        label: 'ગાદલાની કંપની',
        value: quote.mattressCompanyName,
      });
    }
    metaRows.push(
      {
        label: 'ગાદલાની જાડાઈ',
        value: quote.mattressThickness === '4inch' ? '4 Inch' : '6 Inch',
      },
      {
        label: 'વોરંટી',
        value:
          quote.mattressWarrantyLabel ||
          formatMattressWarrantyLabel(
            quote.mattressWarranty,
            quote.mattressCompany,
            settings
          ),
      }
    );
  }

  const rows = (quote.breakdown || []).map((item) => ({
    label: item.label,
    details: item.value,
    amount: item.amount != null ? `₹ ${fmt(item.amount)}` : '',
    info: item.info,
    header: item.header,
  }));

  const {
    totalLines,
    finalLabel: sofaFinalLabel,
    finalValue: sofaFinalValue,
  } = buildCustomerPdfTotals({
    sub: t.sub,
    commAmt: t.commission,
    discAmt: t.disc || quote.discount || 0,
    gstPct: quote.gst || 0,
    gstAmt: t.gstAmt,
    grand: t.grand,
    advance: quote.advance,
    formatMoney: (val) => `₹ ${fmt(val)}`,
  });

  const custSanitized = (quote.customerName || 'customer').replace(/\s+/g, '_');

  renderInvoiceToPDF({
    title: shopName,
    subtitle: `${shopTagline} · #${quote.id || ''}`,
    shopPhone: settings?.shopPhone,
    shopAddress: settings?.shopAddress,
    metaRows,
    tableHeaders: ['વિગત (Item)', 'માપ / વિગત (Details)', 'રકમ (Amount)'],
    rows,
    totalLines,
    grandTotalLabel: sofaFinalLabel,
    grandTotalValue: sofaFinalValue,
    accentHex: '#059669',
    footerNote: settings?.quoteNote || 'આ કોમ્પ્યુટર દ્વારા જનરેટ કરેલ કોટેશન છે.',
    fileName: `quotation_${custSanitized}_${quote.id || Date.now()}.pdf`,
    showToast,
    outputMode: options.outputMode || 'download',
    shareTitle: options.shareTitle || `${shopName} — કોટેશન (${quote.customerName || 'ગ્રાહક'})`,
    shareText: options.shareText || '',
  });
}

export function shareSofaPDF(quote, showToast, settings, shareText = '') {
  return exportSofaPDF(quote, showToast, settings, {
    outputMode: 'share',
    shareText,
  });
}

export function exportCurtainPDF(quote, showToast, settings, options = {}) {
  const shopName = settings?.shopName || 'Sofa Nirman';
  const isMulti = Array.isArray(quote.windows) && quote.windows.length > 0;

  const metaRows = [
    { label: 'ગ્રાહક (Customer)', value: quote.customer?.name || '—' },
    { label: 'ફોન નંબર (Phone)', value: quote.customer?.phone || '—' },
    { label: 'તારીખ (Date)', value: quote.customer?.date || '—' },
    { label: 'પડદા પ્રકાર', value: quote.typeName || 'Curtain Quotation' },
  ];
  if (quote.deliveryDate) {
    metaRows.push({ label: 'ડિલિવરી તારીખ', value: quote.deliveryDate });
  }
  if (quote.fabricCode) {
    metaRows.push({ label: 'કાપડ / કલર કોડ', value: quote.fabricCode });
  }

  let rows = [];
  if (isMulti) {
    quote.windows.forEach((win, idx) => {
      rows.push({
        header: true,
        label: `${idx + 1}. ${win.roomName || `બારી ${idx + 1}`} — ${win.typeName} (${win.measurements?.height || 0}" × ${win.measurements?.width || 0}")`,
        details: '',
        amount: '',
      });
      (win.items || []).forEach((item) => {
        rows.push({
          label: item.label,
          details: '',
          amount: fmtCurtain(item.value),
        });
      });
    });
  } else {
    if (quote.measurements) {
      metaRows.push(
        {
          label: 'ઊંચાઈ × પહોળાઈ',
          value: `${quote.measurements.height || 0}" × ${quote.measurements.width || 0}"`,
        },
        {
          label: 'ચપટી (Fullness)',
          value: String(quote.measurements.fullness || '—'),
        }
      );
    }

    rows = (quote.items || []).map((item) => ({
      label: item.label,
      details: '',
      amount: fmtCurtain(item.value),
    }));
  }

  const {
    totalLines,
    finalLabel: curtainFinalLabel,
    finalValue: curtainFinalValue,
  } = buildCustomerPdfTotals({
    sub: quote.subtotal,
    commAmt: quote.commissionAmt,
    discAmt: quote.discount,
    gstPct: quote.adjustments?.gst,
    gstAmt: quote.gstAmt,
    grand: quote.grandTotal,
    advance: quote.advance,
    formatMoney: fmtCurtain,
  });

  const custSanitized = (quote.customer?.name || 'curtain').replace(/\s+/g, '_');

  renderInvoiceToPDF({
    title: shopName,
    subtitle: `પડદા એસ્ટિમેટ · ${quote.typeName || ''}`,
    shopPhone: settings?.shopPhone,
    shopAddress: settings?.shopAddress,
    metaRows,
    tableHeaders: ['વિગત (Item)', '', 'રકમ (Amount)'],
    rows,
    totalLines,
    grandTotalLabel: curtainFinalLabel,
    grandTotalValue: curtainFinalValue,
    accentHex: '#059669',
    footerNote: settings?.quoteNote || 'આ કોમ્પ્યુટર દ્વારા જનરેટ કરેલ કોટેશન છે.',
    fileName: `curtain_${custSanitized}_${quote.id || Date.now()}.pdf`,
    showToast,
    outputMode: options.outputMode || 'download',
    shareTitle: options.shareTitle || `${shopName} — પડદા કોટેશન (${quote.customer?.name || 'ગ્રાહક'})`,
    shareText: options.shareText || '',
  });
}

export function shareCurtainPDF(quote, showToast, settings, shareText = '') {
  return exportCurtainPDF(quote, showToast, settings, {
    outputMode: 'share',
    shareText,
  });
}

export function exportCombinedCustomerPDF(group, showToast, settings, options = {}) {
  const shopName = settings?.shopName || 'Sofa Nirman';
  const shopTagline = settings?.shopTagline || 'સોફા, બેડ અને પડદાનું વિશ્વસનીય ફર્નિશિંગ';
  const items = Array.isArray(group?.items) ? group.items : [];

  const metaRows = [
    { label: 'ગ્રાહક (Customer)', value: group?.name || '—' },
    { label: 'ફોન નંબર (Phone)', value: group?.phone || '—' },
    {
      label: 'કુલ ઓર્ડર',
      value: `${items.length} (${group?.sofaCount || 0} સોફા · ${group?.curtainCount || 0} પડદા)`,
    },
    { label: 'છેલ્લી તારીખ', value: group?.latestDate || '—' },
  ];

  const rows = items.map((item, idx) => ({
    label: `${idx + 1}. ${item._service || 'સેવા'}`,
    details: `${item._kind === 'curtain' ? 'પડદા' : 'સોફા/બેડ'}${item._date ? ` · ${item._date}` : ''}${num(item._advance) > 0 ? ` · બાનું ₹${fmt(item._advance)}` : ''}`,
    amount: `₹ ${fmt(item._amount)}`,
  }));

  const totalLines = [['કુલ રકમ (Grand Total)', `₹ ${fmt(group?.total || 0)}`]];
  let finalLabel = 'કુલ રકમ (Grand Total)';
  let finalValue = `₹ ${fmt(group?.total || 0)}`;
  if (num(group?.advance) > 0) {
    totalLines.push(['મળેલ એડવાન્સ / બાનું', `- ₹ ${fmt(group.advance)}`]);
    finalLabel = 'બાકી રકમ (Balance Due)';
    finalValue = `₹ ${fmt(group?.balance || 0)}`;
  }

  const custSanitized = (group?.name || 'customer').replace(/\s+/g, '_');

  return renderInvoiceToPDF({
    title: shopName,
    subtitle: `${shopTagline} · સંયુક્ત બિલ`,
    shopPhone: settings?.shopPhone,
    shopAddress: settings?.shopAddress,
    metaRows,
    tableHeaders: ['સેવા / કામ', 'પ્રકાર અને તારીખ', 'રકમ (Amount)'],
    rows,
    totalLines,
    grandTotalLabel: finalLabel,
    grandTotalValue: finalValue,
    accentHex: '#059669',
    footerNote: settings?.quoteNote || 'આ કોમ્પ્યુટર દ્વારા જનરેટ કરેલ સંયુક્ત કોટેશન છે.',
    fileName: `combined_${custSanitized}_${Date.now()}.pdf`,
    showToast,
    outputMode: options.outputMode || 'download',
    shareTitle: options.shareTitle || `${shopName} — સંયુક્ત કોટેશન (${group?.name || 'ગ્રાહક'})`,
    shareText: options.shareText || '',
  });
}

export function shareCombinedCustomerPDF(group, showToast, settings, shareText = '') {
  return exportCombinedCustomerPDF(group, showToast, settings, {
    outputMode: 'share',
    shareText,
  });
}

export function exportKarigarPDF(params, showToast, options = {}) {
  const sheet = buildKarigarSheetData(params);
  const metaRows = [
    ...(sheet.customerName ? [{ label: 'ગ્રાહક', value: sheet.customerName }] : []),
    { label: 'કામ', value: sheet.workTitle },
    { label: 'કુલ માપ', value: sheet.sizeLine },
    { label: 'સોફાના ભાગ', value: sheet.compactParts },
    { label: 'ટેકો', value: sheet.caseLabel },
  ];

  const rows = [
    {
      header: true,
      label: `૧) કાપડ કટિંગ — ${sheet.totalMetersText}`,
      details: '',
      amount: '',
    },
  ];

  sheet.cuttingGroups.forEach((grp) => {
    grp.rows.forEach((r, idx) => {
      rows.push({
        label: idx === 0 ? `${grp.title} (${r.label})` : `   ↳ ${r.label}`,
        details: r.detail,
        amount: r.meters || (idx === 0 ? grp.totalMeters : ''),
      });
    });
  });

  if (sheet.materialRows.length > 0) {
    rows.push({
      header: true,
      label: '૨) જરૂરી મટિરિયલ',
      details: '',
      amount: '',
    });
    sheet.materialRows.forEach((item) => {
      rows.push({
        label: item.label,
        details: item.spec || '—',
        amount: item.qty,
      });
    });
  }

  renderInvoiceToPDF({
    title: sheet.shopName,
    subtitle: 'કારીગર કટિંગ શીટ',
    shopPhone: params?.settings?.shopPhone,
    shopAddress: params?.settings?.shopAddress,
    metaRows,
    tableHeaders: ['વિગત / ભાગ', 'માપ / સાઈઝ', 'જથ્થો'],
    rows,
    totalLines: [],
    grandTotalLabel: sheet.totalMetersLabel,
    grandTotalValue: sheet.totalMetersText,
    accentHex: '#1d7a5f',
    footerNote: 'કારીગર શીટ · 1 મીટર = 39 ઇંચ (54" પનો)',
    fileName: `karigar_sheet_${Date.now()}.pdf`,
    showToast,
    outputMode: options.outputMode || 'download',
    shareTitle: options.shareTitle || `${sheet.shopName} — કારીગર કટિંગ શીટ`,
    shareText: options.shareText || '',
  });
}

export function exportBedMaterialPDF(payload, settings, showToast, options = {}) {
  const mode = payload?.mode || 'bed';
  const shopName = settings?.shopName || 'Sofa Nirman';
  const customerMeta = payload?.customerName
    ? [{ label: 'ગ્રાહક', value: String(payload.customerName).trim() }]
    : [];

  if (mode === 'multi') {
    const entries = Array.isArray(payload?.entries) ? payload.entries : [];
    const summary = payload?.summary || {};
    const metaRows = [
      ...customerMeta,
      { label: 'કામ', value: `બેડ અને હેડબોર્ડ મટિરિયલ (${entries.length} ભાગ)` },
      { label: 'કુલ 1" સ્પંચ', value: `${summary.totalFoam1Sheets || 0} શીટ` },
      { label: 'કુલ 2" ફોમ', value: `${summary.totalFoam2Sheets || 0} શીટ` },
      { label: 'ફેવિકોલ · પિન', value: `${summary.totalFevicolLiters || 0} લિ. · ${summary.totalStaplerBoxes || 0} બોક્સ` },
    ];
    const rows = [];
    entries.forEach((entry, idx) => {
      const matWord = entry.materialType === 'leather' ? 'લેધર' : 'કાપડ';
      rows.push({
        header: true,
        label: `${idx + 1}. ${entry.roomName || entry.workLabel} (${entry.workLabel})`,
        details: entry.sizeSummary || '',
        amount: `${Number(entry.kapadMeters || 0).toFixed(2)} m`,
      });
      rows.push({
        label: `${matWord} (54" પનો)`,
        details: entry.foam1Sheets > 0 && entry.foam2Qty > 0
          ? `1" સ્પંચ: ${entry.foam1Sheets} શીટ · 2" ફોમ (${entry.foam2SheetSize || '3x6'}): ${entry.foam2Qty} શીટ`
          : entry.foam1Sheets > 0
          ? `1" સ્પંચ: ${entry.foam1Sheets} શીટ`
          : entry.foam2Qty > 0
          ? `2" ફોમ (${entry.foam2SheetSize || '3x6'}): ${entry.foam2Qty} શીટ`
          : '—',
        amount: `${Number(entry.kapadMeters || 0).toFixed(2)} m`,
      });
    });

    renderInvoiceToPDF({
      title: shopName,
      subtitle: 'બેડ અને હેડબોર્ડ સંયુક્ત મટિરિયલ શીટ',
      shopPhone: settings?.shopPhone,
      shopAddress: settings?.shopAddress,
      metaRows,
      tableHeaders: ['વિગત / રૂમ', 'ફોમ અને સામગ્રી', 'કાપડ / લેધર'],
      rows,
      totalLines: [],
      grandTotalLabel: 'કુલ જરૂરી કાપડ / લેધર',
      grandTotalValue: `${Number(summary.totalFabricAllMeters || 0).toFixed(2)} મીટર`,
      accentHex: '#059669',
      footerNote: 'બેડ અને હેડબોર્ડ સંયુક્ત મટિરિયલ શીટ · 1 મીટર = 39 ઇંચ',
      fileName: `bed_multi_material_${Date.now()}.pdf`,
      showToast,
      outputMode: options.outputMode || 'download',
      shareTitle: options.shareTitle || `${shopName} — બેડ મટિરિયલ શીટ`,
      shareText: options.shareText || '',
    });
    return;
  }

  if (mode === 'bedback') {
    const bb = payload.bedback || {};
    const matWord = bb.materialType === 'leather' ? 'લેધર' : 'કાપડ';
    const metaRows = [
      ...customerMeta,
      { label: 'કામ', value: `બેડ-બેક (${bb.typeLabel || ''}) · ${bb.bedbackCount || 1} નંગ` },
      { label: 'બેડ-બેક માપ', value: `${bb.widthInches || 0}" × ${bb.heightInches || 0}"` },
      { label: 'મટિરિયલ', value: bb.materialLabel || matWord },
    ];
    const rows = [
      {
        header: true,
        label: `૧) ${matWord} કટિંગ (54" પનો) — ${(bb.kapadMeters || 0).toFixed(2)} મીટર`,
        details: bb.isCustomKapad ? 'કસ્ટમ ઇનપુટ' : `${bb.totalKapadInches || 0}" ÷ 39`,
        amount: `${(bb.kapadMeters || 0).toFixed(2)} m`,
      },
    ];
    if (!bb.isCustomKapad) {
      const groups = bb.packed?.groupedRows || bb.packed?.cuttingRows || [];
      groups.forEach((grp) => {
        const grpHead = grp.repeatCount > 1
          ? `${grp.repeatCount} પટ્ટી × ${grp.alongInches}"`
          : `પટ્ટી ${grp.groupNo || grp.rowNo}`;
        const grpMeters = grp.totalMeters ?? grp.meters ?? 0;
        (grp.pieces || []).forEach((p, idx) => {
          const pieceName = p.totalCount > 1 ? `${p.totalCount} × ભાગ` : p.label;
          rows.push({
            label: idx === 0 ? `${grpHead}: ${pieceName}` : `   ↳ ${pieceName}`,
            details: `${p.across}" × ${p.along}"${p.rotated ? ' (આડો)' : ''}`,
            amount: idx === 0 ? `${grpMeters.toFixed(2)} m` : '',
          });
        });
      });
    }
    rows.push({
      header: true,
      label: `૨) ૨" ફોમ (${bb.foam2?.totalFoamSqft || 0} ચો.ફૂટ)`,
      details: `${bb.foam2?.totalFoamSqIn || 0} sq.in (0.5 શીટ રાઉન્ડ)`,
      amount: '',
    });
    (bb.foam2?.sheets || []).forEach((s) => {
      rows.push({
        label: `૨" ફોમ શીટ (${s.label})`,
        details: `${s.rawSheets} શીટ`,
        amount: `${s.sheetsNeeded} શીટ`,
      });
    });
    rows.push(
      { header: true, label: '૩) અન્ય જરૂરી સામગ્રી', details: '', amount: '' },
      { label: 'ફેવિકોલ (Fevicol)', details: '1 લિટર / બેડ-બેક', amount: `${bb.fevicolLiters || 0} લિટર` },
      { label: 'સ્ટેપલર પિન', details: '1 બોક્સ / બેડ-બેક', amount: `${bb.staplerBoxes || 0} બોક્સ` }
    );

    renderInvoiceToPDF({
      title: shopName,
      subtitle: `બેડ-બેક મટિરિયલ શીટ · ${bb.typeLabel || ''}`,
      shopPhone: settings?.shopPhone,
      shopAddress: settings?.shopAddress,
      metaRows,
      tableHeaders: ['વિગત / ભાગ', 'માપ / કટિંગ', 'જથ્થો'],
      rows,
      totalLines: [],
      grandTotalLabel: `કુલ જરૂરી ${matWord} (54" પનો)`,
      grandTotalValue: `${(bb.kapadMeters || 0).toFixed(2)} મીટર`,
      accentHex: '#059669',
      footerNote: 'બેડ-બેક મટિરિયલ શીટ · 1 મીટર = 39 ઇંચ (54" પનો) · ફોમ 0.5 શીટ રાઉન્ડિંગ',
      fileName: `bedback_material_${Date.now()}.pdf`,
      showToast,
      outputMode: options.outputMode || 'download',
      shareTitle: options.shareTitle || `${shopName} — બેડ-બેક મટિરિયલ શીટ`,
      shareText: options.shareText || '',
    });
    return;
  }

  if (mode === 'combine') {
    const c = payload.combine || {};
    const b = c.bed || {};
    const bb = c.bedback || {};
    const matWord = c.materialType === 'leather' ? 'લેધર' : 'કાપડ';
    const metaRows = [
      ...customerMeta,
      { label: 'કામ', value: 'બેડ + બેડ-બેક' },
      { label: 'બેડ માપ', value: `${b.lengthFt || 0}×${b.widthFt || 0} ફૂટ (${b.pattaHeightInches || 0}")` },
      { label: 'બેડ-બેક માપ', value: `${bb.typeLabel || ''} · ${bb.widthInches || 0}"×${bb.heightInches || 0}"` },
      { label: 'મટિરિયલ', value: c.materialLabel || matWord },
    ];
    const rows = [
      {
        header: true,
        label: `૧) સાથે 54" પનો કટિંગ — ${(c.combinedKapadMeters || 0).toFixed(2)} મીટર`,
        details: c.savedMeters > 0 ? `અલગ ${c.separateKapadMeters?.toFixed(2)}m · બચત ${c.savedMeters.toFixed(2)}m` : '',
        amount: `${(c.combinedKapadMeters || 0).toFixed(2)} m`,
      },
    ];
    (c.combinedPacked?.groupedRows || c.combinedPacked?.cuttingRows || []).forEach((grp) => {
      const grpHead = grp.repeatCount > 1
        ? `${grp.repeatCount} પટ્ટી × ${grp.alongInches}"`
        : `પટ્ટી ${grp.groupNo || grp.rowNo}`;
      const grpMeters = grp.totalMeters ?? grp.meters ?? 0;
      (grp.pieces || []).forEach((p, idx) => {
        const pieceName = p.totalCount > 1
          ? `${p.totalCount} × ${p.source === 'bed' ? 'બેડ' : 'ભાગ'}`
          : `${p.source === 'bed' ? 'બેડ' : 'ટેકો'}: ${p.label}`;
        rows.push({
          label: idx === 0 ? `${grpHead}: ${pieceName}` : `   ↳ ${pieceName}`,
          details: `${p.across}" × ${p.along}"${p.rotated ? ' (આડો)' : ''}`,
          amount: idx === 0 ? `${grpMeters.toFixed(2)} m` : '',
        });
      });
    });
    rows.push(
      { header: true, label: '૨) સ્પંચ અને ફોમ શીટ', details: '', amount: '' },
      { label: 'બેડ ૧" સ્પંચ (3×6)', details: `${b.totalFoamSqIn || 0} sq.in (0.5 રાઉન્ડ)`, amount: `${c.foam1Sheets || 0} શીટ` }
    );
    (c.foam2?.sheets || []).forEach((s) => {
      rows.push({
        label: `બેડ-બેક ૨" ફોમ (${s.label})`,
        details: `${s.rawSheets} શીટ`,
        amount: `${s.sheetsNeeded} શીટ`,
      });
    });
    rows.push(
      { header: true, label: '૩) અન્ય સામગ્રી', details: '', amount: '' },
      { label: 'ફેવિકોલ (Fevicol)', details: `બેડ + બેડ-બેક`, amount: `${c.fevicolLiters || 0} લિટર` },
      { label: 'સ્ટેપલર પિન', details: `બેડ (2) + બેડ-બેક (1)`, amount: `${c.staplerBoxes || 0} બોક્સ` }
    );

    renderInvoiceToPDF({
      title: shopName,
      subtitle: 'બેડ + બેડ-બેક (કમ્બાઇન) મટિરિયલ શીટ',
      shopPhone: settings?.shopPhone,
      shopAddress: settings?.shopAddress,
      metaRows,
      tableHeaders: ['વિગત / ભાગ', 'માપ / કટિંગ', 'જથ્થો'],
      rows,
      totalLines: [],
      grandTotalLabel: `કુલ જરૂરી ${matWord} (54" પનો)`,
      grandTotalValue: `${(c.combinedKapadMeters || 0).toFixed(2)} મીટર`,
      accentHex: '#059669',
      footerNote: 'બેડ + બેડ-બેક કમ્બાઇન શીટ · 1 મી. = 39" · 0.5 શીટ રાઉન્ડિંગ',
      fileName: `bed_combine_material_${Date.now()}.pdf`,
      showToast,
      outputMode: options.outputMode || 'download',
      shareTitle: options.shareTitle || `${shopName} — બેડ + બેડ-બેક શીટ`,
      shareText: options.shareText || '',
    });
    return;
  }

  const r = payload?.bed || payload || {};
  const metaRows = [
    ...customerMeta,
    { label: 'કામ', value: `બેડ મટિરિયલ (${r.bedCount || 1} નંગ)` },
    { label: 'બેડનું માપ', value: `${r.lengthFt || 0} × ${r.widthFt || 0} ફૂટ` },
    { label: 'મઢવાનો પટ્ટો', value: `${r.pattaHeightInches || 0}" (3 બાજુ)` },
    { label: 'ડિઝાઇન', value: r.designLabel || 'સિમ્પલ બેડ' },
  ];

  const rows = [
    {
      header: true,
      label: `૧) કાપડ કટિંગ (${r.panoInches || 54}" પનો) — ${(r.kapadMeters || 0).toFixed(2)} મીટર`,
      details: `${r.stripWidthInches || 0}" પટ્ટી · ${r.linesPerPano || 0} લાઇન/પનો`,
      amount: `${(r.kapadMeters || 0).toFixed(2)} m`,
    },
  ];

  (r.kapadBatches || []).forEach((batch) => {
    batch.pieces.forEach((p, idx) => {
      rows.push({
        label: idx === 0 ? `બેચ ${batch.batchNo}: ${p.label}` : `   ↳ ${p.label}`,
        details: `${r.stripWidthInches}" × (${p.baseInches}+${p.allowanceInches}) = ${p.totalInches}"`,
        amount: idx === 0 ? `${batch.meters.toFixed(2)} m` : '',
      });
    });
  });

  rows.push({
    header: true,
    label: `૨) ૧" સ્પંચ (3×6 ફૂટ શીટ) — ${r.foam1Sheets || 0} શીટ`,
    details: `${r.totalFoamSqIn || 0} sq.in ÷ 2592 = ${r.rawFoamSheets || 0}`,
    amount: `${r.foam1Sheets || 0} શીટ`,
  });

  (r.foamPieces || []).forEach((p) => {
    rows.push({
      label: p.label,
      details: `${p.heightInches}" × (${p.baseInches}+${p.allowanceInches}) = ${p.heightInches}" × ${p.lengthInches}"`,
      amount: `${p.sqIn} sq.in`,
    });
  });

  rows.push(
    {
      header: true,
      label: '૩) અન્ય જરૂરી સામગ્રી',
      details: '',
      amount: '',
    },
    {
      label: 'ફેવિકોલ (Fevicol)',
      details: '1 લિટર પ્રતિ બેડ',
      amount: `${r.fevicolLiters || 0} લિટર`,
    },
    {
      label: 'સ્ટેપલર પિન (Stapler Pin)',
      details: '2 બોક્સ પ્રતિ બેડ',
      amount: `${r.staplerBoxes || 0} બોક્સ`,
    }
  );

  renderInvoiceToPDF({
    title: shopName,
    subtitle: 'બેડ મટિરિયલ અને કટિંગ શીટ',
    shopPhone: settings?.shopPhone,
    shopAddress: settings?.shopAddress,
    metaRows,
    tableHeaders: ['વિગત / ભાગ', 'માપ / કટિંગ', 'જથ્થો'],
    rows,
    totalLines: [],
    grandTotalLabel: 'કુલ જરૂરી કાપડ (54" પનો)',
    grandTotalValue: `${(r.kapadMeters || 0).toFixed(2)} મીટર`,
    accentHex: '#059669',
    footerNote: 'બેડ મટિરિયલ શીટ · 1 મીટર = 39 ઇંચ (54" પનો) · સ્પંચ 0.5 શીટ રાઉન્ડિંગ',
    fileName: `bed_material_${Date.now()}.pdf`,
    showToast,
    outputMode: options.outputMode || 'download',
    shareTitle: options.shareTitle || `${shopName} — બેડ મટિરિયલ શીટ`,
    shareText: options.shareText || '',
  });
}
