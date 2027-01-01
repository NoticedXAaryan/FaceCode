import type { ComponentProps, ReactNode } from 'react';
import Link from 'next/link';
import type { Color } from '@/lib/constants';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

const variants = {
  primary: 'bg-action text-on-action hover:opacity-90',
  soft: 'bg-sunk text-ink hover:bg-line',
  outline: 'border-2 border-line text-ink hover:border-ink',
  danger: 'bg-danger text-card hover:opacity-90',
  ghost: 'text-muted hover:text-ink hover:bg-sunk',
};
const sizes = { md: 'h-12 px-5 text-base', sm: 'h-10 px-4 text-sm', icon: 'size-11 p-0' };
export type ButtonStyle = { variant?: keyof typeof variants; size?: keyof typeof sizes };

export const buttonClass = ({ variant = 'primary', size = 'md' }: ButtonStyle = {}, extra?: string) =>
  cx(
    'inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-full font-display font-bold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
    variants[variant],
    sizes[size],
    extra,
  );

export function Spinner({ className = 'size-5' }: { className?: string }) {
  return <span role="status" aria-label="Loading" className={cx('inline-block animate-[spin_0.7s_linear_infinite] rounded-full border-[3px] border-current border-r-transparent', className)} />;
}

export function Button({ variant, size, className, busy, children, disabled, type = 'button', ...rest }: ComponentProps<'button'> & ButtonStyle & { busy?: boolean }) {
  return (
    <button type={type} className={buttonClass({ variant, size }, cx('relative', className))} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      <span className={cx('contents', busy && 'invisible *:invisible')}>{busy ? <span>{children}</span> : children}</span>
      {busy && <Spinner className="absolute size-5" />}
    </button>
  );
}

export function ButtonLink({ variant, size, className, ...rest }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={buttonClass({ variant, size }, className)} {...rest} />;
}

export const inputClass =
  'w-full rounded-2xl border-2 border-line bg-card px-4 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none aria-invalid:border-danger';

type FieldProps = { label: string; hint?: ReactNode; error?: string | null; hideLabel?: boolean };
/** Label, input, then either the problem or a hint, wired together for screen readers. */
function FieldFrame({ id, label, hint, error, hideLabel, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-semibold'}>{label}</label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cx('text-sm', error ? 'font-medium text-danger' : 'text-muted')}>{error || hint}</p>
      )}
    </div>
  );
}

export function Field({ label, hint, error, hideLabel, className, id, name, prefix, ...rest }: ComponentProps<'input'> & FieldProps & { prefix?: string }) {
  const key = id ?? `f-${name}`;
  return (
    <FieldFrame id={key} {...{ label, hint, error, hideLabel }}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-muted">{prefix}</span>}
        <input id={key} name={name} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${key}-note` : undefined} className={cx(inputClass, 'h-13', prefix && 'pl-8', className)} {...rest} />
      </div>
    </FieldFrame>
  );
}

export function TextArea({ label, hint, error, hideLabel, className, id, name, ...rest }: ComponentProps<'textarea'> & FieldProps) {
  const key = id ?? `f-${name}`;
  return (
    <FieldFrame id={key} {...{ label, hint, error, hideLabel }}>
      <textarea id={key} name={name} rows={3} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${key}-note` : undefined} className={cx(inputClass, 'resize-none py-3', className)} {...rest} />
    </FieldFrame>
  );
}

export function Switch({ label, detail, checked, onChange, disabled }: { label: string; detail?: ReactNode; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <label className="relative flex items-center gap-4">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {detail && <span className="mt-0.5 block text-sm text-muted">{detail}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden="true" className="relative h-8 w-14 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:size-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-leaf peer-checked:after:translate-x-6 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt" />
    </label>
  );
}

export const avatarUrl = (id: string) => `/api/avatars/${id}`;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]).join('').toUpperCase();

export function Avatar({ person, className = 'size-12 text-base' }: { person: { name: string; color: Color; avatar_id: string | null }; className?: string }) {
  return person.avatar_id ? (
    <img src={avatarUrl(person.avatar_id)} alt="" className={cx('shrink-0 rounded-full bg-sunk object-cover', className)} />
  ) : (
    <span aria-hidden="true" className={cx(`tone-${person.color} toned grid shrink-0 place-items-center rounded-full font-display font-bold`, className)}>{initials(person.name)}</span>
  );
}

export function Panel({ className, ...rest }: ComponentProps<'section'>) {
  return <section className={cx('rounded-3xl bg-card p-5', className)} {...rest} />;
}

export function PageTitle({ children, action, back }: { children: ReactNode; action?: ReactNode; back?: ReactNode }) {
  return (
    <header className="mb-5 flex min-h-12 items-center gap-2">
      {back}
      <h1 className="min-w-0 flex-1 text-3xl font-extrabold tracking-tight">{children}</h1>
      {action}
    </header>
  );
}

export function Empty({ title, children, action, art, tone = 'sun' }: { title: string; children: ReactNode; action?: ReactNode; art?: ReactNode; tone?: Color }) {
  return (
    <div className="overflow-hidden rounded-3xl bg-card text-center">
      {art && <div className={`tone-${tone} toned pt-6`}>{art}</div>}
      <div className="px-6 py-8">
        <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-pretty text-muted">{children}</p>
        {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

export function Notice({ children, tone = 'sun' }: { children: ReactNode; tone?: Color }) {
  return <div className={`tone-${tone} toned rounded-2xl px-4 py-3 text-sm font-medium`}>{children}</div>;
}
