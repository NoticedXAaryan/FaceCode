import { ArrowRight, Minus, Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Buddy } from '@/components/buddy';
import { SiteFooter, SiteHeader } from '@/components/site/chrome';
import { Crowd } from '@/components/site/crowd';
import { DaysDemo, QuizDemo, RulesDemo, TagMaker } from '@/components/site/demos';
import { buttonClass } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import type { Color } from '@/lib/constants';

const GROUPS: [string, string, Color][] = [
  ['💍', 'Weddings', 'rose'], ['🏝️', 'The trip that made it out of the chat', 'teal'], ['🎂', 'Birthdays', 'sun'], ['🎓', 'Graduation', 'cobalt'], ['🏡', 'Flatmates', 'violet'], ['🧗', 'Climbing partners', 'leaf'],
  ['🎪', 'College fests', 'tomato'], ['🪔', 'Diwali at home', 'sun'], ['👵', 'Cousins', 'violet'], ['⚽', 'Sunday league', 'cobalt'], ['🎸', 'Gigs', 'tomato'], ['🍕', 'Friday regulars', 'rose'],
];

const QUESTIONS: [string, ReactNode][] = [
  ['How is this different from a shared folder or a group chat?', 'You don’t look for your photos. They’re sorted by who’s in them as they’re added, and yours come to you. They arrive in full size, without the squashing chats do.'],
  ['Who can see a photo?', 'Whoever’s in it, and whoever added it. Photos with nobody in them go to the whole circle. Each circle can change those rules, and whoever adds a photo can change them for that one.'],
  ['There’s a photo of me I don’t like.', 'Take it down. Anyone in a photo can delete it for everybody, and the same photo can’t be added to that circle again. Copies people already saved stay with them.'],
  ['Do you keep my photos?', 'For 30 days, then they’re deleted. Save what you love before that. This is for passing photos on, not for storing them.'],
  ['Can someone use this to find out who I am?', 'No. A face is only ever compared with people in the same circle who’ve added theirs and left it switched on. There’s no search by face, and no live camera that tells people your name.'],
  ['What if I don’t want my face in it at all?', 'Skip that step. Friends can add you to a photo by hand, and you still see everything meant for the whole circle.'],
  ['How accurate is it?', 'Good, not perfect. Very small, dark or turned faces get missed, and close relatives can trip it up. When there’s someone it doesn’t know, it asks whoever added the photo. You can say “not me” on any photo.'],
  ['How do I delete everything?', 'Settings, then Delete account. Your card, face, the photos you added and everything else are erased straight away. You can also delete only your face and keep the rest.'],
];

const Snap = ({ children, tone, className = '' }: { children: ReactNode; tone: Color; className?: string }) => <span className={`tone-${tone} toned block overflow-hidden rounded-2xl border-4 border-white shadow-xl ${className}`}>{children}</span>;

const Step = ({ n, title, children, art, tone }: { n: number; title: string; children: ReactNode; art: ReactNode; tone: Color }) => (
  <li className="reveal flex flex-col overflow-hidden rounded-[2.5rem] bg-card">
    <div className={`tone-${tone} toned relative h-72 overflow-hidden`}>{art}</div>
    <div className="p-7"><h3 className="text-3xl font-extrabold tracking-tight"><span className="sr-only">Step {n}: </span>{title}</h3><p className="mt-2 text-pretty text-lg text-muted">{children}</p></div>
  </li>
);

