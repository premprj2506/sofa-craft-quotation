import { useEffect, useMemo, useRef, useState } from 'react';
import { extractSavedCustomers } from '../utils/customers';
import { getLocalDateStr } from '../utils/formatters';
import { logError, logWarn } from '../utils/logger';
import {
  clearUserLocalSessionData,
  getLastSignedInUid,
  saveSofaQuotations,
  saveCurtainQuotations,
  setLastSignedInUid,
} from '../utils/storage';
import {
  clearSensitiveLocalSettings,
  loadSettings,
  saveSettings,
  normalizeSettings,
} from '../utils/settings';
import {
  clearAdminCaches,
  deleteCurtainQuoteFromCloud,
  deleteSofaQuoteFromCloud,
  ensureAppSettingsSeeded,
  mergeCloudSettingsWithLocal,
  pushBackupToCloud,
  saveCurtainQuoteToCloud,
  saveSettingsToCloud,
  saveSofaQuoteToCloud,
  subscribeUserCloudData,
  syncLocalDataToCloud,
  uploadMissingLocalQuotes,
} from '../services/cloudSyncService';

const STORAGE_FULL_MSG =
  'સ્ટોરેજ ભરાઈ ગયું છે! ડેટા સેવ ન થયો — તરત JSON બેકઅપ ડાઉનલોડ કરો.';

function mergeByIdDesc(primary = [], secondary = []) {
  const map = new Map();
  (secondary || []).forEach((item) => {
    if (item && item.id != null) map.set(String(item.id), item);
  });
  (primary || []).forEach((item) => {
    if (item && item.id != null) map.set(String(item.id), item);
  });
  return Array.from(map.values()).sort(
    (a, b) => Number(b.id || 0) - Number(a.id || 0)
  );
}

function mergePreservedCostFields(existing, quotePayload) {
  if (!existing) return quotePayload;
  return {
    ...(existing.actualCost !== undefined && quotePayload.actualCost === undefined
      ? { actualCost: existing.actualCost }
      : {}),
    ...(existing.costNote !== undefined && quotePayload.costNote === undefined
      ? { costNote: existing.costNote }
      : {}),
    ...quotePayload,
  };
}

