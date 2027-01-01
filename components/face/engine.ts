'use client';

/**
 * Face detection and recognition, entirely inside the browser. Nothing in this
 * file makes a request except to fetch the models from our own origin.
 */

import type * as FaceApi from '@vladmandic/face-api';

export type Box = { x: number; y: number; width: number; height: number };
export type Seen = {
  box: Box;
  /** 0 = straight at the camera; negative and positive = turned to either side; about ±1 is a full profile. */
  yaw: number;
  /** 128 numbers describing the face. Not a photo, and not reversible into one. */
  describe: () => Promise<number[]>;
};
/** `carefully` takes longer and finds smaller faces: for a photo, not for live video. */
export type Engine = { see: (frame: HTMLCanvasElement, carefully?: boolean) => Promise<Seen[]> };

/** A face in a photo somebody already took. */
export type FaceInPhoto = { /** In shares of the picture, 0 to 1. */ box: Box; yaw: number; points: { x: number; y: number }[]; /** The face on its own, upright enough to measure. */ crop: HTMLCanvasElement; numbers: number[] | null };

let loading: Promise<Engine> | null = null;
let reading: Promise<(photo: ImageBitmap, small: HTMLCanvasElement) => Promise<FaceInPhoto[]>> | null = null;

/** For photos rather than live video: a bigger model that also finds people standing far back. */
export function loadReader() {
  reading ??= startReader().catch((error) => {
    reading = null;
    throw error;
  });
  return reading;
}

