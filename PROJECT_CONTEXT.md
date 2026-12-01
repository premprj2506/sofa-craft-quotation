# PROJECT_CONTEXT.md — Sofa Craft (`my-sofa-website`)

**Last Updated:** 2026-12-01  
**Git HEAD:** `739d171` (`main` / `origin/main`)  
**Language:** Gujarati UI (`lang="gu"`) with technical English sub-labels

---

## 1. Project Structure & Tech Stack

- **Stack:** React `19.3.1`, Vite `8.3.6` (`@vitejs/plugin-react`), Vitest `5.1.2`, ESLint `10.14.0`, `jspdf` `4.2.1` (client-side PDF export), PWA Service Worker (`public/sw.js`).
- **Node/npm Path (sandbox/local):** `/home/hp/.nvm/versions/node/v26.13.1/bin`
- **Scripts (`package.json`):** `npm run dev`, `npm run build`, `npm run lint`, `npm test` (`vitest run`), `npm run preview`.

```
my-sofa-website/
├── index.html                  # App shell, Google Fonts (DM Sans/Serif + Noto Sans/Serif Gujarati), SW registration
├── public/                     # PWA manifest (manifest.webmanifest), sw.js, emerald icons (favicon.svg, icon-*.png)
├── src/
│   ├── App.jsx                 # Root state, lazy-loaded routes, modal cart, MobileStickyBar
│   ├── components/
│   │   ├── common/             # Header, MobileNav, MobileStickyBar, CustomerForm, SettingsPage, Icons, Toast
│   │   ├── sofa/               # ServiceGrid (Dashboard), StandardServiceForm, ReupholsteryForm, BedForm,
│   │   │                       # CoverForm, MattressWizard, AdjustmentsForm, MaterialCalculator,
│   │   │                       # MaterialSummaryPanel, SofaLayoutDiagram, LiveTotalsCard
│   │   ├── curtains/           # CurtainCalculator, CurtainList, CurtainDetail
│   │   └── quotations/         # QuotationsList, QuotationPreview, QuotationDetail
│   ├── constants/              # services.js, curtainConfig.js, orderStatus.js
│   ├── hooks/                  # useQuoteBuilder.js, useQuotations.js
│   ├── styles/                 # base.css, quotations.css, curtains.css, material-calculator.css, responsive.css, print.css
│   └── utils/                  # appRouting.js, calculations.js, sofaMaterialCalculator.js, karigarSheet.js,
│                               # pdfExport.js, whatsappShare.js, settings.js, storage.js, customers.js, formatters.js, id.js
└── tests/                      # calculations.test.js, sofaMaterialCalculator.test.js, karigarSheet.test.js, storage.test.js (23 tests)
```

---

## 2. Completed Features & Recent Changes

1. **Unified Sofa Service & Company Defaults (`cb24ce8`):**
   - Merged `structure` and `upholstery` into a single `sofa` service (`નવા સોફા (સ્ટ્રક્ચર / માલસામાન)`) with mode toggle (`સ્ટ્રક્ચર સાથે` / `માલસામાન સાથે`) and company selector.
   - Default rates per foot: **Kurlon** (`₹1950` structure, `₹1250` upholstery) and **Sleepwell** (`₹2150` structure, `₹1450` upholstery).
   - Fully configurable in `SettingsPage.jsx`; legacy `structure`/`upholstery` quotes and drafts remain backwards-compatible.
2. **Sofa Material & Karigar Sheet (`cb24ce8`, `e1fc6ba`):**
   - Multi-section layout (`straight`, `L-shape`, `lounger`) supporting foam (`4"`, `2"`, `1"`), `15mm stanzo`, Madarpat (`60"`/`54"`/`36"` pano), Fevicol, Recron, Stapler pins, and custom cover handle inches.
   - Added per-lounger corner dimensions (`cornerLenInches` default `18"`, `cornerWidthInches` default `30"`) directly inside each lounger card (`MaterialCalculator.jsx`) via `resolveSectionLoungerCorner` in `sofaMaterialCalculator.js`.
   - Updated Material Summary action labels (`MaterialSummaryPanel.jsx`): WhatsApp CTA -> `મટિરિયલ મોકલો`, PDF CTA -> `PDF ડાઉનલોડ`.
3. **Clean Modern Light + Emerald Template Redesign (`739d171`):**
   - Redesigned **Home** (`ServiceGrid.jsx`) as **Dashboard + Quick Actions**: live receivables KPIs (total bill, paid, pending due, count via `computeReceivablesSummary`), quick-action buttons, smart tools, 2-column compact service tiles on mobile, and latest 3 recent quotes.
   - Standardized button hierarchy across all screens: **one solid primary CTA per screen** (`#059669` Emerald), soft mint `.btn-whatsapp`, soft red `.btn-danger`, neutral `.btn-outline`/`.btn-secondary`.
   - Updated Mattress card accent to Deep Pine/Teal (`#0f766e` / `#f0fdfa`), Curtain accent to Rose (`#be123c` / `#fff1f2`), and regenerated emerald SVG/PNG icons (`?v=3`).
4. **Mobile Layout & UX Fixes (`cb24ce8`, `739d171`):**
   - Two-row `MobileStickyBar` with cart item chip strip (`msb-chips`) and `aria-label` instead of `title` tooltip.
   - Single-row mobile header back+title, aligned multi-column `.form-row` (`align-items: end`), 2-column `.curtain-dims-row` + stacked `.curtain-type-tabs`, `inputMode="decimal"` on numeric inputs, and hash-based routing (`appRouting.js`).

---

## 3. Important Files & Components