const Sticker = ({ group: [emoji, label, color], tilt }: { group: (typeof GROUPS)[number]; tilt: number }) => (
  <li className={`tone-${color} toned flex shrink-0 items-center gap-3 rounded-3xl px-6 py-4 font-display text-2xl font-extrabold sm:text-4xl`} style={{ rotate: `${tilt}deg` }}><span aria-hidden="true">{emoji}</span> {label}</li>
);
function Drift({ groups, reverse }: { groups: typeof GROUPS; reverse?: boolean }) {
  return (
    <div className="overflow-hidden py-3">
      <div className="flex w-max gap-4 pr-4 [animation:drift_46s_linear_infinite] hover:[animation-play-state:paused]" style={reverse ? { animationDirection: 'reverse' } : undefined}>
        {[0, 1].map((copy) => <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 gap-4">{groups.map((g, i) => <Sticker key={g[1]} group={g} tilt={[-2, 1.5, -1, 2][i % 4]!} />)}</ul>)}
      </div>
    </div>
  );
}

export default async function Home() {
  const user = await currentUser();
  return (
    <>
      <div className="tone-sun toned flex h-svh max-h-[70rem] min-h-[42rem] flex-col overflow-hidden">
        <SiteHeader signedIn={!!user} />
        <div className="mx-auto grid w-full max-w-7xl items-end gap-x-12 gap-y-6 px-5 pt-4 sm:px-8 sm:pt-6 lg:grid-cols-[1.75fr_1fr]">
          <h1 className="animate-rise text-[clamp(4.1rem,min(10.500vw,17.500svh),9.500rem)] font-extrabold leading-[0.86] tracking-[-0.045em]">Photos that find you.</h1>
          <div className="animate-rise lg:pb-4" style={{ animationDelay: '0.1s' }}>
            <p className="max-w-md text-pretty text-lg font-medium leading-snug sm:text-xl">Everyone drops in the pictures they took. Each person gets the ones they’re in, straight away. Nobody has to ask “can you send me that one?”</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link href={user ? '/circles' : '/signup'} className={buttonClass({}, 'h-14 !bg-coal px-7 text-lg !text-white')}>{user ? 'Open FaceCode' : 'Start a circle'} <ArrowRight className="size-5" /></Link>
              <a href="#privacy" className={buttonClass({ variant: 'ghost' }, 'h-14 !text-coal hover:!bg-black/8')}>Is it private?</a>
            </div>
          </div>
        </div>
        <div className="mx-auto min-h-0 w-full max-w-[100rem] flex-1 pt-4"><Crowd /></div>
      </div>

      <main>
        <section id="how" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <h2 className="reveal max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">Everyone took photos. Now everyone has them.</h2>
          <ol className="mt-12 grid gap-5 lg:grid-cols-3">
            <Step n={1} tone="violet" title="Drop in what you took" art={
              <div aria-hidden="true" className="absolute inset-0">
                <Snap tone="teal" className="absolute left-[8%] top-12 w-36 rotate-[-9deg] pt-4"><Buddy look="leo" className="w-full" /></Snap>
                <Snap tone="leaf" className="absolute right-[8%] top-10 grid h-40 w-36 rotate-[8deg] place-items-center text-7xl">🎂</Snap>
                <Snap tone="rose" className="absolute inset-x-0 top-20 mx-auto flex w-48 rotate-[-2deg] pt-5"><Buddy look="maya" className="-mr-6 w-3/5" /><Buddy look="ben" className="-ml-4 w-3/5" /></Snap>
                <span className="absolute bottom-5 right-6 rotate-3 rounded-full bg-coal px-4 py-2 font-display text-xl font-extrabold text-white">+ 214 more</span>
              </div>
            }>Start a circle for the trip, the party or the flat. Everyone picks their photos and they go out as they’re added.</Step>
            <Step n={2} tone="leaf" title="Everyone gets theirs" art={
              <ul className="absolute inset-x-6 top-5 grid gap-1.5 text-coal">
                {([['maya', 'Maya', 'sun', 38], ['ben', 'Ben', 'teal', 52], ['ines', 'Inés', 'rose', 17]] as const).map(([who, name, tone, n], i) => (
                  <li key={who} className="flex items-center gap-3 rounded-2xl bg-white p-2 pr-4 shadow-lg" style={{ rotate: `${[-1.5, 1, -0.5][i]}deg` }}><span className={`tone-${tone} toned block size-10 overflow-hidden rounded-full`}><Buddy look={who} className="mt-1 w-full" /></span><span className="flex-1 font-display text-xl font-extrabold">{name}</span><span className="font-semibold">{n} photos</span></li>
                ))}
                <li className="flex items-center gap-3 rounded-2xl bg-coal p-2 pr-4 text-white shadow-lg"><span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-white/15 text-2xl">🌅</span><span className="flex-1 font-display text-xl font-extrabold">Everyone</span><span className="font-semibold">31 photos</span></li>
              </ul>
            }>Photos go to the people in them. Join late, and the ones you’re in are already waiting.</Step>
            <Step n={3} tone="rose" title="Post the good ones" art={
              <div className="absolute inset-x-0 top-8 mx-auto w-56 rotate-3">
                <Snap tone="cobalt" className="flex pt-8"><Buddy look="yuki" className="-mr-5 w-3/5" /><Buddy look="otis" className="-ml-5 w-3/5" /></Snap>
                <span className="absolute -bottom-3 -left-8 flex -rotate-6 items-center gap-2 rounded-full bg-coal px-4 py-2.5 font-display font-bold text-white"><Sparkles className="size-5 text-sun" aria-hidden="true" /> Sharp, and eyes open</span>
              </div>
            }>Took eleven of the same thing? It picks the sharp one where nobody’s blinking. Save it in full size and post it.</Step>
          </ol>
        </section>

        <section className="overflow-hidden pb-24 sm:pb-36">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <ul aria-label="What FaceCode gets rid of" className="flex flex-wrap gap-x-8 gap-y-1 font-display text-[min(10.5vw,8rem)] font-extrabold leading-tight tracking-tight text-muted/45">{['“Send me that one”', 'Drive links', '400 to scroll', 'Squashed copies', 'Ads'].map((w) => <li key={w} className="struck relative whitespace-nowrap">{w}</li>)}</ul>
            <p className="reveal mt-8 max-w-4xl text-balance font-display text-4xl font-extrabold leading-none tracking-tight sm:text-6xl">You’re still on the way home, and your photos are already on your phone.</p>
          </div>
        </section>

        <section className="tone-teal toned overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 sm:py-28 lg:grid-cols-2">
            <div className="reveal">
              <h2 className="text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">Even the cake.</h2>
              <p className="mt-5 max-w-md text-pretty text-lg sm:text-xl">Apps that sort by face forget everything without one. The cake, the lights, the view from the train: here they go to everybody. Your circle can set its own rules.</p>
            </div>
            <ul aria-hidden="true" className="reveal grid grid-cols-3 gap-3 sm:gap-4">
              {([['🎂', 'rose'], ['🏔️', 'cobalt'], ['🪩', 'violet'], ['🌅', 'tomato'], ['🍜', 'sun'], ['🎆', 'cobalt'], ['🌸', 'leaf'], ['🎈', 'sun'], ['🥂', 'violet']] as const).map(([what, tone], i) => <li key={what} className={`tone-${tone} toned grid aspect-square place-items-center rounded-3xl text-5xl sm:text-7xl`} style={{ rotate: `${[-3, 2, -1, 1.5, -2, 3, 2, -1.5, 1][i]}deg` }}>{what}</li>)}
            </ul>
          </div>
        </section>

        <section className="tone-cobalt toned overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 sm:py-28 lg:grid-cols-2">
            <div className="reveal">
              <h2 className="text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">It remembers who you were with.</h2>
              <p className="mt-5 max-w-md text-pretty text-lg opacity-90 sm:text-xl">Two of you in one photo, and that day counts. See who you really spend your time with. When it’s been too long, wave. They’ll know what it means.</p>
            </div>
            <DaysDemo />
          </div>
        </section>

        <section id="privacy" className="bg-coal py-24 text-white sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <h2 className="reveal max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-8xl">It can’t find strangers. <span className="text-sun">On purpose.</span></h2>
            <p className="reveal mt-6 max-w-2xl text-pretty text-lg text-white/75 sm:text-xl">Face recognition is creepy when it’s done to you. So a photo only finds people who’ve said yes, inside a circle they joined. There’s no way to point a camera at someone and learn their name.</p>
            <div className="reveal mt-12"><RulesDemo /></div>
            <dl className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['You’re in it, you decide', 'Anyone in a photo can take it down for everybody.'],
                ['Gone in 30 days', 'Photos are passed on, then deleted. Where they were taken is removed before they’re sent.'],
                ['It works both ways', 'Your photos only find people in circles where photos can find you too.'],
                ['Delete means delete', 'Remove a photo, your face or your account and it’s erased straight away.'],
              ].map(([t, d]) => <div key={t} className="reveal border-t-2 border-sun pt-4"><dt className="font-display text-xl font-bold">{t}</dt><dd className="mt-1.5 text-pretty text-white/70">{d}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="overflow-hidden py-24 sm:py-32">
          <h2 className="reveal mx-auto mb-10 max-w-7xl px-5 text-5xl font-extrabold leading-[0.95] tracking-tight sm:px-8 sm:text-7xl">For anything with more than one camera.</h2>
          <Drift groups={GROUPS.slice(0, 6)} />
          <Drift groups={GROUPS.slice(6)} reverse />
        </section>

        <section className="tone-violet toned overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 sm:py-28 lg:grid-cols-2">
            <div className="reveal lg:order-last">
              <h2 className="text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">New group? Know everyone by the second hello.</h2>
              <p className="mt-5 max-w-md text-pretty text-lg opacity-90 sm:text-xl">Play a quick quiz of the faces in your circle on the way there, and walk in already knowing who’s who.</p>
            </div>
            <QuizDemo />
          </div>
        </section>

        <section id="questions" className="mx-auto max-w-3xl px-5 py-24 sm:py-32">
          <h2 className="reveal mb-8 text-5xl font-extrabold tracking-tight sm:text-7xl">Fair questions</h2>
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="group border-b-2 border-line py-5" name="questions">
              <summary className="flex list-none items-start justify-between gap-4 font-display text-xl font-bold sm:text-2xl [&::-webkit-details-marker]:hidden">{question}<span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-sunk"><Plus className="size-5 group-open:hidden" aria-hidden="true" /><Minus className="hidden size-5 group-open:block" aria-hidden="true" /></span></summary>
              <p className="mt-3 max-w-prose text-pretty text-lg text-muted">{answer}</p>
            </details>
          ))}
        </section>

        <section className="tone-sun toned px-5 py-24 sm:py-32">
          <h2 className="reveal mb-12 text-center text-5xl font-extrabold tracking-tight sm:text-7xl">Go first.</h2>
          <TagMaker />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
