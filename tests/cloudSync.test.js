import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  filterAdminQuotationRows,
  isPrimaryAdminEmail,
  mergeCloudSettingsWithLocal,
  normalizeAdminQuotationRow,
  paginateAdminQuotationRows,
  prepareCurtainQuotationForCloud,
  prepareSofaQuotationForCloud,
  PRIMARY_ADMIN_EMAIL,
  resolveUserRole,
  sanitizeSettingsForCloud,
  sortQuotationsDesc,
  stripUndefinedDeep,
} from '../src/utils/cloudSync.js';
import { canAccessPage } from '../src/utils/appRouting.js';
import {
  clearSensitiveLocalSettings,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../src/utils/settings.js';
import {
  clearUserLocalSessionData,
  getLastSignedInUid,
  loadCurtainQuotations,
  loadSofaQuotations,
  saveCurtainQuotations,
  saveSofaQuotations,
  setLastSignedInUid,
} from '../src/utils/storage.js';
import { parseXlsxBuffer } from '../src/utils/xlsxCodec.js';
import Header from '../src/components/common/Header.jsx';
import MobileNav from '../src/components/common/MobileNav.jsx';
import SettingsPage from '../src/components/common/SettingsPage.jsx';
import AdminQuotationsPanel from '../src/components/common/AdminQuotationsPanel.jsx';
import {
  mergeAdminCloudAndLocalRows,
  syncLocalDataToCloud,
  waitForPendingCloudWrites,
} from '../src/services/cloudSyncService.js';

describe('cloudSync utilities', () => {
  it('strips undefined values and forbidden prototype keys deeply', () => {
    const dirty = JSON.parse(
      '{"a":1,"__proto__":{"bad":true},"nested":{"constructor":"x","ok":"yes"}}'
    );
    dirty.undef = undefined;
    dirty.arr = [1, undefined, { b: 2, c: undefined }];

    const cleaned = stripUndefinedDeep(dirty);
    expect(cleaned.a).toBe(1);
    expect('undef' in cleaned).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(cleaned, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor')).toBe(false);
    expect(cleaned.arr).toEqual([1, { b: 2 }]);
  });

  it('normalizes sofa quotation documents to match Firestore rules', () => {
    const raw = {
      id: 1700000123,
      customerName: 'Ramesh',
      serviceType: 'sofa',
      sofaCompany: undefined,
      karigarSnapshots: undefined,
      cartItems: undefined,
      extraLegacyField: 'should-be-stripped',
      advance: -50,
      commission: 0,
      gst: 18,
      discount: 500,
      status: 'unknown-status',
      totals: { grand: 15000 },
      breakdown: [{ label: 'Sofa', amount: 15000 }],
      formData: { feet: 10, rate: 1950 },
    };

    const doc = prepareSofaQuotationForCloud({
      ...raw,
      actualCost: 11200,
      costNote: 'x'.repeat(350),
    });
    expect(doc.id).toBe('1700000123');
    expect(doc.status).toBe('pending');
    expect(doc.advance).toBe(0);
    expect(doc.actualCost).toBe(11200);
    expect(doc.costNote).toHaveLength(300);
    expect('sofaCompany' in doc).toBe(false);
    expect('cartItems' in doc).toBe(false);
    expect('extraLegacyField' in doc).toBe(false);
    expect(typeof doc.updatedAt).toBe('number');

    const clearedCostDoc = prepareSofaQuotationForCloud({
      ...raw,
      actualCost: null,
      costNote: '',
    });
    expect(clearedCostDoc.actualCost).toBeNull();
    expect(clearedCostDoc.costNote).toBe('');
  });

  it('normalizes curtain quotation documents and clamps customer keys', () => {
    const raw = {
      id: '9988',
      type: 'eyelet',
      customer: {
        name: 'Meena',
        phone: '9876543210',
        date: '2026-12-10',
        extraNote: 'strip-me',
      },
      advance: 500,
      subtotal: 4000,
      grandTotal: 4000,
      items: [{ label: 'Pipe', value: 500 }],
      status: 'confirmed',
      actualCost: 2750,
      costNote: '  Stitching + rod cost  ',
    };

    const doc = prepareCurtainQuotationForCloud(raw);
    expect(doc.id).toBe('9988');
    expect(doc.customer).toEqual({
      name: 'Meena',
      phone: '9876543210',
      date: '2026-12-10',
    });
    expect(doc.status).toBe('confirmed');
    expect(doc.actualCost).toBe(2750);
    expect(doc.costNote).toBe('Stitching + rod cost');
  });

  it('strips ai config before uploading settings and preserves local API key on merge', () => {
    const local = {
      ...DEFAULT_SETTINGS,
      shopName: 'Prem Sofa',
      ai: {
        geminiApiKey: 'AIza-secret-local-key',
        model: 'gemini-3.6-flash',
      },
    };

    const cloudPayload = sanitizeSettingsForCloud(local);
    expect(cloudPayload.shopName).toBe('Prem Sofa');
    expect('ai' in cloudPayload).toBe(false);

    const merged = mergeCloudSettingsWithLocal(
      { ...cloudPayload, shopName: 'Prem Sofa Updated' },
      local
    );
    expect(merged.shopName).toBe('Prem Sofa Updated');
    expect(merged.ai.geminiApiKey).toBe('AIza-secret-local-key');
    expect(merged.ai.model).toBe('gemini-3.6-flash');
  });

  it('sorts quotations descending by numeric id', () => {
    const sorted = sortQuotationsDesc([{ id: '10' }, { id: '300' }, { id: '25' }]);
    expect(sorted.map((x) => x.id)).toEqual(['300', '25', '10']);
  });

  it('resolves RBAC roles and gates settings page access by Admin role', () => {
    expect(resolveUserRole(null)).toBeNull();
    expect(isPrimaryAdminEmail(` ${PRIMARY_ADMIN_EMAIL.toUpperCase()} `)).toBe(true);
    expect(
      resolveUserRole({ uid: 'u1', email: PRIMARY_ADMIN_EMAIL }, null)
    ).toBe('admin');
    expect(
      resolveUserRole({ uid: 'u2', email: 'staff@gmail.com' }, { role: 'admin' })
    ).toBe('admin');
    expect(
      resolveUserRole({ uid: 'u3', email: 'staff@gmail.com' }, { role: 'user' })
    ).toBe('user');
    expect(
      resolveUserRole({ uid: 'u4', email: 'staff@gmail.com' }, null)
    ).toBe('user');

    expect(canAccessPage('settings', { isAdmin: false })).toBe(false);
    expect(canAccessPage('settings', { isAdmin: true })).toBe(true);
    expect(canAccessPage('home', { isAdmin: false })).toBe(true);
    expect(canAccessPage('quotes', { isAdmin: false })).toBe(true);
  });

  it('hides Settings navigation from regular users and shows it to Admins', () => {
    const regularUser = { uid: 'u3', email: 'staff@gmail.com', displayName: 'Staff' };
    const adminUser = { uid: 'u1', email: PRIMARY_ADMIN_EMAIL, displayName: 'Admin' };

    const regularHeader = renderToStaticMarkup(
      createElement(Header, {
        activeTab: 'home',
        onNavigate: () => {},
        user: regularUser,
        isAdmin: false,
      })
    );
    const regularMobileNav = renderToStaticMarkup(
      createElement(MobileNav, {
        activeTab: 'home',
        onNavigate: () => {},
        isAdmin: false,
      })
    );
    expect(regularHeader).not.toContain('સેટિંગ્સ અને દરો');
    expect(regularMobileNav).not.toContain('સેટિંગ્સ');

    const adminHeader = renderToStaticMarkup(
      createElement(Header, {
        activeTab: 'home',
        onNavigate: () => {},
        user: adminUser,
        isAdmin: true,
      })
    );
    const adminMobileNav = renderToStaticMarkup(
      createElement(MobileNav, {
        activeTab: 'home',
        onNavigate: () => {},
        isAdmin: true,
      })
    );
    expect(adminHeader).toContain('સેટિંગ્સ અને દરો');
    expect(adminMobileNav).toContain('સેટિંગ્સ');

    const blockedSettingsHtml = renderToStaticMarkup(
      createElement(SettingsPage, {
        settings: DEFAULT_SETTINGS,
        onSave: () => {},
        onBack: () => {},
        isAdmin: false,
      })
    );
    expect(blockedSettingsHtml).toBe('');

    const offlinePendingHeader = renderToStaticMarkup(
      createElement(Header, {
        activeTab: 'home',
        onNavigate: () => {},
        user: regularUser,
        isAdmin: false,
        cloudSync: { status: 'offline', hasPendingWrites: true },
      })
    );
    expect(offlinePendingHeader).toContain('ઓફલાઇન (સિંક બાકી)');

    const onlinePendingHeader = renderToStaticMarkup(
      createElement(Header, {
        activeTab: 'home',
        onNavigate: () => {},
        user: regularUser,
        isAdmin: false,
        cloudSync: { status: 'synced', hasPendingWrites: true },
      })
    );
    expect(onlinePendingHeader).toContain('સિંક બાકી...');

    const preparedWithOptional = prepareSofaQuotationForCloud({
      id: 'opt-1',
      customerName: 'Ramesh',
      serviceType: 'sofa',
      deliveryDate: '2026-12-20',
      fabricCode: 'Velvet Grey #14',
      totals: { grand: 5000 },
      breakdown: [],
      formData: {},
    });
    expect(preparedWithOptional.deliveryDate).toBe('2026-12-20');
    expect(preparedWithOptional.fabricCode).toBe('Velvet Grey #14');

    const preparedCurtainOptional = prepareCurtainQuotationForCloud({
      id: 'c-opt-1',
      type: 'eyelet',
      customer: { name: 'Ramesh', phone: '9876543210', date: '2026-12-11' },
      deliveryDate: '2026-12-25',
      fabricCode: 'Linen Cream #02',
      subtotal: 4000,
      grandTotal: 4000,
      items: [],
    });
    expect(preparedCurtainOptional.deliveryDate).toBe('2026-12-25');
    expect(preparedCurtainOptional.fabricCode).toBe('Linen Cream #02');
  });

  it('clears local quotes, drafts, and sensitive API keys on sign-out and rejects oversized xlsx', async () => {
    const map = new Map();
    globalThis.localStorage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
      clear: () => map.clear(),
    };

    saveSofaQuotations([{ id: '1', customerName: 'User A' }]);
    saveCurtainQuotations([{ id: '2', customer: { name: 'User A' } }]);
    saveSettings({
      ...DEFAULT_SETTINGS,
      ai: { geminiApiKey: 'AIza-secret-test', model: 'gemini-3.5-flash-lite' },
    });
    setLastSignedInUid('uid-a');

    expect(getLastSignedInUid()).toBe('uid-a');
    clearUserLocalSessionData();
    clearSensitiveLocalSettings();
    setLastSignedInUid(null);

    expect(loadSofaQuotations()).toEqual([]);
    expect(loadCurtainQuotations()).toEqual([]);
    expect(loadSettings().ai.geminiApiKey).toBe('');
    expect(getLastSignedInUid()).toBeNull();

    const oversized = new Uint8Array(5 * 1024 * 1024 + 10);
    await expect(parseXlsxBuffer(oversized)).rejects.toThrow(/5 MB/);
  });

  it('normalizes, filters, paginates, and restricts Admin quotations panel', () => {
    const userMap = new Map([
      ['uid-1', { uid: 'uid-1', displayName: 'Karan', email: 'karan@example.com' }],
      ['uid-2', { uid: 'uid-2', displayName: 'Neha', email: 'neha@example.com' }],
    ]);

    const r1 = normalizeAdminQuotationRow(
      {
        id: '101',
        customerName: 'Ramesh Patel',
        customerPhone: '9876543210',
        serviceLabel: 'નવા સોફા',
        status: 'confirmed',
        advance: 2000,
        totals: { grand: 12000 },
        updatedAt: 2000,
      },
      'sofa',
      'uid-1',
      userMap
    );
    const r2 = normalizeAdminQuotationRow(
      {
        id: '102',
        customer: { name: 'Meena Shah', phone: '9123456789', date: '2026-12-10' },
        typeName: 'આઇલેટ પડદા',
        status: 'pending',
        advance: 0,
        grandTotal: 4500,
        updatedAt: 3000,
      },
      'curtain',
      'uid-2',
      userMap
    );

    expect(r1._balance).toBe(10000);
    expect(r1._creatorName).toBe('Karan');
    expect(r2._kind).toBe('curtain');

    const all = [r2, r1];
    expect(filterAdminQuotationRows(all, { searchQuery: 'karan@' })).toHaveLength(1);
    expect(filterAdminQuotationRows(all, { typeFilter: 'curtain' })).toHaveLength(1);
    expect(filterAdminQuotationRows(all, { statusFilter: 'confirmed' })).toHaveLength(1);
    expect(filterAdminQuotationRows(all, { creatorUid: 'uid-2' })).toHaveLength(1);

    const p1 = paginateAdminQuotationRows(all, 1, 1);
    expect(p1.items).toHaveLength(1);
    expect(p1.totalPages).toBe(2);
    expect(p1.items[0].id).toBe('102');

    const p2 = paginateAdminQuotationRows(all, 2, 1);
    expect(p2.items[0].id).toBe('101');

    const blockedPanel = renderToStaticMarkup(
      createElement(AdminQuotationsPanel, {
        user: { uid: 'uid-2', email: 'neha@example.com' },
        isAdmin: false,
      })
    );
    expect(blockedPanel).toBe('');
  });

  it('handles pending-write flush timeouts, null db guards, and header pending/synced states', async () => {
    const noDbRes = await waitForPendingCloudWrites(50, () => Promise.resolve(), null);
    expect(noDbRes).toEqual({ flushed: true, timedOut: false });

    const fastFlush = await waitForPendingCloudWrites(50, () => Promise.resolve(), {});
    expect(fastFlush).toEqual({ flushed: true, timedOut: false });

    const slowFlush = await waitForPendingCloudWrites(15, () => new Promise(() => {}), {});
    expect(slowFlush).toEqual({ flushed: false, timedOut: true });

    const origNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    try {
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { onLine: false },
      });
      const offlineSync = await syncLocalDataToCloud({ uid: 'uid-1' });
      expect(offlineSync).toEqual({
        uploadedSofa: 0,
        uploadedCurtains: 0,
        synced: false,
        hasPendingWrites: true,
        offline: true,
      });
    } finally {
      if (origNavigatorDescriptor) {
        Object.defineProperty(globalThis, 'navigator', origNavigatorDescriptor);
      } else {
        delete globalThis.navigator;
      }
    }

    const noUidSync = await syncLocalDataToCloud({ uid: '' });
    expect(noUidSync).toEqual({
      uploadedSofa: 0,
      uploadedCurtains: 0,
      synced: false,
      hasPendingWrites: false,
      offline: false,
    });

    const pendingHeaderHtml = renderToStaticMarkup(
      createElement(Header, {
        activeTab: 'home',
        onNavigate: () => {},
        user: { uid: 'u1', email: 'staff@example.com', displayName: 'Staff' },
        isAdmin: false,
        cloudSync: { status: 'synced', hasPendingWrites: true },
        onSyncNow: () => {},
      })
    );
    expect(pendingHeaderHtml).toContain('સિંક બાકી...');

    const syncedHeaderHtml = renderToStaticMarkup(
      createElement(Header, {
        activeTab: 'home',
        onNavigate: () => {},
        user: { uid: 'u1', email: 'staff@example.com', displayName: 'Staff' },
        isAdmin: false,
        cloudSync: { status: 'synced', hasPendingWrites: false },
        onSyncNow: () => {},
      })
    );
    expect(syncedHeaderHtml).toContain('સિંક ✓');

    const mergedAdminRows = mergeAdminCloudAndLocalRows({
      cloudRows: [],
      localSofa: [
        {
          id: '555',
          customerName: 'Nitin Patel',
          serviceType: 'sofa',
          advance: 1000,
          totals: { grand: 9000 },
          status: 'pending',
          updatedAt: 5000,
        },
      ],
      localCurtains: [],
      currentUser: { uid: 'uid-admin', displayName: 'Prem', email: 'admin@example.com' },
    });
    expect(mergedAdminRows).toHaveLength(1);
    expect(mergedAdminRows[0]._pendingSync).toBe(true);
    expect(mergedAdminRows[0]._name).toBe('Nitin Patel');

    const adminWithLocalHtml = renderToStaticMarkup(
      createElement(AdminQuotationsPanel, {
        user: { uid: 'uid-admin', displayName: 'Prem', email: 'admin@example.com' },
        isAdmin: true,
        localSofaQuotations: [
          {
            id: '555',
            customerName: 'Nitin Patel',
            serviceType: 'sofa',
            advance: 1000,
            totals: { grand: 9000 },
            status: 'pending',
            updatedAt: 5000,
          },
        ],
        cloudSync: { status: 'synced', hasPendingWrites: true },
        onSyncNow: () => {},
      })
    );
    expect(adminWithLocalHtml).toContain('Nitin Patel');
    expect(adminWithLocalHtml).toContain('સિંક બાકી');
  });
});
