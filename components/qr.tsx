import QRCode from 'qrcode';

const R = 0.38;
/** One full-size module. Only corners that touch nothing are rounded: gaps between modules stop readers up close. */
function moduleAt(x: number, y: number, on: (x: number, y: number) => boolean) {
  const [n, e, s, w] = [on(x, y - 1), on(x + 1, y), on(x, y + 1), on(x - 1, y)];
  const [tl, tr, br, bl] = [n || w, n || e, s || e, s || w].map((touching) => (touching ? 0 : R)) as [number, number, number, number];
  return `M${x + tl} ${y}H${x + 1 - tr}a${tr} ${tr} 0 0 1 ${tr} ${tr}V${y + 1 - br}a${br} ${br} 0 0 1-${br} ${br}H${x + bl}a${bl} ${bl} 0 0 1-${bl}-${bl}V${y + tl}a${tl} ${tl} 0 0 1 ${tl}-${tl}z`;
}

/** QR code with the FaceCode face in the middle. High error correction makes up for the part it covers. */
export function Qr({ value, label }: { value: string; label: string }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'H' });
  const n = modules.size;
  const finder = (r: number, c: number) => (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7);
  const hole = Math.floor(n * 0.11);
  const mid = (n - 1) / 2;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && !!modules.get(y, x) && !finder(y, x) && !(Math.abs(y - mid) <= hole && Math.abs(x - mid) <= hole);
  let dots = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on(x, y)) dots += moduleAt(x, y, on);
  const box = hole * 2 + 1;
  return (
    <svg viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={label} className="w-full rounded-3xl bg-white">
      <path d={dots} fill="#15171c" shapeRendering="geometricPrecision" />
      {[[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`} fill="#15171c">
          <rect x=".5" y=".5" width="6" height="6" rx="1.9" fill="none" stroke="#15171c" />
          <rect x="2" y="2" width="3" height="3" rx=".9" />
        </g>
      ))}
      <svg x={mid - hole + 0.3} y={mid - hole + 0.3} width={box - 0.6} height={box - 0.6} viewBox="0 0 64 64">
        <rect width="64" height="64" rx="18" fill="#ffd21f" />
        <g fill="none" stroke="#15171c" strokeWidth="5">
          <rect x="12.5" y="14.5" width="15" height="15" rx="4.5" />
          <rect x="36.500" y="14.5" width="15" height="15" rx="4.5" />
          <path d="M16 40c3 7.5 9 11 16 11s13-3.500 16-11" strokeLinecap="round" />
        </g>
      </svg>
    </svg>
  );
}
