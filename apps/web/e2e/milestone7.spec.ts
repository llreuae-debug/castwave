import { test, expect } from '@playwright/test';

test('Milestone 7: Custom Websites (S29 + /w/[subdomain]), Teleprompter (S21), and Live Sales (S22)', async ({
  page,
  browser,
}) => {
  const email = `m7-e2e-${Date.now()}@example.com`;
  const sub = `site-${Date.now().toString().slice(-6)}`;

  // 1. Sign up
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('M7 Creator');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Free plan gates Custom Websites -> opens S33 upgrade modal
  await page.goto('/websites');
  await page.getByLabel('Subdomain').fill(sub);
  await page.getByLabel('Website title').fill('Creator TV');
  await page.getByRole('button', { name: 'New Website' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  // 3. Upgrade workspace to Enterprise via Admin Panel
  await page.goto('/admin');
  await page.getByRole('button', { name: /^Workspaces/ }).click();
  await page.getByPlaceholder('Search workspaces...').fill(email);
  await page.getByLabel(/Plan for M7 Creator/).first().selectOption('enterprise');
  await expect(page.getByRole('status')).toContainText('enterprise plan');

  // 4. Create Custom Website (S29) and verify public /w/[subdomain]
  await page.goto('/websites');
  await page.getByLabel('Subdomain').fill(sub);
  await page.getByLabel('Website title').fill('Creator TV');
  await page.getByRole('button', { name: 'New Website' }).click();
  await expect(page.getByRole('heading', { name: 'Creator TV' })).toBeVisible();

  const publicPage = await browser.newPage();
  await publicPage.goto(`/w/${sub}`);
  await expect(publicPage.getByRole('heading', { name: 'Creator TV' })).toBeVisible();
  await publicPage.close();

  // 5. Enter Studio Room -> test Teleprompter (S21) & Live Sales (S22)
  await page.goto('/studio');
  await page.getByRole('link', { name: 'Enter Studio' }).click();
  await page.getByRole('button', { name: 'Enter Studio Room' }).click();

  // Teleprompter (S21)
  await page.getByRole('button', { name: 'Script' }).click();
  await page.getByLabel('Teleprompter Script').fill('Welcome everyone to our live product launch!');
  await page.getByRole('button', { name: 'Save Script' }).click();
  await expect(page.getByRole('button', { name: 'Script Saved' })).toBeVisible();

  // Live Sales (S22)
  await page.getByRole('button', { name: 'Sales' }).click();
  await page.getByPlaceholder('Product Name').fill('Castwave Hoodie');
  await page.getByPlaceholder('Price ($)').fill('49');
  await page.getByPlaceholder('https://shop.example.com/item').fill('https://shop.example.com/hoodie');
  await page.getByRole('button', { name: 'Add Product' }).click();
  await expect(page.getByText('Castwave Hoodie')).toBeVisible();
  await page.getByRole('button', { name: 'Show', exact: true }).click();
  await expect(page.getByText('LIVE OFFER')).toBeVisible();
});
