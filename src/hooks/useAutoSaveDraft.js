import { useEffect, useRef } from 'react';
import { saveStorageDraft } from '../utils/storage';

/**
 * Debounced localStorage draft saver that also flushes on unmount and beforeunload.
 */
export function useAutoSaveDraft(storageKey, payload, enabled = true) {
  const timerRef = useRef(null);
  const latestRef = useRef({ storageKey, payload, enabled });

  useEffect(() => {
    latestRef.current = { storageKey, payload, enabled };
  }, [storageKey, payload, enabled]);

  useEffect(() => {
    if (!enabled || !storageKey) return undefined;

    const flush = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const cur = latestRef.current;
      if (cur.enabled && cur.storageKey && cur.payload !== undefined) {
        saveStorageDraft(cur.storageKey, cur.payload);
      }
    };

    timerRef.current = setTimeout(flush, 200);
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', flush);
    }

    return () => {
      flush();
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', flush);
      }
    };
  }, [storageKey, payload, enabled]);
}
