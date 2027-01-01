import { expect, type Browser, type Page } from '@playwright/test';

export const PASSWORD = 'correct horse 1';
/** Different every run, so tests can share a database. */
export const unique = (name: string) => `${name}_${Math.random().toString(36).slice(2, 8)}`;

export async function signUp(page: Page, name: string, path = '/signup') {
  const username = unique(name.split(' ')[0]!.toLowerCase());
  await page.goto(path);
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(`${username}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Fill in your name tag' })).toBeVisible();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel(/18 or older/).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Get tagged in every selfie' })).toBeVisible();
  return username;
}

export async function newPerson(browser: Browser, name: string, path?: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const username = await signUp(page, name, path);
  return { page, username, context };
}

export async function createCircle(page: Page, name: string) {
  await page.goto('/circles/new');
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create circle' }).click();
  await expect(page.getByRole('dialog', { name: `Invite people to ${name}` })).toBeVisible();
  const invite = (await page.getByRole('button', { name: /\/join\// }).innerText()).trim();
  await page.getByRole('button', { name: 'Close' }).click();
  return { invite: `/join/${invite.split('/join/')[1]}`, url: new URL(page.url()).pathname };
}

/** Saves a picture when SHOTS is set to a folder. */
export const shot = async (page: Page, name: string, fullPage = false) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage });
};
