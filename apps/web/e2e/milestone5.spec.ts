import { test, expect } from '@playwright/test';

test('Milestone 5: Instant Studio slug, Lobby -> Room -> Layouts/Portrait -> Guest Join -> Recording -> S24 Download', async ({
  page,
  browser,
}) => {
  const email = `m5-e2e-${Date.now()}@example.com`;
  const customSlug = `live-show-${Date.now().toString().slice(-6)}`;

  // 1. Sign up
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('Studio Host');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Studio Hub -> Customize Instant Studio Link (S25)
  await page.goto('/studio');
  await page.getByRole('button', { name: 'Customize Link' }).click();
  await page.getByLabel(/Custom Instant Studio Slug/).fill(customSlug);
  await page.getByRole('button', { name: 'Save Link' }).click();
  await expect(page.getByText('Instant Studio link updated.')).toBeVisible();

  // 3. Enter Instant Studio -> S15 Lobby -> S16 Room
  await page.getByRole('link', { name: 'Enter Studio' }).click();
  await expect(page).toHaveURL(`/studio/${customSlug}`);
  await expect(page.getByRole('heading', { name: 'Studio Lobby' })).toBeVisible();
  await page.getByRole('button', { name: 'Enter Studio Room' }).click();

  // 4. Switch layout & toggle 9:16 Portrait orientation
  await page.getByRole('button', { name: 'spotlight' }).click();
  await expect(page.getByTestId('studio-stage')).toHaveAttribute('data-layout', 'spotlight');
  await page.getByRole('button', { name: '16:9 Landscape' }).click();
  await expect(page.getByTestId('studio-stage')).toHaveAttribute('data-orientation', 'portrait');

  // 5. Get Guest Join link (S19) and test S23 Guest Join without login!
  const guestUrl = await page.getByTestId('guest-invite-url').inputValue();
  expect(guestUrl).toContain('/join/');

  const guestCtx = await browser.newContext();
  const guestPage = await guestCtx.newPage();
  await guestPage.goto(guestUrl);
  await expect(guestPage.getByRole('heading', { name: 'Join as a Guest' })).toBeVisible();
  await guestPage.getByLabel('Your Display Name').fill('Guest Speaker');
  await guestPage.getByRole('button', { name: 'Join Studio' }).click();
  await expect(guestPage.getByText('You are in the studio backstage')).toBeVisible();
  await guestCtx.close();

  // 6. Test Composite Render page (/render/[room]?token=...)
  const renderHref = await page.getByRole('link', { name: 'Composite Preview' }).getAttribute('href');
  expect(renderHref).toMatch(/^\/render\/.+\?token=/);
  const renderPage = await browser.newPage();
  await renderPage.goto(renderHref!);
  await expect(renderPage.getByTestId('studio-render-canvas')).toBeVisible();
  await renderPage.close();

  // 7. Start Recording -> End Broadcast -> S24 Download Recording (MP4)
  await page.getByRole('button', { name: 'Start Recording' }).click();
  await expect(page.getByRole('button', { name: 'End Broadcast' })).toBeVisible();
  await page.getByRole('button', { name: 'End Broadcast' }).click();

  await expect(page.getByText('Broadcast Ended')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download Recording (MP4)' })).toBeVisible();
});