| Area | Key Files |
| :--- | :--- |
| **App Shell & Routing** | `src/App.jsx`, `src/utils/appRouting.js`, `src/hooks/useQuoteBuilder.js`, `src/hooks/useQuotations.js` |
| **Home Dashboard** | `src/components/sofa/ServiceGrid.jsx`, `src/utils/calculations.js` (`normalizeQuotationSummaries`, `computeReceivablesSummary`) |
| **Sofa & Mattress Pricing** | `src/constants/services.js`, `src/utils/settings.js`, `src/components/sofa/StandardServiceForm.jsx`, `MattressWizard.jsx` |
| **Material & Karigar** | `src/components/sofa/MaterialCalculator.jsx`, `MaterialSummaryPanel.jsx`, `src/utils/sofaMaterialCalculator.js`, `karigarSheet.js` |
| **Curtains** | `src/components/curtains/CurtainCalculator.jsx`, `CurtainList.jsx`, `CurtainDetail.jsx`, `src/constants/curtainConfig.js` |
| **Quotes & Exports** | `src/components/quotations/QuotationsList.jsx`, `QuotationPreview.jsx`, `QuotationDetail.jsx`, `src/utils/pdfExport.js`, `whatsappShare.js` |
| **Styles** | `src/styles/base.css`, `quotations.css`, `curtains.css`, `material-calculator.css`, `responsive.css` |

---

## 4. Storage, State & External Integrations (No Backend DB)

- **100% Client-Side Persistence (`localStorage`):**
  - `sofa_quotations_v3` — Saved sofa/mattress/combined quotations (`src/utils/storage.js`)
  - `curtainQuotations` — Standalone curtain quotations (`src/utils/storage.js`)
  - `sofa_quote_draft_v1` — Auto-saved in-progress quote draft (`src/utils/storage.js`)
  - `sofa_app_settings_v1` — Shop name/phone, default sofa/mattress/curtain/material rates (`src/utils/settings.js`)
- **Backup & Security:** JSON import/export with `10 MB` cap and recursive `sanitizeParsedJson` stripping `__proto__`, `constructor`, and `prototype`.
- **Sharing & PDF:**
  - **WhatsApp:** `whatsappShare.js` builds Gujarati formatted quotes/Karigar sheets and opens `wa.me` / `api.whatsapp.com` deep links (auto-prepends `91` for 10-digit Indian phone numbers).
  - **PDF:** Client-side rendering via `jspdf` (`pdfExport.js`) + print styles (`print.css`).
- **PWA / Caching:** `public/sw.js` (`CACHE_NAME = 'sofa-craft-v3'`) uses network-first caching for same-origin GET requests; hash routing (`#home`, `#form`, `#summary`, `#quotes`, `#view/<id>`, `#viewCurtain/<id>`, `#curtains`, `#material`, `#settings`).

---

## 5. UI/UX Design Decisions

- **Palette (`src/styles/base.css`):**
  - Canvas `#f8fafc` (`--bg`), Surface `#ffffff`, Text `#0f172a` (`--ink`) / `#64748b` (`--ink-muted`)
  - Primary Brand: **Emerald Green** `#059669` (`--accent`), Hover `#047857`, Soft tint `#ecfdf5` (`--accent-soft`)
  - Service Accents: Sofa Emerald `#059669`, Mattress Pine-Teal `#0f766e` (`#f0fdfa`), Curtain Rose `#be123c` (`#fff1f2`)
  - Semantic Buttons: WhatsApp soft mint (`#f0fdf4` bg, `#15803d` text/border hover/active), Danger soft red (`#fef2f2` bg, `#dc2626` text)
- **Typography:** `'DM Sans'`, `'Noto Sans Gujarati'` for UI; `'DM Serif Display'`, `'Noto Serif Gujarati'` for totals/display headings.
- **Mobile-First Rules:** Compact 2-col home grid, docked bottom nav (`MobileNav`) + two-row sticky total bar (`MobileStickyBar`), no hover-only tooltips blocking touch targets.

---

## 6. Pending Tasks & Known Issues

- **Git Tree:** Clean (`main` synced with `origin/main` at `739d171`; commit or keep `PROJECT_CONTEXT.md` as untracked/committed per preference).
- **Minor Tech Debt Observed:**
  - `public/sw.js` pre-cache array (`SHELL_ASSETS`) still references `/favicon.svg?v=2`, whereas `index.html` links `/favicon.svg?v=3`. Updating `?v=2` -> `?v=3` in `sw.js` will keep the pre-cache URL aligned.
  - Ensure any newly created components continue passing ESLint (`react-hooks` & `react-refresh` rules) and Vitest unit tests.
- **Browser / Visual QA:** Always inspect mobile (`375px`) and desktop viewports after UI changes.

---

## 7. Important Development Rules & Workflow

1. **Workspace Distinction:** The parent folder (`/home/hp/Desktop/Test`) contains multiple projects (`my-sofa-website`, `labour-hisab-app`). **Confirm target repo** is `my-sofa-website` before editing or running git commands (`git -C my-sofa-website ...`).
2. **Discuss Before Coding:** For UI/UX redesigns, color changes, or label updates, discuss/confirm design choices with the user before writing code.
3. **Mandatory Verification Gate:** Before reporting any code change complete, always run:
   ```bash
   cd my-sofa-website && \
   PATH="/home/hp/.nvm/versions/node/v26.13.1/bin:$PATH" npm test && \
   PATH="/home/hp/.nvm/versions/node/v26.13.1/bin:$PATH" npm run lint && \
   PATH="/home/hp/.nvm/versions/node/v26.13.1/bin:$PATH" npm run build
   ```
   *(Current baseline: `4` test files / `23` tests passing, `0` lint errors/warnings, clean Vite production build.)*
4. **Backwards Compatibility:** Preserve compatibility with saved `localStorage` data (`structure`/`upholstery` legacy items, legacy mattress rate structures, and existing curtain/draft schemas).
