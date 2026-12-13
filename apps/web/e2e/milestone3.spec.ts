import { test, expect } from '@playwright/test';

test('Milestone 3: S06 Add Platform modal (YouTube/Facebook/Twitch) and S34 Notifications bell', async ({
  page,
}) => {
  const email = `m3-e2e-${Date.now()}@example.com`;

  // 1. Sign up
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('OAuth Creator');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  // 2. Open Destinations -> Add Platform modal (S06)
  await page.goto('/destinations');
  await page.getByRole('button', { name: 'Add Platform' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('YouTube', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Facebook Pages', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Twitch', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Custom RTMP', { exact: true })).toBeVisible();

  // 3. Clicking YouTube without OAuth env vars redirects back with a clear config error
  await dialog.getByRole('link', { name: /YouTube/ }).click();
  await expect(page).toHaveURL(/\/destinations\?error=/);
  await expect(page.getByRole('alert')).toContainText('GOOGLE_CLIENT_ID');

  // 4. Send a notification via Admin Panel and verify S34 Notifications bell shows unread dot
  await page.goto('/admin');
  await page.getByLabel('Title').fill('Platform Token Alert');
  await page.getByLabel('Message').fill('Please check your connected channels.');
  await page.getByRole('button', { name: 'Send Announcement' }).click();
  await expect(page.getByRole('status')).toContainText('Announcement sent');

  await page.goto('/');
  await expect(page.getByTestId('notif-unread-dot')).toBeVisible();
  await page.getByRole('button', { name: 'Notifications' }).click();
  await expect(page.getByText('Platform Token Alert')).toBeVisible();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByTestId('notif-unread-dot')).toHaveCount(0);
});
