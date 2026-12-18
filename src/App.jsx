import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import Header from './components/common/Header';
import MobileNav from './components/common/MobileNav';
import ShareOptionsModal from './components/common/ShareOptionsModal';
import Toast from './components/common/Toast';
import ErrorBoundary from './components/common/ErrorBoundary';
import CustomerForm from './components/common/CustomerForm';
import MobileStickyBar from './components/common/MobileStickyBar';
import ActiveProjectBar from './components/common/ActiveProjectBar';
import LoginPage from './pages/LoginPage';
import {
  ServiceIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CartPlusIcon,
  CheckIcon,
  EditIcon,
  WhatsAppIcon,
} from './components/common/Icons';
import {
  buildSofaWhatsAppMessage,
  shareOnWhatsApp,
} from './utils/whatsappShare';
import ServiceGrid from './components/sofa/ServiceGrid';
import StandardServiceForm from './components/sofa/StandardServiceForm';
import ReupholsteryForm from './components/sofa/ReupholsteryForm';
import BedForm from './components/sofa/BedForm';
import CoverForm from './components/sofa/CoverForm';
import MattressWizard from './components/sofa/MattressWizard';
import AdjustmentsForm from './components/sofa/AdjustmentsForm';
import LiveTotalsCard from './components/sofa/LiveTotalsCard';

import { useQuotations } from './hooks/useQuotations';
import { useQuoteBuilder } from './hooks/useQuoteBuilder';
import { useCloudAuth } from './hooks/useCloudAuth';
import { usePwaInstall } from './hooks/usePwaInstall';
import {
  canAccessPage,
  formatAppHash,
  parseAppHash,
  resolveInitialBootState,
} from './utils/appRouting';
import {
  BED_MATERIAL_DRAFT_KEY,
  CURTAIN_DRAFT_KEY,
  MATERIAL_DRAFT_KEY,
  saveStorageDraft,
} from './utils/storage';
import { fmt } from './utils/formatters';

const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const QuotationPreview = lazy(() => import('./components/quotations/QuotationPreview'));
const QuotationsList = lazy(() => import('./pages/QuotationsPage'));
const QuotationDetail = lazy(() => import('./components/quotations/QuotationDetail'));
const CurtainCalculator = lazy(() => import('./components/curtains/CurtainCalculator'));
const CurtainDetail = lazy(() => import('./components/curtains/CurtainDetail'));
const MaterialCalculator = lazy(() => import('./components/sofa/MaterialCalculator'));
const BedMaterialCalculator = lazy(() =>
  import('./components/sofa/BedMaterialCalculator')
);

function PageLoader() {
  return (
    <div className="lazy-loader" role="status" aria-live="polite">
      <div className="lazy-spinner" aria-hidden="true" />
      <span>લોડ થઈ રહ્યું છે...</span>
    </div>
  );
}

