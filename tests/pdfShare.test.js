import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareSofaPDF, shareCurtainPDF } from '../src/utils/pdfExport.js';

function installPdfEnvMocks({ canShareFiles = true } = {}) {
  const savedFiles = [];
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn((text) => ({ width: String(text || '').length * 8 })),
  };
  const fakeCanvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => fakeCtx),
    toDataURL: vi.fn(() => 'data:image/jpeg;base64,fake'),
  };

  class FakeJsPDF {
    addPage = vi.fn();
    addImage = vi.fn();
    output = vi.fn(() => new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    save = vi.fn((name) => savedFiles.push(name));
  }

  const shareMock = vi.fn().mockResolvedValue(undefined);
  const canShareMock = vi.fn(() => canShareFiles);

  Object.defineProperty(globalThis, 'document', {
    value: {
      createElement: vi.fn(() => fakeCanvas),
      fonts: { ready: Promise.resolve() },
    },
    configurable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: {
      jspdf: { jsPDF: FakeJsPDF },
      print: vi.fn(),
      open: vi.fn(),
    },
    configurable: true,
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: { share: shareMock, canShare: canShareMock },
    configurable: true,
  });

  return { savedFiles, shareMock, canShareMock };
}

describe('Direct PDF file sharing via OS Share Sheet', () => {
  const origDoc = globalThis.document;
  const origWin = globalThis.window;
  const origNav = globalThis.navigator;

  afterEach(() => {
    Object.defineProperty(globalThis, 'document', { value: origDoc, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: origWin, configurable: true });
    Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true });
  });

  it('shares generated sofa PDF File via navigator.share when file sharing is supported', async () => {
    const { savedFiles, shareMock, canShareMock } = installPdfEnvMocks({ canShareFiles: true });

    await shareSofaPDF(
      {
        id: '101',
        customerName: 'નરેશભાઈ',
        customerPhone: '7984083528',
        date: '2026-12-07',
        serviceLabel: 'સોફા બનાવટ',
        breakdown: [{ label: 'સિંગલ', value: '6 ફૂટ', amount: 11700 }],
        totals: { sub: 11700, commission: 0, disc: 0, gstAmt: 0, grand: 11700 },
      },
      undefined,
      { shopName: 'Sofa Nirman' },
      'Sample summary'
    );

    expect(canShareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);
    const callArg = shareMock.mock.calls[0][0];
    expect(callArg.files).toHaveLength(1);
    expect(callArg.files[0].type).toBe('application/pdf');
    expect(callArg.text).toBe('Sample summary');
    expect(savedFiles).toHaveLength(0);
  });

  it('falls back to downloading curtain PDF when file sharing is unsupported and no modal is mounted', async () => {
    const { savedFiles, shareMock } = installPdfEnvMocks({ canShareFiles: false });
    const showToast = vi.fn();

    await shareCurtainPDF(
      {
        id: '202',
        customer: { name: 'કમલેશભાઈ', date: '2026-12-07', phone: '9876543210' },
        typeName: 'આઇલેટ',
        items: [{ name: 'કાપડ', qty: 6, unit: 'મીટર', rate: 300, total: 1800 }],
        subTotal: 1800,
        discount: 0,
        gstAmount: 0,
        grandTotal: 1800,
      },
      showToast,
      { shopName: 'Sofa Nirman' }
    );

    expect(shareMock).not.toHaveBeenCalled();
    expect(savedFiles).toHaveLength(1);
    expect(savedFiles[0]).toMatch(/^curtain_.*202\.pdf$/);
    expect(showToast).toHaveBeenCalled();
  });
});
