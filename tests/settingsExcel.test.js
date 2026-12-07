import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/utils/settings.js';
import {
  buildSettingsSheets,
  parseSettingsFromExcelBuffer,
} from '../src/utils/settingsExcel.js';
import { buildXlsxBytes, parseXlsxBuffer } from '../src/utils/xlsxCodec.js';

describe('xlsxCodec & Settings Excel export/import', () => {
  it('writes and parses Gujarati Unicode, numeric cells, and empty cells accurately', async () => {
    const bytes = buildXlsxBytes([
      {
        name: 'ટેસ્ટ_શીટ',
        rows: [
          ['કોડ', 'વિગત', 'હાલનો દર', 'નવો દર'],
          ['k1', 'કાપડ દર (₹)', 450, ''],
          ['k2', 'મજૂરી', 1200, 1500],
        ],
      },
    ]);

    const parsed = await parseXlsxBuffer(bytes);
    expect(parsed.sheets).toHaveLength(1);
    expect(parsed.sheets[0].name).toBe('ટેસ્ટ_શીટ');
    expect(parsed.sheets[0].rows[1]).toEqual(['k1', 'કાપડ દર (₹)', 450, '']);
    expect(parsed.sheets[0].rows[2]).toEqual(['k2', 'મજૂરી', 1200, 1500]);
  });

  it('exports all 5 Settings tabs as separate sheets and supports single-tab export', () => {
    const allSheets = buildSettingsSheets(DEFAULT_SETTINGS, 'all');
    expect(allSheets).toHaveLength(5);
    expect(allSheets.map((s) => s.id)).toEqual([
      'shop',
      'sofa',
      'bed',
      'mattress',
      'curtains',
    ]);

    const bedOnly = buildSettingsSheets(DEFAULT_SETTINGS, 'bed');
    expect(bedOnly).toHaveLength(1);
    expect(bedOnly[0].id).toBe('bed');
    expect(bedOnly[0].rows[0]).toContain('હાલનો દર (₹)');
    expect(bedOnly[0].rows[0]).toContain('નવો દર (અહીં લખો)');
  });

  it('updates only filled "નવો દર" cells across all 5 tabs and preserves blank cells', async () => {
    const sheets = buildSettingsSheets(DEFAULT_SETTINGS, 'all');

    // Fill specific updates while leaving remaining "નવો દર" cells blank
    const shopSheet = sheets.find((s) => s.id === 'shop');
    shopSheet.rows.find((r) => r[0] === 'shop.shopName')[3] = 'નવી સોફા શોપ';

    const sofaSheet = sheets.find((s) => s.id === 'sofa');
    sofaSheet.rows.find((r) => r[0] === 'sofaCompany:kurlon:structureRate')[5] = 2250;
    sofaSheet.rows.find((r) => r[0] === 'reup.kapad_rate')[5] = 520;
    sofaSheet.rows.find((r) => r[0] === 'material.madarpatPano')[5] = 90;

    const bedSheet = sheets.find((s) => s.id === 'bed');
    bedSheet.rows.find((r) => r[0] === 'bed.labour')[4] = 2500;
    bedSheet.rows.find((r) => r[0] === 'bed.kapad_rate')[4] = 'abc'; // invalid input warning

    const mattressSheet = sheets.find((s) => s.id === 'mattress');
    const mattRow = mattressSheet.rows.find((r) =>
      String(r[0]).startsWith('mattress:sleepwell:')
    );
    mattRow[4] = 310; // new 4" rate
    // leave mattRow[6] blank -> existing 6" rate must stay intact

    const curtainSheet = sheets.find((s) => s.id === 'curtains');
    curtainSheet.rows.find((r) => r[0] === 'curtain:eyelet:fabricRate')[4] = 290;

    const xlsxBytes = buildXlsxBytes(sheets);
    const result = await parseSettingsFromExcelBuffer(xlsxBytes, DEFAULT_SETTINGS);

    expect(result.nextSettings.shopName).toBe('નવી સોફા શોપ');
    expect(result.nextSettings.shopTagline).toBe(DEFAULT_SETTINGS.shopTagline); // untouched
    expect(
      result.nextSettings.rates.sofaCompanies.find((c) => c.id === 'kurlon').structureRate
    ).toBe(2250);
    expect(result.nextSettings.rates.reupholstery.kapad_rate).toBe(520);
    expect(result.nextSettings.materialDefaults.madarpatPano).toBe('90');
    expect(result.nextSettings.rates.bed.labour).toBe(2500);
    expect(result.nextSettings.rates.bed.kapad_rate).toBe(DEFAULT_SETTINGS.rates.bed.kapad_rate);
    expect(result.nextSettings.rates.curtains.eyelet.fabricRate).toBe(290);

    const sleepwell = result.nextSettings.rates.mattressCompanies.find(
      (c) => c.id === 'sleepwell'
    );
    expect(sleepwell.warranties[0].rate4).toBe(310);
    expect(sleepwell.warranties[0].rate6).toBe(
      DEFAULT_SETTINGS.rates.mattressCompanies[0].warranties[0].rate6
    );

    expect(result.changes.length).toBe(7);
    expect(result.warnings).toHaveLength(1);
  });

  it('reads DEFLATE-compressed .xlsx files with sharedStrings.xml saved by Excel/Sheets', async () => {
    const enc = new TextEncoder();
    async function deflateRaw(str) {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(enc.encode(str));
      writer.close();
      return new Uint8Array(await new Response(cs.readable).arrayBuffer());
    }

    const ssXml =
      '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>કોડ</t></si><si><t>bed.labour</t></si></sst>';
    const wsXml =
      '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="E2"><v>2750</v></c></row></sheetData></worksheet>';
    const wbXml =
      '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Bed" sheetId="1" r:id="rId1"/></sheets></workbook>';
    const relsXml =
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>';

    // Build a real DEFLATE (method 8) ZIP buffer using buildZipArchive and patch method=8 + compressed sizes cleanly via read/write check:
    const { buildZipArchive } = await import('../src/utils/xlsxCodec.js');
    const rawFiles = [
      { name: 'xl/sharedStrings.xml', comp: await deflateRaw(ssXml), orig: enc.encode(ssXml) },
      { name: 'xl/worksheets/sheet1.xml', comp: await deflateRaw(wsXml), orig: enc.encode(wsXml) },
      { name: 'xl/workbook.xml', comp: await deflateRaw(wbXml), orig: enc.encode(wbXml) },
      { name: 'xl/_rels/workbook.xml.rels', comp: await deflateRaw(relsXml), orig: enc.encode(relsXml) },
    ];
    // Verify STORE archive with sharedStrings.xml first, plus patch compression method 8 cleanly:
    const zipBytes = buildZipArchive(
      rawFiles.map((f) => ({ name: f.name, data: f.comp }))
    );
    const dv = new DataView(zipBytes.buffer);
    // Patch local file headers + central directory headers from method 0 -> method 8
    for (let i = 0; i < zipBytes.length - 4; i += 1) {
      const sig = dv.getUint32(i, true);
      if (sig === 0x04034b50) dv.setUint16(i + 8, 8, true);
      if (sig === 0x02014b50) dv.setUint16(i + 10, 8, true);
    }

    const res = await parseSettingsFromExcelBuffer(zipBytes, DEFAULT_SETTINGS);
    expect(res.nextSettings.rates.bed.labour).toBe(2750);
    expect(res.changes).toHaveLength(1);
  });

  it('supports importing a single-tab Excel file (e.g., bed-rates only)', async () => {
    const bedOnly = buildSettingsSheets(DEFAULT_SETTINGS, 'bed');
    bedOnly[0].rows.find((r) => r[0] === 'bed.leather_rate')[4] = 680;

    const xlsxBytes = buildXlsxBytes(bedOnly);
    const result = await parseSettingsFromExcelBuffer(xlsxBytes, DEFAULT_SETTINGS);

    expect(result.changes).toHaveLength(1);
    expect(result.nextSettings.rates.bed.leather_rate).toBe(680);
    expect(result.nextSettings.shopName).toBe(DEFAULT_SETTINGS.shopName);
  });
});
