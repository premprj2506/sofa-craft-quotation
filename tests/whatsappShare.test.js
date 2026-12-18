import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  buildBedMaterialWhatsAppMessage,
  buildCurtainWhatsAppMessage,
  buildKarigarWhatsAppMessage,
  buildSofaWhatsAppMessage,
  shareOnWhatsApp,
  shareWithOptions,
  registerShareSheetHandler,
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

  it('never leaks commission line in customer Sofa or Curtain WhatsApp messages', () => {
    const sofaMsg = buildSofaWhatsAppMessage(
      {
        date: '2026-12-18',
        customerName: 'Mahesh',
        serviceLabel: 'નવા સોફા',
        commission: 10,
        discount: 500,
        gst: 0,
        breakdown: [{ label: 'Sofa', value: '10 ft', amount: 10000 }],
        totals: { sub: 10000, commission: 1000, disc: 500, gstAmt: 0, grand: 10500 },
      },
      { shopName: 'Sofa Nirman' }
    );
    expect(sofaMsg).not.toContain('કમિશન');
    expect(sofaMsg).toContain('પેટા-કુલ (Subtotal): ₹11,000.00');
    expect(sofaMsg).toContain('*કુલ રકમ (Grand Total): ₹10,500.00*');

    const curtainMsg = buildCurtainWhatsAppMessage(
      {
        customer: { name: 'Mahesh', date: '2026-12-18' },
        typeName: 'આઇલેટ પડદા',
        items: [{ label: 'કાપડ', value: 2000 }],
        subtotal: 2000,
        commissionAmt: 200,
        gstAmt: 0,
        discount: 0,
        grandTotal: 2200,
      },
      { shopName: 'Sofa Nirman' }
    );
    expect(curtainMsg).not.toContain('કમિશન');
    expect(curtainMsg).toContain('પેટા-કુલ (Subtotal): ₹2,200');
    expect(curtainMsg).toContain('*કુલ રકમ (Grand Total): ₹2,200*');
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

    expect(msg).toBe(
      [
        '*બેડનું માપ : 6×5 ફૂટ*',
        'જરૂરી મટિરિયલ:',
        '* કુલ કાપડ : 4.50 મીટર',
        '* 1" સ્પંચ: 1 શીટ (3×6)',
        '* ફેવિકોલ: 1 લિટર',
        '* સ્ટેપલર પિન: 2 બોક્સ',
      ].join('\n')
    );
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
    expect(sofaMsg).toContain('*સોફાનું માપ : 8 ફૂટ · 2 હેન્ડલ*');
    expect(sofaMsg).toContain('જરૂરી મટિરિયલ (રમેશભાઈ પટેલ):');
    expect(sofaMsg).toContain('* કુલ કાપડ : 5.50 મીટર');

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
    expect(multiBedMsg).toContain('*બેડ / હેડબોર્ડ માપ : 1 ભાગ*');
    expect(multiBedMsg).toContain('જરૂરી મટિરિયલ (રમેશભાઈ પટેલ):');
    expect(multiBedMsg).toContain('* કુલ કાપડ : 7.20 મીટર');
    expect(multiBedMsg).toContain('* 1" સ્પંચ: 3 શીટ (3×6)');
    expect(multiBedMsg).toContain('* 2" ફોમ: 2 શીટ');
    expect(multiBedMsg).toContain('* ફેવિકોલ: 4 લિટર');
    expect(multiBedMsg).toContain('* સ્ટેપલર પિન: 6 બોક્સ');
  });

  describe('shareWithOptions', () => {
    const originalNavigator = globalThis.navigator;
    const originalWindow = globalThis.window;

    afterEach(() => {
      Object.defineProperty(globalThis, 'navigator', {
        value: originalNavigator,
        configurable: true,
      });
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    });

    it('uses native navigator.share sheet when available and ignores AbortError', async () => {
      const shareMock = vi.fn().mockResolvedValue(undefined);
      const openMock = vi.fn();
      Object.defineProperty(globalThis, 'navigator', {
        value: { share: shareMock },
        configurable: true,
      });
      Object.defineProperty(globalThis, 'window', {
        value: { open: openMock },
        configurable: true,
      });

      const shared = await shareWithOptions({
        title: 'મટિરિયલ લિસ્ટ',
        message: 'Test material',
      });
      expect(shared).toBe(true);
      expect(shareMock).toHaveBeenCalledWith({
        title: 'મટિરિયલ લિસ્ટ',
        text: 'Test material',
      });
      expect(openMock).not.toHaveBeenCalled();

      const abortErr = new Error('User cancelled');
      abortErr.name = 'AbortError';
      shareMock.mockRejectedValueOnce(abortErr);
      const cancelled = await shareWithOptions({
        title: 'મટિરિયલ લિસ્ટ',
        message: 'Test material',
      });
      expect(cancelled).toBe(false);
      expect(openMock).not.toHaveBeenCalled();
    });

    it('falls back to WhatsApp share picker when navigator.share is unavailable', async () => {
      const openMock = vi.fn();
      const showToast = vi.fn();
      Object.defineProperty(globalThis, 'navigator', {
        value: {},
        configurable: true,
      });
      Object.defineProperty(globalThis, 'window', {
        value: { open: openMock },
        configurable: true,
      });

      const ok = await shareWithOptions({
        title: 'મટિરિયલ લિસ્ટ',
        message: 'hello material',
        showToast,
      });
      expect(ok).toBe(true);
      expect(openMock).toHaveBeenCalledWith(
        'https://wa.me/?text=hello%20material',
        '_blank',
        'noopener,noreferrer'
      );
      expect(showToast).toHaveBeenCalledTimes(1);
    });

    it('invokes registered UI Share Modal handler on desktop fallback and supports file sharing', async () => {
      const modalSpy = vi.fn();
      const unsub = registerShareSheetHandler(modalSpy);

      try {
        Object.defineProperty(globalThis, 'navigator', {
          value: {},
          configurable: true,
        });

        await shareWithOptions({
          title: 'સોફા મટિરિયલ',
          message: 'demo message',
        });
        expect(modalSpy).toHaveBeenCalledTimes(1);
        expect(modalSpy.mock.calls[0][0].message).toBe('demo message');

        const shareMock = vi.fn().mockResolvedValue(undefined);
        const canShareMock = vi.fn().mockReturnValue(true);
        const fakeFile = new Blob(['pdf'], { type: 'application/pdf' });
        Object.defineProperty(globalThis, 'navigator', {
          value: { share: shareMock, canShare: canShareMock },
          configurable: true,
        });

        const sharedFile = await shareWithOptions({
          title: 'બિલ PDF',
          files: [fakeFile],
        });
        expect(sharedFile).toBe(true);
        expect(canShareMock).toHaveBeenCalledWith({ files: [fakeFile] });
        expect(shareMock).toHaveBeenCalledWith({
          title: 'બિલ PDF',
          files: [fakeFile],
        });
      } finally {
        unsub();
      }
    });
  });
});
