import { test, expect } from '@playwright/test';

test('Milestone 2: S14 Stream Keys, protocol/key limits, signal light, and auth endpoints', async ({
  page,
  request,
}) => {
  const email = `m2-e2e-${Date.now()}@example.com`;

  // 1. Sign up
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('Encoder Host');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Open Stream Keys (S14)
  await page.goto('/stream-keys');
  await expect(page.getByText('1 of 1 keys')).toBeVisible();

  // 3. Free plan refuses RTMPS and opens S33 upgrade modal
  await page.getByRole('button', { name: 'RTMPS' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();

  // 4. Free plan refuses 2nd stream key and opens S33 upgrade modal
  await page.getByRole('button', { name: 'New Stream Key' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();

  // 5. Reveal key and test /api/media/auth + /api/media/events
  await page.getByRole('button', { name: 'Reveal stream key' }).click();
  const keyInput = page.locator('input[readonly]').nth(1);
  const streamKey = await keyInput.inputValue();
  expect(streamKey.length).toBeGreaterThanOrEqual(32);

  const secret = process.env.MEDIA_SHARED_SECRET || 'local-dev-media-secret';

  // Wrong key refused
  const badRes = await request.post('/api/media/auth', {
    headers: { 'x-media-secret': secret },
    data: { action: 'publish', path: 'ingest/wrong-key', protocol: 'rtmp' },
  });
  expect(badRes.status()).toBe(401);

  // Free over SRT refused
  const srtRes = await request.post('/api/media/auth', {
    headers: { 'x-media-secret': secret },
    data: { action: 'publish', path: `ingest/${streamKey}`, protocol: 'srt' },
  });
  expect(srtRes.status()).toBe(401);

  // Valid RTMP allowed
  const okRes = await request.post('/api/media/auth', {
    headers: { 'x-media-secret': secret },
    data: { action: 'publish', path: `ingest/${streamKey}`, protocol: 'rtmp' },
  });
  expect(okRes.status()).toBe(200);

  // Signal light updates in realtime when MediaMTX posts ready event
  await request.post('/api/media/events', {
    headers: { 'x-media-secret': secret },
    data: { path: `ingest/${streamKey}`, event: 'ready' },
  });
  await expect(page.getByTestId('encoder-signal')).toHaveAttribute('data-receiving', 'true', {
    timeout: 10_000,
  });

  // Disconnect turns signal light back off
  await request.post('/api/media/events', {
    headers: { 'x-media-secret': secret },
    data: { path: `ingest/${streamKey}`, event: 'not_ready' },
  });
  await expect(page.getByTestId('encoder-signal')).toHaveAttribute('data-receiving', 'false', {
    timeout: 10_000,
  });
});
