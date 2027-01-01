import { ArrowRight, Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Buddy, type BuddyName } from '@/components/buddy';
import { SiteFooter, SiteHeader } from '@/components/site/chrome';
import { Crowd } from '@/components/site/crowd';
import { DaysDemo, QuizDemo, RulesDemo, TagMaker } from '@/components/site/demos';
import { buttonClass } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import type { Color } from '@/lib/constants';

const GROUPS: [string, string, Color][] = [
  ['🏡', 'Flatmates', 'violet'], ['⚽', 'Sunday league', 'cobalt'], ['💬', 'The group chat that never meets', 'tomato'], ['🎒', 'Friends since school', 'rose'], ['🧗', 'Climbing partners', 'teal'], ['🧳', 'New in town', 'leaf'],
  ['📚', 'Book club', 'leaf'], ['🎸', 'Band practice', 'tomato'], ['🎲', 'Board game night', 'sun'], ['✈️', 'Long-distance best friends', 'teal'], ['👵', 'Cousins', 'violet'], ['🍕', 'Friday regulars', 'rose'],
];

const QUESTIONS: [string, ReactNode][] = [
  ['Where does the selfie go?', 'Nowhere. Your phone works out who’s in it, puts the name tags on and keeps the picture. We store who was there and the day, never the photo. Share it yourself if you like it.'],
  ['Who can see who I was with?', 'Only the people who were there. Others in your circle can see that the circle met that week, not who came or what you did.'],
  ['Can someone use this to find out who I am on the street?', 'No. A face is only compared with people who share a circle with whoever is holding the camera, and only if both of them have switched recognition on there. Everyone else gets no name, whether they use FaceCode or not.'],
  ['What if I don’t want my face in it at all?', 'Skip that step. Friends can add you to a selfie by hand, and it counts once you say you were there.'],
  ['How accurate is it?', 'Good, not perfect. Dim light, sunglasses and close relatives can trip it up. You check who’s tagged before anything counts, and anyone can take themselves out later.'],
  ['How do I delete everything?', 'Settings, then Delete account. Your card, face, photo, notes, moments and connections are erased from the database straight away. You can also delete only your face and keep the rest.'],
];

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
          <h1 className="animate-rise text-[clamp(4.1rem,min(10.500vw,17.500svh),9.500rem)] font-extrabold leading-[0.86] tracking-[-0.045em]">You had to be there.</h1>
          <div className="animate-rise lg:pb-4" style={{ animationDelay: '0.1s' }}>
            <p className="max-w-md text-pretty text-lg font-medium leading-snug sm:text-xl">The social app that only works in person. Take one selfie with your friends, and the day counts for everyone in it.</p>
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
          <h2 className="reveal max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">One selfie. It counts for everyone in it.</h2>
          <ol className="mt-12 grid gap-5 lg:grid-cols-3">
            <Step n={1} tone="violet" title="Get your people in" art={
              <div className="absolute inset-x-8 top-10 rotate-[-4deg] rounded-3xl bg-white p-5 text-coal shadow-2xl">
                <p className="flex items-start justify-between font-display text-3xl font-extrabold leading-none">Flat 4B <span aria-hidden="true">🏡</span></p>
                <div className="mt-7 flex -space-x-4">
                  {FACES.map(([who, tone], i) => <span key={who} className={`tone-${tone} toned block size-20 overflow-hidden rounded-full ring-4 ring-white`} style={{ animation: `float ${3 + i * 0.4}s ease-in-out ${i * -0.7}s infinite` }}><Buddy look={who} className="mt-1.5 w-full" /></span>)}
                </div>
              </div>
            }>Start a circle for your flat, your team or your oldest friends. Send the link, or hold up the code.</Step>
            <Step n={2} tone="leaf" title="Take one selfie" art={
              <div className="absolute inset-x-0 top-7 mx-auto w-72 rotate-3 rounded-[1.75rem] bg-sun p-3 text-coal shadow-2xl">
                <p className="pb-2 pt-1 text-center font-display text-xl font-extrabold">You had to be there</p>
                <div className="relative flex h-56 justify-center overflow-hidden rounded-2xl bg-[#bfe3ff] pt-8">
                  {([['leo', 'Leo', 'leaf'], ['maya', 'Maya', 'tomato'], ['yuki', 'Yuki', 'teal']] as const).map(([who, name, tone], i) => (
                    <span key={who} className={`relative w-36 shrink-0 ${i === 1 ? 'z-1 -mx-14' : 'mt-3'}`}>
                      <Buddy look={who} className="w-full" />
                      <span className={`tone-${tone} toned motion-reduce:!animate-none absolute left-1/2 top-[6.4rem] -translate-x-1/2 rounded-xl p-[3px] text-center shadow-lg`} style={{ animation: `pop 5s ${i * 0.25}s infinite both` }}><span className="block rounded-[0.6rem] bg-white px-3 py-0.5 font-display text-lg font-extrabold text-coal">{name}</span></span>
                    </span>
                  ))}
                </div>
              </div>
            }>Name tags land on everyone by themselves. You keep the picture. We only count the day.</Step>
            <Step n={3} tone="rose" title="Watch it add up" art={
              <div className="absolute inset-x-8 top-9 rotate-[3deg] rounded-3xl bg-white p-5 text-coal shadow-2xl">
                <div className="flex items-center gap-4"><span className="tone-teal toned block size-20 shrink-0 overflow-hidden rounded-full"><Buddy look="ben" className="mt-1.5 w-full" /></span><p className="font-display text-3xl font-extrabold leading-none">Your 14th day with Ben</p></div>
                <div className="mt-5 flex gap-1.5">{[1, 0, 1, 1, 0, 1, 1, 1].map((on, i) => <span key={i} className={`h-9 flex-1 rounded-lg ${on ? 'bg-sun' : 'bg-black/8'}`} />)}</div>
                <p className="mt-2 text-sm font-semibold text-coal/60">3 weeks in a row</p>
              </div>
            }>See who you really spend your time with, and who you haven’t seen in far too long.</Step>
          </ol>
        </section>

        <section className="overflow-hidden pb-24 sm:pb-36">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <ul aria-label="What FaceCode doesn’t have" className="flex flex-wrap gap-x-8 gap-y-1 font-display text-6xl font-extrabold tracking-tight text-muted/45 sm:text-8xl lg:text-9xl">{['Feed', 'Followers', 'Likes', 'Stories', 'Ads'].map((w) => <li key={w} className="struck relative">{w}</li>)}</ul>
            <p className="reveal mt-8 max-w-4xl text-balance font-display text-4xl font-extrabold leading-none tracking-tight sm:text-6xl">Nothing happens here until you’re in the same room.</p>
          </div>
        </section>

        <section className="tone-cobalt toned overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 sm:py-28 lg:grid-cols-2">
            <div className="reveal">
              <h2 className="text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">Other apps show you everyone’s life. This one shows you yours.</h2>
              <p className="mt-5 max-w-md text-pretty text-lg opacity-90 sm:text-xl">Every day you’ve spent with someone, in one place. When it’s been too long, wave. They’ll know what it means.</p>
            </div>
            <DaysDemo />
          </div>
        </section>

        <section id="privacy" className="bg-coal py-24 text-white sm:py-32">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <h2 className="reveal max-w-4xl text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-8xl">It can’t find strangers. <span className="text-sun">On purpose.</span></h2>
            <p className="reveal mt-6 max-w-2xl text-pretty text-lg text-white/75 sm:text-xl">Face recognition is creepy when it’s done to you. So name tags only land on people who’ve all said yes, and our server enforces it, not a setting buried in the app.</p>
            <div className="reveal mt-12"><RulesDemo /></div>
            <dl className="mt-14 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['The picture stays with you', 'Your phone does the face-reading. The photo never reaches us.'],
                ['Only who was there knows', 'Nobody else can see who you were with. Not even your circle.'],
                ['It works both ways', 'Nobody can recognise a circle without being recognisable there too.'],
                ['Delete means delete', 'Remove a moment, your face or your account and it’s erased straight away.'],
              ].map(([t, d]) => <div key={t} className="reveal border-t-2 border-sun pt-4"><dt className="font-display text-xl font-bold">{t}</dt><dd className="mt-1.5 text-pretty text-white/70">{d}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="overflow-hidden py-24 sm:py-32">
          <h2 className="reveal mx-auto mb-10 max-w-7xl px-5 text-5xl font-extrabold leading-[0.95] tracking-tight sm:px-8 sm:text-7xl">For anyone you’d rather see than scroll past.</h2>
          <Drift groups={GROUPS.slice(0, 6)} />
          <Drift groups={GROUPS.slice(6)} reverse />
        </section>

        <section className="tone-violet toned overflow-hidden">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 sm:py-28 lg:grid-cols-2">
            <div className="reveal lg:order-last">
              <h2 className="text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">New group? Know everyone by the second hello.</h2>
              <p className="mt-5 max-w-md text-pretty text-lg opacity-90 sm:text-xl">Play a quick quiz of the faces in your circle on the way there. Still blank on a name? Switch the camera to “Who’s that?”</p>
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
