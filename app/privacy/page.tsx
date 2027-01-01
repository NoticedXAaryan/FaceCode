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
    <Prose title="Privacy" updated="1 January 2027" intro={`Your photos go to the people in them and are deleted after ${KEEP.photoDays} days. Your face is only compared inside circles you joined, and you can erase it in two taps.`}>
      <h2>Your face</h2>
      <p>Adding your face is optional and we ask for your consent first. Your own device looks at the camera picture and turns it into sets of 128 numbers, called a face template. The picture is then thrown away. It’s never uploaded.</p>
      <p>We store the template encrypted. It’s biometric data, and we use it for one thing: finding you in photos and selfies from circles you’re in. We don’t sell it, share it, use it to train anything, or compare it with anyone outside your circles.</p>
      <p>To withdraw your consent, delete your face in <Link href="/settings">Settings</Link>. If you don’t sign in for {KEEP.inactiveFaceMonths} months, we delete it for you.</p>

      <h2>Photos you share</h2>
      <p>Photos you add to a circle are uploaded and kept in private storage so the right people can get them. Before a photo leaves your device, the place it was taken and everything else hidden in the file is removed, except the date, the time and what’s needed to show it properly.</p>
      <p>Your device also finds the faces in it. If you’ve added your own face and left photo finding on in that circle, each face is sent as a template and compared with members who’ve done the same. If not, no face data from your photos is kept.</p>
      <p>By default a photo with people in it can be seen by those people and whoever added it, and a photo with nobody in it by the whole circle. The circle’s owner can change that, and so can whoever added the photo. It always says who can see it.</p>
      <p>Faces we can’t match are kept, encrypted and without a name, for as long as the photo is. That’s so someone who joins next week still gets theirs. They’re compared only with people who join that circle, add their face and agree to be found there.</p>
      <p>Every photo is deleted {KEEP.photoDays} days after it was added, with any faces still attached to it. It can go sooner: whoever added it, anyone in it, or someone running the circle who can see it can delete it for everyone. Copies people saved to their own phones are out of our reach.</p>
      <p>If you’re in a photo but don’t use FaceCode, ask whoever added it to delete it, or write to us.</p>

      <h2>Selfies and moments</h2>
      <p>A selfie taken with the FaceCode camera isn’t uploaded, unless you add it as a photo yourself. It stays on the phone that took it. A copy with name tags is kept in that browser, and is removed when you sign out there, when the moment is deleted, or when you delete your account.</p>
      <p>When you count a selfie, we save a moment: who was there, the day, the circle, and the caption if you wrote one. People we recognised are included and told. People added by hand are only included once they say they were there.</p>
      <p>Only the people in a moment can see it. Everyone else in the circle can see which weeks the circle got together, but not who came or what the caption says. Anyone can take themselves out at any time. Whoever took the selfie can delete the moment for everybody.</p>

      <h2>When a photo finds you</h2>
      <p>Someone’s photo or selfie can only find you when all of this is true: you share a circle that hasn’t ended, you’ve both added your faces, you’ve both left recognition on in that circle, and neither of you has blocked the other. Our server checks this every time.</p>
      <p>When a photo or selfie finds you, it appears in your Activity with the name of the person who added it and the circle.</p>
      <p>While you line up a selfie, your phone looks for faces and sends nothing. When you take it, the numbers for each face in it go to our server, are compared with your circles, and are discarded within the same request.</p>

      <h2>What we store</h2>
      <Rows rows={[
        ['Your account', <>Your email address{googleEnabled() && ', your Google account ID if you sign in with Google,'} and a scrambled version of your password that can’t be turned back into it.</>],
        ['Your card', 'Name, username, headline, bio, colour, links, and a photo if you add one. You choose who sees each link. Your card is private unless you make it public.'],
        ['Circles', 'Which ones you’re in, your role, and whether you can be recognised there. Other members can see that you’re in it.'],
        ['Photos', `The picture in three sizes, when it was taken, who added it, who’s in it, who may see it, and scores for how sharp it is and whether eyes are open. Deleted after ${KEEP.photoDays} days.`],
        ['Faces nobody has claimed', `From photos, encrypted, without a name. Deleted as soon as they’re matched, and after ${KEEP.photoDays} days at most.`],
        ['Days together', 'That two people were recognised in the same photo, and the date. This stays after the photo is deleted, until either of you deletes your account. Only the two of you see it, and the circle sees that it met.'],
        ['Moments', 'Who was there, which day, which circle and the caption. Kept until someone in it deletes it or takes themselves out. Never the picture, the time or the place.'],
        ['Connections, blocks and notes', 'Notes about people are visible only to you.'],
        ['Selfie matches', `Whose selfie found whom, in which circle, and the latest time. Erased after ${KEEP.activityDays} days, like the rest of your Activity.`],
        ['Security', `Your sign-ins on each device for up to 60 days, and IP addresses for about ${KEEP.addressHours} hours to stop password guessing.`],
      ]} />

      <h2>What we don’t do</h2>
      <ul>
        <li>No ads, analytics or trackers.</li>
        <li>No location. We don’t ask for it, and it’s taken out of photos before they’re sent.</li>
        <li>No searching for people by face, and no live camera that shows names.</li>
        <li>No training anything on your photos.</li>
        <li>No selling or renting anyone’s data.</li>
      </ul>
      <p>We use one cookie, to keep you signed in{googleEnabled() && ', and a second for a few minutes while you sign in with Google'}. Your choice of light or dark is remembered on your device.</p>

      <h2>Who else handles it</h2>
      <p>The companies that host this site, its database and its photo storage process data on our behalf, and an email service sends password resets and confirmations. None of them may use it for themselves. If you tap a link on someone’s card, that site’s own policy applies.</p>

      <h2>Your choices</h2>
      <ul>
        <li><b>See it:</b> download everything as a file in <Link href="/settings">Settings</Link>. Your face template isn’t included, because it’s only useful to someone pretending to be you.</li>
        <li><b>Pause it:</b> switch “Find me in photos here” off in any circle. New photos won’t find you there.</li>
        <li><b>Object to a photo:</b> if you’re in it, you can take it down for everyone, or say it isn’t you.</li>
        <li><b>Correct it:</b> edit your card whenever you like.</li>
        <li><b>Erase it:</b> delete a photo, your face, or your whole account. Deleting your account deletes the photos you added. All of it takes effect straight away. Copies can remain in our hosting company’s backups until those expire.</li>
      </ul>
      <p>Depending on where you live, you may have more rights over your data, including complaining to your data protection authority.</p>

      <h2>Age</h2>
      <p>FaceCode is for adults. You must be 18 or older to have an account. If you think someone younger has one, tell us and we’ll delete it.</p>

      <h2>Contact</h2>
      <p>Responsible for your data: <Contact />.</p>
    </Prose>
  );
}
