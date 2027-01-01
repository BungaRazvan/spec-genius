# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Spec Genius: workspaces define data contracts (file specifications), edit them together live, have clients review them, generate sample files and validate real files against them. Django 5 + DRF + Channels backend, React 19 + Redux Toolkit frontend built with Parcel.

## Commands

Backend, from the repo root. Settings come from `.env` (see `.env.example`); `DEBUG=true` means SQLite (`db.sqlite3`), in-memory channel layer and console email.

```sh
venv/bin/python manage.py runserver 7000   # port 7000: the frontend proxies /api there
venv/bin/celery -A core worker -B -l info  # large file tests; needs Redis
venv/bin/python manage.py test tests
venv/bin/python manage.py test tests.contracts.view.test_reviews            # one module
venv/bin/python manage.py test tests.contracts.view.test_reviews.SomeCase.test_name
venv/bin/black path/to/changed.py          # format only what you touch
```

Frontend, from `frontend/` (Node 18):

```sh
npm run dev         # http://localhost:1234
npm test            # vitest
npm test -- src/lib/api.test.ts -t "test name"
npm run typecheck
npm run build
```

`docker compose up --build` runs the production images at http://localhost:8080.

A frontend environment variable is only passed to the build if it is listed in `SETTINGS` in `frontend/run-parcel.js`. The same `.env` holds secrets, so list only public values.

## Architecture

### Apps
`accounts` (workspaces, members, roles, teams, AI provider keys), `contracts` (everything about specifications), `billing` (Stripe), `core` (settings, ASGI, telemetry). Backend tests all live in `tests/`, not in the apps. Business logic lives in `contracts/services/`.

### Tenancy, permissions and plans
A `Tenant` is a workspace. The request's tenant is chosen from the `X-Tenant-Slug` header (falling back to the first membership) and set as `request.tenant` / `request.membership`, by middleware for cookie sessions and by `TenantSessionTokenAuthentication` for the app's `X-Session-Token` (allauth headless).

Three separate gates, each in one place:
- **Permissions:** `django-rules` predicates in `accounts/rules.py` and `contracts/rules.py`, with role defaults and custom roles.
- **Features** by plan, with per-tenant overrides: `accounts/features.py`.
- **Trial/subscription state:** `accounts/plan.py`. A lapsed workspace is read-only, so a new write permission must be added to `WRITE_PERMISSIONS`. Billing is off unless the Stripe settings are filled in.

### Clients (the portal)
External reviewers have no workspace. They use `/api/portal/`, authenticated by `X-Portal-Token` (`contracts/portal_auth.py`). Only portal views accept it; keep it that way. Client proposals are copies of a contract that get merged back change by change (`services/proposals.py`).

### Contracts
`Contract` → `ContractRecord` → `ContractField`. Versions are full copies (`services/versioning.py`), linked by `version_family`, and fields and records keep a lineage id across copies, which is what diffs and merges match on. `services/snapshots.py` hashes content; approvals are tied to that hash, and `services/publishing.py` alone decides whether a draft may be published. Saves send a `revision` and get a 409 if stale (`services/revisions.py`).

### Live co-editing
A draft is also held as Yjs documents (`pycrdt` on the server, `yjs` in the browser): a `shared` one that clients see and an `internal` one they never receive. `contracts/collab/document.py` converts rows to documents and back, `store.py` keeps them in step under row locks (no in-memory state), `consumer.py` is the websocket, opened with a single-use ticket. On the frontend, `lib/collab/` mirrors this into the Redux store.

An editable attribute added to a contract, record or field usually has to be added to: the model and serializer, `collab/document.py`'s schema, `frontend/src/lib/collab/docs.ts`, and the attribute lists in `services/versioning.py` and `services/snapshots.py`.

### Frontend
Routes are in `src/App.tsx`, the store in `src/store/` (`auth` and `contracts` slices, each with ducks, selectors and thunks), API access in `src/lib/api.ts` and `portalApi.ts`. The contract editor is `pages/SpecificationDocument.tsx` with `components/specification/`. `@/components/ui` is `src/components/ui`; the separate `frontend/components/ui` is a different folder (`ui/*` in tsconfig).

## Constraints

- **Telemetry must never carry content** (contracts and test files can hold personal and health data): only IDs and code locations. See `core/telemetry.py` and `frontend/src/lib/telemetry/scrub.ts`.
- **Migrations must not break the previous version.** Deployment is blue/green on one shared database: add a column in one release, remove the old one in a later one. See `deploy/README.md`.
- Server-side request targets such as `OLLAMA_BASE_URL` are server settings on purpose; do not let workspaces set them.