export function useQuotations({
  initialQuotations,
  initialCurtains,
  initialViewQuote,
  initialViewCurtain,
  showToast,
  goToPage,
  page,
  user = null,
  isAdmin = false,
}) {
  const [settings, setSettings] = useState(() => loadSettings());
  const [quotations, setQuotations] = useState(initialQuotations);
  const [curtainQuotations, setCurtainQuotations] = useState(initialCurtains);
  const [viewQuote, setViewQuote] = useState(initialViewQuote);
  const [viewCurtainQuote, setViewCurtainQuote] = useState(initialViewCurtain);
  const [editingCurtainState, setEditingCurtainState] = useState(null);
  const [cloudSyncState, setCloudSyncState] = useState({
    uid: null,
    status: 'local',
    hasPendingWrites: false,
    lastSyncedAt: null,
  });

  const cloudSync = useMemo(() => {
    const uid = user?.uid || null;
    if (!uid) {
      return { status: 'local', hasPendingWrites: false, lastSyncedAt: null };
    }
    if (cloudSyncState.uid !== uid) {
      return { status: 'syncing', hasPendingWrites: false, lastSyncedAt: null };
    }
    return {
      status: cloudSyncState.status,
      hasPendingWrites: cloudSyncState.hasPendingWrites,
      lastSyncedAt: cloudSyncState.lastSyncedAt,
    };
  }, [user?.uid, cloudSyncState]);

  const latestRef = useRef({
    quotations,
    curtainQuotations,
    settings,
    uid: user?.uid || null,
    isAdmin,
    showToast,
  });

  useEffect(() => {
    latestRef.current = {
      quotations,
      curtainQuotations,
      settings,
      uid: user?.uid || null,
      isAdmin,
      showToast,
    };
  }, [quotations, curtainQuotations, settings, user?.uid, isAdmin, showToast]);

  const seededAdminUidRef = useRef(null);

  useEffect(() => {
    const uid = user?.uid || null;
    if (!uid) {
      seededAdminUidRef.current = null;
      return undefined;
    }

    let cancelled = false;
    const prevUid = getLastSignedInUid();
    const isAccountSwitch = Boolean(prevUid && prevUid !== uid);
    let preLoginSofa = isAccountSwitch ? [] : [...(latestRef.current.quotations || [])];
    let preLoginCurtains = isAccountSwitch ? [] : [...(latestRef.current.curtainQuotations || [])];

    if (isAccountSwitch) {
      clearUserLocalSessionData();
      clearSensitiveLocalSettings();
    }
    setLastSignedInUid(uid);

    let sofaReconciled = preLoginSofa.length === 0;
    let curtainReconciled = preLoginCurtains.length === 0;
    let sofaPending = false;
    let curtainPending = false;

    const applySnapshotSyncState = (meta) => {
      const isOffline =
        (Boolean(meta?.fromCache) &&
          typeof navigator !== 'undefined' &&
          !navigator.onLine) ||
        (typeof navigator !== 'undefined' && navigator.onLine === false);
      setCloudSyncState({
        uid,
        status: isOffline ? 'offline' : 'synced',
        hasPendingWrites: sofaPending || curtainPending,
        lastSyncedAt: Date.now(),
      });
    };

    const unsubscribe = subscribeUserCloudData(uid, {
      onSofaChange: (cloudList, meta) => {
        if (cancelled) return;
        let nextList = cloudList;

        if (!sofaReconciled) {
          sofaReconciled = true;
          const existingIds = new Set(cloudList.map((q) => String(q.id)));
          const missingCount = preLoginSofa.filter(
            (q) => q?.id != null && !existingIds.has(String(q.id))
          ).length;
          if (missingCount > 0) {
            nextList = mergeByIdDesc(cloudList, preLoginSofa);
            uploadMissingLocalQuotes({
              uid,
              existingSofaIds: existingIds,
              localSofa: preLoginSofa,
            })
              .then(({ uploadedSofa }) => {
                if (uploadedSofa > 0) clearAdminCaches();
                if (!cancelled && uploadedSofa > 0) {
                  latestRef.current.showToast?.(
                    `ક્લાઉડમાં ${uploadedSofa} જૂના સોફા કોટેશન સિંક થયા!`
                  );
                }
              })
              .catch((err) => logWarn('Sofa migration deferred', err));
          }
          preLoginSofa = [];
        }

        setQuotations(nextList);
        saveSofaQuotations(nextList);
        setViewQuote((prev) => {
          if (!prev) return prev;
          const fresh = nextList.find((q) => String(q.id) === String(prev.id));
          return fresh || prev;
        });
        sofaPending = Boolean(meta?.hasPendingWrites);
        applySnapshotSyncState(meta);
      },
      onCurtainsChange: (cloudList, meta) => {
        if (cancelled) return;
        let nextList = cloudList;

        if (!curtainReconciled) {
          curtainReconciled = true;
          const existingIds = new Set(cloudList.map((q) => String(q.id)));
          const missingCount = preLoginCurtains.filter(
            (q) => q?.id != null && !existingIds.has(String(q.id))
          ).length;
          if (missingCount > 0) {
            nextList = mergeByIdDesc(cloudList, preLoginCurtains);
            uploadMissingLocalQuotes({
              uid,
              existingCurtainIds: existingIds,
              localCurtains: preLoginCurtains,
            })
              .then(({ uploadedCurtains }) => {
                if (uploadedCurtains > 0) clearAdminCaches();
                if (!cancelled && uploadedCurtains > 0) {
                  latestRef.current.showToast?.(
                    `ક્લાઉડમાં ${uploadedCurtains} જૂના પડદા કોટેશન સિંક થયા!`
                  );
                }
              })
              .catch((err) => logWarn('Curtain migration deferred', err));
          }
          preLoginCurtains = [];
        }

        setCurtainQuotations(nextList);
        saveCurtainQuotations(nextList);
        setViewCurtainQuote((prev) => {
          if (!prev) return prev;
          const fresh = nextList.find((q) => String(q.id) === String(prev.id));
          return fresh || prev;
        });
        curtainPending = Boolean(meta?.hasPendingWrites);
        applySnapshotSyncState(meta);
      },
      onSettingsChange: (cloudSettings) => {
        if (cancelled) return;
        const merged = mergeCloudSettingsWithLocal(
          cloudSettings,
          latestRef.current.settings
        );
        setSettings(merged);
        saveSettings(merged);
      },
      onError: (err) => {
        if (cancelled) return;
        logError('Firestore sync error', err);
        setCloudSyncState((prev) => ({
          uid,
          status: 'error',
          hasPendingWrites: prev.uid === uid ? prev.hasPendingWrites : false,
          lastSyncedAt: prev.uid === uid ? prev.lastSyncedAt : null,
        }));
      },
    });

    const handleOffline = () => {
      if (cancelled) return;
      setCloudSyncState((prev) =>
        prev.uid === uid ? { ...prev, status: 'offline' } : prev
      );
    };
    const handleOnline = () => {
      if (cancelled) return;
      setCloudSyncState((prev) =>
        prev.uid === uid && (prev.status === 'offline' || prev.status === 'error')
          ? { ...prev, status: prev.hasPendingWrites ? 'syncing' : 'synced' }
          : prev
      );
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', handleOffline);
      window.addEventListener('online', handleOnline);
    }

    return () => {
      cancelled = true;
      unsubscribe();
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('online', handleOnline);
      }
    };
  }, [user?.uid]);

  useEffect(() => {
    const uid = user?.uid || null;
    if (!uid || !isAdmin || seededAdminUidRef.current === uid) return;
    seededAdminUidRef.current = uid;
    ensureAppSettingsSeeded(uid, latestRef.current.settings).catch((err) =>
      logWarn('Settings seed skipped', err)
    );
  }, [user?.uid, isAdmin]);

  const totalQuotesCount = quotations.length + curtainQuotations.length;
  const savedCustomers = useMemo(
    () => extractSavedCustomers(quotations, curtainQuotations),
    [quotations, curtainQuotations]
  );

  const resetSessionOnSignOut = () => {
    setQuotations([]);
    setCurtainQuotations([]);
    setViewQuote(null);
    setViewCurtainQuote(null);
    setEditingCurtainState(null);
    setSettings(loadSettings());
  };

  const syncNow = async () => {
    const uid = user?.uid;
    if (!uid) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setCloudSyncState((prev) => ({
        uid,
        status: 'offline',
        hasPendingWrites: prev.uid === uid ? prev.hasPendingWrites : false,
        lastSyncedAt: prev.uid === uid ? prev.lastSyncedAt : null,
      }));
      showToast?.('ઇન્ટરનેટ બંધ છે — ઓનલાઇન થતાં જ ઓટો-સિંક થશે.');
      return false;
    }
    setCloudSyncState((prev) => ({
      uid,
      status: 'syncing',
      hasPendingWrites: prev.uid === uid ? prev.hasPendingWrites : false,
      lastSyncedAt: prev.uid === uid ? prev.lastSyncedAt : null,
    }));
    try {
      const snap = latestRef.current;
      const {
        uploadedSofa = 0,
        uploadedCurtains = 0,
        synced = true,
        hasPendingWrites = false,
        offline = false,
      } = await syncLocalDataToCloud({
        uid,
        isAdmin: snap.isAdmin,
        localSofa: snap.quotations,
        localCurtains: snap.curtainQuotations,
        localSettings: snap.settings,
      });
      if (offline) {
        setCloudSyncState((prev) => ({
          uid,
          status: 'offline',
          hasPendingWrites: prev.uid === uid ? prev.hasPendingWrites : Boolean(hasPendingWrites),
          lastSyncedAt: prev.uid === uid ? prev.lastSyncedAt : null,
        }));
        showToast?.('ઇન્ટરનેટ બંધ છે — ઓનલાઇન થતાં જ ઓટો-સિંક થશે.');
        return false;
      }
      if (!synced) {
        setCloudSyncState((prev) => ({
          uid,
          status: 'offline',
          hasPendingWrites: Boolean(hasPendingWrites),
          lastSyncedAt: prev.uid === uid ? prev.lastSyncedAt : null,
        }));
        showToast?.('સર્વર સાથે કનેક્શન ધીમું છે — થોડી વારમાં ફરી સિંક કરો.');
        return false;
      }
      setCloudSyncState({
        uid,
        status: 'synced',
        hasPendingWrites: Boolean(hasPendingWrites),
        lastSyncedAt: Date.now(),
      });
      showToast?.(
        uploadedSofa + uploadedCurtains > 0
          ? `${uploadedSofa + uploadedCurtains} કોટેશન ક્લાઉડમાં અપલોડ થયા!`
          : 'બધો ડેટા ક્લાઉડ સાથે સિંક છે ✓'
      );
      return true;
    } catch (err) {
      logError('Manual sync failed', err);
      setCloudSyncState((prev) => ({
        uid,
        status: 'error',
        hasPendingWrites: prev.uid === uid ? prev.hasPendingWrites : false,
        lastSyncedAt: prev.uid === uid ? prev.lastSyncedAt : null,
      }));
      showToast?.('ક્લાઉડ સિંક નિષ્ફળ ગયું — ઇન્ટરનેટ તપાસો.');
      return false;
    }
  };

  const reportCloudMutationError = (label, err) => {
    logError(label, err);
    if (err?.code === 'permission-denied') {
      showToast?.('ક્લાઉડ પરમિશન ભૂલ — Firestore Rules તપાસો.');
    }
  };

  const persistSofaQuote = (quotePayload, editingQuoteId) => {
    const existing = editingQuoteId
      ? quotations.find((q) => q.id === editingQuoteId)
      : null;
    const payloadToSave = mergePreservedCostFields(existing, quotePayload);
    const updated = editingQuoteId
      ? quotations.map((q) => (q.id === editingQuoteId ? payloadToSave : q))
      : [payloadToSave, ...quotations];

    if (!saveSofaQuotations(updated)) {
      showToast(STORAGE_FULL_MSG);
      return false;
    }
    setQuotations(updated);
    clearAdminCaches();
    if (user?.uid) {
      saveSofaQuoteToCloud(user.uid, payloadToSave).catch((err) =>
        reportCloudMutationError('Failed to sync sofa quote', err)
      );
    }
    showToast(editingQuoteId ? 'કોટેશન અપડેટ થયું!' : 'કોટેશન સેવ થયું!');
    return true;
  };

  const persistCurtainQuote = (quotePayload, editingId = null) => {
    const isEditFlow = Boolean(editingId);
    const existing = isEditFlow
      ? curtainQuotations.find((q) => String(q.id) === String(editingId))
      : null;
    const payloadToSave = mergePreservedCostFields(existing, quotePayload);
    const updated = isEditFlow
      ? curtainQuotations.map((q) =>
          String(q.id) === String(editingId) ? payloadToSave : q
        )
      : [payloadToSave, ...curtainQuotations];

    if (!saveCurtainQuotations(updated)) {
      showToast(STORAGE_FULL_MSG);
      return false;
    }
    setCurtainQuotations(updated);
    clearAdminCaches();
    if (user?.uid) {
      saveCurtainQuoteToCloud(user.uid, payloadToSave).catch((err) =>
        reportCloudMutationError('Failed to sync curtain quote', err)
      );
    }
    showToast(isEditFlow ? 'પડદા કોટેશન અપડેટ થયું!' : 'પડદા કોટેશન સેવ થયું!');
    return true;
  };

  const handleDeleteQuotation = (id) => {
    const updated = quotations.filter((q) => q.id !== id);
    setQuotations(updated);
    clearAdminCaches();
    if (!saveSofaQuotations(updated)) {
      showToast('સ્ટોરેજ અપડેટમાં ભૂલ આવી — કૃપા કરી JSON બેકઅપ લો.');
    } else {
      showToast('કોટેશન ડિલીટ થયું.');
    }
    if (user?.uid) {
      deleteSofaQuoteFromCloud(user.uid, id).catch((err) =>
        reportCloudMutationError('Failed to delete sofa quote from cloud', err)
      );
    }
    goToPage('quotes', { replace: true });
  };

  const handleDeleteCurtainQuote = (id) => {
    const updated = curtainQuotations.filter((q) => q.id !== id);
    setCurtainQuotations(updated);
    clearAdminCaches();
    if (!saveCurtainQuotations(updated)) {
      showToast('સ્ટોરેજ અપડેટમાં ભૂલ આવી — કૃપા કરી JSON બેકઅપ લો.');
    } else {
      showToast('પડદા કોટેશન ડિલીટ થયું.');
    }
    if (user?.uid) {
      deleteCurtainQuoteFromCloud(user.uid, id).catch((err) =>
        reportCloudMutationError('Failed to delete curtain quote from cloud', err)
      );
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

  const applyQuoteMetaUpdate = ({
    id,
    patch,
    list,
    saveList,
    setList,
    setViewItem,
    currentViewId,
    saveCloudFn,
    syncErrorLabel,
    successMsg,
  }) => {
    let nextView = null;
    const updated = list.map((q) => {
      if (q.id !== id) return q;
      nextView = { ...q, ...patch };
      return nextView;
    });
    if (!saveList(updated)) {
      showToast(STORAGE_FULL_MSG);
      return;
    }
    setList(updated);
    clearAdminCaches();
    if (nextView && currentViewId === id) {
      setViewItem(nextView);
    }
    if (nextView && user?.uid) {
      saveCloudFn(user.uid, nextView).catch((err) =>
        reportCloudMutationError(syncErrorLabel, err)
      );
    }
    showToast(successMsg);
  };

  const handleUpdateSofaQuoteMeta = (id, patch) =>
    applyQuoteMetaUpdate({
      id,
      patch,
      list: quotations,
      saveList: saveSofaQuotations,
      setList: setQuotations,
      setViewItem: setViewQuote,
      currentViewId: viewQuote?.id,
      saveCloudFn: saveSofaQuoteToCloud,
      syncErrorLabel: 'Failed to sync sofa quote meta',
      successMsg: 'કોટેશન અપડેટ થયું!',
    });

  const handleUpdateCurtainQuoteMeta = (id, patch) =>
    applyQuoteMetaUpdate({
      id,
      patch,
      list: curtainQuotations,
      saveList: saveCurtainQuotations,
      setList: setCurtainQuotations,
      setViewItem: setViewCurtainQuote,
      currentViewId: viewCurtainQuote?.id,
      saveCloudFn: saveCurtainQuoteToCloud,
      syncErrorLabel: 'Failed to sync curtain quote meta',
      successMsg: 'પડદા કોટેશન અપડેટ થયું!',
    });

  const handleEditCurtainQuote = (quote, isEditMode) => {
    setEditingCurtainState({
      quote: isEditMode
        ? quote
        : {
            ...quote,
            deliveryDate: '',
            advance: 0,
            status: 'pending',
            adjustments: {
              ...(quote.adjustments || {}),
              advance: 0,
              status: 'pending',
            },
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
    if (user?.uid && !isAdmin) {
      showToast('ફક્ત Admin જ સેટિંગ્સ બદલી શકે છે.');
      return;
    }
    if (!saveSettings(newSettings)) {
      showToast('સ્ટોરેજ ભરાઈ ગયું છે! સેટિંગ્સ સેવ ન થઈ શકી.');
      return;
    }
    setSettings(newSettings);
    if (user?.uid && isAdmin) {
      saveSettingsToCloud(user.uid, newSettings, true).catch((err) =>
        reportCloudMutationError('Failed to sync settings', err)
      );
    }
    if (!silent) showToast('સેટિંગ્સ સેવ થઈ ગઈ!');
    if (!stayOnPage) goToPage('home');
  };

  const handleSaveAiSettings = (aiPatch) => {
    if (user?.uid && !isAdmin) return;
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
      if (user?.uid && isAdmin) {
        saveSettingsToCloud(user.uid, next, true).catch((err) =>
          reportCloudMutationError('Failed to sync material defaults', err)
        );
      }
      return next;
    });
  };

  const handleImportBackup = (backup) => {
    const mergedSofa = mergeByIdDesc(backup.sofaQuotations, quotations);
    const mergedCurtain = mergeByIdDesc(backup.curtainQuotations, curtainQuotations);

    const prevSofa = quotations;
    const prevCurtain = curtainQuotations;
    const prevSettings = settings;

    const okSofa = saveSofaQuotations(mergedSofa);
    const okCurtain = okSofa ? saveCurtainQuotations(mergedCurtain) : false;

    let okSettings = true;
    let nextSettings = null;
    if (okSofa && okCurtain && backup.settings && (!user?.uid || isAdmin)) {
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
    clearAdminCaches();
    if (nextSettings) setSettings(nextSettings);

    if (user?.uid) {
      pushBackupToCloud({
        uid: user.uid,
        isAdmin,
        sofaQuotations: backup.sofaQuotations,
        curtainQuotations: backup.curtainQuotations,
        settings: nextSettings,
      }).catch((err) => reportCloudMutationError('Failed to sync imported backup', err));
    }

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
    cloudSync,
    syncNow,
    resetSessionOnSignOut,
    persistSofaQuote,
    persistCurtainQuote,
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
