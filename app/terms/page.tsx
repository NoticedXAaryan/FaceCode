import type { Metadata } from 'next';
import Link from 'next/link';
import { Contact, Prose } from '@/components/site/chrome';
import { KEEP } from '@/lib/housekeeping';

export const metadata: Metadata = { title: 'Terms', description: 'The rules for using FaceCode.' };

export default function Terms() {
  return (
    <Prose title="Terms" updated="1 January 2027" intro="The short version: be yourself, be over 18, and don’t use this to make anyone uncomfortable.">
      <h2>Your account</h2>
      <p>You must be 18 or older. Use your own name or the one people know you by, and keep your password to yourself. You’re responsible for what happens in your account.</p>

      <h2>Your face only</h2>
      <p>Add only your own face. Never add someone else’s, a photo of someone else, or a picture made to look like them.</p>

      <h2>Photos and faces</h2>
      <ul>
        <li>Add only photos you took or have permission to share. You keep your rights to them. You let us store them and show them to the people they’re for.</li>
        <li>Never add intimate photos of anyone, or photos meant to embarrass someone.</li>
        <li>If someone asks you not to take or share a photo of them, don’t. If they ask you to delete one, delete it.</li>
        <li>Never add photos of children without a parent’s agreement.</li>
        <li>Photos are deleted after {KEEP.photoDays} days. This isn’t a backup, so save what you want to keep.</li>
        <li>Don’t use FaceCode to follow, monitor, harass or single people out.</li>
        <li>Don’t use it for policing, access control, attendance, hiring or any decision about a person.</li>
        <li>Matches can be wrong. Check before you rely on one.</li>
      </ul>

      <h2>Running a circle</h2>
      <p>Invite only people who’d expect to be in it, and tell them being found in photos is optional. Remove anyone who misuses it. Some places have their own rules about face recognition, such as schools and workplaces. If you start a circle there, following them is up to you.</p>

      <h2>What you post</h2>
      <p>Only count a selfie with people who were really there and are happy to be in it. If someone asks to be left out, leave them out.</p>
      <p>Your card and photo stay yours. You let us show them to the people you’ve chosen. Don’t post anything illegal, hateful or that belongs to someone else. We can remove content or close accounts that break these terms.</p>

      <h2>Leaving</h2>
      <p>You can delete your account at any time in <Link href="/settings">Settings</Link>. Circles you own pass to another member, or close if you were the last one.</p>

      <h2>No guarantees</h2>
      <p>We work to keep FaceCode running and accurate, but we provide it as it is, without promises that it will always be available or that every match will be right. As far as the law allows, we aren’t liable for losses that come from using it. Nothing here limits rights you have by law.</p>

      <h2>Changes and contact</h2>
      <p>If we change these terms in a way that matters, we’ll tell you before it applies. How we handle your data is in the <Link href="/privacy">privacy policy</Link>. FaceCode is run by <Contact />.</p>
    </Prose>
  );
}
