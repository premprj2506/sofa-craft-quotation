import { beforeEach, describe, expect, it } from 'vitest';
import {
  formatAppHash,
  parseAppHash,
  resolveInitialBootState,
} from '../src/utils/appRouting.js';
import {
  extractSavedCustomers,
  filterCustomerSuggestions,
  findExactCustomerByName,
} from '../src/utils/customers.js';
import { getLocalDateStr } from '../src/utils/formatters.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('appRouting, customers, and local date helpers', () => {
  beforeEach(() => {
    globalThis.localStorage = createMemoryStorage();
  });

  it('parses and formats app hash routes cleanly', () => {
    expect(parseAppHash('')).toEqual({ page: 'home', itemId: null });
    expect(parseAppHash('#/material')).toEqual({ page: 'material', itemId: null });
    expect(parseAppHash('#view/12345')).toEqual({ page: 'view', itemId: '12345' });
    expect(parseAppHash('#unknown-route')).toEqual({ page: 'home', itemId: null });

    expect(formatAppHash('home')).toBe('#home');
    expect(formatAppHash('quotes')).toBe('#quotes');
    expect(formatAppHash('view', 'q 1')).toBe('#view/q%201');
    expect(formatAppHash('viewCurtain', 99)).toBe('#viewCurtain/99');
  });

  it('resolves initial boot state with safe fallbacks', () => {
    const boot = resolveInitialBootState();
    expect(boot.page).toBe('home');
    expect(boot.quotations).toEqual([]);
    expect(boot.curtainQuotations).toEqual([]);
    expect(boot.todayStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('formats local date string accurately without UTC day-shift', () => {
    const sample = new Date(2026, 11, 4, 0, 30, 0); // Dec 4, 2026 00:30 local
    expect(getLocalDateStr(sample)).toBe('2026-12-04');
  });

  it('extracts, deduplicates, and filters saved customers preferring phone numbers', () => {
    const list = extractSavedCustomers(
      [
        { id: '10', customerName: 'Unknown', customerPhone: '9999999999' },
        { id: '20', customerName: 'Ramesh Patel', customerPhone: '' },
        { id: '30', customerName: 'ramesh patel', customerPhone: '9876543210', date: '2026-12-01' },
      ],
      [
        { id: '40', customer: { name: 'Meena Shah', phone: '9123456789', date: '2026-12-02' } },
      ]
    );

    expect(list).toHaveLength(2);
    expect(list[0].name).toBe('Meena Shah');
    expect(findExactCustomerByName('ramesh patel', list)?.phone).toBe('9876543210');
    expect(filterCustomerSuggestions('9876', list)).toHaveLength(1);
    expect(filterCustomerSuggestions('meena', list)[0].name).toBe('Meena Shah');
  });
});
