import { useCallback, useEffect, useState } from 'react';

/**
 * Captures the browser's `beforeinstallprompt` event so users can install
 * Sofa Nirman to their phone home screen in 1 tap.
 */
export function usePwaInstall({ showToast } = {}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      showToast?.('Sofa Nirman એપ ફોનમાં ઇન્સ્ટોલ થઈ ગઈ!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [showToast]);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setDeferredPrompt(null);
        return true;
      }
    } catch {
      // Ignore user cancellation
    }
    return false;
  }, [deferredPrompt]);

  return {
    canInstall: Boolean(deferredPrompt),
    promptInstall,
  };
}
