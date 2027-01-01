import { chromium, expect, test, type Browser } from '@playwright/test';
import { createCircle, shot, signUp } from './helpers';

/**
 * The real thing: a camera feed goes in, a name comes out. Needs three MJPEG
 * clips, which aren't in the repo because they show real people:
 *   enrol.mjpeg  one person: facing front, turned one way, turned the other
 *   scan.mjpeg   the same person at another moment
 *   group.mjpeg  that person beside someone who never enrolled
 */
const dir = process.env.E2E_FACES;
test.skip(!dir, 'Set E2E_FACES to a folder with the camera clips to run this');

const camera = (clip: string): Promise<Browser> =>
  chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${dir}/${clip}.mjpeg`] });

test('scan your face once, then be recognised only where you agreed to it', async ({ baseURL, contextOptions, viewport }) => {
  test.setTimeout(240_000);
  const [enrolCam, scanCam, groupCam] = await Promise.all(['enrol', 'scan', 'group'].map(camera));
  const phone = { ...contextOptions, baseURL, viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

  // Ben enrols through the camera. Watch what leaves the phone.
  const ben = await (await enrolCam!.newContext(phone)).newPage();
  const sent: string[] = [];
  ben.on('request', (r) => r.method() !== 'GET' && sent.push(`${r.url()} ${r.postData() ?? ''}`));
  const benName = await signUp(ben, 'Ben Okafor');
  await shot(ben, 'face-consent', true);
  sent.length = 0;
  await ben.getByRole('button', { name: /scan my face/ }).click();
  await expect(ben.getByText('Slowly turn your head')).toBeVisible({ timeout: 60_000 });
  await shot(ben, 'face-turn');
  await expect(ben.getByRole('heading', { name: 'You’re all set' })).toBeVisible({ timeout: 60_000 });
  await shot(ben, 'face-done');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('/api/me/face');
  expect(sent[0]).not.toMatch(/data:image|base64|JFIF/);
  expect(JSON.parse(sent[0]!.slice(sent[0]!.indexOf('{'))).templates.map((t: number[]) => t.length)).toEqual([128, 128, 128]);
  await ben.getByRole('button', { name: 'Use this photo' }).click();
  await expect(ben).toHaveURL(/\/circles$/);
  const { invite, url } = await createCircle(ben, 'Climbing club');

  // Ana has a face on file too; whose doesn't matter here, only that she has one.
  const start = async (browser: Browser, name: string) => {
    const page = await (await browser.newContext(phone)).newPage();
    await signUp(page, name);
    const template = Array.from({ length: 128 }, (_, i) => (i % 2 ? 0.5 : -0.5));
    const res = await page.request.put('/api/me/face', { data: { templates: [template, template], consent: true }, headers: { origin: baseURL! } });
    expect(res.ok()).toBe(true);
    return page;
  };

  // A stranger with an account but no shared circle learns nothing.
  const stranger = await start(scanCam!, 'Sid Stranger');
  await createCircle(stranger, 'Somewhere else');
  await stranger.goto('/scan');
  await expect(stranger.getByText('Nobody else here yet')).toBeVisible();

  const ana = await start(groupCam!, 'Ana Ruiz');
  await ana.goto(invite);
  await ana.getByRole('button', { name: 'Join circle' }).click();
  await ana.waitForURL(/\/circles\//);
  // One selfie, and the day counts for both of them. The picture stays with Ana.
  const posted: string[] = [];
  ana.on('request', (r) => r.method() !== 'GET' && posted.push(r.postData() ?? ''));
  await ana.goto('/scan');
  await expect(ana.getByText('2 people in the picture')).toBeVisible({ timeout: 60_000 });
  // The live view names nobody and sends nothing.
  await ana.waitForTimeout(2500);
  expect(posted).toEqual([]);
  await expect(ana.getByText('Ben')).toHaveCount(0);
  await shot(ana, 'selfie');
  await ana.getByRole('button', { name: 'Take the selfie' }).click();
  await expect(ana.getByRole('heading', { name: 'Who was there?' })).toBeVisible({ timeout: 60_000 });
  await expect(ana.getByRole('checkbox', { name: 'Ben Okafor' })).toBeChecked();
  await ana.getByLabel('What are you up to?').fill('First climb of the year');
  await expect(ana.getByRole('img', { name: 'Your selfie with Ben' })).toBeVisible();
  await shot(ana, 'selfie-review');
  await ana.getByRole('button', { name: 'Count it' }).click();
  await expect(ana.getByText('Your first day with Ben')).toBeVisible();
  await shot(ana, 'selfie-done');
  expect(posted.length).toBeGreaterThan(0);
  expect(posted.join()).not.toMatch(/data:image|base64|JFIF/);
  await ana.goto('/moments');
  await ana.getByRole('button', { name: /First climb of the year/ }).click();
  await expect(ana.getByRole('dialog').getByRole('img', { name: 'Selfie with Ben' })).toBeVisible();
  await ben.goto('/moments');
  await ben.getByRole('button', { name: /First climb of the year/ }).click();
  await expect(ben.getByRole('dialog').getByText('Ana Ruiz')).toBeVisible();
  await expect(ben.getByRole('dialog').getByRole('img', { name: /Selfie/ })).toHaveCount(0);

  // Ben is told.
  await ben.goto('/activity');
  await expect(ben.getByText(/Ana Ruiz took a selfie with you in it in Climbing club/)).toBeVisible();
  await shot(ben, 'activity');

  // Ben switches recognition off, and the next selfie doesn't know him.
  await ben.goto(url);
  await ben.getByRole('switch').uncheck({ force: true });
  await expect(ben.getByText('Nobody’s photos or selfies here find you')).toBeVisible();
  await ana.goto('/scan');
  await ana.getByRole('button', { name: 'Take the selfie' }).click();
  await expect(ana.getByRole('heading', { name: 'Who was there?' })).toBeVisible({ timeout: 60_000 });
  await expect(ana.getByRole('checkbox', { name: 'Ben Okafor' })).not.toBeChecked();
  expect(benName).toMatch(/^ben_/);
  await Promise.all([enrolCam!.close(), scanCam!.close(), groupCam!.close()]);
});
