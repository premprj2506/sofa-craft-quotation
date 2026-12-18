import {
  loadSofaQuotations,
  loadCurtainQuotations,
  loadQuoteDraft,
} from './storage.js';
import { getLocalDateStr } from './formatters.js';

const VALID_PAGES = new Set([
  'home',
  'form',
  'summary',
  'quotes',
  'view',
  'viewCurtain',
  'curtains',
  'material',
  'bedMaterial',
  'ai',
  'help',
  'settings',
]);

export function parseAppHash(hashValue = '') {
  const raw = String(hashValue || '').replace(/^#\/?/, '').trim();
  if (!raw) return { page: 'home', itemId: null };
  const slashIdx = raw.indexOf('/');
  const pagePart = slashIdx >= 0 ? raw.slice(0, slashIdx) : raw;
  const rawId = slashIdx >= 0 ? raw.slice(slashIdx + 1) : '';
  let decodedId = null;
  if (rawId) {
    try {
      decodedId = decodeURIComponent(rawId);
    } catch {
      decodedId = rawId;
    }
  }
  if (!VALID_PAGES.has(pagePart)) return { page: 'home', itemId: null };
  return { page: pagePart, itemId: decodedId };
}

export function canAccessPage(targetPage, { isAdmin = false } = {}) {
  if (targetPage === 'settings' && !isAdmin) return false;
  return VALID_PAGES.has(targetPage);
}

export function formatAppHash(targetPage, itemId = null) {
  if (!targetPage || targetPage === 'home') return '#home';
  if ((targetPage === 'view' || targetPage === 'viewCurtain') && itemId != null) {
    return `#${targetPage}/${encodeURIComponent(String(itemId))}`;
  }
  return `#${targetPage}`;
}

export function resolveInitialBootState() {
  const initialQuotes = loadSofaQuotations();
  const initialCurtains = loadCurtainQuotations();
  const draft = loadQuoteDraft();
  const todayStr = getLocalDateStr();

  const parsed =
    typeof window !== 'undefined'
      ? parseAppHash(window.location.hash)
      : { page: 'home', itemId: null };

  let initialPage = parsed.page;
  let initialViewQuote = null;
  let initialViewCurtain = null;

  if (parsed.page === 'view') {
    const matched = parsed.itemId
      ? initialQuotes.find((q) => String(q.id) === parsed.itemId)
      : null;
    if (matched) {
      initialViewQuote = matched;
    } else {
      initialPage = 'quotes';
    }
  } else if (parsed.page === 'viewCurtain') {
    const matched = parsed.itemId
      ? initialCurtains.find((q) => String(q.id) === parsed.itemId)
      : null;
    if (matched) {
      initialViewCurtain = matched;
    } else {
      initialPage = 'quotes';
    }
  } else if (parsed.page === 'form') {
    if (!draft?.selectedService) initialPage = 'home';
  } else if (parsed.page === 'summary') {
    if (
      !draft?.selectedService &&
      !(Array.isArray(draft?.cartItems) && draft.cartItems.length > 0)
    ) {
      initialPage = 'home';
    }
  }

  return {
    page: initialPage,
    quotations: initialQuotes,
    curtainQuotations: initialCurtains,
    viewQuote: initialViewQuote,
    viewCurtainQuote: initialViewCurtain,
    draft: draft && typeof draft === 'object' ? draft : null,
    todayStr,
  };
}
