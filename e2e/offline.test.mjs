/**
 * Network failures: screens must keep opening, nothing may be reported as saved
 * without the server's confirmation, and retrying must work.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { id, launch, openPage, shot, startApp, text } from './support.mjs';

const WORDS = 'Blocked drain near the bus stand';

/** From the home screen to a review that is ready to submit. */
async function walkToReview(page) {
  await id(page, 'type-instead').click();
  await id(page, 'transcript-input').fill(WORDS);
  await id(page, 'confirm-transcript').click();
  await id(page, 'confirm-details').click();
  await id(page, 'address-input').fill('Ward 4');
  await id(page, 'location-checkbox').click();
  await id(page, 'confirm-location').click();
  await id(page, 'consent-checkbox').click();
}

const savedTickets = (page) => page.locator('[data-testid^="complaint-BN-"]');

async function assertNothingClaimedSaved(page) {
  assert.equal(await id(page, 'ticket-id').count(), 0);
  assert.equal(await page.getByText('Complaint saved').count(), 0);
  assert.ok(!page.url().includes('/success/'));
}

async function assertNoCrash(page) {
  assert.equal(await page.getByText('Something went wrong').count(), 0);
}

describe('network failures', () => {
  let app;
  let browser;
  before(async () => {
    app = await startApp();
    browser = await launch();
  });
  after(async () => {
    await browser?.close();
    await app?.stop();
  });

  it('opens screens never visited before while offline, then saves after recovery', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'home-mic').waitFor();
    await page.waitForLoadState('networkidle');
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));

    await context.setOffline(true);
    await id(page, 'offline-banner').waitFor();
    await walkToReview(page);
    await assertNoCrash(page);
    assert.deepEqual(
      requests.filter((url) => url.startsWith('http')),
      [],
      'moving between screens needs no downloads',
    );

    await id(page, 'submit').click();
    await text(page, /not confirmed as saved/).waitFor();
    await assertNothingClaimedSaved(page);
    await text(page, WORDS).waitFor();
    await shot(page, '18-offline-submit');

    await context.setOffline(false);
    await id(page, 'offline-banner').waitFor({ state: 'detached' });
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    await page.goto(app.url);
    await id(page, 'my-complaints').click();
    await savedTickets(page).first().waitFor();
    assert.equal(await savedTickets(page).count(), 1);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('shows a retryable message on My Complaints while offline', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'home-mic').waitFor();
    await context.setOffline(true);
    await id(page, 'my-complaints').click();
    await text(page, /Could not load/).waitFor();
    await assertNoCrash(page);
    assert.equal(await id(page, 'empty-list').count(), 0, 'an unknown list is not shown as empty');
    await shot(page, '19-offline-list');
    await context.setOffline(false);
    await page.getByRole('button', { name: 'Try again' }).filter({ visible: true }).click();
    await id(page, 'empty-list').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('recovers when the app server stops and restarts', async (t) => {
    if (!app.down) return t.skip('needs a server started by the tests');
    const { page, context, errors } = await openPage(browser, app.url);
    await id(page, 'home-mic').waitFor();
    await app.down();
    try {
      await walkToReview(page);
      await id(page, 'submit').click();
      await text(page, /not confirmed as saved/).waitFor();
      await assertNothingClaimedSaved(page);
      await assertNoCrash(page);
    } finally {
      await app.up();
    }
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('keeps the draft through a reload after a failed submission', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await walkToReview(page);
    await context.setOffline(true);
    await id(page, 'submit').click();
    await text(page, /not confirmed as saved/).waitFor();
    await context.setOffline(false);
    await page.reload();
    await text(page, WORDS).waitFor();
    await id(page, 'consent-checkbox').click();
    await id(page, 'submit').click();
    await id(page, 'ticket-id').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('says "not saved" when the server rejects the submission', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    await page.route('**/api/complaints', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: { message: 'The server could not complete the request.' } }),
      }),
    );
    await walkToReview(page);
    await id(page, 'submit').click();
    await text(page, /Your complaint was not saved/).waitFor();
    await assertNothingClaimedSaved(page);
    assert.deepEqual(errors, []);
    await context.close();
  });

  it('shows no success until the saved ticket can be read back', async () => {
    const { page, context, errors } = await openPage(browser, app.url);
    let blocked = true;
    await page.route('**/api/complaints/BN-*', (route) =>
      blocked ? route.abort('connectionfailed') : route.continue(),
    );
    await walkToReview(page);
    await id(page, 'submit').click();
    await text(page, /Could not load/).waitFor();
    assert.equal(await id(page, 'ticket-id').count(), 0);
    assert.equal(await page.getByText('Complaint saved').count(), 0);
    blocked = false;
    await page.getByRole('button', { name: 'Try again' }).filter({ visible: true }).click();
    await id(page, 'ticket-id').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  });
});
