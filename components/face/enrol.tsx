'use client';

import { Check, ScanFace } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, useAction } from '../client';
import { Button, Spinner } from '../ui';
import { brightness, grab, loadEngine } from './engine';
import { CAMERA_HELP, useCamera } from './use-camera';

type Stage = 'consent' | 'capture' | 'saving' | 'done';
/** Front first, then either side, then the other one. */
type Pose = 'front' | 'side' | 'other';
const ASK: Record<Pose, string> = { front: 'Look straight at the camera', side: 'Slowly turn your head to one side', other: 'Now turn to the other side' };
const FRONT_FRAMES = 3;
const STRAIGHT = 0.22;
const TURNED = 0.3;

const average = (rows: number[][]) => rows[0]!.map((_, i) => rows.reduce((sum, r) => sum + r[i]!, 0) / rows.length);

/** A square photo around the face, for people who don't have one on their card yet. */
function portrait(video: HTMLVideoElement, frame: HTMLCanvasElement, box: { x: number; y: number; width: number; height: number }) {
  const k = video.videoWidth / frame.width;
  const size = Math.min(Math.max(box.width, box.height) * 2 * k, video.videoWidth, video.videoHeight);
  const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
  const x = clamp((box.x + box.width / 2) * k - size / 2, video.videoWidth - size);
  const y = clamp((box.y + box.height * 0.45) * k - size / 2, video.videoHeight - size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  canvas.getContext('2d')!.drawImage(video, x, y, size, size, 0, 0, 512, 512);
  return canvas;
}

export function Enrol({ hasPhoto, onDone, onSkip }: { hasPhoto: boolean; onDone: () => void; onSkip?: () => void }) {
  const [stage, setStage] = useState<Stage>('consent');
  const [pose, setPose] = useState<Pose>('front');
  const [hint, setHint] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [found, setFound] = useState(0);
  const [engine, setEngine] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const { video, ready, problem, retry } = useCamera(stage === 'capture', 'user');
  const { run, busy, error } = useAction({ inline: true });

  useEffect(() => {
    if (stage !== 'capture' || !ready || !video.current) return;
    const element = video.current;
    const canvas = document.createElement('canvas');
    const front: number[][] = [];
    const templates: number[][] = [];
    let step: Pose = 'front';
    let firstSide = 0;
    let picture: HTMLCanvasElement | null = null;
    let stop = false;

    (async () => {
      try {
        const eyes = await loadEngine();
        if (stop) return;
        setEngine('ready');
        while (!stop) {
          await new Promise((r) => setTimeout(r, 60));
          if (element.readyState < 2) continue;
          const frame = grab(element, canvas);
          const faces = await eyes.see(frame);
          if (stop) return;
          const face = faces[0];
          if (!face) {
            setHint(brightness(frame) < 45 ? 'It’s too dark. Find some light.' : 'Get your face in the frame');
            continue;
          }
          if (faces.length > 1) {
            setHint('Only you should be in view');
            continue;
          }
          if (face.box.width < frame.width * 0.14) {
            setHint('Come a little closer');
            continue;
          }
          setHint(null);

          const turned = Math.abs(face.yaw) > TURNED;
          if (step === 'front' && Math.abs(face.yaw) < STRAIGHT) {
            front.push(await face.describe());
            picture ??= portrait(element, frame, face.box);
            setProgress(front.length / FRONT_FRAMES / 3);
            if (front.length === FRONT_FRAMES) {
              templates.push(average(front));
              step = 'side';
              setPose(step);
            }
          } else if (step === 'side' && turned) {
            templates.push(await face.describe());
            firstSide = Math.sign(face.yaw);
            step = 'other';
            setPose(step);
            setProgress(2 / 3);
          } else if (step === 'other' && turned && Math.sign(face.yaw) !== firstSide) {
            templates.push(await face.describe());
            setProgress(1);
            break;
          }
        }
        if (stop) return;
        if (picture && !hasPhoto) setPhoto(picture.toDataURL('image/jpeg', 0.86));
        setStage('saving');
        const saved = await run(async () => setFound((await api<{ found: number }>('PUT', '/api/me/face', { templates, consent: true })).found));
        setStage(saved ? 'done' : 'consent');
      } catch (e) {
        console.error(e);
        if (!stop) setEngine('failed');
      }
    })();
    return () => {
      stop = true;
    };
  }, [stage, ready, video, run, hasPhoto, attempt]);

  if (stage === 'consent') {
    return (
      <div className="grid gap-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Get every photo you’re in</h1>
          <p className="mt-2 text-pretty text-muted">A 10-second scan, and photos your friends add find you by themselves. Yours find them, too.</p>
        </div>
        <ul className="grid gap-3 rounded-3xl bg-card p-5">
          {[
            'The scan happens on this phone. No photo or video from it is sent to us.',
            'We store an encrypted set of numbers that describes your face, used only to find you in photos and selfies from circles you join.',
            'It can’t be used to look you up. Nobody outside your circles can match you, and you’re told when you’re found.',
            'You can delete it at any time in Settings. It’s erased straight away.',
          ].map((line) => (
            <li key={line} className="flex gap-3"><Check className="mt-0.5 size-5 shrink-0 text-leaf" strokeWidth={3.5} aria-hidden="true" /><span>{line}</span></li>
          ))}
        </ul>
        {error && <p role="alert" className="font-medium text-danger">{error.message}</p>}
        <div className="grid gap-2">
          <Button onClick={() => { setPose('front'); setProgress(0); setStage('capture'); void loadEngine().catch(() => {}); }}><ScanFace className="size-5" /> I agree, scan my face</Button>
          {onSkip && <Button variant="ghost" onClick={onSkip}>Not now</Button>}
        </div>
      </div>
    );
  }

  if (stage === 'done') {
    return (
      <div className="grid justify-items-center gap-5 text-center">
        {photo ? <img src={photo} alt="Your photo from the scan" className="animate-slap size-44 rounded-full object-cover" /> : <span className="tone-leaf toned animate-slap grid size-28 place-items-center rounded-full"><Check className="size-14" strokeWidth={3} aria-hidden="true" /></span>}
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">{found ? `You’re in ${found === 1 ? 'a photo' : `${found} photos`} already` : 'You’re all set'}</h1>
          <p className="mt-2 text-pretty text-muted">{photo ? 'Want this photo on your card too? People in your circles will see it.' : 'Photos from your circles can find you now.'}</p>
        </div>
        <div className="grid w-full gap-2">
          {photo && (
            <Button busy={busy} onClick={async () => { if (await run(async () => api('PUT', '/api/me/avatar', await (await fetch(photo)).blob()))) onDone(); }}>Use this photo</Button>
          )}
          <Button variant={photo ? 'soft' : 'primary'} onClick={onDone}>{photo ? 'Continue without it' : 'Continue'}</Button>
          {error && <p role="alert" className="font-medium text-danger">{error.message}</p>}
        </div>
      </div>
    );
  }

  const waiting = !ready || engine !== 'ready' || stage === 'saving';
  const trouble = problem
    ? { ...CAMERA_HELP[problem], again: retry }
    : engine === 'failed'
      ? { title: 'Face scanning didn’t load', text: 'Check your connection and try again.', again: () => { setEngine('loading'); setPose('front'); setProgress(0); setAttempt((n) => n + 1); } }
      : null;
  return (
    <div className="grid gap-5 text-center">
      <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-[2.5rem] bg-coal">
        <video ref={video} playsInline muted className="size-full -scale-x-100 object-cover" />
        <svg viewBox="0 0 80 100" className="absolute inset-0 size-full" aria-hidden="true">
          <path fillRule="evenodd" d="M0 0h80v100H0z M40 17c17 0 25 13 25 31S54 83 40 83 15 66 15 48 23 17 40 17z" fill="#15171c" opacity=".6" />
          <path pathLength="1" d="M40 17c17 0 25 13 25 31S54 83 40 83 15 66 15 48 23 17 40 17z" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" />
          <path pathLength="1" d="M40 17c17 0 25 13 25 31S54 83 40 83 15 66 15 48 23 17 40 17z" fill="none" stroke="#ffd21f" strokeWidth="2.6" strokeLinecap="round" strokeDasharray={`${progress} 1`} className="transition-[stroke-dasharray] duration-500" opacity={progress ? 1 : 0} />
        </svg>
        {waiting && !trouble && <div className="absolute inset-0 grid place-items-center text-white"><Spinner className="size-9" /></div>}
      </div>
      {trouble ? (
        <div role="alert">
          <h1 className="text-2xl font-extrabold">{trouble.title}</h1>
          <p className="mt-1 text-muted">{trouble.text}</p>
          <div className="mt-4 grid gap-2"><Button onClick={trouble.again}>Try again</Button>{onSkip && <Button variant="ghost" onClick={onSkip}>Skip for now</Button>}</div>
        </div>
      ) : (
        <div aria-live="polite" className="min-h-20">
          <h1 className="text-2xl font-extrabold">{stage === 'saving' ? 'Saving…' : waiting ? 'Getting ready…' : ASK[pose]}</h1>
          <p className="mt-1 text-muted">{waiting ? 'The first time takes a few seconds.' : (hint ?? ' ')}</p>
          {onSkip && stage === 'capture' && <Button variant="ghost" className="mt-3" onClick={onSkip}>Skip for now</Button>}
        </div>
      )}
    </div>
  );
}
