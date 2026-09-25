# Sprint 2 — Roles, inventory and traceability

Engram mirror: `odd/sprint-2-inventario/tasks` (project `nubia-umbrella`).

## Objective

Deliver the Sprint 2 scope of the Gantt (Figure 5 of the APF1 report,
21/09–04/10): stock entries and exits with kardex (HU05), lots and expiry
dates (HU06), low-stock and expiry alerts (HU07) and inventory adjustments
(HU08), end to end (backend API + admin screens). Also introduce the internal
roles the user stories rely on (Personal, Gerencia, Especialista) with
per-module access, and update the academic Excel artifacts.

## Problem

As of 23/09/2026 only `POST /api/v1/admin/lotes` exists (registers a lot and
its kardex entry, without input validation). No exits, kardex query, lot
query, alerts or adjustments exist, and there is no inventory screen. The
system has only two roles (Administrador, Cliente): internal staff other than
the administrator cannot log into the panel.

## Scope

In: roles and permissions, HU05–HU08 backend + screens, two fixes on the
products screen found by the E2E test, Playwright validation, Excel updates
(new HU17–HU21 for the RFs without a story, RF15 for HU16, acceptance
criteria, HU05–HU08 cards, backlog status), one PR per repo, morning status
report.
Out: Sprint 3+ features (storefront, appointments, suppliers, reports).

## Decisions (user-approved 23/09/2026)

- Roles, all in the same admin panel: Administrador (everything),
  Personal/operario (catalog + inventory, no users), Gerencia (dashboard and
  reports, read-only), Especialista (dashboard only for now; appointments in
  Sprint 4). Cliente cannot log into the panel.
- Exits consume lots FEFO (first expiring, first out), as RF14 asks to sell
  the oldest lots first.
- Expiry alert window: 30 days by default, configurable per request.
- Adjustments carry a mandatory reason and are recorded in the kardex.
- RFs without a story are added to scope as HU17–HU21, not moved to
  limitations; HU16 gets RF15.
- Excel: cards only for implemented stories, no "Próximamente"/status lines;
  row heights and column widths fitted on every write.
- Delivery: one PR per repo (`size:exception`), stacked on the unmerged
  Sprint 1 branches.

## Constraints

- Same stack, pattern B and design conventions as Sprint 1
  (`nubia-admin/CLAUDE.md` "Convenciones de diseño"; backend `CLAUDE.md`).
- TDD off; tests only on request. Checks: curl + Playwright (headless).
- Servers: check ports first. If 5050/5002 are free, use them; if the user
  runs their own servers there, use 5150/5012. Kill only your own PIDs.
- Conventional Commits, one work unit per task.

## Branches

- Backend: `feat/inventory-api` from `feat/admin-catalog-api`.
- Admin: `feat/admin-inventory` from `feat/admin-shell`.

## Tasks

| ID | Task | Repo | Route | Status |
|---|---|---|---|---|
| S2-T1 | Roles Personal, Gerencia, Especialista (seed + constants); per-module permissions; panel login accepts internal roles only; dashboard summary endpoint | backend | delegated (writer F) | [x] `7a90478` |
| S2-T2 | HU05: stock exits (FEFO over lots) + kardex query with filters | backend | delegated (writer F) | [x] `a07fee3` |
| S2-T3 | HU06: lot query per product + validation on lot creation | backend | delegated (writer F) | [x] `62122d9` |
| S2-T4 | HU07: alerts endpoint (below minimum stock, lots expiring within N days) | backend | delegated (writer F) | [x] `9b1b5d0` |
| S2-T5 | HU08: inventory adjustments with reason, recorded in kardex | backend | delegated (writer F) | [x] `5d47e2e` |
| S2-T6 | Role-aware sidebar and route guard; dashboard reads the summary endpoint | nubia-admin | delegated (writer G) | [x] `18f09af` |
| S2-T7 | Inventory screen: entry/lot, exit, adjustment, kardex, lots | nubia-admin | delegated (writer G) | [x] `f8a13b2` |
| S2-T8 | Alerts screen | nubia-admin | delegated (writer G) | [x] `be6ac86` |
| S2-T9 | Products screen: ignore stale responses; replace native `confirm()` with the design's modal | nubia-admin | delegated (writer G) | [x] `efef81b` |
| S2-T10 | Playwright E2E (headless) of every Sprint 2 flow and of role permissions | both | delegated (writer H) | [x] fixes `1a68021`, `1f803e7`, `509ad82` |
| S2-T11 | Excel: HU17–HU21, RF15, backlog/traceability/UC/cronograma rows, acceptance criteria for all stories, fitted layout | docs | delegated (writer X) | [x] |
| S2-T12 | Excel: HU05–HU08 cards and Sprint 2 status once implemented | docs | pending | [x] |
| S2-T13 | Push and open one PR per repo | GitHub | orchestrator | [x] backend #2, admin #3 |
| S2-T14 | Morning status report | — | orchestrator | [x] |

## Acceptance criteria

- Every inventory endpoint is restricted to Administrador and Personal;
  users management stays Administrador-only; Gerencia can read the dashboard
  summary but cannot mutate anything; Cliente gets 401/403 on the panel.
- Stock never goes negative; an exit larger than available stock is refused
  with a clear message; each exit/adjustment writes a kardex row with previous
  and new stock and the reason.
