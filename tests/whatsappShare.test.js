import { describe, expect, it, vi } from 'vitest';
import {
  buildBedMaterialWhatsAppMessage,
  buildCurtainWhatsAppMessage,
  buildKarigarWhatsAppMessage,
  buildSofaWhatsAppMessage,
  shareOnWhatsApp,
} from '../src/utils/whatsappShare.js';

describe('whatsappShare builders & deep-link formatting', () => {
  it('builds sofa WhatsApp message including discount, balance due, and quoteNote', () => {
    const msg = buildSofaWhatsAppMessage(
      {
        date: '2026-12-04',
        customerName: 'Ramesh',
        serviceType: 'sofa',
        serviceLabel: 'સ્ટ્રક્ચર સાથે (Kurlon)',
        commission: 0,
        discount: 500,
        gst: 18,
        advance: 2000,
        status: 'confirmed',
        breakdown: [{ label: 'Size', value: '10 ft × ₹1950/ft', amount: 19500 }],
        totals: { sub: 19500, commission: 0, disc: 500, gstAmt: 3420, grand: 22420 },
      },
      { shopName: 'My Shop', shopPhone: '9876543210', quoteNote: 'Valid 15 days' }
    );

    expect(msg).toContain('*My Shop* — કોટેશન');
    expect(msg).toContain('ડિસ્કાઉન્ટ: -₹500.00');
    expect(msg).toContain('બાકી રકમ (Balance): ₹20,420.00');
    expect(msg).toContain('_Valid 15 days_');
    expect(msg).toContain('📞 9876543210');
  });

  it('builds multi-window curtain WhatsApp message including quoteNote', () => {
    const msg = buildCurtainWhatsAppMessage(
      {
        customer: { name: 'Kiran', date: '2026-12-04' },
        typeName: 'કુલ 2 બારી / રૂમ પડદા',
        windows: [
          {
            roomName: 'હોલ',
            typeName: 'આઇલેટ પડદા',
            measurements: { height: 84, width: 60 },
            items: [{ label: 'પાઇપ ખર્ચ', value: 150 }],
            subtotal: 150,
          },
        ],
        subtotal: 150,
        commissionAmt: 0,
        gstAmt: 0,
        discount: 0,
        advance: 50,
        grandTotal: 150,
      },
      { shopName: 'My Shop', shopPhone: '9876543210', quoteNote: 'Curtain note' }
    );

    expect(msg).toContain('*My Shop* — પડદા કોટેશન');
    expect(msg).toContain('હોલ');
    expect(msg).toContain('_Curtain note_');
    expect(msg).toContain('બાકી રકમ (Balance): ₹100');
  });

  it('builds bed material WhatsApp message cleanly', () => {
    const msg = buildBedMaterialWhatsAppMessage(
      {
        mode: 'bed',
        bed: {
          lengthFt: 6,
          widthFt: 5,
          pattaHeightInches: 13,
          designLabel: 'સિમ્પલ બેડ (+12")',
          bedCount: 1,
          panoInches: 54,
          stripWidthInches: 18,
          kapadMeters: 4.5,
          kapadBatches: [],
          foam1Sheets: 1,
          foamPieces: [],
          fevicolLiters: 1,
          staplerBoxes: 2,
        },
      },
      { shopName: 'My Shop' }
    );

    expect(msg).toContain('*My Shop — બેડ મટિરિયલ શીટ*');
    expect(msg).toContain('4.50 મી.');
  });

  it('normalizes 10-digit and 0-prefixed 11-digit Indian phone numbers in shareOnWhatsApp', () => {
    const opened = [];
    const origWindow = globalThis.window;
    globalThis.window = {
      open: vi.fn((url) => opened.push(url)),
    };

    try {
      shareOnWhatsApp({ phone: '98765 43210', message: 'hi' });
      shareOnWhatsApp({ phone: '09876543210', message: 'hi' });
      shareOnWhatsApp({ phone: '', message: 'hi' });
    } finally {
      globalThis.window = origWindow;
    }

    expect(opened[0]).toBe('https://wa.me/919876543210?text=hi');
    expect(opened[1]).toBe('https://wa.me/919876543210?text=hi');
    expect(opened[2]).toBe('https://wa.me/?text=hi');
  });

  it('includes customerName in Karigar sheets and supports multi-bed consolidated export', () => {
    const sofaMsg = buildKarigarWhatsAppMessage({
      purpose: 'full_sofa',
      sections: [{ id: 'p1', type: 'straight', label: 'સોફો', seatFt: 6 }],
      handleCount: 2,
      totalSofaFeet: 8,
      kapad: {
        bethakMeters: 2,
        tekoMeters: 1.5,
        handleMeters: 2,
        totalMeters: 5.5,
        handleCount: 2,
        bethakItems: [{ label: 'સોફો', totalInches: 77, meters: 2 }],
        tekoPacked: { lane1: [], lane2: [], lane1Sum: 0, lane2Sum: 0 },
      },
      customerName: 'રમેશભાઈ પટેલ',
      settings: { shopName: 'My Shop' },
    });
    expect(sofaMsg).toContain('👤 ગ્રાહક: રમેશભાઈ પટેલ');

    const multiBedMsg = buildBedMaterialWhatsAppMessage(
      {
        mode: 'multi',
        customerName: 'રમેશભાઈ પટેલ',
        entries: [
          {
            roomName: 'માસ્ટર રૂમ',
            workLabel: 'બેડ + બેડ-બેક',
            materialType: 'kapad',
            kapadMeters: 7.2,
            foam1Sheets: 3,
            foam2Qty: 2,
            foam2SheetSize: '6x5',
            sizeSummary: 'માસ્ટર રૂમ: 2 બેડ',
          },
        ],
        summary: {
          totalKapadOnlyMeters: 7.2,
          totalLeatherMeters: 0,
          totalFoam1Sheets: 3,
          totalFoam2Sheets: 2,
          totalFevicolLiters: 4,
          totalStaplerBoxes: 6,
        },
      },
      { shopName: 'My Shop' }
    );
    expect(multiBedMsg).toContain('👤 ગ્રાહક: રમેશભાઈ પટેલ');
    expect(multiBedMsg).toContain('માસ્ટર રૂમ');
    expect(multiBedMsg).toContain('કુલ કાપડ: *7.20 મી.*');
  });
});
