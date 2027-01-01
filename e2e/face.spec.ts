import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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
  test.skip(!existsSync(`${dir}/enrol.mjpeg`), 'The camera clips are missing');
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

test('the selfie camera names nobody until the picture is taken', async ({ baseURL, contextOptions, viewport }, info) => {
  test.skip(!existsSync(`${dir}/photos/group.jpg`), 'photos/group.jpg is missing');
  test.setTimeout(240_000);
  // Turn a still into a camera, and read one person's face out of it.
  const plain = await chromium.launch();
  const maker = await plain.newPage();
  await maker.goto(baseURL!);
  const { frame, face } = await maker.evaluate(async (b64) => {
    const fa = await import(/* @vite-ignore */ `${location.origin}/vendor/face-api.js`);
    await Promise.all([fa.nets.ssdMobilenetv1, fa.nets.faceLandmark68Net, fa.nets.faceRecognitionNet].map((n) => n.loadFromUri('/models')));
    const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode();
    const all = await fa.detectAllFaces(img).withFaceLandmarks().withFaceDescriptors();
    all.sort((a: { detection: { box: { width: number } } }, b: typeof a) => b.detection.box.width - a.detection.box.width);
    const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720;
    const k = Math.max(1280 / img.width, 720 / img.height);
    canvas.getContext('2d')!.drawImage(img, (1280 - img.width * k) / 2, (720 - img.height * k) / 2, img.width * k, img.height * k);
    return { frame: canvas.toDataURL('image/jpeg', 0.9).split(',')[1]!, face: Array.from(all[0].descriptor as Float32Array) };
  }, readFileSync(`${dir}/photos/group.jpg`).toString('base64'));
  await plain.close();
  const clip = info.outputPath('group.mjpeg');
  writeFileSync(clip, Buffer.concat(Array.from({ length: 10 }, () => Buffer.from(frame, 'base64'))));
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${clip}`] });
  const start = async (name: string, template: number[]) => {
    const page = await (await browser.newContext({ ...contextOptions, baseURL, viewport, permissions: ['camera'] })).newPage();
    await signUp(page, name);
    expect((await page.request.put('/api/me/face', { data: { templates: [template, template], consent: true }, headers: { origin: baseURL! } })).ok()).toBe(true);
    return page;
  };
  const ben = await start('Ben Okafor', face);
  const { invite } = await createCircle(ben, 'Climbing club');
  const ana = await start('Ana Ruiz', Array.from({ length: 128 }, (_, i) => (i % 2 ? 0.5 : -0.5)));
  await ana.goto(invite);
  await ana.getByRole('button', { name: 'Join circle' }).click();
  await ana.waitForURL(/\/circles\//);

  const posted: string[] = [];
  ana.on('request', (r) => r.method() !== 'GET' && posted.push(r.postData() ?? ''));
  await ana.goto('/scan');
  await expect(ana.getByText(/\d people in the picture/)).toBeVisible({ timeout: 60_000 });
  await ana.waitForTimeout(3000);
  await shot(ana, 'selfie-live');
  expect(posted).toEqual([]);
  await expect(ana.getByText('Ben')).toHaveCount(0);
  await ana.getByRole('button', { name: 'Take the selfie' }).click();
  await expect(ana.getByRole('heading', { name: 'Who was there?' })).toBeVisible({ timeout: 60_000 });
  await shot(ana, 'selfie-who');
  await expect(ana.getByRole('checkbox', { name: 'Ben Okafor' })).toBeChecked();
  expect(posted.join()).not.toMatch(/data:image|base64|JFIF/);
  await browser.close();
});
