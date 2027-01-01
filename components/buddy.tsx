/** The FaceCode cast. Flat shapes, ink features, the same two eyes and smile as the logo. */

const INK = '#15171c';

export type Look = {
  skin: string;
  hair: string;
  style: 'bun' | 'afro' | 'bob' | 'short' | 'long' | 'hijab' | 'beanie' | 'bald' | 'curls' | 'quiff';
  shirt: string;
  /** Second colour: collar, stripes, beanie band. */
  trim?: string;
  glasses?: boolean;
  beard?: boolean;
  earrings?: boolean;
  mouth?: 'smile' | 'grin' | 'smirk';
  shirtStyle?: 'tee' | 'stripes' | 'collar' | 'hoodie';
};

export const CAST = {
  maya: { skin: '#b9754a', hair: '#231a1c', style: 'bun', shirt: '#6b4ce6', trim: '#ffd21f', earrings: true, mouth: 'grin' },
  ben: { skin: '#6f4429', hair: '#1b1718', style: 'afro', shirt: '#ff6a4a', trim: '#fff', glasses: true, shirtStyle: 'stripes' },
  noor: { skin: '#d9a074', hair: '#2cc4b2', style: 'hijab', shirt: '#168c7f', mouth: 'smile' },
  leo: { skin: '#f3c3a0', hair: '#c4512a', style: 'quiff', shirt: '#2a55f5', trim: '#ffffff', beard: true, shirtStyle: 'collar' },
  yuki: { skin: '#f6d3b3', hair: '#15171c', style: 'bob', shirt: '#ff9ac1', trim: '#15171c', mouth: 'smirk', shirtStyle: 'stripes' },
  sam: { skin: '#e8b48c', hair: '#6b4326', style: 'beanie', shirt: '#6fd07a', trim: '#ff6a4a', mouth: 'grin', shirtStyle: 'hoodie' },
  ines: { skin: '#c98a5e', hair: '#4a2a1b', style: 'curls', shirt: '#ffffff', trim: '#2a55f5', shirtStyle: 'stripes', earrings: true },
  otis: { skin: '#8a5636', hair: '#d9d9de', style: 'bald', shirt: '#15171c', trim: '#ffd21f', beard: true, glasses: true, shirtStyle: 'collar' },
  freya: { skin: '#f8d8c4', hair: '#fdf0c4', style: 'long', shirt: '#2a55f5', mouth: 'grin' },
} satisfies Record<string, Look>;

export type BuddyName = keyof typeof CAST;

