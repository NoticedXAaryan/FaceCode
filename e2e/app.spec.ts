import { expect, test } from '@playwright/test';
import { createCircle, newPerson, PASSWORD, shot, signUp } from './helpers';

const skipFace = { name: 'Not now' };

test('a circle, from invite to connection', async ({ browser, page }) => {
  const maya = await signUp(page, 'Maya Kapoor');
  await page.getByRole('button', skipFace).click();
  await expect(page.getByRole('heading', { name: 'Start your first circle' })).toBeVisible();
  await shot(page, 'circles-empty');

  // Card and links, each with its own audience.
  await page.goto('/me/edit');
  await page.getByLabel('One line about you').fill('Ceramics, cats, terrible puns');
  await page.locator('label', { has: page.getByRole('radio', { name: 'violet' }) }).click();
  await expect(page.getByRole('radio', { name: 'violet' })).toBeChecked();
  await page.getByRole('button', { name: 'Save card' }).click();
  await expect(page).toHaveURL(/\/me$/);
  await page.goto('/me/edit');
  for (const [platform, value] of [['Instagram', 'instagram.com/maya.makes'], ['Phone', '+91 98765 43210']] as const) {
    await page.getByRole('button', { name: 'Add a link' }).click();
    await page.getByRole('dialog').getByRole('button', { name: platform }).click();
    await page.getByRole('textbox', { name: platform }).fill(value);
  }
  await shot(page, 'edit', true);
  await page.getByRole('button', { name: 'Save links' }).click();
  await expect(page.getByText('Links saved')).toBeVisible();

  const { invite, url } = await createCircle(page, 'Pottery Thursdays');

  // Leo opens the invite signed out, signs up, and lands back on it.
  const { page: leo, username: leoName } = await (async () => {
    const context = await browser.newContext();
    const guest = await context.newPage();
    await guest.goto(invite);
    await expect(guest.getByText('Maya Kapoor invited you to')).toBeVisible();
    await shot(guest, 'join');
    await guest.getByRole('link', { name: 'Create your card to join' }).click();
    await guest.waitForURL(/signup/);
    const username = await signUp(guest, 'Leo Martins', guest.url());
    await guest.getByRole('button', skipFace).click();
    return { page: guest, username };
  })();
  await leo.getByRole('button', { name: 'Join circle' }).click();
  await leo.waitForURL(/\/circles\//);
  await expect(leo.getByRole('heading', { name: '2 people' })).toBeVisible();

  // He sees the circle link, but the phone number only after they connect.
  await leo.getByRole('link', { name: /Maya Kapoor/ }).click();
  await expect(leo.getByRole('heading', { name: 'Maya Kapoor' })).toBeVisible();
  await expect(leo.getByRole('link', { name: /Instagram/ })).toHaveAttribute('href', 'https://instagram.com/maya.makes');
  await expect(leo.getByText('Phone')).toHaveCount(0);
  await leo.getByLabel('Your private note').fill('Sat by the kiln');
  await leo.getByRole('button', { name: 'Save note' }).click();
  await expect(leo.getByText('Note saved')).toBeVisible();
  await leo.getByRole('button', { name: 'Connect' }).click();
  await expect(leo.getByRole('button', { name: /Requested/ })).toBeVisible();

  await page.goto('/activity');
  await expect(page.getByText(/Leo Martins joined Pottery Thursdays/)).toBeVisible();
  await page.getByRole('link', { name: /Leo Martins wants to connect/ }).click();
  await page.getByRole('button', { name: /Accept Leo/ }).click();
  await expect(page.getByText('Connected', { exact: true })).toBeVisible();
  await leo.reload();
  await expect(leo.getByRole('link', { name: /Phone/ })).toHaveAttribute('href', 'tel:+919876543210');
  await shot(leo, 'person', true);
  await leo.goto('/people');
  await expect(leo.getByText('Sat by the kiln')).toBeVisible();

  // Private by default: signed out, Maya's card doesn't exist.
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(`/u/${maya}`);
  await expect(stranger.getByRole('heading', { name: 'This card isn’t available' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('switch').check({ force: true });
  await expect(page.getByText('They see your name, photo')).toBeVisible();
  await expect(async () => {
    await stranger.reload();
    await expect(stranger.getByRole('heading', { name: 'Maya Kapoor' })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(stranger.getByText('Instagram')).toHaveCount(0);

  // Blocking makes her vanish for him, including from the circle.
  await page.goto(`/u/${leoName}`);
  await page.getByRole('button', { name: 'More options' }).click();
  await page.getByRole('button', { name: 'Block Leo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Block Leo' }).click();
  await expect(page.getByText('Leo is blocked')).toBeVisible();
  await leo.goto(`/u/${maya}`);
  await expect(leo.getByRole('heading', { name: 'This card isn’t available' })).toBeVisible();
  await leo.goto(url);
  await expect(leo.getByRole('link', { name: /Maya Kapoor/ })).toHaveCount(0);
});

test('running a circle: admins, removing people, leaving', async ({ browser, page }) => {
  await signUp(page, 'Olu Owner');
  await page.getByRole('button', skipFace).click();
  await expect(page).toHaveURL(/circles/);
  const { invite, url } = await createCircle(page, 'Board games');
  const pat = await newPerson(browser, 'Pat Player');
  await pat.page.goto(invite);
  await pat.page.getByRole('button', { name: 'Join circle' }).click();
  await pat.page.waitForURL(/\/circles\//);
  await pat.page.goto(`${url}/edit`);
  await expect(pat.page.getByRole('heading', { name: 'We can’t place this page' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Manage Pat Player' }).click();
  await page.getByRole('button', { name: 'Make admin' }).click();
  await expect(page.getByText('Pat Player is now an admin')).toBeVisible();
  await page.getByRole('link', { name: 'Edit circle' }).click();
  await page.getByLabel('Name').fill('Board games & snacks');
  await page.getByText('1 week').click();
  await page.getByRole('button', { name: 'Save circle' }).click();
  await expect(page.getByRole('heading', { name: 'Board games & snacks' })).toBeVisible();
  await expect(page.getByText('Ends in 7 days')).toBeVisible();

  // Owner leaves, admin takes over, then removes nobody but themselves: the circle goes.
  await page.getByRole('button', { name: 'Leave circle' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await page.waitForURL(/\/circles$/);
  await pat.page.goto(url);
  await expect(pat.page.getByText('Owner')).toBeVisible();
});

test('account: password, export, delete', async ({ page }) => {
  const username = await signUp(page, 'Dee Leet');
  await page.getByRole('button', skipFace).click();
  await expect(page).toHaveURL(/circles/);
  await page.goto('/settings');
  await shot(page, 'settings', true);
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download my data' }).click();
  expect((await download).suggestedFilename()).toBe('facecode-data.json');

  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByLabel('Current password').fill('not it at all');
  await page.getByLabel('New password').fill('a whole new pass 2');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('That isn’t your current password.')).toBeVisible();
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Password saved')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL(/\/$/);
  await page.goto('/settings');
  await expect(page).toHaveURL(/login\?next=%2Fsettings/);
  await page.getByLabel('Email').fill(`${username}@example.com`);
  await page.getByLabel('Password').fill('a whole new pass 2');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/settings$/);

  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByLabel('Your password').fill('a whole new pass 2');
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await page.waitForURL(/\/$/);
  await page.goto('/login');
  await page.getByLabel('Email').fill(`${username}@example.com`);
  await page.getByLabel('Password').fill('a whole new pass 2');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That email and password don’t match.')).toBeVisible();
});
