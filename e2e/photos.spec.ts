import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { createCircle, newPerson, shot } from './helpers';

const origin = (page: Page) => new URL(page.url()).origin;
/** Somebody's face on file, when whose it is doesn't matter. */
async function addFace(page: Page, template: number[] = Array.from({ length: 128 }, (_, i) => (i % 2 ? 0.5 : -0.5))) {
  const res = await page.request.put('/api/me/face', { data: { templates: [template, template], consent: true }, headers: { origin: origin(page) } });
  expect(res.ok()).toBe(true);
}
/** A photo of nobody: big and small coloured blocks, arranged differently for each hue. */
const scenery = async (page: Page, hue: number, type = 'image/jpeg') => Buffer.from(await page.evaluate(async ({ hue, type }) => {
  const canvas = new OffscreenCanvas(2400, 1600);
  const ctx = canvas.getContext('2d')!;
  let seed = hue * 7919 + 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 2500; i++) {
    const size = i < 40 ? 700 : 60;
    ctx.fillStyle = `hsl(${hue + random() * 80} 70% ${15 + random() * 70}%)`;
    ctx.fillRect(random() * 2400 - size / 2, random() * 1600 - size / 2, size * random(), size * random());
  }
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type })).arrayBuffer());
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}, { hue, type }), 'base64');
const join = async (page: Page, invite: string) => {
  await page.goto(invite);
  await page.getByRole('button', { name: 'Join circle' }).click();
  await page.waitForURL(/\/circles\//);
};

test('photos with nobody in them reach the whole circle, and can be changed or deleted', async ({ browser }) => {
  test.setTimeout(240_000);
  const { page: ana } = await newPerson(browser, 'Ana Ruiz');
  await addFace(ana);
  const { invite, url } = await createCircle(ana, 'Lisbon');
  const { page: ben } = await newPerson(browser, 'Ben Okafor');
  await join(ben, invite);

  await ana.goto(`/add?circle=${url.split('/').pop()}`);
  await shot(ana, 'add', true);
  await ana.getByLabel('Choose photos').setInputFiles([
    { name: 'a.jpg', mimeType: 'image/jpeg', buffer: await scenery(ana, 10) },
    { name: 'b.png', mimeType: 'image/png', buffer: await scenery(ana, 200, 'image/png') },
    ...await Promise.all([40, 80, 120, 280].map(async (hue) => ({ name: `${hue}.jpg`, mimeType: 'image/jpeg', buffer: await scenery(ana, hue) }))),
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') },
  ]);
  await expect(ana.getByRole('heading', { name: '6 photos shared' })).toBeVisible({ timeout: 120_000 });
  await expect(ana.getByText('6 to everyone in Lisbon')).toBeVisible();
  await expect(ana.getByText('This file can’t be opened here')).toBeVisible();
  await expect(ana.getByText(/Now sending/)).toHaveCount(0, { timeout: 30_000 });

  // Ben is told, and finds both without asking anyone.
  await ben.goto('/activity');
  await expect(ben.getByRole('link', { name: /6 photos/ })).toBeVisible();
  await ben.goto(`${url}/photos?tab=everyone`);
  const wall = ben.getByRole('button', { name: /^Photo/ });
  await expect(ben.getByRole('heading', { name: 'Good ones to post' })).toBeVisible();
  await expect(wall).toHaveCount(8); // All six, and two of them again as suggestions.
  expect(await ben.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'scrolls sideways').toBeLessThanOrEqual(0);
  await wall.nth(6).click();
  const viewer = ben.getByRole('dialog', { name: 'Photo', exact: true });
  const big = viewer.getByRole('img', { name: /^Photo/ });
  await expect.poll(() => big.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1600);
  await ben.keyboard.press('ArrowRight');
  await ben.keyboard.press('ArrowRight');
  await expect(viewer.getByRole('button', { name: 'Next photo', includeHidden: true })).toHaveCount(0);
  await ben.evaluate(() => (navigator.canShare = () => false));
  const download = ben.waitForEvent('download');
  await viewer.getByRole('button', { name: 'Save' }).click();
  const saved = readFileSync(await (await download).path());
  expect(saved.length).toBeGreaterThan(10_000);

  // Ana takes one back, and deletes the other.
  await ana.goto(`${url}/photos?tab=added`);
  await ana.getByRole('button', { name: /^Photo/ }).first().click();
  await ana.getByRole('button', { name: 'More about this photo' }).click();
  await ana.getByRole('radio', { name: /Just me/ }).check({ force: true });
  await expect(ana.getByText('Changed')).toBeVisible();
  await ben.reload();
  await expect(wall).toHaveCount(7);
  await ana.goto(`${url}/photos?tab=added`);
  for (let left = 5; left >= 0; left--) {
    await ana.getByRole('button', { name: /^Photo/ }).first().click();
    await ana.getByRole('button', { name: 'More about this photo' }).click();
    await ana.getByRole('button', { name: 'Delete for everyone' }).click();
    await ana.getByRole('button', { name: 'Delete for everyone' }).last().click();
    await expect(ana.getByRole('button', { name: /^Photo/ })).toHaveCount(left);
  }
  await ben.reload();
  await expect(ben.getByText('Nothing for everyone yet')).toBeVisible();
});

test('without a face on file, the person adding a photo decides', async ({ browser }) => {
  test.setTimeout(180_000);
  const { page: ana } = await newPerson(browser, 'Ana Ruiz');
  const { invite, url } = await createCircle(ana, 'Flat 4');
  const { page: ben } = await newPerson(browser, 'Ben Okafor');
  await join(ben, invite);
  await ana.goto('/add');
  await expect(ana.getByText('Your photos can’t sort themselves yet')).toBeVisible();
  await ana.getByLabel('Choose photos').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await scenery(ana, 90) });
  await expect(ana.getByRole('heading', { name: '1 photo shared' })).toBeVisible({ timeout: 120_000 });
  await ana.goto(`${url}/photos?tab=added`);
  await ana.getByRole('button', { name: /^Photo/ }).first().click();
  await ana.getByRole('button', { name: 'More about this photo' }).click();
  await ana.getByRole('button', { name: 'Add someone we missed' }).click();
  await ana.getByRole('button', { name: 'Add Ben Okafor' }).click();
  await expect(ana.getByText('Ben is in it')).toBeVisible();
  await ben.goto('/photos');
  await expect(ben.getByRole('button', { name: /^Photo of Ben/ })).toHaveCount(1);
});