function HairBack({ look: { style, hair } }: { look: Look }) {
  switch (style) {
    case 'bun': return <g fill={hair}><circle cx="100" cy="24" r="21" /><path d="M46 96c0-38 22-58 54-58s54 20 54 58v22H46z" /></g>;
    case 'afro': return <path d="M100 12c40 0 66 24 68 60 1 22-6 42-20 50H52C38 114 31 94 32 72c2-36 28-60 68-60z" fill={hair} />;
    case 'bob': return <path d="M42 92c0-40 22-62 58-62s58 22 58 62v44c0 8-6 12-13 12H55c-7 0-13-4-13-12z" fill={hair} />;
    case 'long': return <path d="M42 92c0-40 22-62 58-62s58 22 58 62v84c0 10-8 16-18 16H60c-10 0-18-6-18-16z" fill={hair} />;
    case 'curls': return <g fill={hair}>{[[56, 62, 24], [80, 40, 25], [116, 38, 26], [144, 60, 24], [154, 92, 21], [46, 92, 21], [50, 122, 18], [150, 122, 18]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}</g>;
    case 'hijab': return <path d="M36 100c0-46 26-74 64-74s64 28 64 74c0 34-4 60 8 96H28c12-36 8-62 8-96z" fill={hair} />;
    default: return null;
  }
}

function HairFront({ look: { style, hair, trim = '#fff' } }: { look: Look }) {
  switch (style) {
    case 'bun': return <path d="M46 94c0-38 20-54 54-54s54 16 54 54c-12-18-28-28-46-30-22 10-46 14-62 30z" fill={hair} />;
    case 'afro': return <path d="M46 92c0-34 20-54 54-54s54 20 54 54c-12-14-32-22-54-22s-42 8-54 22z" fill={hair} />;
    case 'bob': return <path d="M50 94c-2-36 16-54 50-54s52 18 50 54c-6-6-10-14-12-22H62c-2 8-6 16-12 22z" fill={hair} />;
    case 'long': return <path d="M46 100c-2-40 16-60 54-60s56 20 54 60c-8-10-14-22-16-36-22 16-50 14-68 6-4 12-10 22-16 30z" fill={hair} />;
    case 'curls': return <g fill={hair}>{[[62, 66, 15], [84, 56, 17], [108, 54, 17], [132, 64, 15], [96, 44, 16], [120, 46, 14]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>;
    case 'quiff': return <path d="M48 92c-6-30 4-46 18-54 4-14 26-22 46-16 24 4 42 22 42 44 0 10-2 18-4 26-4-10-8-18-14-22-18 4-46 2-66-8-10 6-18 16-22 30z" fill={hair} />;
    case 'short': return <path d="M48 92c-4-36 16-56 52-56s56 20 52 56c-4-12-10-20-16-24H64c-6 4-12 12-16 24z" fill={hair} />;
    case 'hijab': return <path fillRule="evenodd" d="M36 100c0-46 26-74 64-74s64 28 64 74c0 34-18 72-64 72s-64-38-64-72zm64-46c-26 0-42 16-42 44 0 30 18 50 42 50s42-20 42-50c0-28-16-44-42-44z" fill={hair} />;
    case 'beanie': return <g><path d="M52 104c-6-8-8-20-4-30h8zM148 104c6-8 8-20 4-30h-8z" fill={hair} /><path d="M46 72c0-34 22-52 54-52s54 18 54 52z" fill={trim} /><circle cx="100" cy="17" r="11" fill="#fff" /><rect x="40" y="62" width="120" height="22" rx="11" fill={INK} /></g>;
    default: return null;
  }
}

/**
 * `turn` animates the head from side to side, `still` stops the blinking.
 * Decorative unless given a `title`.
 */
export function Buddy({ look, className, turn = false, still = false, title }: { look: Look | BuddyName; className?: string; turn?: boolean; still?: boolean; title?: string }) {
  const l: Look = typeof look === 'string' ? CAST[look] : look;
  const { skin, hair, shirt, trim = '#fff', style } = l;
  const kind = l.shirtStyle ?? 'tee';
  const id = `b-${skin.slice(1)}-${shirt.slice(1)}-${style}`;
  return (
    <svg viewBox="0 0 200 240" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs><clipPath id={id}><path d="M10 240c0-44 28-62 62-66h56c34 4 62 22 62 66z" /></clipPath></defs>
      <HairBack look={l} />
      <g clipPath={`url(#${id})`}>
        <rect y="160" width="200" height="80" fill={shirt} />
        {kind === 'stripes' && [190, 208, 226].map((y) => <rect key={y} y={y} width="200" height="8" fill={trim} />)}
        {kind === 'hoodie' && <path d="M62 170c4 26 20 38 38 38s34-12 38-38z" fill={INK} opacity=".18" />}
      </g>
      {style !== 'hijab' && <path d="M80 140h40v32c0 13-9 21-20 21s-20-8-20-21z" fill={skin} />}
      {style !== 'hijab' && <path d="M80 152c6 8 13 11 20 11s14-3 20-11v10c-6 7-13 10-20 10s-14-3-20-10z" fill={INK} opacity=".16" />}
      {kind === 'collar' && <path d="M78 168l22 26 22-26 12 8-20 34-14-14-14 14-20-34z" fill={trim} />}
      {kind === 'hoodie' && <g stroke="#fff" strokeWidth="4" strokeLinecap="round"><path d="M86 200v18M114 200v18" /></g>}
      {style !== 'hijab' && <g fill={skin}><circle cx="50" cy="104" r="11" /><circle cx="150" cy="104" r="11" /></g>}
      {l.earrings && <g fill={trim} stroke={INK} strokeWidth="1.5"><circle cx="49" cy="120" r="5.500" /><circle cx="151" cy="120" r="5.5" /></g>}
      <path d="M50 88c0-28 20-44 50-44s50 16 50 44v18c0 32-22 52-50 52s-50-20-50-52z" fill={skin} />
      <g className={turn ? 'buddy-turn' : undefined}>
        {l.beard && <path d="M52 104c6 6 12 10 20 10 6-6 16-8 28-8s22 2 28 8c8 0 14-4 20-10v6c0 32-20 50-48 50s-48-18-48-50z" fill={hair} />}
        <g fill="#ff6a4a" opacity=".22"><ellipse cx="68" cy="116" rx="9" ry="6" /><ellipse cx="132" cy="116" rx="9" ry="6" /></g>
        <g className={still ? undefined : 'buddy-blink'} fill={INK}><ellipse cx="80" cy="98" rx="5.500" ry="7" /><ellipse cx="120" cy="98" rx="5.5" ry="7" /></g>
        <g fill="none" stroke={style === 'bald' ? hair : INK} strokeWidth="4.500" strokeLinecap="round"><path d="M71 83c5-4 12-5 17-2M112 81c5-3 12-2 17 2" /></g>
        <path d="M100 100c3 6 5 10 1 12" fill="none" stroke={INK} strokeOpacity=".35" strokeWidth="3.500" strokeLinecap="round" />
        {l.mouth === 'grin' ? <path d="M82 122h36c0 12-8 19-18 19s-18-7-18-19z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          : l.mouth === 'smirk' ? <path d="M88 130c8 4 18 2 26-6" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          : <path d="M82 124c4 9 10 13 18 13s14-4 18-13" fill="none" stroke={l.beard && style !== 'bald' ? '#fff' : INK} strokeWidth="5" strokeLinecap="round" />}
        {l.glasses && <g fill="none" stroke={l.beard ? trim : INK} strokeWidth="4.500"><rect x="62" y="84" width="33" height="28" rx="12" /><rect x="105" y="84" width="33" height="28" rx="12" /><path d="M95 95c3-3 7-3 10 0" /></g>}
      </g>
      <HairFront look={l} />
    </svg>
  );
}

/** A few of the cast side by side, cut off at the bottom edge of whatever holds them. */
export function Peek({ who, className = 'h-36' }: { who: BuddyName[]; className?: string }) {
  const middle = (who.length - 1) / 2;
  return (
    <div aria-hidden="true" className={`flex items-start justify-center overflow-hidden ${className}`}>
      {who.map((name, i) => (
        <span key={name} className="relative block aspect-[3/5] h-[135%] shrink-0" style={{ translate: `0 ${Math.abs(i - middle) * 9}%`, zIndex: 9 - Math.round(Math.abs(i - middle)) }}>
          <span className="absolute inset-y-0 left-1/2 block aspect-[5/6] -translate-x-1/2"><Buddy look={name} className="size-full animate-rise" /></span>
        </span>
      ))}
    </div>
  );
}
