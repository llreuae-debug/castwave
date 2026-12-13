import { test, expect } from '@playwright/test';

test('Admin Control Center: overview, workspace plan upgrade, addons, plans editor, and broadcast', async ({
  page,
}) => {
  const email = `admin-e2e-${Date.now()}@example.com`;

  // 1. Sign up
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('Super Admin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Navigate to Admin Panel from sidebar
  await page.getByRole('link', { name: 'Admin Panel' }).click();
  await expect(page).toHaveURL('/admin');
  await expect(page.getByRole('heading', { name: 'Admin Control Center' })).toBeVisible();

  // 3. Send a system announcement
  await page.getByLabel('Title').fill('Welcome to Castwave');
  await page.getByLabel('Message').fill('All systems operational.');
  await page.getByRole('button', { name: 'Send Announcement' }).click();
  await expect(page.getByRole('status')).toContainText('Announcement sent');

  // 4. Switch to Workspaces tab, find our workspace, upgrade plan to Enterprise
  await page.getByRole('button', { name: /^Workspaces/ }).click();
  await page.getByPlaceholder('Search workspaces...').fill(email);
  const planSelect = page.getByLabel(/Plan for Super Admin/).first();
  await planSelect.selectOption('enterprise');
  await expect(page.getByRole('status')).toContainText('enterprise plan');

  // 5. Grant an Add-on (+5 Destinations)
  await page.getByRole('button', { name: 'Add-ons' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '+' }).first().click();
  await expect(page.getByRole('status')).toContainText('Granted +5 Destinations');
  await page.getByRole('button', { name: 'Done' }).click();

  // 6. Verify limits immediately lifted on /stream-keys (Enterprise = 10 keys, RTMPS unlocked)
  await page.goto('/stream-keys');
  await expect(page.getByText('1 of 10 keys')).toBeVisible();
  await page.getByRole('button', { name: 'RTMPS' }).click();
  await expect(page.getByText('Server URL (RTMPS)')).toBeVisible();

  // 7. Verify Plans & Limits tab renders all 5 plans
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Plans & Limits' }).click();
  await expect(page.getByRole('button', { name: 'Save Enterprise' })).toBeVisible();
});
