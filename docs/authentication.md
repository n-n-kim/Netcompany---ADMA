# Authentication

ADMA supports email/password and Sign in with Google. The password form accepts an ADMA password; Google authenticates users in Google's own UI.

Accounts must be provisioned first. Public registration, password reset, user management UI and role/club authorization are outside this change. Authentication always requires the backend, including `VITE_DATA_SOURCE=mock`.

## Local setup

From the repository root:

1. Run `corepack pnpm install`.
2. Copy `backend/.env.example` to `backend/.env` and `database/.env.example` to `database/.env` if these files do not already exist. Set both `DATABASE_URL` values to the same PostgreSQL database.
3. Generate a secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and put it in `JWT_SECRET` in `backend/.env`.
4. Set `CORS_ORIGINS=http://localhost:8443`. Multiple frontend origins must be comma-separated exact origins.
5. Start PostgreSQL (`corepack pnpm db:up` when using Docker), then run `corepack pnpm db:migrate` and `corepack pnpm db:seed`.
6. Provision a user as described below.
7. In separate terminals run `corepack pnpm dev:backend` and `corepack pnpm dev`. Open `http://localhost:8443/login`.

The frontend proxies `/api` to port 3001. Use `localhost` consistently. Production requires HTTPS and frontend/API on the same site; proxying `/api` through the frontend domain is recommended for the SameSite=Lax cookies.

## Provision an account

Set these in the ignored `backend/.env`, then run `corepack pnpm user:create`:

```dotenv
ADMA_USER_EMAIL=your-address@gmail.com
ADMA_USER_NAME=Your Name
ADMA_USER_ROLE=system_admin
# ADMA accepts 1–128 characters. Use a strong passphrase; omit for Google-only accounts.
ADMA_USER_PASSWORD=YOUR_OWN_ADMA_PASSPHRASE
# Optional: an existing club UUID from PostgreSQL.
# ADMA_USER_CLUB_ID=...
```

This inserts a user only when that email is absent. It never resets an existing password, role or Google identity. Remove provisioning variables after use. No default password is included in source or automatically seeded. Repeat for roles `chairman`, `financial_controller`, `club_owner` or `contributor` as needed. Roles drive existing navigation; backend role/club enforcement is deferred.

## Configure Google

1. Configure a Google Auth Platform project, consent screen and **Web application** OAuth client following [Google's setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
2. Add `http://localhost:8443` as an authorized JavaScript origin. Add the exact HTTPS frontend origin when deploying and test users if the consent screen is in testing mode.
3. Set `GOOGLE_CLIENT_ID=...apps.googleusercontent.com` in `backend/.env`, then restart the backend. The frontend obtains this public ID from `/api/auth/google/config`; this ID-token flow does not need a Google client secret.
4. Provision the user's matching Gmail/Google Workspace email, then click the Google button.

The backend uses `google-auth-library` to verify signature, audience, issuer and expiry, then checks the browser nonce and verified email. First sign-in binds the account to Google's stable `sub`. Initial binding by email is limited to Gmail/Google Workspace where Google is authoritative, following [Google's verification guide](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token). Other Google accounts require an independently verified `ADMA_USER_GOOGLE_SUB` at provisioning or can use ADMA password login. Unknown/inactive users cannot sign in.

An empty client ID disables Google sign-in while keeping password login available. Live verification of the Google popup requires a real client ID and authorized Google test account.

## Sessions

- Access JWT: 15 minutes, HS256, fixed issuer/audience, HttpOnly cookie scoped to `/api`.
- Refresh token: 7-day absolute lifetime, HttpOnly cookie scoped to `/api/auth`. PostgreSQL stores only its SHA-256 hash. Rotation uses a row lock so a token can be consumed only once.
- Cookies are SameSite=Lax, host-only and Secure in production. Auth responses disable caching. Tokens are absent from login JSON, localStorage and sessionStorage.
- Cookie-authenticated mutations require an allowed `Origin` and `X-ADMA-CSRF: 1`. The HTTP adapter sends cookies/header automatically. Valid ADMA Bearer tokens remain supported for API clients.
- Reload and expired access trigger session restoration. Web Locks serialize refresh across tabs. Logout broadcasts to other tabs; visible tabs also check the session every minute and on focus.
- Logout revokes the current session and clears cookies. Its previously issued access tokens stop working immediately. Other browser/device sessions remain signed in. Connection failures are shown so the user can retry logout.
- Passwords use asynchronous salted scrypt (N=2^17, r=8, p=1), following [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). Password login is limited to 5 attempts/minute/IP, Google to 10. Limits use process memory; distributed deployments need shared limiter storage and appropriate proxy configuration.

## API

| Method | Endpoint | Behavior |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ email, password }`; sets cookies and returns `{ user }` |
| GET | `/api/auth/google/config` | Public client ID and browser nonce |
| POST | `/api/auth/google` | `{ credential }`; validates Google identity and starts a session |
| GET | `/api/auth/me` | Current active user, otherwise 401 |
| POST | `/api/auth/refresh` | Rotates refresh cookie and issues access cookie |
| POST | `/api/auth/logout` | Revokes session, clears cookies, returns 204; idempotent |

For manual POST requests include `Origin: http://localhost:8443`, `X-ADMA-CSRF: 1`, JSON content type where relevant, and a cookie jar. Health endpoints remain public.

## Verification

```powershell
corepack pnpm typecheck
corepack pnpm build:all
corepack pnpm test:auth
# A development PostgreSQL connection whose user can CREATE DATABASE:
$env:AUTH_TEST_DATABASE_URL = 'postgresql://USER:PASSWORD@localhost:5432/postgres'
corepack pnpm test:auth:integration
corepack pnpm --filter @adma/frontend exec playwright install chromium
corepack pnpm --filter @adma/frontend test:auth
```

Integration tests create a unique database, apply/rollback migrations, exercise real HTTP/database authentication, and remove their database afterward. They skip without `AUTH_TEST_DATABASE_URL`. Browser tests cover redirects, login/logout, refresh, multiple tabs and Google button handling using mocked API/Google responses. A configured client ID and Google account are required to test live Google authentication.