- The admin shows only the modules allowed for the logged role.

## Progress

- 23/09/2026: document created; S2-T1–T5 and S2-T11 launched.
- 23/09/2026: S2-T11 done. Excel: HU17–HU21 (rows 19–23 of the story
  table), RF15 linked to HU16/UC20, 7 new backlog items (IDs 30–36; Resumen
  formulas extended to row 38), Cronograma rows 6.5–6.7 and 7.5–7.6 inside the
  existing sprint windows, acceptance criteria for all 21 stories (column K),
  cards moved to rows 28–50, layout fitted. Orchestrator set HU16's RF cell to
  RF15 (the writer had left it as "—").

- 23/09/2026: S2-T1–T5 done. Migration `7b6e2a1c9f0d` adds
  `kardex_movimientos.id_usuario`. Permission groups on `Rol`: INTERNOS
  (panel login, `/admin/resumen`), GESTION_USUARIOS (Administrador),
  GESTION_CATALOGO (Administrador + Personal: catalog, lots, inventory,
  kardex, alerts). A wrong role gets the pre-existing opaque 404 from
  `requiere_rol` (unchanged). Kardex: Entrada/Salida store magnitude, Ajuste
  stores the signed delta. FEFO shared in `app/services/inventario.py`.
  Seed users: personal@, gerencia@, especialista@aruma.com
  (`<rol>123`, overridable by env). S2-T6–T9 launched (writer G).
- 23/09/2026: S2-T6–T9 done. Frontend role map `MODULOS_POR_ROL` in
  `static/js/shell.js` (mirrors the backend groups; cosmetic, backend is the
  guard). New screens `/inventario` and `/alertas`; dashboard reads
  `/admin/resumen`; `confirmarAccion()` replaces every native `confirm()`;
  products list ignores stale responses. Observed by the orchestrator: kardex
  date filters are unstyled native inputs; a forbidden page still fires its
  own data request (backend answers 404) — both queued for the E2E/fix pass.
  S2-T10 launched (writer H).
- 23/09/2026: S2-T10 done. Headless E2E 62/62 PASS (final clean run twice).
  Fixed on the way: styled kardex date filters (`.admin-input-date`), page
  scripts gate their first fetch behind `accesoPermitido` from shell.js, and
  the kardex list ignores stale responses (the "Cargando…" seen earlier was a
  stale filter response). Test products `S2E2E-*` (ids 9–15) left inactive
  with "(eliminar)". S2-T12 (Excel) and S2-T13 (PRs) launched.
- 23/09/2026: S2-T12 done. Excel: HU05–HU08 cards (rows 52–75), HU01/HU02
  cards and criteria updated for the five roles, Product Backlog Sprint 2
  items Hecho, Sprint Backlog T12–T18 Hecho plus T19–T23 for the added work.
  S2-T14: morning report delivered in the conversation. Sprint 2 complete.

## Verification evidence

- Writer F: import OK after each task; `flask db upgrade` applied
  `7b6e2a1c9f0d`; `flask seed` idempotent (5 roles, 5 users twice); curl
  matrix on :5050 — role logins (cliente/inactive 401), Personal 404 on users,
  Gerencia read-only, lot validation 400s and duplicate 409, exit > stock 409
  with stock unchanged, FEFO exit across two lots verified by lot quantities,
  kardex filters, lots listing, alerts dias=30/1 and 400 outside 1–365,
  adjustments ± with kardex rows and 409 when negative. Test product
  `S2-TEST-1790158920` left inactive.
- Orchestrator: branch log shows the 5 commits; `create_app()` registers the
  7 new inventory routes.
- Writer G: `node --check` OK on all changed JS; all pages and assets → 200;
  headless smoke: admin opens inventory/alerts without console errors,
  Personal does not see Usuarios and gets the no-access state on /usuarios,
  Gerencia only sees the dashboard and its numbers load. Screenshots in the
  session scratchpad `s2/`.
- Writer H (headless Playwright, :5050/:5002): scenarios A–G all pass —
  lots L1/L2 and stock 10; entry validations (past expiry, qty 0, duplicate
  code); exit 12 refused, exit 7 FEFO (L1 drained, L2 → 3), stock 3; adjust
  -1/+2 → 4, short reason and -99 refused; kardex filters and pagination;
  alerts dias=30 excludes L2 and dias=60 includes it, dashboard numbers match
  and link to /alertas; roles Personal/Gerencia/Especialista/Cliente per spec
  (Gerencia API mutation → 404); products regression with the design confirm
  modal and zero native dialogs. Evidence in scratchpad `s2-e2e/`.
- Orchestrator: `node --check` inventario.js and shell.js OK; branch log
  shows the three fix commits; ports free afterwards.

## Next step

PRs open (stacked on the Sprint 1 PRs, one per repo):
https://github.com/abelmendozaanthony/Integrador-software-Sistema-ecommerce/pull/2
(`feat/inventory-api` → `feat/admin-catalog-api`) and
https://github.com/LYCavero/nubia-admin/pull/3 (`feat/admin-inventory` →
`feat/admin-shell`). Merge order: Sprint 1 PRs first, then retarget these to
`integration` / `main`. After merging the backend: `flask db upgrade` and
`flask seed`. Sprint 2 complete; next feature: Sprint 3 (storefront, owned by Abel) or Sprint 4 (appointments).
