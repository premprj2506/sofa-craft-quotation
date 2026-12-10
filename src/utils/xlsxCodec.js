const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8');
const MAX_XLSX_BYTES = 5 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 200;
const MAX_INFLATED_BYTES = 20 * 1024 * 1024;
const MAX_COL_INDEX = 256;
const MAX_ROW_INDEX = 10000;
const FORBIDDEN_ATTR_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Standard CRC-32 table for ZIP archive entries
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU16(view, offset, val) {
  view.setUint16(offset, val & 0xffff, true);
}

function writeU32(view, offset, val) {
  view.setUint32(offset, val >>> 0, true);
}

function readU16(view, offset) {
  return view.getUint16(offset, true);
}

function readU32(view, offset) {
  return view.getUint32(offset, true);
}

/**
 * Packages `{ name, data: Uint8Array }` entries into a standard PKZIP archive
 * using STORE (compression method 0) and UTF-8 filename flags.
 */
export function buildZipArchive(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = textEncoder.encode(file.name);
    const dataBytes =
      file.data instanceof Uint8Array ? file.data : textEncoder.encode(String(file.data || ''));
    const sum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    writeU32(lv, 0, 0x04034b50); // signature
    writeU16(lv, 4, 20); // version needed
    writeU16(lv, 6, 0x0800); // UTF-8 filename flag
    writeU16(lv, 8, 0); // STORE
    writeU16(lv, 10, 0);
    writeU16(lv, 12, 0);
    writeU32(lv, 14, sum);
    writeU32(lv, 18, size);
    writeU32(lv, 22, size);
    writeU16(lv, 26, nameBytes.length);
    writeU16(lv, 28, 0);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    writeU32(cv, 0, 0x02014b50);
    writeU16(cv, 4, 20);
    writeU16(cv, 6, 20);
    writeU16(cv, 8, 0x0800);
    writeU16(cv, 10, 0);
    writeU16(cv, 12, 0);
    writeU16(cv, 14, 0);
    writeU32(cv, 16, sum);
    writeU32(cv, 20, size);
    writeU32(cv, 24, size);
    writeU16(cv, 28, nameBytes.length);
    writeU16(cv, 30, 0);
    writeU16(cv, 32, 0);
    writeU16(cv, 34, 0);
    writeU16(cv, 36, 0);
    writeU32(cv, 38, 0);
    writeU32(cv, 42, offset);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    offset += lfh.length + size;
  }

  let cdSize = 0;
  for (const part of centralParts) cdSize += part.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  writeU32(ev, 0, 0x06054b50);
  writeU16(ev, 4, 0);
  writeU16(ev, 6, 0);
  writeU16(ev, 8, files.length);
  writeU16(ev, 10, files.length);
  writeU32(ev, 12, cdSize);
  writeU32(ev, 16, offset);
  writeU16(ev, 20, 0);

  const totalSize = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

async function inflateRawBytes(compressed) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser does not support DecompressionStream for compressed .xlsx');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  writer.write(compressed).catch(() => undefined);
  writer.close().catch(() => undefined);
  const resp = new Response(ds.readable);
  const ab = await resp.arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Extracts entries from a ZIP archive (supports STORE method 0 and DEFLATE method 8).
 */
export async function readZipEntries(inputBytes) {
  const bytes =
    inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
  if (bytes.length > MAX_XLSX_BYTES) {
    throw new Error('Excel file exceeds 5 MB safety limit');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Locate End of Central Directory signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (readU32(view, i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid .xlsx archive (missing EOCD)');
  }

  const totalEntries = readU16(view, eocdOffset + 10);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error('Excel archive has too many entries');
  }
  let cdCursor = readU32(view, eocdOffset + 16);
  const entries = new Map();
  let totalInflatedBytes = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (cdCursor + 46 > bytes.length || readU32(view, cdCursor) !== 0x02014b50) {
      throw new Error('Corrupt .xlsx central directory');
    }
    const method = readU16(view, cdCursor + 10);
    const compSize = readU32(view, cdCursor + 20);
    const uncompSize = readU32(view, cdCursor + 24);
    const nameLen = readU16(view, cdCursor + 28);
    const extraLen = readU16(view, cdCursor + 30);
    const commentLen = readU16(view, cdCursor + 32);
    const localOffset = readU32(view, cdCursor + 42);

    if (uncompSize > MAX_INFLATED_BYTES || totalInflatedBytes + uncompSize > MAX_INFLATED_BYTES) {
      throw new Error('Excel archive exceeds decompressed safety limit');
    }
    if (cdCursor + 46 + nameLen > bytes.length) {
      throw new Error('Corrupt .xlsx filename entry');
    }

    const name = textDecoder.decode(
      bytes.subarray(cdCursor + 46, cdCursor + 46 + nameLen)
    );
    cdCursor += 46 + nameLen + extraLen + commentLen;

    if (localOffset + 30 > bytes.length || readU32(view, localOffset) !== 0x04034b50) continue;
    const lfNameLen = readU16(view, localOffset + 26);
    const lfExtraLen = readU16(view, localOffset + 28);
    const dataStart = localOffset + 30 + lfNameLen + lfExtraLen;
    if (dataStart + compSize > bytes.length) {
      throw new Error('Corrupt .xlsx entry bounds');
    }
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      totalInflatedBytes += rawSlice.length;
      if (totalInflatedBytes > MAX_INFLATED_BYTES) {
        throw new Error('Excel archive exceeds decompressed safety limit');
      }
      entries.set(name, rawSlice);
    } else if (method === 8) {
      const inflated = await inflateRawBytes(rawSlice);
      totalInflatedBytes += inflated.length;
      if (totalInflatedBytes > MAX_INFLATED_BYTES) {
        throw new Error('Excel archive exceeds decompressed safety limit');
      }
      entries.set(name, inflated);
    }
  }

  return entries;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(str) {
  return String(str ?? '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&');
}

