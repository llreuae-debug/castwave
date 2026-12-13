import { test, expect } from '@playwright/test';

test('Milestone 4: S32 Billing page (5 plans, monthly/yearly toggle, 5 add-ons, usage meters)', async ({
  page,
}) => {
  const email = `m4-e2e-${Date.now()}@example.com`;

  // 1. Sign up
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('Billing User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Visit /billing (S32)
  await page.goto('/billing');
  await expect(page.getByRole('heading', { name: 'Billing & Plans' })).toBeVisible();
  await expect(page.getByText('Monthly Bandwidth', { exact: true })).toBeVisible();
  await expect(page.getByText('Library Storage', { exact: true })).toBeVisible();

  // 3. All 5 plan cards render
  for (const code of ['free', 'basic', 'standard', 'professional', 'enterprise']) {
    await expect(page.getByTestId(`plan-card-${code}`)).toBeVisible();
  }

  // 4. Monthly / Yearly toggle updates displayed pricing (Basic: $15/mo -> $12/mo yearly)
  await expect(page.getByTestId('plan-card-basic')).toContainText('$15');
  await page.getByRole('button', { name: /Yearly/ }).click();
  await expect(page.getByTestId('plan-card-basic')).toContainText('$12');

  // 5. All 5 add-ons render
  await expect(page.getByText('+5 Destinations')).toBeVisible();
  await expect(page.getByText('+2 Team Seats')).toBeVisible();
  await expect(page.getByText('+10 GB Storage')).toBeVisible();
  await expect(page.getByText('+1 TB Bandwidth')).toBeVisible();
  await expect(page.getByText('24/7 Continuous Stream')).toBeVisible();

  // 6. Clicking Upgrade without STRIPE_SECRET_KEY shows clear guidance
  await page.getByRole('button', { name: 'Upgrade to Basic' }).click();
  await expect(page.getByText(/STRIPE_SECRET_KEY/)).toBeVisible();
});
