# ADMA API

Authentication setup and endpoints: [Authentication](../docs/authentication.md).
`JWT_SECRET` is now required; provision an account before using protected endpoints.

NestJS modular-monolith backend for the ADMA application. The global prefix is
`/api`. Swagger is served at `/api/docs` outside production.

## Local setup

1. Copy `.env.example` to `.env` and update `DATABASE_URL`.
2. Install all workspace dependencies with `corepack pnpm install` from the repository root.
3. Apply migrations with `corepack pnpm db:migrate` from the repository root.
4. Insert or refresh seed data with `corepack pnpm db:seed`.
5. Start the API with `corepack pnpm dev:backend`.

Database migrations, seeds, and Docker Compose configuration live in the
separate `database/` package. The backend only owns runtime entities and domain
repositories.

Useful checks:

- `GET /api/health` - process liveness
- `GET /api/health/ready` - database readiness
- `GET /api/clubs` - paginated club list
- `GET /api/clubs/:id` - club detail
- `POST /api/clubs`, `PATCH /api/clubs/:id`, `PATCH /api/clubs/:id/status`
- `GET /api/{iam,configuration,budget-catalog,budget-plans,adjustments,events,expenses,reports,audit}/status` - scaffold status endpoints

`requests.http` contains ready-to-run examples for editors with an HTTP client.

Club lists accept `search`, `status`, `page`, `limit`, `sortBy`, and `sortOrder`,
and return `{ data, meta: { page, limit, total, totalPages } }`. Single-resource
endpoints return the resource directly. Persisted IDs are UUID v4; deterministic
seed UUIDs are used only for new rows, while an existing row keeps its ID when
the seed matches its club code.

Database schema changes are migration-only; TypeORM synchronization is disabled.
Authentication supports ADMA password login, Google ID tokens, rotating refresh
cookies and session revocation. Role/club authorization remains deferred.
