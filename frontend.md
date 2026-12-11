# Frontend Task Plan — MVP

> One serial foundation, four parallel tracks. Every task is TDD-first for
> utilities and components, mobile-first, and ends with lint, build, and tests.
> Update `ci.yml` only in Task 1.

**Goal:** Deliver the Sumé PWA in pt-BR: authenticated login, farmer registration,
offline-first soil sample capture with sync, the admin audit queue, and the public
H3 observatory map with near-me and filters.

**Architecture:** Next.js App Router under `apps/web/src/app`. The current Vite
scaffold is replaced in Task 1. Tailwind tokens define the visual system; Dexie
(IndexedDB) holds the offline sample queue; Leaflet + `h3-js` render the public
map. The frontend never receives or sends farmer PII to public endpoints and
never sends raw coordinates to the observatory.

**Tech stack:** Next.js (App Router), React, TypeScript `strict`, Tailwind CSS,
Dexie.js, Leaflet.js, `h3-js`, Vitest + React Testing Library + `fake-indexeddb`.

**Spec:** `SPEC.md` (FR01–FR05, NFR01/NFR03/NFR05), `AGENTS.md`, `backend.md`.

> **Repository status**: `apps/web` now uses the Next.js App Router
> (foundation landed in Task 1) and ships offline sample capture plus the local
> sync queue (Task 3). Remaining task-specific routes are added by Tasks 2, 4
> and 5.

## Global constraints

- TDD mandatory where behavior exists: RED → GREEN → REFACTOR. UI-only markup may
  ship without tests, but validation, sync, H3, and query logic must be tested.
- TypeScript `strict: true`; no `any`; no business rules inside page components —
  put them in `src/lib` and `src/services`.
- Mobile-first: design at 360–430 px, then enhance upward. Touch targets ≥ 44 px.
  Bottom navigation and safe-area insets on every authenticated screen.
- All API calls go through one client (`src/services/api-client.ts`). No ad-hoc
  `fetch` in components.
- Access token stays in memory only; the refresh token is an `HttpOnly` cookie.
  Send `credentials: 'include'`; on `401`, refresh once, retry once, then log out.
- Offline-first: every sample submission writes to Dexie before any network call.
  Sync is idempotent per `clientSampleId` and retries the backend batch endpoint.
- The public map never sends latitude/longitude to the observatory: geolocation
  becomes an H3 cell at resolution 7 on the client.
- UI language is pt-BR (labels, errors, empty states). Code identifiers stay in
  English.
- No new state library: React context for session, Dexie for the queue, local
  component state for the rest.
- Never commit `.env`; add new public variables to `.env.example`.

## Shared contracts (freeze before parallel work)

### Auth and session

- `POST /api/v1/auth/login` body `{ email, password, role }` → `200`
  `{ accessToken, user: { id, email, role } }` plus the refresh cookie.
- `POST /api/v1/auth/refresh` → `200 { accessToken }` (cookie-scoped to
  `/api/v1/auth`).
- `POST /api/v1/auth/logout` → `204`, clears the cookie.
- `GET /api/v1/auth/me` → `200 { id, email, role }` with Bearer token.
- Roles: `ADMIN` | `FIELD_AGENT`. Public users have no account.
- Session context exposes `{ user, accessToken, status, login, logout, refresh }`.
  On boot, try `refresh` then `me`; if that fails, render the public experience.
- `User` type: `{ id: string; email: string; role: 'ADMIN' | 'FIELD_AGENT' }`.

### Route access

| Route               | Screen                 | Access                         |
| ------------------- | ---------------------- | ------------------------------ |
| `/`                 | Public H3 observatory  | public                         |
| `/login`            | Login                  | public (redirect if signed in) |
| `/captura`          | Offline sample capture | `ADMIN`, `FIELD_AGENT`         |
| `/captura/fila`     | Local sync queue       | `ADMIN`, `FIELD_AGENT`         |
| `/produtores`       | Farmer list            | `ADMIN`, `FIELD_AGENT`         |
| `/produtores/novo`  | Create farmer          | `ADMIN`, `FIELD_AGENT`         |
| `/produtores/[id]`  | Edit farmer            | `ADMIN`, `FIELD_AGENT`         |
| `/auditoria`        | Audit queue            | `ADMIN`                        |
| `/auditoria/[id]`   | Sample review          | `ADMIN`                        |

Client-side guards are UX only; the API remains the authority (`401`/`403`).

### API shapes used by the UI

