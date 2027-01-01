'use client';

import Link from 'next/link';
import { useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { api, useAction } from './client';
import { Button, buttonClass, Field, Notice } from './ui';

function Password({ name = 'password', label = 'Password', autoComplete, error, hint }: { name?: string; label?: string; autoComplete: string; error?: string | null; hint?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Field name={name} label={label} type={shown ? 'text' : 'password'} autoComplete={autoComplete} required error={error} hint={hint} className="pr-20" />
      <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute right-2 top-[1.625rem] h-13 px-3 text-sm font-bold text-muted hover:text-ink">{shown ? 'Hide' : 'Show'}</button>
    </div>
  );
}

export function AuthForm({ mode, next, google, problem, name = '' }: { mode: 'login' | 'signup'; next: string; google: boolean; problem?: string; name?: string }) {
  const { run, busy, error, errorFor, router } = useAction({ inline: true });
  const [email, setEmail] = useState('');
  const signup = mode === 'signup';
  const query = next === '/circles' ? '' : `?next=${encodeURIComponent(next)}`;
  const general = error && !error.field ? error.message : problem;

  return (
    <div className="grid gap-5">
      <h1 className="text-4xl font-extrabold tracking-tight">{signup ? 'Make your name tag' : 'Welcome back'}</h1>
      {general && <div role="alert"><Notice tone="tomato">{general}</Notice></div>}
      {google && (
        <>
          <a href={`/api/auth/google${query}`} className={buttonClass({ variant: 'outline' })}><FcGoogle className="size-5" aria-hidden="true" /> Continue with Google</a>
          <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</p>
        </>
      )}
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = Object.fromEntries(new FormData(e.currentTarget));
          if (await run(() => api('POST', `/api/auth/${mode}`, form))) {
            router.replace(signup ? `/welcome${query}` : next);
            router.refresh();
          }
        }}
      >
        {signup && <Field name="name" label="Your name" autoComplete="name" required maxLength={50} defaultValue={name} error={errorFor('name')} />}
        <Field name="email" label="Email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={errorFor('email')} />
        <Password autoComplete={signup ? 'new-password' : 'current-password'} error={errorFor('password')} hint={signup ? 'At least 10 characters.' : undefined} />
        <Button type="submit" busy={busy}>{signup ? 'Create account' : 'Sign in'}</Button>
      </form>
      <div className="grid gap-2 text-center text-muted">
        {!signup && <Link href="/forgot" className="font-semibold underline underline-offset-4">Forgot your password?</Link>}
        <p>{signup ? 'Already have an account?' : 'New here?'} <Link href={`${signup ? '/login' : '/signup'}${query}`} className="font-bold text-ink underline underline-offset-4">{signup ? 'Sign in' : 'Create an account'}</Link></p>
        {signup && <p className="text-pretty text-sm">By continuing you agree to the <Link className="underline" href="/terms">terms</Link> and <Link className="underline" href="/privacy">privacy policy</Link>.</p>}
      </div>
    </div>
  );
}

export function ForgotForm({ enabled }: { enabled: boolean }) {
  const { run, busy, error } = useAction({ inline: true });
  const [sent, setSent] = useState(false);
  if (sent) return <div className="grid gap-3"><h1 className="text-4xl font-extrabold tracking-tight">Check your email</h1><p className="text-pretty text-muted">If there’s an account with that address, a reset link is on its way. It works for one hour.</p><Link href="/login" className={buttonClass({ variant: 'soft' }, 'mt-2')}>Back to sign in</Link></div>;
  return (
    <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); const email = new FormData(e.currentTarget).get('email'); if (await run(() => api('POST', '/api/auth/forgot', { email }))) setSent(true); }}>
      <h1 className="text-4xl font-extrabold tracking-tight">Reset your password</h1>
      {enabled ? (
        <>
          <Field name="email" label="Email" type="email" autoComplete="email" required error={error?.message} hint="We’ll send you a link to choose a new password." />
          <Button type="submit" busy={busy}>Send the link</Button>
        </>
      ) : (
        <Notice>Email isn’t set up on this server yet, so passwords can’t be reset by email. Contact whoever runs it.</Notice>
      )}
      <Link href="/login" className="text-center font-semibold text-muted underline underline-offset-4">Back to sign in</Link>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { run, busy, error, errorFor, router } = useAction({ inline: true });
  return (
    <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); const password = new FormData(e.currentTarget).get('password'); if (await run(() => api('POST', '/api/auth/reset', { token, password }))) { router.replace('/circles'); router.refresh(); } }}>
      <h1 className="text-4xl font-extrabold tracking-tight">Choose a new password</h1>
      {error && !error.field && <div role="alert"><Notice tone="tomato">{error.message} <Link href="/forgot" className="underline">Get a new link</Link></Notice></div>}
      <Password label="New password" autoComplete="new-password" hint="At least 10 characters. This signs out your other devices." error={errorFor('password')} />
      <Button type="submit" busy={busy}>Save and sign in</Button>
    </form>
  );
}

export function VerifyForm({ token }: { token: string }) {
  const { run, busy, error } = useAction({ inline: true });
  const [done, setDone] = useState(false);
  return (
    <div className="grid gap-5">
      <h1 className="text-4xl font-extrabold tracking-tight">{done ? 'Email confirmed' : 'Confirm your email'}</h1>
      {error && <div role="alert"><Notice tone="tomato">{error.message} You can send a new one from Settings.</Notice></div>}
      {done || error ? <Link href="/circles" className={buttonClass()}>Continue to FaceCode</Link> : <Button busy={busy} onClick={async () => { if (await run(() => api('PUT', '/api/auth/verify', { token }))) setDone(true); }}>Confirm this is my email</Button>}
    </div>
  );
}
