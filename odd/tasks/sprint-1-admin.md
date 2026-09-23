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
| T1 | Products admin API: list/search, get, update, deactivate (+ `activo` migration for products and users) | backend | delegated (writer A) | [ ] |
| T2 | Brands and categories admin CRUD API | backend | delegated (writer A) | [ ] |
| T3 | Users and roles admin API | backend | delegated (writer A) | [ ] |
| T4 | Admin shell: Flask app, `base.html` + sidebar, login with JWT, logout, client-side guard | nubia-admin | delegated (writer B) | [ ] |
| T5 | Products screen | nubia-admin | pending | [ ] |
| T6 | Brands and categories screen | nubia-admin | pending | [ ] |
| T7 | Users screen | nubia-admin | pending | [ ] |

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

## Verification evidence

(pending)

## Next step

Run T1–T4, then T5–T7 over the new endpoints.