- Farmers: `POST/GET /api/v1/farmers`, `GET/PATCH /api/v1/farmers/:id`.
  `{ fullName, taxId, contact, propertyName }`.
- Samples batch: `POST /api/v1/samples/batch` body
  `{ samples: SampleItem[] }` → `{ received, created, skipped }`.
- Audit queue: `GET /api/v1/samples?status=` (default `PENDING_VALIDATION`,
  max 100).
- Audit decision: `PATCH /api/v1/samples/:id/audit` body
  `{ decision: 'APPROVED' | 'REJECTED', note?: string }`.
- Observatory: `GET /api/v1/observatory/h3?h3=&k=&phMin=&phMax=&from=&to=`
  → `{ cells: [{ h3Index, sampleCount, averages: { ph, aluminum, calcium,
magnesium, potassium, phosphorus } }] }`.
- Error body: NestJS `{ statusCode, message, error }`; the client normalizes
  `message` (`string | string[]`) into a single pt-BR string.

### Offline queue (`SampleQueueItem`)

- `clientSampleId`: UUID v4 generated on the device (`crypto.randomUUID()`).
- `payload`: `{ clientSampleId, ph, aluminum, calcium, magnesium, potassium,
phosphorus, latitude, longitude, collectedAt }`.
- `status`: `queued` | `syncing` | `synced` | `failed`.
- `attempts: number`, `lastError?: string`, `createdAt`, `updatedAt`.
- Sync: batches of ≤ 500, one sync at a time, run on submit, on `online`, and
  from the queue screen. `4xx` keeps the item `failed` with the API message;
  network/`5xx` keeps it `queued` with backoff. Synced rows are deleted or
  archived locally after the server counts confirm.
- A retry must never create a second server row: the backend deduplicates by
  `clientSampleId`.

### H3 and geolocation

- Resolution is 7 everywhere.
- Near-me: `navigator.geolocation` → `latLngToCell(lat, lng, 7)` → send only
  `h3` and `k` (default `2`, allowed `0–3`).
- Permission denied, timeout, or unsupported → fall back to Parauapebas-PA and show a non-blocking notice.
- The map displays cell polygons from the API response only; no sample markers.

## Design tokens

> **Status: proposed.** Devs may review and change hex values before Task 1
> lands. Keep the token names stable so components and AI agents can rely on
> them.
>
> **AI rule:** this section is the single source of truth for color. Use
> semantic Tailwind classes (`bg-primary`, `text-muted`, `border-default`) or
> the CSS variables below. Never hard-code a hex value in a component.

### Color palette (light theme)

| Token                    | Hex       | Usage                                 |
| ------------------------ | --------- | ------------------------------------- |
| `--color-bg`             | `#F6F4EE` | App background (warm neutral)         |
| `--color-surface`        | `#FFFFFF` | Cards, sheets, inputs                 |
| `--color-surface-alt`    | `#ECE7DA` | Alternate rows, disabled fields       |
| `--color-border`         | `#D6D0C0` | Dividers, input borders               |
| `--color-text`           | `#1E2A24` | Primary text                          |
| `--color-muted`          | `#5C6B62` | Secondary text, hints, placeholders   |
| `--color-primary`        | `#2F6B4F` | Primary actions, active navigation    |
| `--color-primary-strong` | `#24543E` | Hover/pressed primary                 |
| `--color-on-primary`     | `#FFFFFF` | Text and icons on primary             |
| `--color-accent`         | `#B86B2E` | Highlights and secondary emphasis     |
| `--color-success`        | `#2E7D32` | Approved, synced                      |
| `--color-warning`        | `#A15C00` | Pending validation, offline           |
| `--color-danger`         | `#B3261E` | Rejected, errors, destructive actions |
| `--color-info`           | `#2A5D9F` | Informational notices, syncing        |
| `--color-focus`          | `#2A5D9F` | Focus ring (2 px, 2 px offset)        |

- Body text and icons must meet WCAG AA (4.5:1) on their background. Use
  `--color-accent` for large text or icons only.
- Status mapping: `PENDING_VALIDATION` → warning, `APPROVED`/`synced` →
  success, `REJECTED`/`failed` → danger, `queued` → muted, `syncing` → info.
- Dark mode is out of scope; the tokens are structured so it can be added later.

### Map scale (H3 fills)

| Token           | Hex       | Meaning (default pH scale) |
| --------------- | --------- | -------------------------- |
| `--map-scale-1` | `#B3261E` | Lowest value               |
| `--map-scale-2` | `#D9772B` |                            |
| `--map-scale-3` | `#E0B93F` |                            |
| `--map-scale-4` | `#8CB05A` |                            |
| `--map-scale-5` | `#2F6B4F` | Highest value              |

