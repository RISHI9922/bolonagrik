/**
 * Shared set-up for browser tests. Uses the locally installed Google Chrome and
 * either a throwaway server or, with E2E_BASE_URL, an already running one.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { chromium } from 'playwright-core';

export const root = resolve(import.meta.dirname, '..');
export const shots = join(root, 'test-results');

const freePort = () =>
  new Promise((done) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });

async function startServer(port, data) {
  const server = spawn(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', 'server/main.ts'],
    { cwd: root, env: { PATH: process.env.PATH, PORT: String(port), DATA_DIR: data } },
  );
  let output = '';
  server.stderr.on('data', (chunk) => (output += chunk));
  await new Promise((done, fail) => {
    server.stdout.on('data', (chunk) => String(chunk).includes('listening') && done());
    server.on('exit', () => fail(new Error(`Server did not start: ${output}`)));
  });
  return server;
}

async function stopServer(server) {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = new Promise((done) => server.once('exit', done));
  server.kill('SIGTERM');
  await exited;
}

export async function startApp() {
  mkdirSync(shots, { recursive: true });
  if (process.env.E2E_BASE_URL) return { url: process.env.E2E_BASE_URL, stop: async () => {} };

  const data = mkdtempSync(join(tmpdir(), 'bolonagrik-e2e-'));
  const port = await freePort();
  let server = await startServer(port, data);
  return {
    url: `http://127.0.0.1:${port}`,
    /** Stops and restarts the server on the same port and data (own server only). */
    down: () => stopServer(server),
    up: async () => (server = await startServer(port, data)),
    async stop() {
      await stopServer(server);
      rmSync(data, { recursive: true, force: true });
    },
  };
}

export const launch = (args = []) =>
  chromium.launch({
    // A specific binary (used in Docker) takes priority over installed Chrome.
    ...(process.env.E2E_BROWSER_PATH
      ? { executablePath: process.env.E2E_BROWSER_PATH }
      : { channel: process.env.E2E_CHANNEL || 'chrome' }),
    headless: process.env.E2E_HEADED !== '1',
    args,
  });

/**
 * Opens a phone-sized page and collects every runtime error it raises. The
 * first-launch language choice is skipped unless a test asks for it.
 */
export async function openPage(
  browser,
  url,
  { permissions = [], geolocation, initScript, firstLaunch = false } = {},
) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: Number(process.env.E2E_SCALE) || 1,
    permissions,
    geolocation,
    locale: 'en-IN',
  });
  if (!firstLaunch) {
    await context.addInitScript(() => localStorage.setItem('bolonagrik.welcomed', '1'));
  }
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // Failed requests are provoked on purpose by some tests.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
      errors.push(message.text());
    }
  });
  page.setDefaultTimeout(15_000);
  await page.goto(url);
  return { page, context, errors };
}

/** Earlier screens stay mounted but hidden, so only visible matches count. */
export const id = (page, testId) => page.locator(`[data-testid="${testId}"]:visible`);
export const text = (page, value, options) =>
  page.getByText(value, options).filter({ visible: true }).first();

/** The microphone opens only after a second, explicit tap on its own screen. */
export async function startSpeaking(page) {
  await id(page, 'home-mic').click();
  await id(page, 'record-mic').click();
}

export const shot = (page, name) => page.screenshot({ path: join(shots, `${name}.png`) });

/** From a confirmed transcript screen through to the saved ticket ID. */
export async function finishReport(page, { address = 'Ward 12, Test Nagar' } = {}) {
  await id(page, 'confirm-transcript').click();
  await id(page, 'confirm-details').click();
  await id(page, 'address-input').fill(address);
  await id(page, 'location-checkbox').click();
  await id(page, 'confirm-location').click();
  await id(page, 'consent-checkbox').click();
  await id(page, 'submit').click();
  const ticket = (await id(page, 'ticket-id').textContent()).trim();
  assert.match(ticket, /^BN-\d{8}-[0-9A-Z]{6}$/);
  return ticket;
}
