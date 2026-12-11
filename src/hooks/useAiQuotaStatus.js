import { useEffect, useState } from 'react';
import { AI_QUOTA_EVENT, getAiQuotaStatus } from '../services/geminiService';

/**
 * Reactively tracks daily free-tier AI usage and exhaustion state.
 */
export function useAiQuotaStatus(apiKey = '') {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleChange = () => setTick((n) => n + 1);
    window.addEventListener(AI_QUOTA_EVENT, handleChange);
    window.addEventListener('storage', handleChange);
    return () => {
      window.removeEventListener(AI_QUOTA_EVENT, handleChange);
      window.removeEventListener('storage', handleChange);
    };
  }, []);

  const refreshQuotaStatus = () => setTick((n) => n + 1);

  return {
    quotaStatus: getAiQuotaStatus({ apiKey }),
    refreshQuotaStatus,
  };
}
