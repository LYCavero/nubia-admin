# Sprint 1 — Admin panel and catalog API

Engram mirror: `odd/sprint-1-admin/tasks` (project `nubia-umbrella`).

## Objective

Deliver the Sprint 1 scope of the Gantt (Figure 5 of the APF1 report,
07/09–20/09): role-based login, user and role management, product management,
and brands and categories, end to end (backend API + admin screens), so the
team can show working screens for the second deliverable (28/09/2026).

## Problem

As of 23/09/2026 the backend (`Integrador-software-Sistema-ecommerce`, branch
`integration`) only exposes admin login, `/auth/me`, `POST /admin/productos`
and `POST /admin/lotes`. `nubia-admin` has no application code: only
`legacy/` screens and docs. No Sprint 1 user story is done end to end.

## Scope

| Story | Backend (`integration`) | Admin screen (`nubia-admin`) |
|---|---|---|
| HU01 Login by role | exists | login + shell (this feature) |
| HU02 Users and roles | list, create, update, deactivate users; list roles | users screen |
| HU03 Products | list/search, get, update, delete | products screen |
| HU04 Brands and categories | CRUD for both | brands and categories screen |

Out of scope: Sprint 2 (inventory, lots, alerts), dashboard statistics,
appointments, the public storefront.

## Constraints

- Stack: Flask + Jinja2, pattern B (Flask renders the shell only; data via
  browser `fetch`, JWT in `localStorage`, `Authorization: Bearer`). One
  `base.html`, template inheritance mandatory.
- Ports: backend `:5050`, `nubia-admin` `:5002`.
- Backend conventions: see `Integrador-software-Sistema-ecommerce/CLAUDE.md`
  (business logic placement, no DTOs, Alembic for every schema change, role
  names on `Rol`).
- TDD: off (source: user global rules, "TDD: OFF"; tests only on request).
  Checks are functional: run the app and exercise the endpoints/screens.
- Commits: Conventional Commits, one work unit per task, on feature branches.

## Decisions

- Deactivation instead of deletion for users and products: add an `activo`
  boolean (default true) through an Alembic migration. Inactive users cannot
  log in; inactive products are hidden from the public catalog. Reason: users
  and products are referenced by orders, kardex and reviews, so a hard delete
  would either fail on foreign keys or destroy history.
- Brands and categories: hard delete, refused with 409 while products still
  reference them.

## Branches

- Backend: `feat/admin-catalog-api` from `integration`.
- Admin: `feat/admin-shell` from `docs/stack-decision`.

## Tasks