Fills render at ~55% opacity with a `--color-primary` stroke; the legend uses the
same five tokens and the active metric name. Frontend-only; the API returns
numbers, never colors.

### Mobile-first layout rules

- Base breakpoint 360 px; `sm` 640, `md` 768, `lg` 1024.
- 8 px spacing grid; page padding 16 px; card radius 12 px; input height 48 px.
- Type scale: 14 / 16 / 18 / 24 / 32 px; base 16 px, line-height 1.5.
- Bottom navigation: 4 items (Observatório, Captura, Fazendeiros, Auditoria);
  Auditoria hidden for `FIELD_AGENT`. Height 56 px + `env(safe-area-inset-bottom)`.
- Forms: one column, label above field, error text directly below; sticky submit
  button on capture and audit screens.
- Lists/tables collapse to stacked cards on mobile; never horizontal scroll for
  primary actions.
- Map controls stay in thumb reach: zoom below the top bar, filters in a bottom
  sheet.

---

## Task 1 — Foundation: Next.js PWA, design system, auth, API client

**Depends:** none. **Unblocks:** Tasks 2, 3, 4, 5 (serial gate).

**Files**

- Replace the Vite scaffold: remove `apps/web/vite.config.ts`, `apps/web/index.html`,
  `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/App.css`,
  `apps/web/src/index.css`, `apps/web/src/assets/react.svg`,
  `apps/web/src/assets/vite.svg`.
- Create `apps/web/next.config.ts`, `apps/web/tsconfig.json`,
  `apps/web/eslint.config.js`, `apps/web/postcss.config.mjs`,
  `apps/web/vitest.config.ts`.
- Create `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css`,
  `apps/web/src/app/page.tsx` (placeholder replaced by Task 5),
  `apps/web/src/app/login/page.tsx`, `apps/web/src/app/not-found.tsx`,
  `apps/web/src/app/offline/page.tsx`.
- Create `apps/web/src/components/ui/`: `Button.tsx`, `TextField.tsx`,
  `Select.tsx`, `Card.tsx`, `Badge.tsx`, `Spinner.tsx`, `EmptyState.tsx`,
  `PageHeader.tsx`.
- Create `apps/web/src/components/layout/`: `AppShell.tsx`, `BottomNav.tsx`,
  `TopBar.tsx`.
- Create `apps/web/src/services/api-client.ts` (base URL, JSON, error
  normalization, `credentials: 'include'`), `apps/web/src/services/auth.ts`.
- Create `apps/web/src/lib/auth/session.tsx` (context + boot refresh + guards),
  `apps/web/src/lib/auth/roles.ts`.
- Create `apps/web/src/test/setup.ts` and one smoke test for the session/role
  helper.
- Create PWA assets: `apps/web/public/manifest.webmanifest`,
  `apps/web/public/icons/*`; register a service worker with an offline shell
  (`apps/web/public/sw.js` or a Next plugin — decide once and document it).
- Modify `apps/web/package.json` (Next.js, Tailwind, Dexie, Leaflet,
  `h3-js`, Vitest/RTL tooling; scripts `dev`, `build`, `lint`, `test`).
- Modify `.env.example` (`NEXT_PUBLIC_API_URL`, map fallback lat/lng).
- Modify `.github/workflows/ci.yml` (add web lint + build; root `npm test`
  already picks up the web test script).

**UI**

- App shell with top bar (Sumé, session menu) and bottom navigation per role.
- `/login`: email, password, role select (`ADMIN`, `FIELD_AGENT`), inline errors,
  loading state, redirect to `/captura` (field) or `/auditoria` (admin).
- Signed-in boot: attempt refresh + `me`; otherwise stay public.
- Tokens from the palette table applied through Tailwind `@theme` (v4) or the
  Tailwind config; no hex in components.
- PWA installable with manifest, icons, theme color, and offline fallback route.

**TDD checklist**

- [x] Session boot: valid refresh → user loaded; failed refresh → anonymous.
- [x] `401` triggers one refresh and one retry; second `401` logs out.
- [x] Role helper: admin sees audit route; field agent is redirected.
- [x] API client normalizes `message: string[]` into one readable pt-BR string.
- [x] `npm run lint --workspace web`, `npm run build --workspace web`,
      `npm test --workspace web`.

---

## Task 2 — Farmers (FR02)

**Depends:** Task 1. **Parallel with:** Tasks 3, 4, 5.

