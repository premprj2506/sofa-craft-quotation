import { useEffect, useRef, useState } from 'react';
import { BED_FOAM2_SHEET_SIZES, SERVICES } from '../constants/services';
import {
  calcSubtotal,
  calcTotals,
  calcBreakdown,
} from '../utils/calculations';
import { generateId } from '../utils/id';
import { getLocalDateStr } from '../utils/formatters';
import { saveQuoteDraft, clearQuoteDraft } from '../utils/storage';
import {
  getBedRatePresetsFromSettings,
  getServiceDefaultsFromSettings,
  getMattressCompanies,
  getMattressCompany,
  getMattressWarrantyObj,
  getSofaCompanies,
  getSofaCompany,
  getSofaRateFromSettings,
} from '../utils/settings';

export function useQuoteBuilder({
  initialDraft,
  todayStr,
  settings,
  showToast,
  goToPage,
  onStartCurtains,
  persistSofaQuote,
}) {
  const d = initialDraft || {};

  const initialSvc =
    d.selectedService === 'structure' || d.selectedService === 'upholstery'
      ? 'sofa'
      : d.selectedService || null;
  const initialSofaType =
    d.sofaType ||
    (d.selectedService === 'upholstery' ? 'upholstery' : 'structure');
  const defaultSofaCompanyId = getSofaCompanies(settings)[0]?.id || 'kurlon';

  const [selectedService, setSelectedService] = useState(initialSvc);
  const [sofaType, setSofaType] = useState(initialSofaType);
  const [sofaCompany, setSofaCompany] = useState(
    d.sofaCompany || defaultSofaCompanyId
  );
  const [customerName, setCustomerName] = useState(d.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(d.customerPhone || '');
  const [quotationDate, setQuotationDate] = useState(
    d.quotationDate || todayStr
  );
  const [deliveryDate, setDeliveryDate] = useState(d.deliveryDate || '');
  const [fabricCode, setFabricCode] = useState(d.fabricCode || '');
  const [formData, setFormData] = useState(d.formData || {});
  const [coverType, setCoverType] = useState(d.coverType || 'simple');
  const [bedType, setBedType] = useState(d.bedType || 'bed');
  const [cartItems, setCartItems] = useState(
    Array.isArray(d.cartItems) ? d.cartItems : []
  );
  const [editingQuoteId, setEditingQuoteId] = useState(d.editingQuoteId || null);

  const [mattressStep, setMattressStep] = useState(d.mattressStep || 1);
  const [mattressCompany, setMattressCompany] = useState(
    d.mattressCompany || null
  );
  const [mattressThickness, setMattressThickness] = useState(
    d.mattressThickness || null
  );
  const [mattressWarranty, setMattressWarranty] = useState(
    d.mattressWarranty || null
  );

  const [commission, setCommission] = useState(d.commission || 0);
  const [gst, setGst] = useState(d.gst || 0);
  const [discount, setDiscount] = useState(d.discount || 0);
  const [advance, setAdvance] = useState(d.advance || 0);
  const [status, setStatus] = useState(d.status || 'pending');

  const draftTimerRef = useRef(null);

  // Auto-persist active quotation draft across accidental refreshes (debounced)
  useEffect(() => {
    if (draftTimerRef.current) {
      clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }

    const hasActiveDraft =
      Boolean(selectedService) ||
      cartItems.length > 0 ||
      Boolean(customerName.trim()) ||
      Boolean(customerPhone.trim()) ||
      Boolean(String(deliveryDate || '').trim()) ||
      Boolean(String(fabricCode || '').trim());

    if (!hasActiveDraft) {
      clearQuoteDraft();
      return undefined;
    }

    const payload = {
      selectedService,
      sofaType,
      sofaCompany,
      formData,
      coverType,
      bedType,
      customerName,
      customerPhone,
      quotationDate,
      deliveryDate,
      fabricCode,
      mattressCompany,
      mattressThickness,
      mattressWarranty,
      mattressStep,
      commission,
      gst,
      discount,
      advance,
      status,
      cartItems,
      editingQuoteId,
    };

    const flush = () => {
      if (draftTimerRef.current) {
        clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      saveQuoteDraft(payload);
    };

    draftTimerRef.current = setTimeout(flush, 250);
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', flush);
    }

    return () => {
      if (draftTimerRef.current) {
        clearTimeout(draftTimerRef.current);
        draftTimerRef.current = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', flush);
      }
    };
  }, [
    selectedService,
    sofaType,
    sofaCompany,
    formData,
    coverType,
    bedType,
    customerName,
    customerPhone,
    quotationDate,
    deliveryDate,
    fabricCode,
    mattressCompany,
    mattressThickness,
    mattressWarranty,
    mattressStep,
    commission,
    gst,
    discount,
    advance,
    status,
    cartItems,
    editingQuoteId,
  ]);

  const resetQuoteBuilder = () => {
    setSelectedService(null);
    setSofaType('structure');
    setSofaCompany(getSofaCompanies(settings)[0]?.id || 'kurlon');
    setFormData({});
    setCustomerName('');
    setCustomerPhone('');
    setQuotationDate(getLocalDateStr());
    setDeliveryDate('');
    setFabricCode('');
    setCommission(0);
    setGst(0);
    setDiscount(0);
    setAdvance(0);
    setStatus('pending');
    setMattressCompany(null);
    setMattressThickness(null);
    setMattressWarranty(null);
    setMattressStep(1);
    setCartItems([]);
    setEditingQuoteId(null);
    clearQuoteDraft();
  };

  const handleSelectService = (id, keepCart = false) => {
    if (id === 'curtains') {
      onStartCurtains();
      return;
    }

    if (id === 'material') {
      goToPage('material');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (id === 'bedMaterial') {
      goToPage('bedMaterial');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!keepCart) {
      setCartItems([]);
      setEditingQuoteId(null);
    }

    setSelectedService(id);
    setMattressStep(1);
    setMattressCompany(
      id === 'mattress' ? getMattressCompanies(settings)[0]?.id || null : null
    );
    setMattressThickness(null);
    setMattressWarranty(null);

    if (id === 'sofa') {
      const firstCompId = getSofaCompanies(settings)[0]?.id || 'kurlon';
      setSofaCompany(firstCompId);
      setSofaType('structure');
      setFormData(
        getServiceDefaultsFromSettings('sofa', settings, 'structure', firstCompId)
      );
    } else if (id === 'cover') {
      setCoverType('simple');
      setFormData(getServiceDefaultsFromSettings('cover', settings, 'simple'));
    } else if (id === 'bed') {
      setBedType('bed');
      setFormData(getServiceDefaultsFromSettings('bed', settings));
    } else {
      setFormData(getServiceDefaultsFromSettings(id, settings));
    }

    goToPage('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeField = (key, value) => {
    if (
      selectedService === 'bed' &&
      [
        'pricingMode',
        'height',
        'width',
        'sizeSummary',
        'workType',
        'roomLabel',
        'materialType',
        'foam2SheetSize',
        'karigarSnapshot',
      ].includes(key)
    ) {
      setFormData((prev) => ({ ...prev, [key]: value }));
      return;
    }
    const parsed = value === '' ? '' : Number(value);
    setFormData((prev) => ({
      ...prev,
      [key]: isNaN(parsed) ? value : parsed,
    }));
  };

  const handlePatchFields = (patch) => {
    setFormData((prev) => ({
      ...prev,
      ...(patch || {}),
    }));
  };

  const handleChangeAdjustment = (key, value) => {
    if (key === 'status') {
      setStatus(value || 'pending');
      return;
    }
    if (value === '') {
      if (key === 'commission') setCommission('');
      if (key === 'gst') setGst('');
      if (key === 'discount') setDiscount('');
      if (key === 'advance') setAdvance('');
      return;
    }
    const parsed = Number(value);
    if (isNaN(parsed)) return;
    if (key === 'commission') setCommission(Math.min(100, Math.max(0, parsed)));
    if (key === 'gst') setGst(Math.min(100, Math.max(0, parsed)));
    if (key === 'discount') setDiscount(Math.max(0, parsed));
    if (key === 'advance') setAdvance(Math.max(0, parsed));
  };

  const handleCoverTypeChange = (type) => {
    setCoverType(type);
    setFormData(getServiceDefaultsFromSettings('cover', settings, type));
  };

  const handleSofaTypeChange = (type) => {
    setSofaType(type);
    const nextRate = getSofaRateFromSettings(type, settings, sofaCompany);
    setFormData((prev) => ({
      ...prev,
      rate: nextRate,
    }));
  };

  const handleSofaCompanyChange = (compId) => {
    setSofaCompany(compId);
    const nextRate = getSofaRateFromSettings(sofaType, settings, compId);
    setFormData((prev) => ({
      ...prev,
      rate: nextRate,
    }));
  };

  const handleCustomerChange = (field, val) => {
    if (field === 'customerName') setCustomerName(val);
    if (field === 'customerPhone') setCustomerPhone(val);
    if (field === 'quotationDate') setQuotationDate(val);
    if (field === 'deliveryDate') setDeliveryDate(val);
    if (field === 'fabricCode') setFabricCode(val);
  };

  const activeServiceObj = SERVICES.find((s) => s.id === selectedService);
  const activeSofaCompanyObj = getSofaCompany(sofaCompany, settings);
  const activeSofaCompanyName = activeSofaCompanyObj?.name || 'Kurlon';
  const getEffectiveServiceLabel = (
    svcId = selectedService,
    subSofaType = sofaType,
    mattMeta = null,
    subSofaCompany = sofaCompany,
    subFormData = formData
  ) => {
    if (svcId === 'sofa') {
      const compName =
        getSofaCompany(subSofaCompany, settings)?.name || 'Kurlon';
      const base =
        subSofaType === 'upholstery'
          ? 'માલસામાન સાથે મઢવા માટે'
          : 'સ્ટ્રક્ચર સાથે મઢવા માટે';
      return `${base} (${compName})`;
    }
    if (svcId === 'mattress' && mattMeta?.mattressCompanyName) {
      return `ગાદલા (${mattMeta.mattressCompanyName} · ${mattMeta.mattressWarrantyLabel})`;
    }
    if (svcId === 'bed') {
      const wt = subFormData?.workType;
      const room = String(subFormData?.roomLabel || '').trim();
      const base =
        wt === 'combine'
          ? 'બેડ + બેડ-બેક'
          : wt === 'bedback'
          ? 'ફક્ત બેડ-બેક (ટેકો)'
          : wt === 'bed'
          ? 'બેડ'
          : 'બેડ / હેડબોર્ડ';
      return room ? `${base} (${room})` : base;
    }
    return SERVICES.find((s) => s.id === svcId)?.label || svcId;
  };
  const activeServiceLabel = getEffectiveServiceLabel();
  const activeSubtotal = calcSubtotal({ selectedService, formData, coverType });
  const cartSubtotal = cartItems.reduce(
    (sum, item) => sum + (item.subtotal || 0),
    0
  );
  const combinedSubtotal = cartSubtotal + activeSubtotal;

  const liveTotals = calcTotals({
    subtotal: combinedSubtotal,
    commission,
    gst,
    discount,
  });

  const resolveMattressMeta = () => {
    if (selectedService !== 'mattress') {
      return {
        mattressCompany: null,
        mattressCompanyName: '',
        mattressWarrantyLabel: '',
      };
    }
    const comp = getMattressCompany(mattressCompany, settings);
    const war = getMattressWarrantyObj(comp.id, mattressWarranty, settings);
    return {
      mattressCompany: comp.id,
      mattressCompanyName: comp.name,
      mattressWarrantyLabel: war?.label || mattressWarranty || '',
    };
  };

  const buildCurrentServiceCartItem = () => {
    if (!selectedService) return null;
    const itemBreakdown = calcBreakdown({
      selectedService,
      formData,
      coverType,
      bedType,
      sofaType,
      sofaCompanyName: activeSofaCompanyName,
    });
    const mattMeta = resolveMattressMeta();
    const itemLabel = getEffectiveServiceLabel(
      selectedService,
      sofaType,
      mattMeta,
      sofaCompany,
      formData
    );
    return {
      id: generateId(),
      serviceType: selectedService,
      serviceLabel: itemLabel,
      formData: { ...formData },
      sofaType,
      sofaCompany,
      sofaCompanyName: activeSofaCompanyName,
      coverType,
      bedType,
      mattressCompany: mattMeta.mattressCompany,
      mattressCompanyName: mattMeta.mattressCompanyName,
      mattressThickness,
      mattressWarranty,
      mattressWarrantyLabel: mattMeta.mattressWarrantyLabel,
      breakdown: itemBreakdown,
      subtotal: activeSubtotal,
    };
  };

  const handleAddAnotherService = () => {
    const newItem = buildCurrentServiceCartItem();
    if (!newItem) return;
    setCartItems((prev) => [...prev, newItem]);
    setSelectedService(null);
    setFormData({});
    setMattressCompany(null);
    setMattressThickness(null);
    setMattressWarranty(null);
    setMattressStep(1);
    showToast(`${newItem.serviceLabel} કોટેશનમાં ઉમેરાયું! હવે બીજી સેવા પસંદ કરો.`);
    goToPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRemoveCartItem = (itemId) => {
    setCartItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const loadCartItemIntoActiveForm = (targetItem) => {
    if (!targetItem) return;
    const normalizedSvc =
      targetItem.serviceType === 'structure' ||
      targetItem.serviceType === 'upholstery'
        ? 'sofa'
        : targetItem.serviceType;
    const normalizedSofaType =
      targetItem.serviceType === 'upholstery'
        ? 'upholstery'
        : targetItem.serviceType === 'structure'
        ? 'structure'
        : targetItem.sofaType || 'structure';

    setSelectedService(normalizedSvc);
    setSofaType(normalizedSofaType);
    setSofaCompany(
      targetItem.sofaCompany || getSofaCompanies(settings)[0]?.id || 'kurlon'
    );
    setFormData({ ...(targetItem.formData || {}) });
    setCoverType(targetItem.coverType || 'simple');
    setBedType(targetItem.bedType || 'bed');
    setMattressCompany(
      targetItem.mattressCompany || getMattressCompanies(settings)[0]?.id || null
    );
    setMattressThickness(targetItem.mattressThickness || null);
    setMattressWarranty(targetItem.mattressWarranty || null);
    setMattressStep(normalizedSvc === 'mattress' ? 3 : 1);
  };

  const editCartItem = (itemId) => {
    const targetItem = cartItems.find((c) => c.id === itemId);
    if (!targetItem || targetItem.serviceType === 'curtains') return;

    const currentSnapshot =
      selectedService && activeSubtotal > 0 ? buildCurrentServiceCartItem() : null;

    setCartItems((prev) => {
      const remaining = prev.filter((c) => c.id !== itemId);
      return currentSnapshot ? [...remaining, currentSnapshot] : remaining;
    });
    loadCartItemIntoActiveForm(targetItem);
    showToast(`${targetItem.serviceLabel} સુધારવા માટે લોડ થયું`);
    goToPage('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getCombinedBreakdown = () => {
    const activeBreakdown = selectedService
      ? calcBreakdown({
          selectedService,
          formData,
          coverType,
          bedType,
          sofaType,
          sofaCompanyName: activeSofaCompanyName,
        })
      : [];

    if (cartItems.length === 0) return activeBreakdown;

    const allItems = selectedService
      ? [
          ...cartItems,
          {
            id: 'active',
            serviceLabel: activeServiceLabel || selectedService,
            breakdown: activeBreakdown,
          },
        ]
      : cartItems;

    const merged = [];
    allItems.forEach((entry, idx) => {
      merged.push({
        header: true,
        label: `${idx + 1}. ${entry.serviceLabel}`,
        value: '',
        amount: null,
      });
      (entry.breakdown || []).forEach((row) => merged.push(row));
    });
    return merged;
  };

  const getCombinedServiceMeta = () => {
    if (cartItems.length === 0) {
      return {
        serviceType: selectedService,
        serviceLabel: activeServiceLabel || selectedService,
      };
    }
    const allEntries = [
      ...cartItems,
      ...(selectedService ? [{ serviceType: selectedService }] : []),
    ];
    const hasCurtains = allEntries.some((item) => item.serviceType === 'curtains');
    const hasSofa = allEntries.some((item) => item.serviceType !== 'curtains');
    const count = allEntries.length;
    const prefix =
      hasCurtains && hasSofa ? 'સોફા + પડદા સંયુક્ત બિલ' : 'મિશ્ર કોટેશન';
    return {
      serviceType: 'multi',
      serviceLabel: `${prefix} (${count} સેવાઓ)`,
    };
  };

  const handleSaveQuotation = () => {
    const { serviceType, serviceLabel } = getCombinedServiceMeta();
    const combinedBreakdown = getCombinedBreakdown();
    const mattMeta = resolveMattressMeta();

    const savedSnapshots = [];
    if (cartItems.length > 0) {
      cartItems.forEach((ci) => {
        if (ci?.formData?.karigarSnapshot) {
          savedSnapshots.push({
            label: ci.serviceLabel,
            ...ci.formData.karigarSnapshot,
          });
        }
      });
    }
    if (selectedService && formData?.karigarSnapshot) {
      savedSnapshots.push({
        label: activeServiceLabel || selectedService,
        ...formData.karigarSnapshot,
      });
    }

    const cleanDeliveryDate = String(deliveryDate || '').trim();
    const cleanFabricCode = String(fabricCode || '').trim();

    const quoteId = editingQuoteId || generateId();
    const quotePayload = {
      id: quoteId,
      customerName: customerName || 'Unknown',
      customerPhone: customerPhone || '',
      date: quotationDate,
      ...(cleanDeliveryDate ? { deliveryDate: cleanDeliveryDate } : {}),
      ...(cleanFabricCode ? { fabricCode: cleanFabricCode } : {}),
      serviceType,
      serviceLabel,
      formData: { ...formData },
      sofaType,
      sofaCompany: selectedService === 'sofa' ? sofaCompany : undefined,
      sofaCompanyName: selectedService === 'sofa' ? activeSofaCompanyName : undefined,
      coverType,
      bedType,
      mattressCompany: mattMeta.mattressCompany,
      mattressCompanyName: mattMeta.mattressCompanyName,
      mattressThickness,
      mattressWarranty,
      mattressWarrantyLabel: mattMeta.mattressWarrantyLabel,
      karigarSnapshots: savedSnapshots.length > 0 ? savedSnapshots : undefined,
      cartItems:
        cartItems.length > 0
          ? [
              ...cartItems,
              ...(selectedService
                ? [
                    {
                      id: generateId(),
                      serviceType: selectedService,
                      serviceLabel: getEffectiveServiceLabel(
                        selectedService,
                        sofaType,
                        mattMeta,
                        sofaCompany,
                        formData
                      ),
                      formData: { ...formData },
                      sofaType,
                      sofaCompany: selectedService === 'sofa' ? sofaCompany : undefined,
                      sofaCompanyName:
                        selectedService === 'sofa' ? activeSofaCompanyName : undefined,
                      coverType,
                      bedType,
                      mattressCompany: mattMeta.mattressCompany,
                      mattressCompanyName: mattMeta.mattressCompanyName,
                      mattressThickness,
                      mattressWarranty,
                      mattressWarrantyLabel: mattMeta.mattressWarrantyLabel,
                      breakdown: calcBreakdown({
                        selectedService,
                        formData,
                        coverType,
                        bedType,
                        sofaType,
                        sofaCompanyName: activeSofaCompanyName,
                      }),
                      subtotal: activeSubtotal,
                    },
                  ]
                : []),
            ]
          : undefined,
      commission,
      gst,
      discount,
      advance: Math.max(0, Number(advance) || 0),
      status: status || 'pending',
      breakdown: combinedBreakdown,
      totals: liveTotals,
    };

    if (!persistSofaQuote(quotePayload, editingQuoteId)) return;
    resetQuoteBuilder();
    goToPage('quotes', { replace: true });
  };

  const loadSofaQuoteIntoEditor = (quote, isEditMode) => {
    setCustomerName(quote.customerName === 'Unknown' ? '' : quote.customerName || '');
    setCustomerPhone(quote.customerPhone || '');
    setQuotationDate(
      isEditMode ? quote.date : getLocalDateStr()
    );
    setDeliveryDate(isEditMode ? quote.deliveryDate || '' : '');
    setFabricCode(quote.fabricCode || '');
    setCommission(quote.commission || 0);
    setGst(quote.gst || 0);
    setDiscount(quote.discount || 0);
    setAdvance(isEditMode ? quote.advance || 0 : 0);
    setStatus(isEditMode ? quote.status || 'pending' : 'pending');
    setEditingQuoteId(isEditMode ? quote.id : null);

    let nextPage = 'form';
    if (
      quote.serviceType === 'multi' &&
      Array.isArray(quote.cartItems) &&
      quote.cartItems.length > 0
    ) {
      const lastSofaIdx = quote.cartItems.reduce(
        (acc, item, idx) => (item.serviceType !== 'curtains' ? idx : acc),
        -1
      );
      if (lastSofaIdx >= 0) {
        const lastSofa = quote.cartItems[lastSofaIdx];
        const normalizedLastSvc =
          lastSofa.serviceType === 'structure' ||
          lastSofa.serviceType === 'upholstery'
            ? 'sofa'
            : lastSofa.serviceType;
        const normalizedLastSofaType =
          lastSofa.serviceType === 'upholstery'
            ? 'upholstery'
            : lastSofa.serviceType === 'structure'
            ? 'structure'
            : lastSofa.sofaType || 'structure';
        setCartItems(quote.cartItems.filter((_, idx) => idx !== lastSofaIdx));
        setSelectedService(normalizedLastSvc);
        setSofaType(normalizedLastSofaType);
        setSofaCompany(
          lastSofa.sofaCompany || getSofaCompanies(settings)[0]?.id || 'kurlon'
        );
        setFormData({ ...(lastSofa.formData || {}) });
        setCoverType(lastSofa.coverType || 'simple');
        setBedType(lastSofa.bedType || 'bed');
        setMattressCompany(
          lastSofa.mattressCompany || getMattressCompanies(settings)[0]?.id || null
        );
        setMattressThickness(lastSofa.mattressThickness || null);
        setMattressWarranty(lastSofa.mattressWarranty || null);
        setMattressStep(normalizedLastSvc === 'mattress' ? 3 : 1);
      } else {
        setCartItems([...quote.cartItems]);
        setSelectedService(null);
        setFormData({});
        nextPage = 'summary';
      }
    } else {
      const targetSvc =
        quote.serviceType === 'structure' || quote.serviceType === 'upholstery'
          ? 'sofa'
          : SERVICES.some((s) => s.id === quote.serviceType)
          ? quote.serviceType
          : null;
      const targetSofaType =
        quote.serviceType === 'upholstery'
          ? 'upholstery'
          : quote.serviceType === 'structure'
          ? 'structure'
          : quote.sofaType || 'structure';
      setCartItems([]);
      setSelectedService(targetSvc);
      setSofaType(targetSofaType);
      setSofaCompany(
        quote.sofaCompany || getSofaCompanies(settings)[0]?.id || 'kurlon'
      );
      setFormData({ ...(quote.formData || {}) });
      setCoverType(quote.coverType || 'simple');
      setBedType(quote.bedType || 'bed');
      setMattressCompany(
        quote.mattressCompany || getMattressCompanies(settings)[0]?.id || null
      );
      setMattressThickness(quote.mattressThickness || null);
      setMattressWarranty(quote.mattressWarranty || null);
      setMattressStep(targetSvc === 'mattress' ? 3 : 1);
      if (!targetSvc) nextPage = 'home';
    }

    showToast(
      isEditMode
        ? 'કોટેશન સુધારવા માટે લોડ થયું'
        : 'કોટેશનની નકલ લોડ થઈ'
    );
    goToPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCurtainToMainQuote = (
    curtainCartItem,
    curtainCustomer,
    replaceCartItemId = null
  ) => {
    if ((!customerName || replaceCartItemId) && curtainCustomer?.name) {
      setCustomerName(curtainCustomer.name);
    }
    if ((!customerPhone || replaceCartItemId) && curtainCustomer?.phone) {
      setCustomerPhone(curtainCustomer.phone);
    }
    if (curtainCustomer?.date) {
      setQuotationDate(curtainCustomer.date);
    }
    if ((!deliveryDate || replaceCartItemId) && curtainCartItem?.curtainRecord?.deliveryDate) {
      setDeliveryDate(curtainCartItem.curtainRecord.deliveryDate);
    }
    if ((!fabricCode || replaceCartItemId) && curtainCartItem?.curtainRecord?.fabricCode) {
      setFabricCode(curtainCartItem.curtainRecord.fabricCode);
    }
    if ((!advance || Number(advance) === 0) && curtainCustomer?.advance) {
      setAdvance(Number(curtainCustomer.advance) || 0);
    }
    if (status === 'pending' && curtainCustomer?.status) {
      setStatus(curtainCustomer.status);
    }

    if (replaceCartItemId) {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === replaceCartItemId ? curtainCartItem : item
        )
      );
      showToast(`${curtainCartItem.serviceLabel} અપડેટ થઈ!`);
      goToPage(selectedService ? 'form' : 'summary');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCartItems((prev) => [...prev, curtainCartItem]);
    if (selectedService) {
      showToast(`${curtainCartItem.serviceLabel} સંયુક્ત બિલમાં ઉમેરાયું!`);
      goToPage('form');
    } else {
      showToast(
        'પડદા કોટેશનમાં ઉમેરાયા! હવે બીજી સેવા પસંદ કરો અથવા કોટેશન પ્રિવ્યૂ જુઓ.'
      );
      goToPage('home');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildTransferredServicePayload = (
    targetService,
    kapadMeters,
    targetCoverType = 'simple',
    extraMaterial = 0
  ) => {
    const extraObj =
      extraMaterial && typeof extraMaterial === 'object' ? extraMaterial : {};
    const sponge4Sqft =
      typeof extraMaterial === 'number'
        ? extraMaterial
        : extraObj.sponge4Sqft || extraObj.extraValue || 0;
    const sponge2Qty = extraObj.sponge2Qty || 0;
    const sponge1Qty = extraObj.sponge1Qty || 0;
    const stanzoMeters = extraObj.stanzoMeters || 0;
    const fevicolQty = extraObj.fevicolQty || 0;
    const madarpateQty = extraObj.madarpateQty || 0;
    const recronQty = extraObj.recronQty || 0;
    const staplerQty = extraObj.staplerQty || 0;
    const foam2Qty = extraObj.foam2Qty || 0;
    const foam1Qty = extraObj.foam1Qty || 0;
    const labourAmount = Math.max(0, Number(extraObj.labour) || 0);
    const karigarSnapshot = extraObj.karigarSnapshot || undefined;

    if (targetService === 'reupholstery') {
      const defaults = getServiceDefaultsFromSettings('reupholstery', settings);
      return {
        nextBedType: bedType,
        nextCoverType: coverType,
        nextFormData: {
          ...defaults,
          kapad_qty: kapadMeters,
          sponge4_qty: sponge4Sqft > 0 ? sponge4Sqft : defaults.sponge4_qty,
          sponge2_qty: sponge2Qty > 0 ? sponge2Qty : defaults.sponge2_qty,
          sponge1_qty: sponge1Qty > 0 ? sponge1Qty : defaults.sponge1_qty,
          stanzo_qty: stanzoMeters > 0 ? stanzoMeters : defaults.stanzo_qty,
          fevicol_qty: fevicolQty > 0 ? fevicolQty : defaults.fevicol_qty,
          madarpate_qty: madarpateQty > 0 ? madarpateQty : defaults.madarpate_qty,
          recron_qty: recronQty > 0 ? recronQty : defaults.recron_qty,
          stapler_qty: staplerQty > 0 ? staplerQty : defaults.stapler_qty,
          labour: labourAmount > 0 ? labourAmount : defaults.labour,
          ...(karigarSnapshot ? { karigarSnapshot } : {}),
        },
        counts: { sponge4Sqft, sponge2Qty, foam2Qty, sponge1Qty, foam1Qty, stanzoMeters, fevicolQty, madarpateQty, recronQty, staplerQty, labourAmount },
      };
    }

    if (targetService === 'bed') {
      const defaults = getServiceDefaultsFromSettings('bed', settings);
      const bedRates = getBedRatePresetsFromSettings(settings);
      const nextWorkType = extraObj.workType || 'bed';
      const nextMaterialType =
        extraObj.materialType === 'leather' ? 'leather' : 'kapad';
      const nextSheetSize = extraObj.foam2SheetSize || '3x6';
      const sheetObj =
        BED_FOAM2_SHEET_SIZES.find((sh) => sh.id === nextSheetSize) ||
        BED_FOAM2_SHEET_SIZES[0];

      return {
        nextBedType: nextWorkType === 'bedback' ? 'bedback' : 'bed',
        nextCoverType: coverType,
        nextFormData: {
          ...defaults,
          workType: nextWorkType,
          roomLabel: extraObj.roomLabel || '',
          sizeSummary: extraObj.sizeSummary || '',
          materialType: nextMaterialType,
          foam2SheetSize: sheetObj.id,
          kapad_rate:
            nextMaterialType === 'leather'
              ? bedRates.leather_rate
              : bedRates.kapad_rate,
          kapad_qty: kapadMeters > 0 ? kapadMeters : defaults.kapad_qty,
          foam2_rate: bedRates[sheetObj.rateKey] ?? bedRates.foam2_3x6_rate,
          foam2_qty: foam2Qty > 0 ? foam2Qty : defaults.foam2_qty,
          foam1_qty: foam1Qty > 0 ? foam1Qty : defaults.foam1_qty,
          fevicol_qty: fevicolQty > 0 ? fevicolQty : defaults.fevicol_qty,
          stapler_qty: staplerQty > 0 ? staplerQty : defaults.stapler_qty,
          labour: labourAmount > 0 ? labourAmount : defaults.labour,
          ...(karigarSnapshot ? { karigarSnapshot } : {}),
        },
        counts: { sponge4Sqft, sponge2Qty, foam2Qty, sponge1Qty, foam1Qty, stanzoMeters, fevicolQty, madarpateQty, recronQty, staplerQty, labourAmount },
      };
    }

    const defaults = getServiceDefaultsFromSettings(
      'cover',
      settings,
      targetCoverType
    );
    return {
      nextBedType: bedType,
      nextCoverType: targetCoverType,
      nextFormData: {
        ...defaults,
        kapad_meter: kapadMeters,
        ...(karigarSnapshot ? { karigarSnapshot } : {}),
      },
      counts: { sponge4Sqft, sponge2Qty, foam2Qty, sponge1Qty, foam1Qty, stanzoMeters, fevicolQty, madarpateQty, recronQty, staplerQty },
    };
  };

  const handleTransferMaterialToQuote = (
    targetService,
    kapadMeters,
    targetCoverType = 'simple',
    extraMaterial = 0,
    cartMode = 'replace'
  ) => {
    let nextCartBase = cartMode === 'append' ? [...cartItems] : [];
    if (cartMode === 'append' && selectedService && activeSubtotal > 0) {
      const currentSnapshot = buildCurrentServiceCartItem();
      if (currentSnapshot) nextCartBase = [...nextCartBase, currentSnapshot];
    }
    if (cartMode !== 'append') {
      setEditingQuoteId(null);
    }
    setCartItems(nextCartBase);

    const built = buildTransferredServicePayload(
      targetService,
      kapadMeters,
      targetCoverType,
      extraMaterial
    );

    setSelectedService(targetService);
    setBedType(built.nextBedType);
    setCoverType(built.nextCoverType);
    setFormData(built.nextFormData);

    const {
      sponge4Sqft,
      sponge2Qty,
      foam2Qty,
      sponge1Qty,
      foam1Qty,
      stanzoMeters,
      fevicolQty,
      madarpateQty,
      recronQty,
      staplerQty,
      labourAmount = 0,
    } = built.counts;

    const extraParts = [];
    if (sponge4Sqft > 0) extraParts.push(`4" (${sponge4Sqft} ft)`);
    if (sponge2Qty > 0) extraParts.push(`2" (${sponge2Qty} નંગ)`);
    if (foam2Qty > 0) extraParts.push(`2" (${foam2Qty} શીટ)`);
    if (sponge1Qty > 0) extraParts.push(`1" (${sponge1Qty} સીટ)`);
    if (foam1Qty > 0) extraParts.push(`1" (${foam1Qty} શીટ)`);
    if (stanzoMeters > 0) extraParts.push(`સ્ટેન્ઝો (${stanzoMeters.toFixed(2)} m)`);
    if (fevicolQty > 0) extraParts.push(`ફેવિકોલ (${fevicolQty} લિ.)`);
    if (madarpateQty > 0) extraParts.push(`માદરપાટ (${madarpateQty} m)`);
    if (recronQty > 0) extraParts.push(`રેકરોન (${recronQty} m)`);
    if (staplerQty > 0) extraParts.push(`સ્ટેપલર પિન (${staplerQty} નંગ)`);
    if (labourAmount > 0) extraParts.push(`મજૂરી (₹${labourAmount})`);
    const toastExtra =
      (targetService === 'reupholstery' || targetService === 'bed') &&
      extraParts.length > 0
        ? ` + ${extraParts.join(' + ')}`
        : '';
    showToast(`કાપડ (${kapadMeters.toFixed(2)} મીટર)${toastExtra} કોટેશનમાં ઉમેરાયું!`);
    goToPage('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTransferBatchMaterialToQuote = (items = [], cartMode = 'replace') => {
    const list = Array.isArray(items) ? items : [];
    if (list.length === 0) return;
    if (list.length === 1) {
      const only = list[0];
      handleTransferMaterialToQuote(
        only.targetService || 'bed',
        only.kapadMeters,
        undefined,
        only.extraMaterial,
        cartMode
      );
      return;
    }

    let nextCart = cartMode === 'append' ? [...cartItems] : [];
    if (cartMode === 'append' && selectedService && activeSubtotal > 0) {
      const currentSnapshot = buildCurrentServiceCartItem();
      if (currentSnapshot) nextCart = [...nextCart, currentSnapshot];
    }
    if (cartMode !== 'append') {
      setEditingQuoteId(null);
    }

    // All items except last go directly into cartItems; last item opens in active form for final labour check
    const headItems = list.slice(0, -1);
    const tailItem = list[list.length - 1];

    headItems.forEach((entry) => {
      const svc = entry.targetService || 'bed';
      const built = buildTransferredServicePayload(
        svc,
        entry.kapadMeters,
        undefined,
        entry.extraMaterial
      );
      const breakdown = calcBreakdown({
        selectedService: svc,
        formData: built.nextFormData,
        coverType: built.nextCoverType,
        bedType: built.nextBedType,
        sofaType,
        sofaCompanyName: activeSofaCompanyName,
      });
      const sub = calcSubtotal({
        selectedService: svc,
        formData: built.nextFormData,
        coverType: built.nextCoverType,
      });
      const lbl = getEffectiveServiceLabel(
        svc,
        sofaType,
        null,
        sofaCompany,
        built.nextFormData
      );
      nextCart.push({
        id: generateId(),
        serviceType: svc,
        serviceLabel: lbl,
        formData: built.nextFormData,
        bedType: built.nextBedType,
        coverType: built.nextCoverType,
        breakdown,
        subtotal: sub,
      });
    });

    const tailBuilt = buildTransferredServicePayload(
      tailItem.targetService || 'bed',
      tailItem.kapadMeters,
      undefined,
      tailItem.extraMaterial
    );

    setCartItems(nextCart);
    setSelectedService(tailItem.targetService || 'bed');
    setBedType(tailBuilt.nextBedType);
    setCoverType(tailBuilt.nextCoverType);
    setFormData(tailBuilt.nextFormData);
    showToast(`બધા ${list.length} બેડ / બેડ-બેક કોટેશનમાં ઉમેરાયા! મજૂરી તપાસી લો.`);
    goToPage('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelCart = () => {
    setCartItems([]);
    clearQuoteDraft();
    resetQuoteBuilder();
    goToPage('home');
  };

  const exitActiveServiceKeepCart = () => {
    setSelectedService(null);
    setFormData({});
    setMattressCompany(null);
    setMattressThickness(null);
    setMattressWarranty(null);
    setMattressStep(1);
  };

  const showStickySidebar =
    selectedService !== 'mattress' || mattressStep === 3;
  const combinedMeta = getCombinedServiceMeta();

  return {
    selectedService,
    sofaType,
    sofaCompany,
    customerName,
    customerPhone,
    quotationDate,
    deliveryDate,
    fabricCode,
    formData,
    coverType,
    bedType,
    setBedType,
    cartItems,
    editingQuoteId,
    mattressStep,
    setMattressStep,
    mattressCompany,
    setMattressCompany,
    mattressThickness,
    setMattressThickness,
    mattressWarranty,
    setMattressWarranty,
    commission,
    gst,
    discount,
    advance,
    status,
    activeServiceObj,
    activeServiceLabel,
    activeSubtotal,
    liveTotals,
    combinedMeta,
    showStickySidebar,
    resetQuoteBuilder,
    handleSelectService,
    handleSofaTypeChange,
    handleSofaCompanyChange,
    handleChangeField,
    handlePatchFields,
    handleChangeAdjustment,
    handleCoverTypeChange,
    handleCustomerChange,
    resolveMattressMeta,
    handleAddAnotherService,
    handleRemoveCartItem,
    editCartItem,
    getCombinedBreakdown,
    handleSaveQuotation,
    loadSofaQuoteIntoEditor,
    handleAddCurtainToMainQuote,
    handleTransferMaterialToQuote,
    handleTransferBatchMaterialToQuote,
    cancelCart,
    exitActiveServiceKeepCart,
  };
}
