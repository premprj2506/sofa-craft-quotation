import { describe, expect, it, vi } from 'vitest';
import { logError, logWarn } from '../src/utils/logger.js';

describe('logger utility', () => {
  it('logs safe warning and error messages without crashing', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      logWarn('Test warning', { code: 'auth/test', message: 'sample issue' });
      logError('Test error', new Error('boom'));

      // In test/dev environment logger emits formatted strings (never raw error objects)
      expect(warnSpy.mock.calls.every((args) => typeof args[0] === 'string')).toBe(true);
      expect(errSpy.mock.calls.every((args) => typeof args[0] === 'string')).toBe(true);
    } finally {
      warnSpy.mockRestore();
      errSpy.mockRestore();
    }
  });
});
