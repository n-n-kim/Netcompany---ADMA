# ADMA

ADMA is a React + NestJS + PostgreSQL workspace for fiscal-year planning, budget review, event operations, expense tracking and reporting.

## Workspace

```text
ADMA/
|- frontend/   React 19, Vite, Tailwind and React Query
|- backend/    NestJS REST API, TypeORM entities and role/permission guards
|- database/   PostgreSQL Docker setup, ordered migrations and demo seed
`- package.json
```

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
2. Start PostgreSQL: `npm run db:up`.
3. Apply the schema: `npm run db:migrate`.
4. Load demo data when a disposable local database is being used: `npm run db:seed`.
5. Start the API: `npm run dev:backend`.
6. In another terminal, start React: `npm run dev:frontend`.

The demo seed recreates local demo data. All demo accounts use password `12345678`; the System Administrator is `admin@net.com`.

## Authentication and administration

- Password login uses an access cookie plus a rotating refresh-session cookie.
- Forgot/reset password returns a local reset link in development. A production deployment should connect its email provider before enabling that workflow for real users.
- Google Sign-in is enabled only when the same OAuth web client ID is configured as `GOOGLE_CLIENT_ID` in the backend and `VITE_GOOGLE_CLIENT_ID` in the frontend.
- The System Administrator can assign roles, assign club-scoped users, activate/deactivate accounts and inspect the server permission matrix at `/admin/users`.
- Role and permission checks are enforced by the API; frontend route visibility is only a usability layer.

## Reporting

The Reports page uses role-specific scopes, fiscal-year/period/club filters, loading/empty/error states, paginated breakdowns, CSV export and generated report snapshots. Chairman and Financial Controller receive program views, while Club Owner and Contributor are restricted to their club data.

## Verification

```powershell
npm run typecheck
npm test -w @adma/backend
npm run build:all
```