/**
 * With real faces, which aren't in the repo:
 *   photos/one.jpg and photos/one-again.jpg  the same person twice
 *   photos/group.jpg                          other people
 */
const dir = process.env.E2E_FACES && `${process.env.E2E_FACES}/photos`;
test('a photo finds the person in it, even one who joins later', async ({ browser }) => {
  test.skip(!dir || !existsSync(dir), 'Set E2E_FACES to a folder with photos to run this');
  test.setTimeout(300_000);
  const { page: ana } = await newPerson(browser, 'Ana Ruiz');
  await addFace(ana);
  const { invite, url } = await createCircle(ana, 'Wedding');
  const { page: cleo } = await newPerson(browser, 'Cleo Park');
  await join(cleo, invite);

  const face = await ana.evaluate(async (b64) => {
    const fa = await import(/* @vite-ignore */ `${location.origin}/vendor/face-api.js`);
    await Promise.all([fa.nets.ssdMobilenetv1, fa.nets.faceLandmark68Net, fa.nets.faceRecognitionNet].map((n) => n.loadFromUri('/models')));
    const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode();
    return Array.from((await fa.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor()).descriptor as Float32Array);
  }, readFileSync(`${dir}/one.jpg`).toString('base64'));

  const bodies: string[] = [];
  ana.on('request', (r) => r.url().endsWith('/api/photos') && bodies.push(r.postData() ?? ''));
  await ana.goto('/add');
  await ana.getByLabel('Choose photos').setInputFiles([`${dir}/one-again.jpg`, `${dir}/group.jpg`]);
  await expect(ana.getByRole('heading', { name: '2 photos have someone we don’t know' })).toBeVisible({ timeout: 200_000 });
  await shot(ana, 'added', true);
  expect(Math.max(...bodies.map((b) => b.length))).toBeLessThan(100_000);
  await cleo.goto(`${url}/photos`);
  await expect(cleo.getByRole('button', { name: /^Photo/ })).toHaveCount(0);

  // Ben joins after the photos went up, and his is waiting for him.
  const { page: ben } = await newPerson(browser, 'Ben Okafor');
  await addFace(ben, face);
  await ben.goto(invite);
  await shot(ben, 'join-photos');
  await ben.getByRole('button', { name: 'Join circle' }).click();
  await ben.waitForURL(/\/photos$/);
  await expect(ben.getByRole('button', { name: /^Photo of Ben/ })).toHaveCount(1);
  await shot(ben, 'photos', true);

  // It isn't for Cleo. And Ben can take it down for good.
  await cleo.reload();
  await expect(cleo.getByRole('button', { name: /^Photo/ })).toHaveCount(0);
  await ben.getByRole('button', { name: /^Photo of Ben/ }).click();
  await shot(ben, 'photo');
  await ben.getByRole('button', { name: 'More about this photo' }).click();
  await shot(ben, 'photo-more');
  await ben.getByRole('button', { name: 'Take it down' }).click();
  await ben.getByRole('button', { name: 'Take it down' }).last().click();
  await expect(ben.getByText('No photos of you yet')).toBeVisible();
});