| ID | Task | Repo | Route | Status |
|---|---|---|---|---|
| T1 | Products admin API: list/search, get, update, deactivate (+ `activo` migration for products and users) | backend | delegated (writer A) | [x] `6695d1a` |
| T2 | Brands and categories admin CRUD API | backend | delegated (writer A) | [x] `f91071f` |
| T3 | Users and roles admin API | backend | delegated (writer A) | [x] `b3be7e2` |
| T4 | Admin shell: Flask app, `base.html` + sidebar, login with JWT, logout, client-side guard | nubia-admin | delegated (writer B) | [x] `9c21f7a` |
| T5 | Products screen | nubia-admin | delegated (writer C) | [x] `e23a74c` |
| T6 | Brands and categories screen | nubia-admin | delegated (writer C) | [x] `ec7b839` |
| T7 | Users screen | nubia-admin | delegated (writer C) | [x] `655a8c8` |
| T8 | Design conventions in `CLAUDE.md`, derived from `legacy/` (Abel's admin design), plus one shared stylesheet with its components | nubia-admin | delegated (writer D) | [x] `ba1c4e6`, `fc04bc7` |
| T9 | Restyle login, products, brands/categories and users screens to those conventions (markup and CSS only; JS behaviour unchanged) | nubia-admin | delegated (writer D) | [x] `90fae59`, `a6db74b`, `5fe9741`, `5dbf8dc` |
| T10 | `/auth/me` returns `nombre` and `apellido` so the shell can greet the user by name | backend | delegated (writer E) | [x] `1413a56` |
| T11 | Port Abel's `legacy/templates/dashboard.html` to `/dashboard` with real data where an endpoint exists (users, clients, products, low stock) and an explicit "not available yet" state where it does not (appointments, revenue) | nubia-admin | delegated (writer E) | [x] `7fb6088` (+ fix inline) |
| T12 | Remove the global search box from the header (each screen has its own search) | nubia-admin | delegated (writer E) | [x] `32260e9` |

T10–T12 reason (user, 23/09/2026): the dashboard was left as a placeholder
although Abel designed one; the header search has no function in the admin.

T8–T9 reason (user, 23/09/2026): T5–T7 used generic Bootstrap; the team wants
every admin screen to follow the design Abel built in `legacy/`
(`clientes.html` + `cliente.css`: stat cards, toolbar, custom modal, toasts,
Tabler icons), including future screens he never designed.

Route evidence: T1–T3 touch 2+ non-trivial backend files (routes, models,
migration); T4 creates several new files. Both trigger the writer rule.
Writers A and B work in different repositories, so they run in parallel.

## Acceptance criteria

- Every new endpoint requires the `Administrador` role and returns the
  project's JSON envelope (`success`, `mensaje`, `data`).
- An inactive user gets 401/403 on login; an inactive product does not appear
  in `GET /api/v1/public/productos`.
- `nubia-admin` starts with `flask run --port=5002`, shows the login, stores
  the token after a valid admin login, redirects to `/login` without a token,
  and logs out by clearing it.

## Progress

- 23/09/2026: document created; T1–T4 launched.
- 23/09/2026: T1–T4 done. Backend migration `044f786c365b` (adds `activo`)
  applied to the local database. Admin routes split into
  `app/api/admin/{productos,marcas,categorias,roles,usuarios}.py` on the same
  blueprint. Duplicate brand/category names return 409. An admin cannot
  deactivate themself nor change their own role. `/auth/me` returns no name,
  so the shell header shows the email.
- 23/09/2026: T5–T7 launched (writer C).
- 23/09/2026: T5–T7 done. Shared helpers in `static/js/admin-common.js`
  (escaping, toasts, debounce, selects). Test rows left inactive in the local
  database (product `SKU-TESTWC-001`, user `writerc.test@aruma.com`, and an
  earlier `test.user@aruma.com`), since products and users are soft-deleted.

- 23/09/2026: T8–T9 done. Abel's design extracted to `static/css/admin.css`
  (all classes prefixed `admin-` to avoid Bootstrap collisions); conventions
  documented in `CLAUDE.md` ("Convenciones de diseño"). Tabler Icons served
  from jsdelivr (the cdnjs URL used by `legacy/` returns 404). Fixed a
  pre-existing `.nav-link` collision in `dashboard.css` (now
  `.sidebar-nav .nav-link`). Login shows Abel's non-functional elements as
  disabled.

- 23/09/2026: T10–T12 done. Dashboard shows live users, clients, admins,
  total/active/low-stock products; appointments and revenue show "—" with
  "Disponible en Sprint 4/5" (Abel's hardcoded figures dropped). Header shows
  the user's name. Inline fix: month label capitalization and shorter notes.
  Servers for verification now run on 5150/5012 so the user's 5050/5002 are
  never touched.

## Verification evidence

- Writer A: `create_app()` imports cleanly after each task; `flask db upgrade`
  applied `044f786c365b`; curl pass on :5050 for every new endpoint
  (search/update/deactivate product and its disappearance from the public
  catalog, 409 on referenced brand/category delete, user create/update,
  self-deactivation 403, deactivated user login 401, no-token 401).
- Writer B: `/login`, `/dashboard`, `/productos`, `/marcas-categorias`,
  `/usuarios`, static assets → 200; `/` → 302; `/dashboard` carries the
  `api-base-url` meta tag and the sidebar.
- Orchestrator (integration check, backend on `feat/admin-catalog-api`):
  CORS preflight from `http://localhost:5002` → 200 with
  `Access-Control-Allow-Origin: http://localhost:5002`; admin login with
  `{email, password}` → token; `/auth/me` → `{id, email, rol}`;
  `GET /admin/productos` and `GET /admin/marcas` with the token → success.
- Writer C: `node --check` OK on the four new JS files; pages → 200; every
  API call the screens make replayed with curl against the live backend with
  `Origin: http://localhost:5002` (list/search/filter, create, update,
  deactivate/reactivate; duplicate SKU → 400, referenced brand/category
  delete → 409, admin self-deactivation / self-role change → 403).
- Orchestrator: `node --check static/js/productos.js` OK; API values rendered
  through `escaparHtml`. Browser run not performed (no browser automation).
- Writer D: `node --check` OK on the changed JS; pages and every referenced
  CSS/JS (CDNs included) → 200; list calls replayed with the token and
  `Origin: http://localhost:5002` → contract unchanged; Playwright
  screenshots of login, the three screens and an open modal.
- Orchestrator: reviewed the products screen and modal screenshots against
  the legacy design; `node --check static/js/usuarios.js` OK.
- Writer E: `/auth/me` on :5150 returns nombre/apellido; `/dashboard` on
  :5012 → 200 without the header search; Playwright screenshots of
  `/dashboard` and `/productos` with zero console errors; user's :5050/:5002
  still listening afterwards.
- Orchestrator: reviewed the dashboard screenshot; `node --check
  static/js/dashboard.js` OK after the inline fix.
- Automated tests: none (TDD off, tests only on request).

## Next step

Delivered for review (23/09/2026, one PR per repo, `size:exception` chosen by
the user): backend
https://github.com/abelmendozaanthony/Integrador-software-Sistema-ecommerce/pull/1
(`feat/admin-catalog-api` → `integration`) and admin
https://github.com/LYCavero/nubia-admin/pull/2 (`feat/admin-shell` → `main`,
includes the unmerged `docs/stack-decision` commits). Merge is the team's
decision. After merging the backend, run `flask db upgrade`. Next feature:
Sprint 2 (HU05–HU08).
