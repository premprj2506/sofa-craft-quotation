import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ServiceGrid from '../src/components/sofa/ServiceGrid';
import MaterialCalculator from '../src/components/sofa/MaterialCalculator';
import BedMaterialCalculator from '../src/components/sofa/BedMaterialCalculator';
import BedbackSectionForm from '../src/components/sofa/BedbackSectionForm';
import BedbackLayoutDiagram from '../src/components/sofa/BedbackLayoutDiagram';
import CurtainCalculator from '../src/components/curtains/CurtainCalculator';
import QuotationsList from '../src/components/quotations/QuotationsList';
import QuotationDetail from '../src/components/quotations/QuotationDetail';
import CurtainDetail from '../src/components/curtains/CurtainDetail';
import SettingsPage from '../src/components/common/SettingsPage';
import AiAssistantPage from '../src/components/ai/AiAssistantPage';
import App from '../src/App';
import StandardServiceForm from '../src/components/sofa/StandardServiceForm';
import ReupholsteryForm from '../src/components/sofa/ReupholsteryForm';
import BedForm from '../src/components/sofa/BedForm';
import CoverForm from '../src/components/sofa/CoverForm';
import MattressWizard from '../src/components/sofa/MattressWizard';
import AdjustmentsForm from '../src/components/sofa/AdjustmentsForm';
import LiveTotalsCard from '../src/components/sofa/LiveTotalsCard';
import QuotationPreview from '../src/components/quotations/QuotationPreview';
import MobileStickyBar from '../src/components/common/MobileStickyBar';
import LoginPage from '../src/components/common/LoginPage';
import CustomerForm from '../src/components/common/CustomerForm';
import HelpPage from '../src/components/common/HelpPage';
import { canAccessPage, parseAppHash } from '../src/utils/appRouting';
import { DEFAULT_SETTINGS } from '../src/utils/settings';
import { calculateBedbackMaterial } from '../src/utils/bedMaterialCalculator';

const noop = () => {};

const SAMPLE_SOFA_QUOTE = {
  id: '1001',
  customerName: 'નરેશભાઈ',
  customerPhone: '7984083528',
  date: '2026-12-07',
  deliveryDate: '2026-12-25',
  serviceType: 'sofa',
  serviceLabel: 'સ્ટ્રક્ચર સાથે મઢવા માટે (Kurlon)',
  breakdown: [{ label: 'સ્ટ્રક્ચર સાથે · Kurlon', value: '10 ft × ₹1950/ft', amount: 19500 }],
  totals: { sub: 19500, commission: 0, disc: 500, gstAmt: 0, grand: 19000 },
  commission: 0,
  gst: 0,
  discount: 500,
  advance: 5000,
  actualCost: 13500,
  costNote: 'કાપડ + ફોમ + મજૂરી',
  status: 'confirmed',
};

const SAMPLE_CURTAIN_QUOTE = {
  id: '2001',
  type: 'eyelet',
  typeName: 'આઇલેટ પડદા',
  roomName: 'હોલ',
  customer: { name: 'નરેશભાઈ', phone: '7984083528', date: '2026-12-07' },
  measurements: { height: 84, width: 60, fullness: 2 },
  items: [{ label: 'કાપડ ખર્ચ', value: 2400 }],
  subtotal: 2400,
  commissionAmt: 0,
  gstAmt: 0,
  discount: 0,
  advance: 0,
  actualCost: 1600,
  status: 'pending',
  grandTotal: 2400,
};

