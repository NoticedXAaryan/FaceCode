import { chromium, expect, test } from '@playwright/test';
import { createCircle, newPerson, shot, signUp } from './helpers';

const skipFace = { name: 'Not now' };

test('a selfie without face recognition: add a friend, they agree, it counts', async ({ browser, baseURL }, info) => {
  // Chromium's own test pattern stands in for the camera. There are no faces in it.
  const withCamera = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const page = await (await withCamera.newContext({ ...info.project.use, baseURL, permissions: ['camera'] })).newPage();
  await signUp(page, 'Rosa Park');
  await page.getByRole('button', skipFace).click();
  await page.waitForURL(/circles/);
  await page.goto('/scan');
  await expect(page.getByRole('heading', { name: 'First, get your people together' })).toBeVisible();
  const { invite, url } = await createCircle(page, 'Flat 4B');
  const kit = await newPerson(browser, 'Kit Lowe');
  const lou = await newPerson(browser, 'Lou Ames');
  for (const p of [kit.page, lou.page]) {
    await p.goto(invite);
    await p.getByRole('button', { name: 'Join circle' }).click();
    await p.waitForURL(/\/circles\//);
  }

  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Not met up yet' })).toBeVisible();
  await page.getByRole('link', { name: 'Take a selfie together' }).click();
  await page.getByRole('button', { name: 'Take the selfie' }).click();
  await expect(page.getByRole('button', { name: 'Add at least one person' })).toBeDisabled();
  await page.getByRole('button', { name: 'Add Kit Lowe' }).click();
  await expect(page.getByText('We’ll ask them first')).toBeVisible();
  await page.getByLabel('What are you up to?').fill('Curry night');
  await page.getByRole('button', { name: 'Count it' }).click();
  await expect(page.getByText('We’ve asked the person you added')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await page.getByRole('button', { name: 'Share the picture' }).click();
  expect((await download).suggestedFilename()).toBe('facecode.jpg');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: /Nobody yet this week/ })).toBeVisible();

  // Kit says yes. Lou, who wasn't there, never hears about it.
  await kit.page.goto('/activity');
  await kit.page.getByRole('link', { name: /Rosa Park says you were together/ }).click();
  await kit.page.getByRole('button', { name: 'I was there' }).click();
  await expect(kit.page.getByRole('button', { name: /Curry night/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'You’ve been with 1 friend this week.' })).toBeVisible();
  await shot(page, 'home-week', true);
  await lou.page.goto('/moments');
  await expect(lou.page.getByRole('heading', { name: 'No moments yet' })).toBeVisible();
  await lou.page.goto(url);
  await expect(lou.page.getByRole('heading', { name: 'Last got together today' })).toBeVisible();
  await expect(lou.page.getByText('Curry night')).toHaveCount(0);

  // Kit changes their mind. With nobody left to be together with, the moment goes.
  await kit.page.getByRole('button', { name: /Curry night/ }).click();
  await kit.page.getByRole('button', { name: 'Take me out' }).click();
  await kit.page.getByRole('dialog', { name: 'Take yourself out?' }).getByRole('button', { name: 'Take me out' }).click();
  await expect(kit.page.getByRole('heading', { name: 'No moments yet' })).toBeVisible();
  await page.goto('/moments');
  await expect(page.getByRole('heading', { name: 'No moments yet' })).toBeVisible();
  const pictures = () => page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open('facecode');
    open.onsuccess = () => { const r = open.result.transaction('photos').objectStore('photos').count(); r.onsuccess = () => done(r.result); };
  }));
  await expect.poll(pictures).toBe(0); // and so does its picture
  await withCamera.close();
});