export function loadEngine(): Promise<Engine> {
  loading ??= start().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

async function library() {
  const url = '/vendor/face-api.js';
  return (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as typeof FaceApi;
}

/** Smaller than this and the numbers stop meaning anything. */
const READABLE = 40;
const covers = (a: Box, b: Box) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return (Math.max(0, w) * Math.max(0, h)) / Math.min(a.width * a.height, b.width * b.height);
};

async function startReader() {
  await loadEngine(); // Shares its models and has warmed up the graphics chip.
  const fa = await library();
  await fa.nets.ssdMobilenetv1.loadFromUri('/models');
  const look = async (canvas: HTMLCanvasElement, minConfidence: number) =>
    (await fa.detectAllFaces(canvas, new fa.SsdMobilenetv1Options({ minConfidence, maxResults: 60 })))
      .map(({ score, box }) => ({ score, x: box.x, y: box.y, width: box.width, height: box.height }));

  return async (photo: ImageBitmap, small: HTMLCanvasElement): Promise<FaceInPhoto[]> => {
    const seen = await look(small, 0.35);
    // Nobody, or only distant people: look again up close, a quarter at a time. Calling a
    // photo empty sends it to the whole circle, so it's worth being sure.
    if (!seen.some((f) => f.width > small.width * 0.06)) {
      const part = document.createElement('canvas');
      part.width = Math.round(small.width * 0.55);
      part.height = Math.round(small.height * 0.55);
      for (const [fx, fy] of [[0, 0], [0.45, 0], [0, 0.45], [0.45, 0.45]] as const) {
        const [x, y] = [fx * small.width, fy * small.height];
        part.getContext('2d', { willReadFrequently: true })!.drawImage(small, -x, -y);
        for (const f of await look(part, 0.45)) seen.push({ ...f, x: f.x + x, y: f.y + y });
      }
    }
    const kept: typeof seen = [];
    for (const f of seen.sort((a, b) => b.score - a.score)) if (f.width > 8 && !kept.some((k) => covers(k, f) > 0.45)) kept.push(f);

    const out: FaceInPhoto[] = [];
    const k = photo.width / small.width;
    for (const f of kept) {
      // Cut from the full-size photo, where a face in the back row still has detail.
      const side = Math.max(f.width, f.height) * k;
      const from = side * 1.8;
      const size = Math.round(Math.min(360, Math.max(120, from)));
      const crop = document.createElement('canvas');
      crop.width = crop.height = size;
      const scale = size / from;
      const left = (f.x + f.width / 2) * k - from / 2;
      const top = (f.y + f.height / 2) * k - from / 2;
      const context = crop.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(photo, left, top, from, from, 0, 0, size, size);
      const box = new fa.Rect(((f.x * k - left) * scale) / size, ((f.y * k - top) * scale) / size, (f.width * k * scale) / size, (f.height * k * scale) / size);
      const detection = new fa.FaceDetection(f.score, box, { width: size, height: size });
      const [face] = await fa.extractFaces(crop, [detection]);
      if (!face) continue;
      const marks = (await fa.nets.faceLandmark68Net.detectLandmarks(face)) as FaceApi.FaceLandmarks68;
      const whole = fa.extendWithFaceLandmarks({ detection }, marks);
      const points = whole.landmarks.positions.map(({ x, y }) => ({ x, y }));
      const yaw = ((points[30]!.x - points[0]!.x) / (points[16]!.x - points[0]!.x || 1) - 0.5) * 2;
      let numbers: number[] | null = null;
      if (f.width * k >= READABLE && Math.abs(yaw) < 0.85) {
        const [aligned] = await fa.extractFaces(crop, [whole.alignedRect]);
        if (aligned) numbers = Array.from((await fa.computeFaceDescriptor(aligned)) as Float32Array);
      }
      out.push({ box: { x: f.x / small.width, y: f.y / small.height, width: f.width / small.width, height: f.height / small.height }, yaw, points, crop, numbers });
    }
    return out;
  };
}

async function start(): Promise<Engine> {
  const fa = await library();
  const tf = fa.tf as unknown as { setBackend: (name: string) => Promise<boolean>; ready: () => Promise<void> };
  if (!(await tf.setBackend('webgl').catch(() => false))) await tf.setBackend('cpu');
  await tf.ready();
  await Promise.all([
    fa.nets.tinyFaceDetector.loadFromUri('/models'),
    fa.nets.faceLandmark68Net.loadFromUri('/models'),
    fa.nets.faceRecognitionNet.loadFromUri('/models'),
  ]);

  const options = new fa.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 });
  const careful = new fa.TinyFaceDetectorOptions({ inputSize: 608, scoreThreshold: 0.4 });
  const engine: Engine = {
    async see(frame, carefully) {
      const found = await fa.detectAllFaces(frame, carefully ? careful : options).withFaceLandmarks();
      return found.map((face) => {
        const points = face.landmarks.positions;
        const left = points[0]!.x;
        const right = points[16]!.x;
        const { x, y, width, height } = face.detection.box;
        return {
          box: { x, y, width, height },
          yaw: ((points[30]!.x - left) / (right - left || 1) - 0.5) * 2,
          describe: async () => {
            const [crop] = await fa.extractFaces(frame, [face.alignedRect]);
            if (!crop) throw new Error('Face left the frame');
            return Array.from((await fa.computeFaceDescriptor(crop)) as Float32Array);
          },
        };
      });
    },
  };

  // The first run compiles shaders and is slow, so do it before anyone is waiting.
  const blank = document.createElement('canvas');
  blank.width = blank.height = 160;
  blank.getContext('2d')!.fillRect(0, 0, 160, 160);
  await engine.see(blank);
  await fa.computeFaceDescriptor(blank);
  return engine;
}

/** Copies the current video frame, shrunk so the work stays quick on older phones. */
export function grab(video: HTMLVideoElement, into: HTMLCanvasElement, max = 640): HTMLCanvasElement {
  const scale = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.round(video.videoWidth * scale);
  const height = Math.round(video.videoHeight * scale);
  if (into.width !== width) into.width = width;
  if (into.height !== height) into.height = height;
  into.getContext('2d', { willReadFrequently: true })!.drawImage(video, 0, 0, width, height);
  return into;
}

/** Mean brightness, 0–255, sampled coarsely. */
export function brightness(frame: HTMLCanvasElement): number {
  const { data } = frame.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, frame.width, frame.height);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4 * 97) {
    sum += 0.3 * data[i]! + 0.59 * data[i + 1]! + 0.11 * data[i + 2]!;
    count++;
  }
  return sum / count;
}
