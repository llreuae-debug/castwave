import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const SAMPLE_VIDEO = path.resolve(__dirname, '../.test-sample.mp4');

test.beforeAll(() => {
  if (!fs.existsSync(SAMPLE_VIDEO)) {
    execFileSync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=4:size=640x360:rate=24',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=4',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      SAMPLE_VIDEO,
    ]);
  }
});

test('Milestone 1: sign up -> custom RTMP -> upload -> schedule -> live -> ended & user isolation', async ({
  page,
  browser,
}) => {
  const emailA = `creator-a-${Date.now()}@example.com`;
  const emailB = `creator-b-${Date.now()}@example.com`;

  // 1. Sign up User A
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('Creator A');
  await page.getByLabel('Email').fill(emailA);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Add Custom RTMP destination
  await page.goto('/destinations');
  await page.getByRole('button', { name: 'Add Custom RTMP' }).first().click();
  await page.getByLabel('Destination Name').fill('Local MediaMTX');
  await page.getByLabel('Server URL').fill('rtmp://localhost:1936/live');
  await page.getByLabel('Stream Key').fill('test-dest-key');
  await page.getByRole('button', { name: 'Save Destination' }).click();
  await expect(page.getByText('Local MediaMTX')).toBeVisible();

  // 3. Schedule Pre-recorded stream (upload -> destinations -> details -> schedule now)
  await page.goto('/streams/new');
  await page.locator('#wizard-video-upload').setInputFiles(SAMPLE_VIDEO);
  await expect(page.getByText('.test-sample.mp4')).toBeVisible();
  // Wait for ffprobe to mark ready
  await expect(page.getByTestId('status-badge').first()).toHaveText('Ready', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 2: Destinations
  await expect(page.getByText('Local MediaMTX')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 3: Details
  await page.getByLabel('Stream Title').fill('E2E Vertical Slice');
  await page.getByRole('button', { name: 'Continue' }).click();

  // Step 4: Schedule Now
  await page.getByRole('button', { name: 'Schedule Broadcast' }).click();
  await expect(page).toHaveURL('/streams');
  await expect(page.getByText('E2E Vertical Slice')).toBeVisible();

  // Extract stream URL
  const streamHref = await page.getByRole('link', { name: /E2E Vertical Slice/ }).getAttribute('href');
  expect(streamHref).toMatch(/^\/streams\//);

  // Wait for status to transition through Live -> Ended
  await page.goto(streamHref!);
  await expect(page.getByTestId('status-badge').first()).toHaveText(/Live|Starting|Scheduled/);
  await expect(page.getByTestId('status-badge').first()).toHaveText('Ended', { timeout: 45_000 });

  // 4. Prove User B cannot read User A's stream by id
  const ctxB = await browser.newContext();
  const pageB = await ctxB.newPage();
  await pageB.goto('/auth');
  await pageB.getByRole('button', { name: 'Sign up' }).click();
  await pageB.getByLabel('Email').fill(emailB);
  await pageB.getByLabel('Password').fill('password123');
  await pageB.getByRole('button', { name: 'Create account' }).click();
  await expect(pageB).toHaveURL('/');

  const resp = await pageB.goto(streamHref!);
  expect(resp?.status()).toBe(404);
  await ctxB.close();
});