function colIndexToLetters(idx) {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function colLettersToIndex(letters) {
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function sanitizeSheetName(raw, usedSet) {
  let clean = String(raw || 'Sheet')
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 31);
  if (!clean) clean = 'Sheet';
  let candidate = clean;
  let counter = 2;
  while (usedSet.has(candidate)) {
    const suffix = `_${counter}`;
    candidate = `${clean.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  usedSet.add(candidate);
  return candidate;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF064E3B"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
  </cellXfs>
</styleSheet>`;

function buildWorksheetXml(sheet) {
  const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
  const colWidths = Array.isArray(sheet.colWidths) ? sheet.colWidths : [];
  const editableCols = new Set(Array.isArray(sheet.editableCols) ? sheet.editableCols : []);

  const colsXml =
    colWidths.length > 0
      ? `<cols>${colWidths
          .map(
            (w, i) =>
              `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
          )
          .join('')}</cols>`
      : '';

  const rowsXml = rows
    .map((row, rIdx) => {
      const rNum = rIdx + 1;
      const isHeader = rIdx === 0;
      const cellsXml = row
        .map((val, cIdx) => {
          const ref = `${colIndexToLetters(cIdx)}${rNum}`;
          const styleId = isHeader ? 1 : editableCols.has(cIdx) ? 2 : 0;
          if (val === null || val === undefined || val === '') {
            return `<c r="${ref}" s="${styleId}"/>`;
          }
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" s="${styleId}" t="n"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
            String(val)
          )}</t></is></c>`;
        })
        .join('');
      const htAttr = isHeader ? ' ht="24" customHeight="1"' : ' ht="20" customHeight="1"';
      return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>
  <pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

/**
 * Generates an OpenXML `.xlsx` binary (`Uint8Array`) from one or more sheets.
 */
export function buildXlsxBytes(sheets = []) {
  const usedNames = new Set();
  const normalizedSheets = (sheets.length > 0 ? sheets : [{ name: 'Sheet1', rows: [] }]).map(
    (s, idx) => ({
      ...s,
      safeName: sanitizeSheetName(s.name || `Sheet${idx + 1}`, usedNames),
      sheetId: idx + 1,
      rId: `rId${idx + 1}`,
      target: `worksheets/sheet${idx + 1}.xml`,
    })
  );

  const stylesRelId = `rId${normalizedSheets.length + 1}`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${normalizedSheets
    .map(
      (s) =>
        `<Override PartName="/xl/${s.target}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${normalizedSheets
      .map(
        (s) =>
          `<sheet name="${escapeXml(s.safeName)}" sheetId="${s.sheetId}" r:id="${s.rId}"/>`
      )
      .join('')}
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${normalizedSheets
    .map(
      (s) =>
        `<Relationship Id="${s.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="${s.target}"/>`
    )
    .join('')}
  <Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const zipFiles = [
    { name: '[Content_Types].xml', data: textEncoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: textEncoder.encode(rootRelsXml) },
    { name: 'xl/workbook.xml', data: textEncoder.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: textEncoder.encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: textEncoder.encode(STYLES_XML) },
    ...normalizedSheets.map((s) => ({
      name: `xl/${s.target}`,
      data: textEncoder.encode(buildWorksheetXml(s)),
    })),
  ];

  return buildZipArchive(zipFiles);
}

