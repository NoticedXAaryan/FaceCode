import { ArrowRight, Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Buddy, type BuddyName } from '@/components/buddy';
import { SiteFooter, SiteHeader } from '@/components/site/chrome';
import { Crowd } from '@/components/site/crowd';
import { QuizDemo, RulesDemo, TagMaker } from '@/components/site/demos';
import { buttonClass } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import type { Color } from '@/lib/constants';

const GROUPS: [string, string, Color][] = [
  ['🎓', 'First week of uni', 'violet'], ['💼', 'New job, 40 new people', 'cobalt'], ['🧗', 'Climbing club', 'tomato'], ['💍', 'Both sides of the wedding', 'rose'], ['🎤', 'Conference hallway', 'teal'], ['🏘️', 'The whole street', 'leaf'],
  ['⚽', 'Sunday league', 'leaf'], ['🎭', 'Cast and crew', 'tomato'], ['👶', 'Parents at the gate', 'sun'], ['🙏', 'Volunteers', 'teal'], ['🎮', 'Finally meeting your guild', 'violet'], ['✈️', 'Group trip', 'rose'],
];

const QUESTIONS: [string, ReactNode][] = [
  ['Can someone use this to find out who I am on the street?', 'No. A face is only compared with people who share a circle with whoever is scanning, and only if both of them have switched recognition on there. Anyone else gets “No match”, whether you use FaceCode or not.'],
  ['Where does my photo go when I scan my face?', 'Nowhere. Your phone turns what the camera sees into 128 numbers and throws the picture away. We store those numbers encrypted. If you choose to put a photo on your card, that one is uploaded, like any profile picture.'],
  ['Will I know when someone recognises me?', 'Yes. It appears in your Activity with their name and the circle it happened in.'],
  ['What if I don’t want my face in it at all?', 'Skip that step. You can still join circles, show your QR code and learn people’s names. You just can’t use the camera to recognise others, because it has to work both ways.'],
  ['How accurate is it?', 'Good, not perfect. Dim light, sunglasses and close relatives can trip it up. When two people are too close to call, it shows you both names and lets you decide.'],
  ['How do I delete everything?', 'Settings, then Delete account. Your card, face, photo, notes and connections are erased from the database straight away. You can also delete only your face and keep the rest.'],
];

/** Drawn clockwise from the top, so the progress line starts there. */
const OVAL = 'M50 8c26 0 42 24 42 54s-16 54-42 54S8 92 8 62 24 8 50 8z';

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

const FACES: [BuddyName, Color][] = [['maya', 'sun'], ['ben', 'teal'], ['leo', 'rose'], ['ines', 'leaf']];

