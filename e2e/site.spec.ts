import { writeFileSync } from 'node:fs';
import { chromium, expect, test, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { createCircle, newPerson, shot, signUp } from './helpers';

const skipFace = { name: 'Not now' };

/** Reads the QR code on screen the way a camera would: from its pixels. */
async function readQr(page: Page, name: RegExp) {
  const png = (await page.getByRole('img', { name }).screenshot()).toString('base64');
  const image = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    return { width: bitmap.width, height: bitmap.height, data: Array.from(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data) };
  }, png);
  return jsQR(Uint8ClampedArray.from(image.data), image.width, image.height)?.data;
}

test('the website: demos work and lead to sign-up', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => void (m.type() === 'error' && problems.push(m.text())));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You had to be there.');

  // A selfie tags everyone in the circle, and each one is another day.
  const shutter = page.getByRole('button', { name: 'Take the selfie' });
  await expect(shutter.getByText('Ben', { exact: true })).toBeVisible();
  await shutter.click();
  await expect(shutter.getByText('Day 15 together')).toBeVisible();

  // Any one rule being false is enough for no match. Labels are clicked, not the
  // hidden inputs, so each click waits for the page to stop scrolling.
  await page.waitForLoadState('networkidle');
  const noMatch = page.getByText('No match', { exact: true });
  for (const rule of ['You’ve both joined the same circle', 'Noor has added a face scan', 'Noor has recognition switched on there', 'You’re recognisable there too']) {
    await page.getByText(rule).click();
    await expect(page.getByRole('switch', { name: rule })).not.toBeChecked();
    await expect(noMatch).toBeVisible();
    await page.getByText(rule).click();
    await expect(noMatch).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Maya', exact: true }).click();
  await expect(page.getByText('This is Inés.')).toBeVisible();
  await page.getByRole('radio', { name: 'Inés' }).click();
  await expect(page.getByText(/^\d+ days with Inés$/)).toBeVisible();
  await page.getByText('How accurate is it?').click();
  await expect(page.getByText('Good, not perfect.')).toBeVisible();
  await page.getByLabel('Hello, I’m').fill('Priya');
  await page.getByRole('button', { name: 'Make it mine' }).click();
  await expect(page.getByLabel('Your name')).toHaveValue('Priya');

  for (const path of ['/privacy', '/terms', '/manifest.webmanifest', '/icon.svg', '/apple-icon.png', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', '/opengraph-image.png', '/robots.txt']) {
    expect((await page.request.get(path)).status(), path).toBe(200);
  }
  for (const path of ['/', '/privacy', '/terms']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
  expect(problems).toEqual([]);
});

test('QR codes can be read, and scanning one opens the invite', async ({ browser, page, baseURL }, info) => {
  const username = await signUp(page, 'Quinn Reed');
  await page.getByRole('button', skipFace).click();
  await page.waitForURL(/circles/);
  await page.goto('/me');
  expect(await readQr(page, /code/i)).toBe(`${baseURL}/u/${username}`);

  const { invite, url } = await createCircle(page, 'Book club');
  await page.goto(`${url}?invite=1`);
  expect(await readQr(page, /code/i)).toBe(`${baseURL}${invite}`);

  // Hold that code up to somebody else's camera.
  const sign = await browser.newPage({ viewport: { width: 640, height: 480 } });
  await sign.setContent(`<body style="margin:0;display:grid;place-items:center;height:100vh;background:#999"><div style="width:300px">${await page.getByRole('img', { name: /code/i }).evaluate((e) => e.outerHTML)}</div>`);
  const clip = info.outputPath('sign.mjpeg');
  const frame = await sign.screenshot({ type: 'jpeg', quality: 85 });
  writeFileSync(clip, Buffer.concat(Array.from({ length: 10 }, () => frame)));
  const withCamera = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${clip}`] });
  const guest = await (await withCamera.newContext({ ...info.project.use, baseURL, permissions: ['camera'] })).newPage();
  await signUp(guest, 'Gus Guest');
  await guest.getByRole('button', skipFace).click();
  await guest.waitForURL(/circles/);
  await guest.goto('/scan?mode=names');
  await guest.waitForURL(new RegExp(invite));
  await expect(guest.getByText('Quinn Reed invited you to')).toBeVisible();
  await withCamera.close();
});

test('the name quiz brings back the ones you miss', async ({ browser, page }) => {
  await signUp(page, 'Tess Teacher');
  await page.getByRole('button', skipFace).click();
  await page.waitForURL(/circles/);
  const { invite, url } = await createCircle(page, 'Year two');
  const code = invite.split('/').pop();
  const names: Record<string, string> = {};
  await Promise.all(['Ana Lima', 'Bo Chen', 'Cy Young'].map(async (name, i) => {
    const { page: p, context } = await newPerson(browser, name);
    const id = await p.evaluate(async ({ code, i }) => {
      const canvas = new OffscreenCanvas(64, 64);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = ['red', 'green', 'blue'][i]!;
      ctx.fillRect(0, 0, 64, 64);
      const { avatar_id } = await (await fetch('/api/me/avatar', { method: 'PUT', body: await canvas.convertToBlob({ type: 'image/jpeg' }) })).json();
      await fetch('/api/circles/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, recognisable: true }) });
      return avatar_id as string;
    }, { code, i });
    names[id] = name;
    await context.close();
  }));
  await page.goto(url);
  await page.getByRole('link', { name: /names/i }).click();

  const face = page.getByRole('img', { name: 'Someone in this circle' });
  const answer = async () => names[(await face.getAttribute('src'))!.split('/').pop()!]!;
  const missed = await answer();
  await page.getByRole('button', { name: Object.values(names).find((n) => n !== missed)! }).click();
  await expect(page.getByText(`This is ${missed}.`)).toBeVisible();
  await shot(page, 'quiz-wrong');
  await page.getByRole('button', { name: 'Got it, next' }).click();
  for (let i = 0; i < 3; i++) {
    const name = await answer();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i));
    await page.getByRole('button', { name }).click();
    if (i < 2) await expect(page.getByText('That’s right.')).toHaveCount(0);
  }
  await expect(page.getByText('2 of 3 right first time.')).toBeVisible();
});
