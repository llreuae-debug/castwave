import { test, expect } from '@playwright/test';

test('Milestone 6: Stream Players (S27-S28/S35), My Team (S30), and Profile (S31)', async ({
  page,
  browser,
}) => {
  const email = `m6-e2e-${Date.now()}@example.com`;

  // 1. Sign up (Free plan)
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('M6 Creator');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Free plan gates Stream Players -> opens S33 upgrade modal
  await page.goto('/players');
  await page.getByRole('button', { name: 'New Player' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  // 3. Upgrade workspace to Standard via Admin Panel
  await page.goto('/admin');
  await page.getByRole('button', { name: /^Workspaces/ }).click();
  await page.getByPlaceholder('Search workspaces...').fill(email);
  await page.getByLabel(/Plan for M6 Creator/).first().selectOption('standard');
  await expect(page.getByRole('status')).toContainText('standard plan');

  // 4. Create a password-protected Stream Player (S27-S28) & test Public Embed (S35)
  await page.goto('/players');
  await page.getByPlaceholder('New player name').fill('Main Stage Player');
  await page.getByRole('button', { name: 'New Player' }).click();
  await expect(page.getByRole('heading', { name: 'Main Stage Player' })).toBeVisible();

  await page.getByLabel(/Viewer Password/).fill('secret99');
  await page.getByRole('button', { name: 'Save Player' }).click();
  await expect(page.getByRole('status')).toContainText('Player settings saved');

  const embedHref = await page.getByRole('link', { name: 'Preview Embed' }).getAttribute('href');
  expect(embedHref).toContain('/embed/');

  const viewerCtx = await browser.newContext();
  const viewerPage = await viewerCtx.newPage();
  await viewerPage.goto(embedHref!);
  await expect(viewerPage.getByText('Enter the viewer password')).toBeVisible();
  await viewerPage.getByLabel('Stream password').fill('secret99');
  await viewerPage.getByRole('button', { name: 'Unlock Stream' }).click();
  await expect(viewerPage.getByText('This stream is currently offline')).toBeVisible();
  await viewerCtx.close();

  // 5. Invite a teammate on /team (S30)
  await page.goto('/team');
  await expect(page.getByText('1 of 4 seats')).toBeVisible();
  await page.getByRole('button', { name: 'Invite Member' }).click();
  await page.getByLabel('Email Address').fill(`teammate-${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Send Invite' }).click();
  await expect(page.getByText('2 of 4 seats')).toBeVisible();

  // 6. Update Profile (S31)
  await page.goto('/profile');
  await page.getByLabel('Display Name').fill('M6 Updated Creator');
  await page.getByRole('button', { name: 'Save Profile' }).click();
  await expect(page.getByRole('status')).toContainText('Profile updated');
});
