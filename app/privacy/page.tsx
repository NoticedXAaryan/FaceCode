import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Contact, Prose } from '@/components/site/chrome';
import { googleEnabled } from '@/lib/env';
import { KEEP } from '@/lib/housekeeping';

export const metadata: Metadata = { title: 'Privacy', description: 'What FaceCode stores, what it never stores, and how to erase it.' };

const Rows = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="mt-5 divide-y-2 divide-line border-y-2 border-line">
    {rows.map(([what, how]) => <div key={what} className="grid gap-1 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6"><dt className="font-display text-xl font-bold leading-tight">{what}</dt><dd className="text-pretty">{how}</dd></div>)}
  </dl>
);

export default function Privacy() {
  return (
    <Prose title="Privacy" updated="1 January 2027" intro="Your face is yours. It’s only compared inside circles you joined, you’re told when it happens, and you can erase it in two taps.">
      <h2>Your face</h2>
      <p>Adding your face is optional and we ask for your consent first. Your own device looks at the camera picture and turns it into sets of 128 numbers, called a face template. The picture is then thrown away. It’s never uploaded.</p>
      <p>We store the template encrypted. It’s biometric data, and we use it for one thing: putting your name on you for people in your circles. We don’t sell it, share it, use it to train anything, or compare it with anyone outside your circles.</p>
      <p>To withdraw your consent, delete your face in <Link href="/settings">Settings</Link>. If you don’t sign in for {KEEP.inactiveFaceMonths} months, we delete it for you.</p>

      <h2>Selfies and moments</h2>
      <p>The selfie stays on the phone that took it. We never receive it. A copy with name tags is kept in that browser, and is removed when you sign out there, when the moment is deleted, or when you delete your account.</p>
      <p>When you count a selfie, we save a moment: who was there, the day, the circle, and the caption if you wrote one. People we recognised are included and told. People added by hand are only included once they say they were there.</p>
      <p>Only the people in a moment can see it. Everyone else in the circle can see which weeks the circle got together, but not who came or what the caption says. Anyone can take themselves out at any time. Whoever took the selfie can delete the moment for everybody.</p>

      <h2>When a camera looks at you</h2>
      <p>You can only be recognised by someone when all of this is true: you share a circle that hasn’t ended, you’ve both added your faces, you’ve both left recognition on in that circle, and neither of you has blocked the other. Our server checks this every time.</p>
      <p>When you are recognised, it appears in your Activity with the person’s name and the circle. If the same person keeps pointing their camera at you, that’s at most once an hour.</p>
      <p>A camera sees everyone in front of it, including people who don’t use FaceCode. While the camera is open and recognition is on, the numbers for each face in view go to our server, are compared with the circles of whoever is holding it, and are discarded within the same request. They’re never saved, and a face we don’t match is only ever reported as “No match”.</p>

      <h2>What we store</h2>
      <Rows rows={[
        ['Your account', <>Your email address{googleEnabled() && ', your Google account ID if you sign in with Google,'} and a scrambled version of your password that can’t be turned back into it.</>],
        ['Your card', 'Name, username, headline, bio, colour, links, and a photo if you add one. You choose who sees each link. Your card is private unless you make it public.'],
        ['Circles', 'Which ones you’re in, your role, and whether you can be recognised there. Other members can see that you’re in it.'],
        ['Moments', 'Who was there, which day, which circle and the caption. Kept until someone in it deletes it or takes themselves out. Never the picture, the time or the place.'],
        ['Connections, blocks and notes', 'Notes about people are visible only to you.'],
        ['Recognitions', `Who recognised whom, in which circle, and the latest time. Both people can see it. Erased after ${KEEP.activityDays} days, like the rest of your Activity.`],
        ['Security', `Your sign-ins on each device for up to 60 days, and IP addresses for about ${KEEP.addressHours} hours to stop password guessing.`],
      ]} />

      <h2>What we don’t do</h2>
      <ul>
        <li>No ads, analytics or trackers.</li>
        <li>No location. We don’t ask for it or work it out.</li>
        <li>No searching for people by face outside your circles.</li>
        <li>No selling or renting anyone’s data.</li>
      </ul>
      <p>We use one cookie, to keep you signed in{googleEnabled() && ', and a second for a few minutes while you sign in with Google'}. Your choice of light or dark is remembered on your device.</p>

      <h2>Who else handles it</h2>
      <p>The companies that host this site and its database process data on our behalf, and an email service sends password resets and confirmations. None of them may use it for themselves. If you tap a link on someone’s card, that site’s own policy applies.</p>

      <h2>Your choices</h2>
      <ul>
        <li><b>See it:</b> download everything as a file in <Link href="/settings">Settings</Link>. Your face template isn’t included, because it’s only useful to someone pretending to be you.</li>
        <li><b>Pause it:</b> switch recognition off in any circle.</li>
        <li><b>Correct it:</b> edit your card whenever you like.</li>
        <li><b>Erase it:</b> delete your face, or your whole account. Both take effect in our database straight away. Copies can remain in our hosting company’s backups until those expire.</li>
      </ul>
      <p>Depending on where you live, you may have more rights over your data, including complaining to your data protection authority.</p>

      <h2>Age</h2>
      <p>FaceCode is for adults. You must be 18 or older to have an account. If you think someone younger has one, tell us and we’ll delete it.</p>

      <h2>Contact</h2>
      <p>Responsible for your data: <Contact />.</p>
    </Prose>
  );
}