**Files**

- Create `apps/web/src/app/fazendeiros/page.tsx`,
  `apps/web/src/app/fazendeiros/novo/page.tsx`,
  `apps/web/src/app/fazendeiros/[id]/page.tsx`.
- Create `apps/web/src/components/farmers/FarmerForm.tsx`,
  `FarmerCard.tsx`.
- Create `apps/web/src/services/farmers.ts`.
- Create `apps/web/src/lib/validation/farmer.ts` + spec.
- Component/unit tests beside the files.

**UI**

- List with search by name (client-side over the loaded page) and an empty state.
- Create/edit form: `fullName` 3–120, `taxId` with CPF/CNPJ mask (11 or 14
  digits), `contact` 5–120, `propertyName` 2–120.
- Show `409` as "CPF/CNPJ já cadastrado"; `404` as "Produtor não encontrado".
- Mobile: stacked cards, sticky save button, optimistic disabled state while
  saving.

**TDD checklist**

- [ ] Tax ID mask strips non-digits; rejects 10/12/13 digits and accepts 11/14.
- [ ] Length validation matches the backend DTO.
- [ ] List renders empty, loading, error, and populated states.
- [ ] Create/edit submits the exact API payload; `409` is surfaced.
- [ ] `npm run lint --workspace web`, `npm run build --workspace web`,
      `npm test --workspace web`.

---

## Task 3 — Offline sample capture and sync (FR01 / NFR01)

**Depends:** Task 1. **Parallel with:** Tasks 2, 4, 5.
**Runtime:** provides the data Tasks 4 and 5 consume in the demo.

**Files**

- Create `apps/web/src/app/captura/page.tsx`,
  `apps/web/src/app/captura/fila/page.tsx`.
- Create `apps/web/src/components/capture/SampleForm.tsx`,
  `SyncStatusBadge.tsx`, `OfflineBanner.tsx`, `SyncQueue.tsx` (queue screen UI).
- Create `apps/web/src/lib/db/dexie.ts` (queue schema + queries).
- Create `apps/web/src/lib/sync/engine.ts` + spec.
- Create `apps/web/src/lib/validation/sample.ts` + spec.
- Create `apps/web/src/lib/geo/geolocation.ts` + spec.
- Tests use `fake-indexeddb`.

**UI**

- Form fields: pH 0–14, aluminum/calcium/magnesium/potassium/phosphorus ≥ 0,
  latitude −90..90, longitude −180..180, `collectedAt` (`datetime-local`),
  "Usar minha localização" button with permission/loading/error states.
- Submit always writes to Dexie first; then, when online, syncs. Show
  "Salvo no aparelho", "Sincronizando", "Sincronizado", "Falha — tentar de novo".
- Offline banner driven by `navigator.onLine` + `online`/`offline` events.
- Queue screen lists local items with status, attempts, last error, retry, and a
  "Sincronizar agora" action. No delete in the MVP.
- `clientSampleId` generated once per form submission and reused on every retry.

**TDD checklist**

- [x] Submitting while offline persists one row and performs no network call.
- [x] Sync sends batches of ≤ 500 and marks `synced` only on success.
- [x] Retry after a network error reuses the same `clientSampleId`.
- [x] `4xx` marks `failed` and keeps the API message; `5xx` leaves it `queued`.
- [x] Two triggers (submit + `online`) never sync the same item twice.
- [x] Geolocation denial blocks submit with a clear message and no coordinates.
- [x] `npm run lint --workspace web`, `npm run build --workspace web`,
      `npm test --workspace web`.

---

## Task 4 — Audit dashboard (FR03)

**Depends:** Task 1. **Parallel with:** Tasks 2, 3, 5.

**Files**

- Create `apps/web/src/app/auditoria/page.tsx`,
  `apps/web/src/app/auditoria/[id]/page.tsx`.
- Create `apps/web/src/components/audit/AuditDecisionForm.tsx`,
  `StatusBadge.tsx`, `SampleSummary.tsx`.
- Create `apps/web/src/services/samples.ts` (`listByStatus`, `audit`).
- Tests beside the files.

**UI**

- Queue default `PENDING_VALIDATION`, filter by status, max 100 from the API.
- Detail shows metrics, collection date, and H3 cell (no coordinates exposed by
  this screen either — show the cell, not the point).
- Approve/reject with optional note; confirm before sending.
- `409` means already reviewed: refresh the row and explain.
- Admin-only guard; `403` from the API falls back to the unauthorized view.
- Mobile: stacked decision form with sticky action bar.

