/** A face made of the corner squares of a QR code. */
export function Mark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#ffd21f" />
      <g fill="none" stroke="#15171c" strokeWidth="5">
        <rect x="12.5" y="14.5" width="15" height="15" rx="4.5" />
        <rect x="36.5" y="14.5" width="15" height="15" rx="4.5" />
        <path d="M16 40c3 7.5 9 11 16 11s13-3.500 16-11" strokeLinecap="round" />
      </g>
      <g fill="#15171c">
        <rect x="18" y="20" width="4" height="4" rx="1" />
        <rect x="42" y="20" width="4" height="4" rx="1" />
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
      <Mark /> FaceCode
    </span>
  );
}
