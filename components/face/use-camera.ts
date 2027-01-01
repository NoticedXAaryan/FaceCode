'use client';

import { useEffect, useRef, useState } from 'react';

export type CameraProblem = 'denied' | 'missing' | 'busy' | 'unsupported';

/** Opens the camera while `on`, and always lets go of it afterwards and while the tab is hidden. */
export function useCamera(on: boolean, facing: 'user' | 'environment') {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<{ ready: boolean; problem: CameraProblem | null }>({ ready: false, problem: null });
  const [visible, setVisible] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  useEffect(() => {
    if (!on || !visible) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    const element = video.current;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState({ ready: false, problem: 'unsupported' });
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (stopped || !element) return stream.getTracks().forEach((t) => t.stop());
        element.srcObject = stream;
        await element.play();
        if (!stopped) setState({ ready: true, problem: null });
      } catch (error) {
        if (stopped) return;
        const name = (error as DOMException).name;
        const problem: CameraProblem =
          name === 'NotAllowedError' || name === 'SecurityError' ? 'denied'
          : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing'
          : 'busy';
        setState({ ready: false, problem });
      }
    })();

    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
      if (element) element.srcObject = null;
      setState({ ready: false, problem: null });
    };
  }, [on, visible, facing, attempt]);

  return { video, ...state, retry: () => setAttempt((n) => n + 1) };
}

export const CAMERA_HELP: Record<CameraProblem, { title: string; text: string }> = {
  denied: { title: 'The camera is blocked', text: 'Allow camera access for this site in your browser’s settings, then try again.' },
  missing: { title: 'No camera found', text: 'Open FaceCode on your phone, or plug in a camera and try again.' },
  busy: { title: 'The camera didn’t start', text: 'Another app may be using it. Close that app and try again.' },
  unsupported: { title: 'This browser can’t use the camera', text: 'Open this page in Safari or Chrome. In-app browsers often block cameras.' },
};