**TDD checklist**

- [ ] Default query requests `PENDING_VALIDATION` and caps at 100.
- [ ] Decision payload matches the API; note is optional and trimmed.
- [ ] `409` refreshes the list and shows the conflict state.
- [ ] `FIELD_AGENT` cannot render the audit route.
- [ ] `npm run lint --workspace web`, `npm run build --workspace web`,
      `npm test --workspace web`.

---

## Task 5 — Public observatory map (FR04 / FR05)

**Depends:** Task 1 (replaces the `/` placeholder). **Parallel with:** Tasks 2, 3, 4.

**Files**

- Replace `apps/web/src/app/page.tsx` with the observatory screen.
- Create `apps/web/src/components/map/ObservatoryMap.tsx` (dynamic import,
  `ssr: false`), `H3Layer.tsx`, `FilterPanel.tsx`, `MetricSelector.tsx`,
  `MapLegend.tsx`, `NearMeButton.tsx`.
- Create `apps/web/src/services/observatory.ts`.
- Create `apps/web/src/lib/h3/observatory.ts` (query builder, color scale,
  polygon conversion) + spec.
- Tests beside the files.

**UI**

- Leaflet map centered on Parauapebas-PA; OpenStreetMap tiles with attribution.
- H3 polygons from `cellToBoundary`, colored by the selected metric using the
  map scale; tooltip shows sample count and rounded averages.
- Filters: pH min/max, date from/to (inclusive), `k` ring 0–3 (default 2);
  metric selector defaults to pH; debounced queries.
- "Perto de mim": geolocation → H3 cell → query; denial/timeout → Parauapebas
  with a notice. Never send raw coordinates.
- Legend with the five scale colors and the metric name; empty state when no
  cells are returned.
- Mobile-first: filter panel is a bottom sheet; map fills the remaining viewport.

**TDD checklist**

- [ ] Query builder omits empty filters and includes only `h3` + `k` for near-me.
- [ ] Invalid filter range is blocked before the request.
- [ ] Color scale maps the minimum and maximum values to the first and last
      tokens.
- [ ] Geolocation fallback returns the Parauapebas cell at resolution 7.
- [ ] No coordinates are present in any observatory request.
- [ ] `npm run lint --workspace web`, `npm run build --workspace web`,
      `npm test --workspace web`.

---

## Dependencies and order

| Task                     | Depends on | Unblocks           | Parallel notes                             |
| ------------------------ | ---------- | ------------------ | ------------------------------------------ |
| 1 Foundation + CI        | —          | 2, 3, 4, 5         | serial gate; freeze shared contracts first |
| 2 Farmers                | Task 1     | —                  | fully parallel with 3, 4, 5                |
| 3 Offline capture + sync | Task 1     | demo data for 4, 5 | fully parallel with 2, 4, 5                |
| 4 Audit dashboard        | Task 1     | —                  | fully parallel; runtime data from Task 3   |
| 5 Observatory + filters  | Task 1     | —                  | fully parallel; public, no session needed  |

**Critical path**

1. Land Task 1 (scaffold, tokens, shell, session, API client). Announce the
   route table and token names.
2. Start Tasks 2–5 together; each owns its route directory and `src/services`
   file, so there are no shared-file edits.
3. Integration order for the demo: farmer + sample created → admin approves →
   public map shows the cell.

Any change to Task 1 files (layout, UI kit, API client, palette) is coordinated
separately; parallel tasks must not edit them.

**Demo flow:** login as Field Agent → register a farmer → capture a sample
offline → go online and sync → login as Admin → approve the sample → open the
public map, use "Perto de mim" (or the Parauapebas fallback), filter by pH and
date.

## Out of scope

Report attachments and photos, farmer ↔ sample link, agronomist role, dark mode,
push notifications, Background Sync API (sync runs on submit, `online`, and
manual retry), offline map tiles, municipality polygon filtering, public
accounts, identity verification, and i18n beyond pt-BR.

## Review focus

The frontend failure modes most likely to break the demo; each has a test in the
owning task.

1. Offline submissions lost on reload, synced twice, or duplicated on the server
   despite retries.
2. A stale access token causing a permanent logout instead of one refresh +
   retry.
3. Raw coordinates sent to the observatory, or a map request without the H3 cell
   when geolocation is denied.
4. `FIELD_AGENT` reaching the audit screen or approve/reject actions.
5. Map showing non-approved data, farmer fields, or markers instead of cells.
6. Hard-coded colors outside the palette tokens; 360 px layouts with unreachable
   actions.