export function buildXlsxBlob(sheets = []) {
  return new Blob([buildXlsxBytes(sheets)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function parseAttributes(attrStr) {
  const attrs = {};
  const re = /([a-zA-Z0-9_:]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    if (!FORBIDDEN_ATTR_KEYS.has(m[1])) {
      attrs[m[1]] = unescapeXml(m[2]);
    }
  }
  return attrs;
}

function extractTextContent(xmlSnippet) {
  const parts = [];
  const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let m;
  while ((m = tRe.exec(xmlSnippet)) !== null) {
    parts.push(unescapeXml(m[1]));
  }
  return parts.join('');
}

function parseSharedStringsXml(xmlStr) {
  const list = [];
  const siRe = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRe.exec(xmlStr)) !== null) {
    list.push(extractTextContent(m[1]));
  }
  return list;
}

function parseWorksheetXml(xmlStr, sharedStrings = []) {
  const rowsMap = new Map();
  let maxRow = 0;

  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRe.exec(xmlStr)) !== null) {
    const rowAttrs = parseAttributes(rm[1]);
    const rowIdx = rowAttrs.r ? Math.max(0, Number(rowAttrs.r) - 1) : maxRow;
    if (rowIdx >= MAX_ROW_INDEX) continue;
    maxRow = Math.max(maxRow, rowIdx + 1);
    const rowCells = rowsMap.get(rowIdx) || [];

    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    let fallbackCol = 0;
    while ((cm = cellRe.exec(rm[2])) !== null) {
      const cAttrs = parseAttributes(cm[1]);
      const inner = cm[2] || '';
      let colIdx = fallbackCol;
      if (cAttrs.r) {
        const colMatch = /^([A-Z]+)/i.exec(cAttrs.r);
        if (colMatch) {
          colIdx = colLettersToIndex(colMatch[1].toUpperCase());
        }
      }
      fallbackCol = colIdx + 1;
      if (colIdx < 0 || colIdx >= MAX_COL_INDEX) continue;

      const cellType = cAttrs.t || '';
      let value = '';
      if (cellType === 'inlineStr') {
        const isMatch = /<is(?:\s[^>]*)?>([\s\S]*?)<\/is>/.exec(inner);
        value = isMatch ? extractTextContent(isMatch[1]) : extractTextContent(inner);
      } else {
        const vMatch = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(inner);
        const rawVal = vMatch ? unescapeXml(vMatch[1]) : '';
        if (cellType === 's') {
          const ssIdx = Number(rawVal);
          value = Number.isInteger(ssIdx) && sharedStrings[ssIdx] !== undefined
            ? sharedStrings[ssIdx]
            : '';
        } else if (cellType === 'str' || cellType === 'e') {
          value = rawVal;
        } else if (cellType === 'b') {
          value = rawVal === '1';
        } else if (rawVal !== '') {
          const n = Number(rawVal);
          value = Number.isFinite(n) ? n : rawVal;
        }
      }

      rowCells[colIdx] = value;
    }
    rowsMap.set(rowIdx, rowCells);
  }

  const outRows = [];
  for (let r = 0; r < maxRow; r += 1) {
    outRows.push(rowsMap.get(r) || []);
  }
  return outRows;
}

/**
 * Parses an `.xlsx` buffer (`ArrayBuffer` or `Uint8Array`) into `{ sheets: [{ name, rows }] }`.
 */
export async function parseXlsxBuffer(buffer) {
  const entries = await readZipEntries(new Uint8Array(buffer));

  const sharedBytes = entries.get('xl/sharedStrings.xml');
  const sharedStrings = sharedBytes
    ? parseSharedStringsXml(textDecoder.decode(sharedBytes))
    : [];

  const wbBytes = entries.get('xl/workbook.xml');
  const relsBytes = entries.get('xl/_rels/workbook.xml.rels');
  if (!wbBytes) {
    throw new Error('Invalid .xlsx workbook (missing xl/workbook.xml)');
  }

  const wbXml = textDecoder.decode(wbBytes);
  const relsXml = relsBytes ? textDecoder.decode(relsBytes) : '';

  const relTargets = new Map();
  const relRe = /<Relationship\b([^>]*)\/?\s*>/g;
  let relM;
  while ((relM = relRe.exec(relsXml)) !== null) {
    const attrs = parseAttributes(relM[1]);
    if (attrs.Id && attrs.Target) {
      const cleanTarget = attrs.Target.replace(/^\/+/, '');
      relTargets.set(
        attrs.Id,
        cleanTarget.startsWith('xl/') ? cleanTarget : `xl/${cleanTarget}`
      );
    }
  }

  const sheets = [];
  const sheetRe = /<sheet\b([^>]*)\/?\s*>/g;
  let sm;
  while ((sm = sheetRe.exec(wbXml)) !== null) {
    const attrs = parseAttributes(sm[1]);
    const rId = attrs['r:id'] || '';
    const targetPath =
      relTargets.get(rId) || `xl/worksheets/sheet${sheets.length + 1}.xml`;
    const wsBytes = entries.get(targetPath);
    if (!wsBytes) continue;
    const rows = parseWorksheetXml(textDecoder.decode(wsBytes), sharedStrings);
    sheets.push({
      name: attrs.name || `Sheet${sheets.length + 1}`,
      rows,
    });
  }

  return { sheets };
}
