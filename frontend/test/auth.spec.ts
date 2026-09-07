import { test, expect, type BrowserContext } from '@playwright/test';

const user = { id: 'test-user', email: 'test@example.com', name: 'Test User', role: 'system_admin', clubId: null, club: null };

async function authApi(context: BrowserContext) {
  const state = { signedIn: false, logoutFails: false, meFails: false, refreshAllowed: true, refreshCalls: 0 };
  await context.route('http://localhost:8443/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const respond = (status: number, body: unknown = {}) => route.fulfill({ status, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(body) });
    if (path === '/api/auth/google/config') return respond(200, { clientId: null, nonce: null });
    if (path === '/api/auth/me') return state.signedIn && !state.meFails ? respond(200, { user }) : respond(401, { message: 'Session expired' });
    if (path === '/api/auth/refresh') {
      state.refreshCalls++;
      if (state.signedIn && state.refreshAllowed) { state.meFails = false; return respond(200, { user }); }
      return respond(401, { message: 'Session expired' });
    }
    if (path === '/api/auth/login') {
      expect(route.request().headers()['x-adma-csrf']).toBe('1');
      if (route.request().postDataJSON().password !== 'correct ADMA password') return respond(401, { message: 'Email or password is incorrect' });
      state.signedIn = true;
      return respond(200, { user });
    }
    if (path === '/api/auth/logout') {
      if (state.logoutFails) return respond(503, { message: 'Unavailable' });
      state.signedIn = false;
      return respond(204);
    }
    return respond(200, { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } });
  });
  return state;
}

test('protected navigation, login errors, identity and sign out', async ({ page, context }) => {
  await authApi(context);
  await page.goto('/admin/clubs');
  await expect(page).toHaveURL('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Password', { exact: true }).fill('wrong password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect');
  await page.getByLabel('Password', { exact: true }).fill('correct ADMA password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/admin/clubs');
  await expect(page.getByText('Test User', { exact: true })).toBeVisible();
  await expect(page.getByText('View as', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(page).toHaveURL('/dashboard');
  await page.getByText('Test User', { exact: true }).click();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await page.goBack();
  await expect(page).toHaveURL('/login');
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test('logout failure is visible and a successful retry signs out other tabs', async ({ page, context }) => {
  const state = await authApi(context);
  state.signedIn = true;
  await page.goto('/dashboard');
  const other = await context.newPage();
  await other.goto('/dashboard');
  await expect(other.getByText('Test User', { exact: true })).toBeVisible();
  state.logoutFails = true;
  await page.getByText('Test User', { exact: true }).click();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
  await expect(page.getByText('Unable to sign out. Please check your connection and try again.')).toBeVisible();
  await expect(page).toHaveURL('/dashboard');
  state.logoutFails = false;
  await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await expect(other).toHaveURL('/login');
});

test('restores expired access via refresh and returns to login after session expiry', async ({ page, context }) => {
  const state = await authApi(context);
  state.signedIn = true;
  state.meFails = true;
  await page.goto('/dashboard');
  await expect(page.getByText('Test User', { exact: true })).toBeVisible();
  expect(state.refreshCalls).toBe(1);
  state.meFails = true;
  state.refreshAllowed = false;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page).toHaveURL('/login');
});

test('Google button submits the provider credential and signs in', async ({ page, context }) => {
  const state = await authApi(context);
  await context.route('**/api/auth/google/config', route => route.fulfill({ json: { clientId: 'test-client', nonce: 'test-nonce' } }));
  await context.route('https://accounts.google.com/gsi/client', route => route.fulfill({ contentType: 'application/javascript', body: `
    let config;
    window.google = { accounts: { id: {
      initialize(value) { config = value; },
      renderButton(parent) {
        const button = document.createElement('button');
        button.textContent = 'Sign in with Google';
        button.onclick = () => config.callback({ credential: 'provider-id-token' });
        parent.appendChild(button);
      },
      disableAutoSelect() {}
    } } };
  ` }));
  await context.route('**/api/auth/google', async route => {
    expect(route.request().postDataJSON()).toEqual({ credential: 'provider-id-token' });
    state.signedIn = true;
    await route.fulfill({ json: { user } });
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByText('Test User', { exact: true })).toBeVisible();
});
