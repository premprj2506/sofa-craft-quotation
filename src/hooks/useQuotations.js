import { useMemo, useState } from 'react';
import { extractSavedCustomers } from '../utils/customers';
import { getLocalDateStr } from '../utils/formatters';
import {
  saveSofaQuotations,
  saveCurtainQuotations,
} from '../utils/storage';
import {
  loadSettings,
  saveSettings,
  normalizeSettings,
} from '../utils/settings';

const STORAGE_FULL_MSG =
  'સ્ટોરેજ ભરાઈ ગયું છે! ડેટા સેવ ન થયો — તરત JSON બેકઅપ ડાઉનલોડ કરો.';

export function useQuotations({
  initialQuotations,
  initialCurtains,
  initialViewQuote,
  initialViewCurtain,
  showToast,
  goToPage,
  page,
}) {
  const [settings, setSettings] = useState(() => loadSettings());
  const [quotations, setQuotations] = useState(initialQuotations);
  const [curtainQuotations, setCurtainQuotations] = useState(initialCurtains);
  const [viewQuote, setViewQuote] = useState(initialViewQuote);
  const [viewCurtainQuote, setViewCurtainQuote] = useState(initialViewCurtain);
  const [editingCurtainState, setEditingCurtainState] = useState(null);

  const totalQuotesCount = quotations.length + curtainQuotations.length;
  const savedCustomers = useMemo(
    () => extractSavedCustomers(quotations, curtainQuotations),
    [quotations, curtainQuotations]
  );

  const persistSofaQuote = (quotePayload, editingQuoteId) => {
    const updated = editingQuoteId
      ? quotations.map((q) => (q.id === editingQuoteId ? quotePayload : q))
      : [quotePayload, ...quotations];

    if (!saveSofaQuotations(updated)) {
      showToast(STORAGE_FULL_MSG);
      return false;
    }
    setQuotations(updated);
    showToast(editingQuoteId ? 'કોટેશન અપડેટ થયું!' : 'કોટેશન સેવ થયું!');
    return true;
  };

  const handleDeleteQuotation = (id) => {
    const updated = quotations.filter((q) => q.id !== id);
    setQuotations(updated);
    if (!saveSofaQuotations(updated)) {
      showToast('સ્ટોરેજ અપડેટમાં ભૂલ આવી — કૃપા કરી JSON બેકઅપ લો.');
    } else {
      showToast('કોટેશન ડિલીટ થયું.');
    }
    goToPage('quotes', { replace: true });
  };

  const handleDeleteCurtainQuote = (id) => {
    const updated = curtainQuotations.filter((q) => q.id !== id);
    setCurtainQuotations(updated);
    if (!saveCurtainQuotations(updated)) {
      showToast('સ્ટોરેજ અપડેટમાં ભૂલ આવી — કૃપા કરી JSON બેકઅપ લો.');
    } else {
      showToast('પડદા કોટેશન ડિલીટ થયું.');
    }
    if (page === 'viewCurtain') goToPage('quotes', { replace: true });
  };

  const handleViewQuote = (quote) => {
    setViewQuote(quote);
    goToPage('view', { itemId: quote.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewCurtainQuote = (quote) => {
    setViewCurtainQuote(quote);
    goToPage('viewCurtain', { itemId: quote.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateSofaQuoteMeta = (id, patch) => {
    let nextView = null;
    const updated = quotations.map((q) => {
      if (q.id !== id) return q;
      nextView = { ...q, ...patch };
      return nextView;
    });
    if (!saveSofaQuotations(updated)) {
      showToast(STORAGE_FULL_MSG);
      return;
    }
    setQuotations(updated);
    if (nextView && viewQuote?.id === id) {
      setViewQuote(nextView);
    }
    showToast('કોટેશન અપડેટ થયું!');
  };

  const handleUpdateCurtainQuoteMeta = (id, patch) => {
    let nextView = null;
    const updated = curtainQuotations.map((q) => {
      if (q.id !== id) return q;
      nextView = { ...q, ...patch };
      return nextView;
    });
    if (!saveCurtainQuotations(updated)) {
      showToast(STORAGE_FULL_MSG);
      return;
    }
    setCurtainQuotations(updated);
    if (nextView && viewCurtainQuote?.id === id) {
      setViewCurtainQuote(nextView);
    }
    showToast('પડદા કોટેશન અપડેટ થયું!');
  };

  const handleEditCurtainQuote = (quote, isEditMode) => {
    setEditingCurtainState({
      quote: isEditMode
        ? quote
        : {
            ...quote,
            customer: {
              ...quote.customer,
              date: getLocalDateStr(),
            },
          },
      isEditing: isEditMode,
    });
    goToPage('curtains');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSettings = (newSettings, { stayOnPage = false, silent = false } = {}) => {
    if (!saveSettings(newSettings)) {
      showToast('સ્ટોરેજ ભરાઈ ગયું છે! સેટિંગ્સ સેવ ન થઈ શકી.');
      return;
    }
    setSettings(newSettings);
    if (!silent) showToast('સેટિંગ્સ સેવ થઈ ગઈ!');
    if (!stayOnPage) goToPage('home');
  };

  const handleSaveAiSettings = (aiPatch) => {
    setSettings((prev) => {
      const next = normalizeSettings({
        ...prev,
        ai: {
          ...(prev.ai || {}),
          ...(aiPatch || {}),
        },
      });
      saveSettings(next);
      return next;
    });
  };

  const handleUpdateMaterialDefaults = (patch) => {
    setSettings((prev) => {
      const next = normalizeSettings({
        ...prev,
        materialDefaults: {
          ...(prev.materialDefaults || {}),
          ...patch,
        },
      });
      saveSettings(next);
      return next;
    });
  };

  const handleImportBackup = (backup) => {
    const mergeById = (existing, incoming) => {
      const map = new Map();
      existing.forEach((item) => map.set(String(item.id), item));
      incoming.forEach((item) => map.set(String(item.id), item));
      return Array.from(map.values()).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0)
      );
    };

    const mergedSofa = mergeById(quotations, backup.sofaQuotations);
    const mergedCurtain = mergeById(curtainQuotations, backup.curtainQuotations);

    const prevSofa = quotations;
    const prevCurtain = curtainQuotations;
    const prevSettings = settings;

    const okSofa = saveSofaQuotations(mergedSofa);
    const okCurtain = okSofa ? saveCurtainQuotations(mergedCurtain) : false;

    let okSettings = true;
    let nextSettings = null;
    if (okSofa && okCurtain && backup.settings) {
      const mergedBackupSettings = {
        ...backup.settings,
        ai: {
          ...(prevSettings?.ai || {}),
          ...(backup.settings?.ai || {}),
          geminiApiKey:
            String(backup.settings?.ai?.geminiApiKey || '').trim() ||
            String(prevSettings?.ai?.geminiApiKey || '').trim(),
        },
      };
      nextSettings = normalizeSettings(mergedBackupSettings);
      okSettings = saveSettings(nextSettings);
    }

    if (!okSofa || !okCurtain || !okSettings) {
      saveSofaQuotations(prevSofa);
      saveCurtainQuotations(prevCurtain);
      saveSettings(prevSettings);
      showToast('રિસ્ટોર નિષ્ફળ ગયું — ડિવાઇસ સ્ટોરેજ ભરાયેલું હોવાથી કોઈ ફેરફાર સેવ ન થયો!');
      return;
    }

    setQuotations(mergedSofa);
    setCurtainQuotations(mergedCurtain);
    if (nextSettings) setSettings(nextSettings);

    showToast(
      `રિસ્ટોર પૂર્ણ: ${mergedSofa.length} સોફા + ${mergedCurtain.length} પડદા કોટેશન!`
    );
  };

  return {
    settings,
    quotations,
    curtainQuotations,
    setCurtainQuotations,
    viewQuote,
    setViewQuote,
    viewCurtainQuote,
    setViewCurtainQuote,
    editingCurtainState,
    setEditingCurtainState,
    totalQuotesCount,
    savedCustomers,
    persistSofaQuote,
    handleDeleteQuotation,
    handleDeleteCurtainQuote,
    handleViewQuote,
    handleViewCurtainQuote,
    handleUpdateSofaQuoteMeta,
    handleUpdateCurtainQuoteMeta,
    handleEditCurtainQuote,
    handleSaveSettings,
    handleSaveAiSettings,
    handleUpdateMaterialDefaults,
    handleImportBackup,
  };
}
