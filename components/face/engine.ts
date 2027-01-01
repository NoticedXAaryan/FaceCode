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

let loading: Promise<Engine> | null = null;

export function loadEngine(): Promise<Engine> {
  loading ??= start().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

async function start(): Promise<Engine> {
  const url = '/vendor/face-api.js';
  const fa = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as typeof FaceApi;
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