describe('Full component render & edge-case smoke suite', () => {
  it('renders ServiceGrid, QuotationsList, QuotationDetail, and CurtainDetail cleanly', () => {
    const homeHtml = renderToStaticMarkup(
      createElement(ServiceGrid, {
        onSelectService: noop,
        onNavigate: noop,
        totalQuotesCount: 2,
        shopName: 'Sofa Nirman',
        quotations: [SAMPLE_SOFA_QUOTE],
        curtainQuotations: [SAMPLE_CURTAIN_QUOTE],
        onViewQuote: noop,
        onViewCurtainQuote: noop,
        canInstallPwa: true,
        onInstallPwa: noop,
      })
    );
    expect(homeHtml).toContain('નવું કોટેશન અને ગણતરી');
    expect(homeHtml).toContain('નરેશભાઈ');
    expect(homeHtml).toContain('નામ કે ફોનથી જૂનું બિલ તરત શોધો');
    expect(homeHtml).toContain('એપ ઇન્સ્ટોલ કરો');

    const listHtml = renderToStaticMarkup(
      createElement(QuotationsList, {
        quotations: [SAMPLE_SOFA_QUOTE],
        curtainQuotations: [SAMPLE_CURTAIN_QUOTE],
        settings: DEFAULT_SETTINGS,
        onViewQuote: noop,
        onViewCurtainQuote: noop,
        onDuplicateQuote: noop,
        onDuplicateCurtainQuote: noop,
        onDeleteCurtainQuote: noop,
        onImportBackup: noop,
        onNewQuote: noop,
        showToast: vi.fn(),
      })
    );
    expect(listHtml).toContain('ગ્રાહક મુજબ સંયુક્ત');
    expect(listHtml).toContain('બેકઅપ / રિસ્ટોર');
    expect(listHtml).toContain('ફક્ત બાકી પેમેન્ટ');
    expect(listHtml).toContain('2026-12-25');
    expect(listHtml).toContain('નકલ');
    expect(listHtml).toContain('નોંધાયેલ નફો');
    expect(listHtml).toContain('નફો:');

    const endUserCloudListHtml = renderToStaticMarkup(
      createElement(QuotationsList, {
        quotations: [SAMPLE_SOFA_QUOTE],
        curtainQuotations: [SAMPLE_CURTAIN_QUOTE],
        settings: DEFAULT_SETTINGS,
        onViewQuote: noop,
        onViewCurtainQuote: noop,
        onDuplicateQuote: noop,
        onDuplicateCurtainQuote: noop,
        onDeleteCurtainQuote: noop,
        onImportBackup: noop,
        onNewQuote: noop,
        showToast: vi.fn(),
        user: { uid: 'user-1', email: 'staff@example.com' },
        isAdmin: false,
      })
    );
    expect(endUserCloudListHtml).not.toContain('બેકઅપ / રિસ્ટોર');
    expect(endUserCloudListHtml).toContain('નોંધાયેલ નફો');

    const sofaDetailHtml = renderToStaticMarkup(
      createElement(QuotationDetail, {
        quote: SAMPLE_SOFA_QUOTE,
        settings: DEFAULT_SETTINGS,
        onBack: noop,
        onEdit: noop,
        onDuplicate: noop,
        onDelete: noop,
        onUpdateQuoteMeta: noop,
        showToast: vi.fn(),
      })
    );
    expect(sofaDetailHtml).toContain('PDF શેર');
    expect(sofaDetailHtml).toContain('નરેશભાઈ');
    expect(sofaDetailHtml).toContain('જમા કરો');
    expect(sofaDetailHtml).toContain('નફો અને પડતર ખર્ચ હિસાબ (ફક્ત તમારા માટે)');
    expect(sofaDetailHtml).toContain('ચોખ્ખો નફો');
    expect(sofaDetailHtml).toContain('+₹ 5,500.00');
    expect(sofaDetailHtml).not.toContain('<div class="label">સ્ટેટસ</div>');

    const curtainDetailHtml = renderToStaticMarkup(
      createElement(CurtainDetail, {
        quote: SAMPLE_CURTAIN_QUOTE,
        settings: DEFAULT_SETTINGS,
        onBack: noop,
        onEdit: noop,
        onDuplicate: noop,
        onDelete: noop,
        onUpdateQuoteMeta: noop,
        showToast: vi.fn(),
      })
    );
    expect(curtainDetailHtml).toContain('PDF શેર');
    expect(curtainDetailHtml).toContain('આઇલેટ પડદા');
    expect(curtainDetailHtml).toContain('જમા કરો');
    expect(curtainDetailHtml).toContain('નફો અને પડતર ખર્ચ હિસાબ (ફક્ત તમારા માટે)');
    expect(curtainDetailHtml).toContain('ચોખ્ખો નફો');
    expect(curtainDetailHtml).not.toContain('<div class="label">સ્ટેટસ</div>');
    expect(curtainDetailHtml).toContain('+₹ 800.00');
  });

  it('renders MaterialCalculator, BedMaterialCalculator, CurtainCalculator, and SettingsPage cleanly', () => {
    const sofaMatHtml = renderToStaticMarkup(
      createElement(MaterialCalculator, {
        onBackToHome: noop,
        onSwitchCalculator: noop,
        onTransferToQuote: noop,
        settings: DEFAULT_SETTINGS,
        onUpdateMaterialDefaults: noop,
        showToast: vi.fn(),
        activeCustomerName: 'નરેશભાઈ',
      })
    );
    expect(sofaMatHtml).toContain('સોફા મટિરિયલ કેલ્ક્યુલેટર');
    expect(sofaMatHtml).toContain('અંદાજિત મટિરિયલ ખર્ચ');
    expect(sofaMatHtml).toContain('મટિરિયલ મોકલો');

    const bedMatHtml = renderToStaticMarkup(
      createElement(BedMaterialCalculator, {
        onBackToHome: noop,
        onSwitchCalculator: noop,
        onTransferToQuote: noop,
        onTransferBatchToQuote: noop,
        settings: DEFAULT_SETTINGS,
        showToast: vi.fn(),
        activeCustomerName: 'નરેશભાઈ',
      })
    );
    expect(bedMatHtml).toContain('બેડ અને હેડબોર્ડ મટિરિયલ');
    expect(bedMatHtml).toContain('અંદાજિત મટિરિયલ ખર્ચ');

    const curtainCalcHtml = renderToStaticMarkup(
      createElement(CurtainCalculator, {
        showToast: vi.fn(),
        onBackToHome: noop,
        onQuotesChange: noop,
        onAddToMainQuote: noop,
        savedCustomers: [],
        settings: DEFAULT_SETTINGS,
      })
    );
    expect(curtainCalcHtml).toContain('પડદા એસ્ટિમેટ');

    const settingsHtml = renderToStaticMarkup(
      createElement(SettingsPage, {
        settings: DEFAULT_SETTINGS,
        onSave: noop,
        onBack: noop,
        showToast: vi.fn(),
      })
    );
    expect(settingsHtml).toContain('આ ટેબ Excel');
    expect(settingsHtml).toContain('બધા ૫ ટેબ Excel');
    expect(settingsHtml).toContain('રેટ શીટ પ્રિન્ટ (A4)');
    expect(settingsHtml).toContain('Excel અપલોડ');
    expect(settingsHtml).toContain('rate-sheet-print-only');
    expect(settingsHtml).toContain('AI સહાયક (Google Gemini API)');

    const adminSettingsHtml = renderToStaticMarkup(
      createElement(SettingsPage, {
        settings: DEFAULT_SETTINGS,
        onSave: noop,
        onBack: noop,
        showToast: vi.fn(),
        user: { uid: 'admin-1', email: 'admin@example.com' },
        isAdmin: true,
      })
    );
    expect(adminSettingsHtml).toContain('બધા યુઝર્સના કોટેશન');

    const aiEndUserHtml = renderToStaticMarkup(
      createElement(AiAssistantPage, {
        settings: DEFAULT_SETTINGS,
        isAdmin: false,
        onBackToHome: noop,
        onOpenSettings: null,
        onApplySofaMaterial: noop,
        onApplyBedMaterial: noop,
        onApplyCurtains: noop,
        onSetCustomer: noop,
        showToast: vi.fn(),
      })
    );
    expect(aiEndUserHtml).toContain('AI સહાયક');
    expect(aiEndUserHtml).toContain('ચિઠ્ઠી / વોઇસ સ્કેનર');
    expect(aiEndUserHtml).toContain('રૂમ ફોટો કલર સલાહ');
    expect(aiEndUserHtml).not.toContain('Gemini AI (સર્વર)');
    expect(aiEndUserHtml).not.toContain('વપરાશ:');

    const aiAdminHtml = renderToStaticMarkup(
      createElement(AiAssistantPage, {
        settings: DEFAULT_SETTINGS,
        isAdmin: true,
        onBackToHome: noop,
        onOpenSettings: noop,
        onApplySofaMaterial: noop,
        onApplyBedMaterial: noop,
        onApplyCurtains: noop,
        onSetCustomer: noop,
        showToast: vi.fn(),
      })
    );
    expect(aiAdminHtml).toContain('Gemini AI (સર્વર)');
    expect(aiAdminHtml).toContain('વપરાશ:');

    const stickyHtml = renderToStaticMarkup(
      createElement(MobileStickyBar, {
        label: 'કુલ કાપડ',
        value: '11.33 મીટર',
        secondaryActionLabel: 'મોકલો',
        secondaryIcon: 'share',
        onSecondaryAction: noop,
        actionLabel: 'કોટેશન →',
        onAction: noop,
      })
    );
    expect(stickyHtml).toContain('msb-sec-btn');
    expect(stickyHtml).toContain('મોકલો');
  });

  it('renders BedbackSectionForm and BedbackLayoutDiagram across sidho, bhag, tanka, and custom modes', () => {
    const base = {
      materialType: 'kapad',
      widthInches: '72',
      heightInches: '26',
      bedbackCount: '1',
      sidhoMultiPart: true,
      sidhoParts: [
        { id: 'sp-1', width: '36', height: '26' },
        { id: 'sp-2', width: '36', height: '26' },
      ],
      bhagMode: 'equal',
      bhagPartWidth: '6',
      bhagPartHeight: '26',
      bhagCount: '12',
      bhagGroups: [
        { id: 'g1', count: '6', width: '6', height: '26' },
        { id: 'g2', count: '1', width: '36', height: '26' },
      ],
      tankaBoxWidth: '6',
      tankaBoxHeight: '6.5',
      customKapadMeters: '2',
      customFoamAllowance: 5,
    };

    const modes = [
      { ...base, bedbackType: 'sidho' },
      { ...base, bedbackType: 'bhag', bhagMode: 'equal' },
      { ...base, bedbackType: 'bhag', bhagMode: 'varied' },
      { ...base, bedbackType: 'tanka' },
      { ...base, bedbackType: 'custom' },
    ];

    modes.forEach((st) => {
      const res = calculateBedbackMaterial(st);
      const html = renderToStaticMarkup(
        createElement(BedbackSectionForm, {
          state: st,
          onChangeField: noop,
          bedbackResult: res,
        })
      );
      expect(html).toContain('લાઈવ હેડબોર્ડ ડિઝાઇન');
      expect(html).toContain('<svg');

      const svgOnly = renderToStaticMarkup(
        createElement(BedbackLayoutDiagram, { state: st, bedbackResult: res })
      );
      expect(svgOnly).toContain('કુલ પહોળાઈ: 72');
    });

    // Horizontal strip + vertical panels mixed layout renders label inside thin 4" horizontal bar cleanly
    const horizMixState = {
      ...base,
      bedbackType: 'bhag',
      bhagMode: 'varied',
      widthInches: '72',
      heightInches: '20',
      bhagGroups: [
        { id: 'g1', count: '6', width: '6', height: '16' },
        { id: 'g2', count: '1', width: '36', height: '16' },
        { id: 'g3', count: '1', width: '72', height: '4' },
      ],
    };
    const horizSvg = renderToStaticMarkup(
      createElement(BedbackLayoutDiagram, {
        state: horizMixState,
        bedbackResult: calculateBedbackMaterial(horizMixState),
      })
    );
    expect(horizSvg).toContain('72&quot;×4&quot;');
    expect(horizSvg).toContain('કવરેજ 100%');
    expect(horizSvg).not.toContain('bedback-diagram-pill warn');
  });

  it('renders App and all quote/form components with zero console errors or React warnings', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const appHtml = renderToStaticMarkup(createElement(App));
      expect(appHtml).toContain('નવું કોટેશન અને ગણતરી');

      renderToStaticMarkup(
        createElement(StandardServiceForm, {
          selectedService: 'sofa',
          sofaCompany: 'kurlon',
          setSofaCompany: noop,
          sofaType: 'structure',
          setSofaType: noop,
          formData: { feet: 10, rate: 1950 },
          onChangeField: noop,
          settings: DEFAULT_SETTINGS,
        })
      );
      renderToStaticMarkup(
        createElement(ReupholsteryForm, {
          formData: { labour: '16+200', kapad_rate: 450, kapad_qty: 2 },
          onChangeField: noop,
        })
      );
      renderToStaticMarkup(
        createElement(BedForm, {
          bedType: 'bed',
          setBedType: noop,
          formData: { labour: '500', kapad_rate: 450, kapad_qty: 2 },
          onChangeField: noop,
          settings: DEFAULT_SETTINGS,
        })
      );
      renderToStaticMarkup(
        createElement(CoverForm, {
          coverType: 'sponge',
          setCoverType: noop,
          formData: { labour: '200*5' },
          onChangeField: noop,
        })
      );
      [1, 2, 3].forEach((step) => {
        renderToStaticMarkup(
          createElement(MattressWizard, {
            mattressStep: step,
            setMattressStep: noop,
            mattressCompany: 'sleepwell',
            setMattressCompany: noop,
            mattressThickness: '4inch',
            setMattressThickness: noop,
            mattressWarranty: '10year',
            setMattressWarranty: noop,
            formData: { width: 72, height: 60, rate: 240 },
            onChangeField: noop,
            onBackToServices: noop,
            settings: DEFAULT_SETTINGS,
          })
        );
      });
      renderToStaticMarkup(
        createElement(AdjustmentsForm, {
          commission: 0,
          gst: 0,
          discount: 0,
          advance: 0,
          status: 'pending',
          onChangeAdjustment: noop,
        })
      );
      renderToStaticMarkup(
        createElement(LiveTotalsCard, {
          totals: { sub: 1000, commission: 0, disc: 0, gstAmt: 0, grand: 1000 },
        })
      );
      renderToStaticMarkup(
        createElement(QuotationPreview, {
          customerName: 'નરેશભાઈ',
          customerPhone: '7984083528',
          quotationDate: '2026-12-09',
          service: { id: 'sofa', label: 'સોફા બનાવટ' },
          serviceLabel: 'સોફા બનાવટ',
          breakdown: SAMPLE_SOFA_QUOTE.breakdown,
          totals: SAMPLE_SOFA_QUOTE.totals,
          settings: DEFAULT_SETTINGS,
          onSave: noop,
          onEdit: noop,
          onPrint: noop,
          showToast: vi.fn(),
        })
      );

      expect(errSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();

      const loginHtml = renderToStaticMarkup(
        createElement(LoginPage, {
          shopName: 'Sofa Nirman',
          authBusy: false,
          onSignIn: noop,
        })
      );
      expect(loginHtml).toContain('Google થી લોગિન કરો');
      expect(loginHtml).toContain('SOFA · BED · MATTRESS · CURTAIN');
      expect(loginHtml).toContain('એકાઉન્ટમાં લોગિન કરો');

      const loginBusyHtml = renderToStaticMarkup(
        createElement(LoginPage, {
          shopName: 'Sofa Nirman',
          authBusy: true,
          onSignIn: noop,
        })
      );
      expect(loginBusyHtml).toContain('લોગિન થઈ રહ્યું છે...');

      const loginUnconfiguredHtml = renderToStaticMarkup(
        createElement(LoginPage, {
          shopName: 'Sofa Nirman',
          isFirebaseReady: false,
          onSignIn: noop,
        })
      );
      expect(loginUnconfiguredHtml).toContain('VITE_FIREBASE_*');

      const custCollapsedHtml = renderToStaticMarkup(
        createElement(CustomerForm, {
          customerName: 'નરેશભાઈ',
          customerPhone: '7984083528',
          quotationDate: '2026-12-11',
          savedCustomers: [
            { key: '1', name: 'રમેશભાઈ', phone: '9876543210' },
          ],
          onChange: noop,
        })
      );
      expect(custCollapsedHtml).toContain('ડિલિવરી તારીખ / કાપડ કોડ ઉમેરો');
      expect(custCollapsedHtml).toContain('નરેશભાઈ');
      expect(custCollapsedHtml).not.toContain('ઝડપી ભરો');

      const custExpandedHtml = renderToStaticMarkup(
        createElement(CustomerForm, {
          customerName: 'નરેશભાઈ',
          customerPhone: '7984083528',
          quotationDate: '2026-12-11',
          deliveryDate: '2026-12-22',
          fabricCode: 'Velvet #12',
          onChange: noop,
        })
      );
      expect(custExpandedHtml).toContain('Velvet #12');
      expect(custExpandedHtml).toContain('2026-12-22');

      expect(parseAppHash('#help')).toEqual({ page: 'help', itemId: null });
      expect(canAccessPage('help', { isAdmin: false })).toBe(true);

      const helpStaffHtml = renderToStaticMarkup(
        createElement(HelpPage, {
          onBack: noop,
          onNavigate: noop,
          isAdmin: false,
          shopName: 'Sofa Nirman',
        })
      );
      expect(helpStaffHtml).toContain('એપ કેવી રીતે વાપરવી?');
      expect(helpStaffHtml).toContain('સોફા મટિરિયલ ખોલો');
      expect(helpStaffHtml).toContain('ક્લાઉડ સિંક અને ઓફલાઇન સપોર્ટ');
      expect(helpStaffHtml).not.toContain('Admin');
      expect(helpStaffHtml).not.toContain('સેટિંગ્સ ખોલો (Admin)');

      const helpAdminHtml = renderToStaticMarkup(
        createElement(HelpPage, {
          onBack: noop,
          onNavigate: noop,
          isAdmin: true,
          shopName: 'Sofa Nirman',
        })
      );
      expect(helpAdminHtml).toContain('સેટિંગ્સ ખોલો (Admin)');
    } finally {
      errSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