export default async function Home() {
  const user = await currentUser();
  return (
    <>
      <div className="tone-sun toned flex h-svh max-h-[70rem] min-h-[42rem] flex-col overflow-hidden">
        <SiteHeader signedIn={!!user} />
        <div className="mx-auto grid w-full max-w-7xl items-end gap-x-12 gap-y-6 px-5 pt-4 sm:px-8 sm:pt-6 lg:grid-cols-[1.75fr_1fr]">
          <h1 className="animate-rise text-[clamp(4.1rem,min(10.500vw,17.500svh),9.500rem)] font-extrabold leading-[0.86] tracking-[-0.045em]">Never blank on a name again.</h1>
          <div className="animate-rise lg:pb-4" style={{ animationDelay: '0.1s' }}>
            <p className="max-w-md text-pretty text-lg font-medium leading-snug sm:text-xl">Point your camera at someone from your club, class or team and their name appears. Only in circles you’ve both joined.</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link href={user ? '/circles' : '/signup'} className={buttonClass({}, 'h-14 !bg-coal px-7 text-lg !text-white')}>{user ? 'Open FaceCode' : 'Start a circle'} <ArrowRight className="size-5" /></Link>
              <a href="#privacy" className={buttonClass({ variant: 'ghost' }, 'h-14 !text-coal hover:!bg-black/8')}>Is that creepy?</a>
            </div>
          </div>
        </div>
        <div className="mx-auto min-h-0 w-full max-w-[100rem] flex-1 pt-4"><Crowd /></div>
      </div>

      <main>
        <section id="how" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <h2 className="reveal max-w-3xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">Names, sorted before the second hello.</h2>
          <ol className="mt-12 grid gap-5 lg:grid-cols-3">
            <Step n={1} tone="violet" title="Start a circle" art={
              <div className="absolute inset-x-8 top-10 rotate-[-4deg] rounded-3xl bg-white p-5 text-coal shadow-2xl">
                <p className="flex items-start justify-between font-display text-3xl font-extrabold leading-none">Climbing club <span aria-hidden="true">🧗</span></p>
                <div className="mt-7 flex -space-x-4">
                  {FACES.map(([who, tone], i) => <span key={who} className={`tone-${tone} toned block size-20 overflow-hidden rounded-full ring-4 ring-white`} style={{ animation: `float ${3 + i * 0.4}s ease-in-out ${i * -0.7}s infinite` }}><Buddy look={who} className="mt-1.5 w-full" /></span>)}
                </div>
              </div>
            }>Give it a name, then share the link or hold up the QR code. Set an end date if it’s a one-off.</Step>
            <Step n={2} tone="leaf" title="Add your face, once" art={
              <div className="absolute inset-0 grid place-items-end justify-center">
                <Buddy look="sam" turn className="w-60" />
                <svg viewBox="0 0 100 124" className="absolute left-1/2 top-3 w-52 -translate-x-1/2" aria-hidden="true">
                  <path d={OVAL} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="4" />
                  <path d={OVAL} fill="none" stroke="#15171c" strokeWidth="5" strokeLinecap="round" pathLength="1" strokeDasharray="1 1" className="ring" />
                </svg>
              </div>
            }>Look ahead, turn left, turn right. It takes ten seconds and the picture never leaves your phone.</Step>
            <Step n={3} tone="rose" title="Point and say hi" art={
              <div className="absolute inset-x-0 top-8 mx-auto h-[26rem] w-56 overflow-hidden rounded-[2.5rem] border-[9px] border-coal bg-[#ffe3ec]">
                <Buddy look="leo" className="absolute left-1/2 top-5 w-48 -translate-x-1/2" />
                <div className="tone-leaf toned absolute left-1/2 top-[11.2rem] -translate-x-1/2 rounded-2xl p-1 text-center shadow-xl" style={{ animation: 'pop 4s infinite' }}><p className="px-3 pb-0.5 text-xs font-bold">Hello, I’m</p><p className="rounded-xl bg-white px-6 py-1 font-display text-2xl font-extrabold text-coal">Leo</p></div>
              </div>
            }>Their name tag sticks to them. Tap it for their card, their links and the note you left last time.</Step>
          </ol>
        </section>

        <section id="privacy" className="bg-coal py-24 text-white sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <h2 className="reveal max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-8xl">It can’t find strangers. <span className="text-sun">On purpose.</span></h2>
            <p className="reveal mt-6 max-w-2xl text-pretty text-lg text-white/75 sm:text-xl">Face recognition is creepy when it’s done to you. So FaceCode only works between people who’ve all said yes, and our server enforces it, not a setting buried in the app.</p>
            <div className="reveal mt-12"><RulesDemo /></div>
            <dl className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Your picture stays put', 'Your phone does the face-reading. Only an encrypted set of numbers is stored.'],
                ['You’re always told', 'When someone recognises you, their name shows up in your Activity.'],
                ['It works both ways', 'Nobody can scan a circle without being scannable there too.'],
                ['Delete means delete', 'Remove your face or your account and it’s erased straight away.'],
              ].map(([t, d]) => <div key={t} className="reveal border-t-2 border-sun pt-4"><dt className="font-display text-xl font-bold">{t}</dt><dd className="mt-1.5 text-pretty text-white/70">{d}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="overflow-hidden py-24 sm:py-32">
          <h2 className="reveal mx-auto mb-10 max-w-7xl px-5 text-5xl font-extrabold leading-[0.95] tracking-tight sm:px-8 sm:text-7xl">Anywhere people nearly know each other.</h2>
          <Drift groups={GROUPS.slice(0, 6)} />
          <Drift groups={GROUPS.slice(6)} reverse />
        </section>

        <section className="tone-cobalt toned overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 sm:py-28 lg:grid-cols-2">
            <div className="reveal">
              <h2 className="text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">Or learn everyone on the bus there.</h2>
              <p className="mt-5 max-w-md text-pretty text-lg opacity-90 sm:text-xl">Every circle comes with a quick quiz of the faces in it. The ones you miss come round again until they stick.</p>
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
