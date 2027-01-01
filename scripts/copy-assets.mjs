// Puts the face models and the library that runs them where the browser can
// fetch them. They are served from our own origin: no third-party requests.
import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'node_modules/@vladmandic/face-api');
const models = ['tiny_face_detector_model', 'ssd_mobilenetv1_model', 'face_landmark_68_model', 'face_recognition_model'];

await mkdir(join(root, 'public/models'), { recursive: true });
await mkdir(join(root, 'public/vendor'), { recursive: true });
for (const m of models) {
  await cp(join(pkg, `model/${m}.bin`), join(root, `public/models/${m}.bin`));
  await cp(join(pkg, `model/${m}-weights_manifest.json`), join(root, `public/models/${m}-weights_manifest.json`));
}
await cp(join(pkg, 'dist/face-api.esm.js'), join(root, 'public/vendor/face-api.js'));
await cp(join(pkg, 'LICENSE'), join(root, 'public/vendor/face-api.LICENSE.txt'));