export default function App() {
  const [boot] = useState(() => resolveInitialBootState());
  const [page, setPage] = useState(boot.page);
  const [toastMessage, setToastMessage] = useState('');
  const [pendingTransfer, setPendingTransfer] = useState(null);
  const [editingCurtainCartState, setEditingCurtainCartState] = useState(null);
  const [aiPrefillNonce, setAiPrefillNonce] = useState(0);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    if (!pendingTransfer) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setPendingTransfer(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pendingTransfer]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auto-select numeric input value on focus so users can type new dimensions immediately
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleFocusIn = (e) => {
      const target = e.target;
      if (
        target &&
        target.tagName === 'INPUT' &&
        target.type === 'number' &&
        !target.readOnly &&
        !target.disabled &&
        target.value !== ''
      ) {
        setTimeout(() => {
          try {
            target.select?.();
          } catch {
            // Ignore browsers that disallow select() on number inputs
          }
        }, 0);
      }
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, []);

  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2800);
  }, []);

  const cloudAuth = useCloudAuth({ showToast });
  const pwaInstall = usePwaInstall({ showToast });
  const isAdmin = cloudAuth.isAdmin;
  const activePage = canAccessPage(page, { isAdmin }) ? page : 'home';

  const goToPage = (targetPage, { replace = false, itemId = null } = {}) => {
    if (!canAccessPage(targetPage, { isAdmin })) {
      showToast('ફક્ત Admin જ સેટિંગ્સ પેજ ખોલી શકે છે.');
      setPage('home');
      if (typeof window !== 'undefined') {
        window.history.replaceState({ page: 'home', itemId: null }, '', '#home');
      }
      return;
    }
    setPage(targetPage);
    if (typeof window !== 'undefined') {
      const nextHash = formatAppHash(targetPage, itemId);
      if (window.location.hash !== nextHash) {
        const method = replace ? 'replaceState' : 'pushState';
        window.history[method]({ page: targetPage, itemId }, '', nextHash);
      }
    }
  };

  const quotes = useQuotations({
    initialQuotations: boot.quotations,
    initialCurtains: boot.curtainQuotations,
    initialViewQuote: boot.viewQuote,
    initialViewCurtain: boot.viewCurtainQuote,
    showToast,
    goToPage,
    page: activePage,
    user: cloudAuth.user,
    isAdmin,
  });

  const builder = useQuoteBuilder({
    initialDraft: boot.draft,
    todayStr: boot.todayStr,
    settings: quotes.settings,
    showToast,
    goToPage,
    onStartCurtains: () => {
      quotes.setEditingCurtainState(null);
      goToPage('curtains');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    persistSofaQuote: quotes.persistSofaQuote,
  });

  const navStateRef = useRef({
    quotations: quotes.quotations,
    curtainQuotations: quotes.curtainQuotations,
    selectedService: builder.selectedService,
    cartItems: builder.cartItems,
    isAdmin,
    setViewQuote: quotes.setViewQuote,
    setViewCurtainQuote: quotes.setViewCurtainQuote,
    showToast,
  });

  useEffect(() => {
    navStateRef.current = {
      quotations: quotes.quotations,
      curtainQuotations: quotes.curtainQuotations,
      selectedService: builder.selectedService,
      cartItems: builder.cartItems,
      isAdmin,
      setViewQuote: quotes.setViewQuote,
      setViewCurtainQuote: quotes.setViewCurtainQuote,
      showToast,
    };
  }, [
    quotes.quotations,
    quotes.curtainQuotations,
    quotes.setViewQuote,
    quotes.setViewCurtainQuote,
    builder.selectedService,
    builder.cartItems,
    isAdmin,
    showToast,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const initialItemId =
      boot.page === 'view'
        ? boot.viewQuote?.id
        : boot.page === 'viewCurtain'
        ? boot.viewCurtainQuote?.id
        : null;
    const expectedHash = formatAppHash(boot.page, initialItemId);
    if (window.location.hash !== expectedHash) {
      window.history.replaceState(
        { page: boot.page, itemId: initialItemId || null },
        '',
        expectedHash
      );
    }

    const handlePopState = () => {
      const { page: targetPage, itemId } = parseAppHash(window.location.hash);
      const snap = navStateRef.current;

      if (targetPage === 'view') {
        const matched = itemId
          ? snap.quotations.find((q) => String(q.id) === itemId)
          : null;
        if (matched) {
          snap.setViewQuote(matched);
          setPage('view');
        } else {
          setPage('quotes');
          window.history.replaceState({ page: 'quotes', itemId: null }, '', '#quotes');
        }
        return;
      }

      if (targetPage === 'viewCurtain') {
        const matched = itemId
          ? snap.curtainQuotations.find((q) => String(q.id) === itemId)
          : null;
        if (matched) {
          snap.setViewCurtainQuote(matched);
          setPage('viewCurtain');
        } else {
          setPage('quotes');
          window.history.replaceState({ page: 'quotes', itemId: null }, '', '#quotes');
        }
        return;
      }

      if (targetPage === 'form' && !snap.selectedService) {
        setPage('home');
        window.history.replaceState({ page: 'home', itemId: null }, '', '#home');
        return;
      }

      if (
        targetPage === 'summary' &&
        !snap.selectedService &&
        snap.cartItems.length === 0
      ) {
        setPage('home');
        window.history.replaceState({ page: 'home', itemId: null }, '', '#home');
        return;
      }

      if (!canAccessPage(targetPage, { isAdmin: snap.isAdmin })) {
        snap.showToast('ફક્ત Admin જ સેટિંગ્સ પેજ ખોલી શકે છે.');
        setPage('home');
        window.history.replaceState({ page: 'home', itemId: null }, '', '#home');
        return;
      }

      setPage(targetPage);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [boot]);

  const requestMaterialTransfer = (
    targetService,
    kapadMeters,
    targetCoverType = 'simple',
    extraMaterial = 0
  ) => {
    if (builder.cartItems.length > 0 || builder.selectedService) {
      setPendingTransfer({
        kind: 'single',
        targetService,
        kapadMeters,
        targetCoverType,
        extraMaterial,
      });
      return;
    }
    builder.handleTransferMaterialToQuote(
      targetService,
      kapadMeters,
      targetCoverType,
      extraMaterial,
      'replace'
    );
  };

  const requestBatchMaterialTransfer = (items = []) => {
    if (builder.cartItems.length > 0 || builder.selectedService) {
      setPendingTransfer({
        kind: 'batch',
        items,
      });
      return;
    }
    builder.handleTransferBatchMaterialToQuote(items, 'replace');
  };

  const resolvePendingTransfer = (cartMode) => {
    if (!pendingTransfer) return;
    const tx = pendingTransfer;
    setPendingTransfer(null);
    if (cartMode === 'cancel') return;
    if (tx.kind === 'batch') {
      builder.handleTransferBatchMaterialToQuote(tx.items, cartMode);
      return;
    }
    builder.handleTransferMaterialToQuote(
      tx.targetService,
      tx.kapadMeters,
      tx.targetCoverType,
      tx.extraMaterial,
      cartMode
    );
  };

  const handleOpenCartItemEditor = (item) => {
    if (!item) return;
    if (item.serviceType === 'curtains') {
      setEditingCurtainCartState({
        cartItemId: item.id,
        quote: item.curtainRecord || null,
      });
      goToPage('curtains');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    builder.editCartItem(item.id);
  };

  const handleNavigate = (targetPage) => {
    if (targetPage === 'home') {
      goToPage('home');
      if (builder.cartItems.length > 0) {
        builder.exitActiveServiceKeepCart();
      } else {
        builder.resetQuoteBuilder();
      }
    } else if (targetPage === 'curtains') {
      setEditingCurtainCartState(null);
      quotes.setEditingCurtainState(null);
      goToPage('curtains');
    } else {
      goToPage(targetPage);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeProjectBanner = (
    <ActiveProjectBar
      customerName={builder.customerName}
      cartCount={builder.cartItems.length}
      onPreview={() => goToPage('summary')}
    />
  );

  const handleQuickWhatsAppEstimate = () => {
    const mattMeta = builder.resolveMattressMeta();
    const mockQuote = {
      customerName: builder.customerName,
      customerPhone: builder.customerPhone,
      date: builder.quotationDate,
      ...(builder.deliveryDate ? { deliveryDate: builder.deliveryDate } : {}),
      ...(builder.fabricCode ? { fabricCode: builder.fabricCode } : {}),
      serviceType: builder.combinedMeta.serviceType || builder.selectedService,
      serviceLabel: builder.combinedMeta.serviceLabel || builder.activeServiceLabel,
      mattressCompany: mattMeta.mattressCompany,
      mattressCompanyName: mattMeta.mattressCompanyName,
      mattressThickness: builder.mattressThickness,
      mattressWarranty: builder.mattressWarranty,
      mattressWarrantyLabel: mattMeta.mattressWarrantyLabel,
      commission: builder.commission,
      gst: builder.gst,
      discount: builder.discount,
      advance: Number(builder.advance) || 0,
      status: builder.status,
      breakdown: builder.getCombinedBreakdown(),
      totals: builder.liveTotals,
    };
    const msg = buildSofaWhatsAppMessage(mockQuote, quotes.settings);
    shareOnWhatsApp({
      phone: builder.customerPhone,
      message: msg,
      showToast,
    });
  };

  const handleSignOut = () => {
    cloudAuth.signOutUser(() => {
      quotes.resetSessionOnSignOut();
      builder.resetQuoteBuilder();
      setEditingCurtainCartState(null);
      goToPage('home', { replace: true });
    });
  };

  const isBrowserSession = typeof window !== 'undefined';
  const isProdBuild = Boolean(
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.PROD
  );

  if (isBrowserSession && cloudAuth.isFirebaseReady && !cloudAuth.authReady) {
    return (
      <div className="auth-gate-wrap">
        <PageLoader />
      </div>
    );
  }

  if (isBrowserSession && !cloudAuth.user && (cloudAuth.isFirebaseReady || isProdBuild)) {
    return (
      <LoginPage
        shopName={quotes.settings.shopName || 'Sofa Nirman'}
        authBusy={cloudAuth.authBusy}
        isFirebaseReady={cloudAuth.isFirebaseReady}
        onSignIn={cloudAuth.signInWithGoogle}
        toastMessage={toastMessage}
      />
    );
  }

  const hasStickyMobileBar =
    (activePage === 'form' && builder.showStickySidebar) ||
    activePage === 'curtains' ||
    activePage === 'material' ||
    activePage === 'bedMaterial';

  return (
    <div className="app">
      <Header
        activeTab={activePage}
        onNavigate={handleNavigate}
        totalQuotesCount={quotes.totalQuotesCount}
        shopName={quotes.settings.shopName || 'Sofa Nirman'}
        user={cloudAuth.user}
        isAdmin={isAdmin}
        cloudSync={quotes.cloudSync}
        authBusy={cloudAuth.authBusy}
        onSignIn={cloudAuth.isFirebaseReady ? cloudAuth.signInWithGoogle : null}
        onSignOut={handleSignOut}
        onSyncNow={quotes.syncNow}
        canInstallPwa={pwaInstall.canInstall}
        onInstallPwa={pwaInstall.promptInstall}
      />

      <main className={`main ${hasStickyMobileBar ? 'has-mobile-sticky-bar' : ''}`}>
        {activePage === 'home' && (
          <>
            {builder.cartItems.length > 0 && (
              <div className="cart-banner no-print">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>
                    મિશ્ર કોટેશન ચાલુ છે ({builder.cartItems.length} સેવા ઉમેરાયેલી છે)
                    {builder.customerName ? ` · ${builder.customerName}` : ''}
                  </strong>
                  <div className="cart-banner-sub">
                    બીજી સેવા પસંદ કરો, કોઈ આઇટમ સુધારો અથવા સીધું પ્રિવ્યૂ જુઓ.
                  </div>
                  <div className="home-cart-chips">
                    {builder.cartItems.map((ci, idx) => (
                      <span key={ci.id} className="home-cart-chip">
                        <span>
                          {idx + 1}. {ci.serviceLabel} (₹{fmt(ci.subtotal)})
                        </span>
                        <button
                          type="button"
                          className="home-cart-chip-btn"
                          onClick={() => handleOpenCartItemEditor(ci)}
                          title="સુધારો"
                          aria-label={`${ci.serviceLabel} સુધારો`}
                        >
                          <EditIcon size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '7px 14px', fontSize: '13px' }}
                    onClick={() => goToPage('summary')}
                  >
                    કોટેશન પ્રિવ્યૂ ({builder.cartItems.length}) →
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '7px 12px', fontSize: '13px' }}
                    onClick={builder.cancelCart}
                  >
                    રદ કરો
                  </button>
                </div>
              </div>
            )}

            <ServiceGrid
              onSelectService={(id) =>
                builder.handleSelectService(id, builder.cartItems.length > 0)
              }
              onNavigate={handleNavigate}
              totalQuotesCount={quotes.totalQuotesCount}
              shopName={quotes.settings.shopName || 'Sofa Nirman'}
              quotations={quotes.quotations}
              curtainQuotations={quotes.curtainQuotations}
              onViewQuote={quotes.handleViewQuote}
              onViewCurtainQuote={quotes.handleViewCurtainQuote}
              user={cloudAuth.user}
              authBusy={cloudAuth.authBusy}
              onSignIn={cloudAuth.isFirebaseReady ? cloudAuth.signInWithGoogle : null}
              canInstallPwa={pwaInstall.canInstall}
              onInstallPwa={pwaInstall.promptInstall}
            />
          </>
        )}

        <ErrorBoundary key={activePage} onGoHome={() => handleNavigate('home')}>
          <Suspense fallback={<PageLoader />}>
          {activePage === 'curtains' && (
            <CurtainCalculator
              key={
                editingCurtainCartState?.cartItemId ||
                quotes.editingCurtainState?.quote?.id ||
                `new-curtain-${aiPrefillNonce}`
              }
              showToast={showToast}
              onBackToHome={() => {
                if (editingCurtainCartState) {
                  setEditingCurtainCartState(null);
                  goToPage(builder.selectedService ? 'form' : 'home');
                } else if (quotes.editingCurtainState?.isEditing) {
                  handleNavigate('quotes');
                } else {
                  handleNavigate('home');
                }
              }}
              onQuotesChange={quotes.setCurtainQuotations}
              curtainQuotations={quotes.curtainQuotations}
              onPersistCurtainQuote={quotes.persistCurtainQuote}
              onDeleteCurtainQuote={quotes.handleDeleteCurtainQuote}
              onAddToMainQuote={(cartItem, cust, replaceId) => {
                setEditingCurtainCartState(null);
                builder.handleAddCurtainToMainQuote(cartItem, cust, replaceId);
              }}
              savedCustomers={quotes.savedCustomers}
              initialQuote={
                editingCurtainCartState?.quote ||
                quotes.editingCurtainState?.quote ||
                null
              }
              isEditing={Boolean(quotes.editingCurtainState?.isEditing)}
              editingCartItemId={editingCurtainCartState?.cartItemId || null}
              activeCustomerName={builder.customerName}
              activeCustomerPhone={builder.customerPhone}
              activeQuotationDate={builder.quotationDate}
              projectBanner={!editingCurtainCartState ? activeProjectBanner : null}
              settings={quotes.settings}
              onDoneEditing={() => {
                quotes.setEditingCurtainState(null);
                goToPage('quotes', { replace: true });
              }}
            />
          )}

          {activePage === 'material' && (
            <MaterialCalculator
              key={`mat-${aiPrefillNonce}`}
              onBackToHome={() => handleNavigate('home')}
              onSwitchCalculator={(target) => handleNavigate(target)}
              onTransferToQuote={requestMaterialTransfer}
              settings={quotes.settings}
              onUpdateMaterialDefaults={quotes.handleUpdateMaterialDefaults}
              activeCustomerName={builder.customerName}
              projectBanner={activeProjectBanner}
              showToast={showToast}
            />
          )}

          {activePage === 'bedMaterial' && (
            <BedMaterialCalculator
              key={`bed-mat-${aiPrefillNonce}`}
              onBackToHome={() => handleNavigate('home')}
              onSwitchCalculator={(target) => handleNavigate(target)}
              onTransferToQuote={requestMaterialTransfer}
              onTransferBatchToQuote={requestBatchMaterialTransfer}
              settings={quotes.settings}
              activeCustomerName={builder.customerName}
              projectBanner={activeProjectBanner}
              showToast={showToast}
            />
          )}

          {activePage === 'ai' && (
            <AiAssistantPage
              settings={quotes.settings}
              isAdmin={isAdmin}
              onBackToHome={() => handleNavigate('home')}
              onOpenSettings={isAdmin ? () => handleNavigate('settings') : null}
              onSetCustomer={(cust) => {
                if (cust?.name) builder.handleCustomerChange('customerName', cust.name);
                if (cust?.phone) builder.handleCustomerChange('customerPhone', cust.phone);
              }}
              onApplySofaMaterial={async (parsedSofa, cust) => {
                if (cust?.name) builder.handleCustomerChange('customerName', cust.name);
                if (cust?.phone) builder.handleCustomerChange('customerPhone', cust.phone);
                const { buildSofaMaterialDraftFromAi } = await import('./services/geminiService');
                const draftObj = buildSofaMaterialDraftFromAi(parsedSofa, quotes.settings);
                if (draftObj) {
                  saveStorageDraft(MATERIAL_DRAFT_KEY, draftObj);
                  setAiPrefillNonce((n) => n + 1);
                  showToast('AI માપ સોફા મટિરિયલમાં ભરાઈ ગયા!');
                  handleNavigate('material');
                }
              }}
              onApplyBedMaterial={async (parsedBed, cust) => {
                if (cust?.name) builder.handleCustomerChange('customerName', cust.name);
                if (cust?.phone) builder.handleCustomerChange('customerPhone', cust.phone);
                const { buildBedMaterialDraftFromAi } = await import('./services/geminiService');
                const draftObj = buildBedMaterialDraftFromAi(parsedBed);
                if (draftObj) {
                  saveStorageDraft(BED_MATERIAL_DRAFT_KEY, draftObj);
                  setAiPrefillNonce((n) => n + 1);
                  showToast('AI માપ બેડ મટિરિયલમાં ભરાઈ ગયા!');
                  handleNavigate('bedMaterial');
                }
              }}
              onApplyCurtains={async (curtainsList, cust) => {
                if (cust?.name) builder.handleCustomerChange('customerName', cust.name);
                if (cust?.phone) builder.handleCustomerChange('customerPhone', cust.phone);
                const { buildCurtainDraftFromAi } = await import('./services/geminiService');
                const draftObj = buildCurtainDraftFromAi(
                  curtainsList,
                  {
                    name: cust?.name || builder.customerName,
                    phone: cust?.phone || builder.customerPhone,
                    date: builder.quotationDate,
                  },
                  quotes.settings
                );
                if (draftObj) {
                  quotes.setEditingCurtainState(null);
                  setEditingCurtainCartState(null);
                  saveStorageDraft(CURTAIN_DRAFT_KEY, draftObj);
                  setAiPrefillNonce((n) => n + 1);
                  showToast(`${curtainsList.length} બારીના માપ પડદામાં ભરાઈ ગયા!`);
                  handleNavigate('curtains');
                }
              }}
              showToast={showToast}
            />
          )}

          {activePage === 'settings' && isAdmin && (
            <SettingsPage
              settings={quotes.settings}
              onSave={quotes.handleSaveSettings}
              onSaveAi={quotes.handleSaveAiSettings}
              onBack={() => handleNavigate('home')}
              showToast={showToast}
              user={cloudAuth.user}
              isAdmin={isAdmin}
              cloudSync={quotes.cloudSync}
              authBusy={cloudAuth.authBusy}
              onSignIn={cloudAuth.isFirebaseReady ? cloudAuth.signInWithGoogle : null}
              onSignOut={handleSignOut}
              onSyncNow={quotes.syncNow}
              totalQuotesCount={quotes.totalQuotesCount}
              quotations={quotes.quotations}
              curtainQuotations={quotes.curtainQuotations}
            />
          )}

          {activePage === 'help' && (
            <HelpPage
              onBack={() => handleNavigate('home')}
              onNavigate={handleNavigate}
              isAdmin={isAdmin}
              shopName={quotes.settings.shopName}
            />
          )}

          {activePage === 'summary' &&
            (() => {
              const mattMeta = builder.resolveMattressMeta();
              return (
                <QuotationPreview
                  customerName={builder.customerName}
                  customerPhone={builder.customerPhone}
                  quotationDate={builder.quotationDate}
                  deliveryDate={builder.deliveryDate}
                  fabricCode={builder.fabricCode}
                  service={builder.activeServiceObj}
                  serviceLabel={builder.combinedMeta.serviceLabel}
                  mattressCompany={mattMeta.mattressCompany}
                  mattressCompanyName={mattMeta.mattressCompanyName}
                  mattressThickness={builder.mattressThickness}
                  mattressWarranty={builder.mattressWarranty}
                  mattressWarrantyLabel={mattMeta.mattressWarrantyLabel}
                  breakdown={builder.getCombinedBreakdown()}
                  totals={builder.liveTotals}
                  commission={builder.commission}
                  gst={builder.gst}
                  discount={builder.discount}
                  advance={builder.advance}
                  status={builder.status}
                  isEditing={Boolean(builder.editingQuoteId)}
                  settings={quotes.settings}
                  onSave={builder.handleSaveQuotation}
                  onEdit={() =>
                    goToPage(builder.selectedService ? 'form' : 'home')
                  }
                  onPrint={() => window.print()}
                  showToast={showToast}
                />
              );
            })()}

          {activePage === 'quotes' && (
            <QuotationsList
              quotations={quotes.quotations}
              curtainQuotations={quotes.curtainQuotations}
              settings={quotes.settings}
              onViewQuote={quotes.handleViewQuote}
              onViewCurtainQuote={quotes.handleViewCurtainQuote}
              onDuplicateQuote={(q) => builder.loadSofaQuoteIntoEditor(q, false)}
              onDuplicateCurtainQuote={(q) => quotes.handleEditCurtainQuote(q, false)}
              onDeleteCurtainQuote={quotes.handleDeleteCurtainQuote}
              onImportBackup={quotes.handleImportBackup}
              onNewQuote={() => handleNavigate('home')}
              showToast={showToast}
              user={cloudAuth.user}
              isAdmin={isAdmin}
            />
          )}

          {activePage === 'view' && (
            <QuotationDetail
              key={`${quotes.viewQuote?.id || 'view'}-${quotes.viewQuote?.advance ?? 0}`}
              quote={quotes.viewQuote}
              settings={quotes.settings}
              onBack={() => goToPage('quotes')}
              onEdit={(q) => builder.loadSofaQuoteIntoEditor(q, true)}
              onDuplicate={(q) => builder.loadSofaQuoteIntoEditor(q, false)}
              onDelete={quotes.handleDeleteQuotation}
              onUpdateQuoteMeta={quotes.handleUpdateSofaQuoteMeta}
              showToast={showToast}
            />
          )}

          {activePage === 'viewCurtain' && (
            <CurtainDetail
              key={`${quotes.viewCurtainQuote?.id || 'view-curtain'}-${quotes.viewCurtainQuote?.advance ?? 0}`}
              quote={quotes.viewCurtainQuote}
              settings={quotes.settings}
              onBack={() => goToPage('quotes')}
              onEdit={(q) => quotes.handleEditCurtainQuote(q, true)}
              onDuplicate={(q) => quotes.handleEditCurtainQuote(q, false)}
              onDelete={quotes.handleDeleteCurtainQuote}
              onUpdateQuoteMeta={quotes.handleUpdateCurtainQuoteMeta}
              showToast={showToast}
            />
          )}
          </Suspense>
        </ErrorBoundary>

        {activePage === 'form' && builder.activeServiceObj && (
          <div>
            <div className="form-header no-print">
              <button
                type="button"
                className="back-btn"
                onClick={() => handleNavigate('home')}
                title="સેવાઓ પર પાછા જાઓ"
              >
                <ArrowLeftIcon size={18} />
              </button>
              <div>
                <h2 className="form-title">
                  {builder.editingQuoteId
                    ? `સુધારો: ${builder.activeServiceObj.label}`
                    : builder.activeServiceObj.label}
                </h2>
              </div>
              <span
                className={`form-badge ${
                  builder.selectedService === 'mattress' ? 'purple' : ''
                }`}
              >
                <ServiceIcon id={builder.activeServiceObj.id} size={14} />
                <span>{builder.activeServiceObj.sub}</span>
              </span>
            </div>

            {!builder.showStickySidebar ? (
              <MattressWizard
                mattressStep={builder.mattressStep}
                setMattressStep={builder.setMattressStep}
                mattressCompany={builder.mattressCompany}
                setMattressCompany={builder.setMattressCompany}
                mattressThickness={builder.mattressThickness}
                setMattressThickness={builder.setMattressThickness}
                mattressWarranty={builder.mattressWarranty}
                setMattressWarranty={builder.setMattressWarranty}
                formData={builder.formData}
                onChangeField={builder.handleChangeField}
                onBackToServices={() => handleNavigate('home')}
                settings={quotes.settings}
              />
            ) : (
              <div className="workspace-grid">
                <div className="workspace-main">
                  {builder.selectedService === 'mattress' && (
                    <MattressWizard
                      mattressStep={builder.mattressStep}
                      setMattressStep={builder.setMattressStep}
                      mattressCompany={builder.mattressCompany}
                      setMattressCompany={builder.setMattressCompany}
                      mattressThickness={builder.mattressThickness}
                      setMattressThickness={builder.setMattressThickness}
                      mattressWarranty={builder.mattressWarranty}
                      setMattressWarranty={builder.setMattressWarranty}
                      formData={builder.formData}
                      onChangeField={builder.handleChangeField}
                      onBackToServices={() => handleNavigate('home')}
                      settings={quotes.settings}
                    />
                  )}

                  {(builder.selectedService === 'sofa' ||
                    builder.selectedService === 'structure' ||
                    builder.selectedService === 'upholstery') && (
                    <StandardServiceForm
                      selectedService={builder.selectedService}
                      sofaCompany={builder.sofaCompany}
                      setSofaCompany={builder.handleSofaCompanyChange}
                      sofaType={builder.sofaType}
                      setSofaType={builder.handleSofaTypeChange}
                      formData={builder.formData}
                      onChangeField={builder.handleChangeField}
                      onPatchFields={builder.handlePatchFields}
                      settings={quotes.settings}
                    />
                  )}

                  {builder.selectedService === 'reupholstery' && (
                    <ReupholsteryForm
                      formData={builder.formData}
                      onChangeField={builder.handleChangeField}
                    />
                  )}

                  {builder.selectedService === 'bed' && (
                    <BedForm
                      bedType={builder.bedType}
                      setBedType={builder.setBedType}
                      formData={builder.formData}
                      onChangeField={builder.handleChangeField}
                      onPatchFields={builder.handlePatchFields}
                      settings={quotes.settings}
                    />
                  )}

                  {builder.selectedService === 'cover' && (
                    <CoverForm
                      coverType={builder.coverType}
                      setCoverType={builder.handleCoverTypeChange}
                      formData={builder.formData}
                      onChangeField={builder.handleChangeField}
                    />
                  )}

                  <AdjustmentsForm
                    commission={builder.commission}
                    gst={builder.gst}
                    discount={builder.discount}
                    advance={builder.advance}
                    status={builder.status}
                    onChangeAdjustment={builder.handleChangeAdjustment}
                  />

                  <CustomerForm
                    customerName={builder.customerName}
                    customerPhone={builder.customerPhone}
                    quotationDate={builder.quotationDate}
                    deliveryDate={builder.deliveryDate}
                    fabricCode={builder.fabricCode}
                    savedCustomers={quotes.savedCustomers}
                    onChange={builder.handleCustomerChange}
                  />
                </div>

                <aside id="sofa-summary-side" className="workspace-side">
                  <div className="sticky-panel">
                    {builder.cartItems.length > 0 && (
                      <div className="form-card cart-summary-card">
                        <div className="form-section-title">
                          ઉમેરેલી સેવાઓ ({builder.cartItems.length})
                        </div>
                        {builder.cartItems.map((item) => (
                          <div key={item.id} className="cart-item-pill">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="cart-item-title">{item.serviceLabel}</div>
                              <div className="cart-item-amt">
                                ₹ {fmt(item.subtotal)}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                              <button
                                type="button"
                                className="btn-mini"
                                onClick={() => handleOpenCartItemEditor(item)}
                                title="સુધારો"
                                aria-label={`${item.serviceLabel} સુધારો`}
                              >
                                <EditIcon size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-del"
                                onClick={() => builder.handleRemoveCartItem(item.id)}
                                title="દૂર કરો"
                                aria-label={`${item.serviceLabel} દૂર કરો`}
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                        <div className="cart-active-row">
                          <span>
                            હાલની સેવા ({builder.activeServiceLabel}):
                          </span>
                          <strong>₹ {fmt(builder.activeSubtotal)}</strong>
                        </div>
                      </div>
                    )}

                    <LiveTotalsCard
                      totals={builder.liveTotals}
                      commission={builder.commission}
                      gst={builder.gst}
                      advance={builder.advance}
                    />

                    <div className="side-actions no-print">
                      <button
                        type="button"
                        className="btn btn-primary btn-full"
                        onClick={builder.handleSaveQuotation}
                      >
                        <CheckIcon size={17} />
                        <span>{builder.editingQuoteId ? 'કોટેશન અપડેટ કરો' : 'કોટેશન સેવ કરો'}</span>
                      </button>
                      <div className="calc-util-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => goToPage('summary')}
                        >
                          <span>પ્રિવ્યૂ જુઓ</span>
                          <ArrowRightIcon size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-whatsapp"
                          onClick={handleQuickWhatsAppEstimate}
                        >
                          <WhatsAppIcon size={15} />
                          <span>WhatsApp</span>
                        </button>
                      </div>
                      <div className="calc-util-row" style={{ gridTemplateColumns: '1fr auto' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={builder.handleAddAnotherService}
                        >
                          <CartPlusIcon size={16} />
                          <span>+ બીજી સેવા ઉમેરો</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            if (builder.cartItems.length > 0) {
                              builder.cancelCart();
                            } else {
                              handleNavigate('home');
                            }
                          }}
                        >
                          રદ કરો
                        </button>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            )}

            {builder.showStickySidebar && (
              <MobileStickyBar
                label="કુલ રકમ"
                value={`₹ ${fmt(builder.liveTotals.grand)}`}
                subText={
                  Number(builder.advance) > 0
                    ? `બાકી: ₹ ${fmt(
                        Math.max(
                          0,
                          builder.liveTotals.grand - Number(builder.advance)
                        )
                      )}`
                    : builder.cartItems.length > 0
                    ? `${builder.cartItems.length + 1} સેવાઓ`
                    : undefined
                }
                secondaryActionLabel="મોકલો"
                onSecondaryAction={handleQuickWhatsAppEstimate}
                actionLabel="પ્રિવ્યૂ →"
                onAction={() => goToPage('summary')}
                targetSideId="sofa-summary-side"
                variant="accent"
              />
            )}
          </div>
        )}
      </main>

      <MobileNav
        activeTab={activePage}
        onNavigate={handleNavigate}
        totalQuotesCount={quotes.totalQuotesCount}
        isAdmin={isAdmin}
      />

      {pendingTransfer && (
        <div
          className="cart-confirm-overlay no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-transfer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) resolvePendingTransfer('cancel');
          }}
        >
          <div className="cart-confirm-modal">
            <h3 id="cart-transfer-title">
              {builder.customerName
                ? `${builder.customerName} ના બિલમાં ઉમેરવું છે?`
                : `હાલના બિલમાં ઉમેરવું છે?`}
            </h3>
            <p>
              હાલમાં {builder.cartItems.length + (builder.selectedService ? 1 : 0)} સેવા ચાલુ છે.
              તમે આ મટિરિયલ તેમાં સાથે ઉમેરવા માંગો છો કે નવું અલગ બિલ બનાવવું છે?
            </p>
            <div className="cart-confirm-actions">
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => resolvePendingTransfer('append')}
              >
                ચાલુ બિલમાં સાથે ઉમેરો (જૂની સેવા જાળવો)
              </button>
              <button
                type="button"
                className="btn btn-outline btn-full"
                onClick={() => resolvePendingTransfer('replace')}
              >
                જૂનું ભૂંસી નવું અલગ બિલ બનાવો
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={() => resolvePendingTransfer('cancel')}
              >
                રદ કરો
              </button>
            </div>
          </div>
        </div>
      )}

      <ShareOptionsModal showToast={showToast} />
      <Toast message={toastMessage} />
    </div>
  );
}
