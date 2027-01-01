# How it works

Next.js (App Router), React, Tailwind and Postgres. No other services are required.

```
app/            pages and API routes
  (app)/        signed-in screens
  (auth)/       sign in, sign up, reset
  api/          every write goes through here
components/     UI; face/ holds the camera and enrolment, moments/ the selfie and what comes of it
lib/            everything the server decides
db/migrations/  SQL, applied in order by scripts/migrate.mjs
```

## From a face to a name

1. **Enrol.** The browser finds the face, checks the lighting, size and angle, and asks for a turn of the head. That turn makes a printed photo harder to use, but it isn't proof against a determined faker. Three views each become 128 numbers.
2. **Store.** Only those numbers are uploaded. They're encrypted with AES-256-GCM, using a key derived from `APP_SECRET` and tied to the person's ID, so one person's data can't be swapped for another's.
3. **Scan.** The scanner turns each face in view into 128 numbers and sends them. `lib/recognise.ts` loads only the people the scanner may recognise and compares.
4. **Decide.** `lib/face-match.ts` returns the closest person within the limit. If two are nearly tied, it returns both and the scanner asks. Otherwise there's no match.

The models and library are served from the app itself. No picture is sent anywhere.

## From a selfie to a day together

1. **Look.** In selfie mode the camera runs the steps above live, so name tags land before anyone presses the shutter.
2. **Take.** The full-size photo is checked once more with a slower, more careful pass. Someone who blinked keeps the tag they had a moment earlier.
3. **Check.** You see who was found, add anyone missing by hand, and pick the circle.
4. **Count.** The app sends the faces as numbers, and the people you picked. `lib/moments.ts` matches the faces again itself. People it recognises are in. Anyone else is only asked, and isn't counted until they say yes.
5. **Keep.** The tagged picture is drawn on the phone and kept in that browser (`components/moments/photos.ts`).

A day counts once however many selfies you take. Weeks run Monday to Sunday, and a run of weeks isn't broken until a full week passes with nothing in it (`lib/streak.ts`).

### Accuracy

Measured in Chromium with the shipped models and settings:

| Test | Result |
| --- | --- |
| 37 pairs of photos of the same person | 36 matched |
| 239 pairs of different people | 0 matched |
| 21 video frames of one enrolled person | 18 had a detectable face, all 18 matched |

These are small samples of mostly well-lit faces. Models like this one are known to do worse in poor light and for some skin tones and ages. Try it with your own group before relying on it. The limit is `MATCH_DISTANCE` in `lib/face-match.ts`; lower is stricter.

## The privacy rules

| Rule | Enforced in |
| --- | --- |
| You're only compared with people in a circle you share that hasn't ended | `lib/recognise.ts` |
| Both people must have a face saved and recognition on in that circle | `lib/recognise.ts` |
| Blocking works both ways, everywhere | `NOT_BLOCKED` in `lib/people.ts` |
| An unknown face gets the same answer whether or not they use FaceCode | `lib/recognise.ts` |
| The recognised person is told, at most once an hour per scanner | `lib/recognise.ts` |
| A moment is visible only to the people in it; a circle sees only the days it met | `lib/moments.ts` |
| Nobody added by hand is counted until they agree, and anyone can take themselves out | `lib/moments.ts` |
| Cards are private unless made public; each link has its own audience | `getCard` in `lib/people.ts` |
| Scanned faces are compared and dropped, never stored | `app/api/scan/route.ts` |
| Faces are erased after 12 months without a sign-in, recognitions and activity after 90 days, IP addresses after about a day | `lib/housekeeping.ts`, run at every sign-in |
| Deleting a face or account removes it from the database immediately | foreign keys in `db/migrations` |

`tests/recognition.test.ts`, `tests/moments.test.ts` and `tests/privacy.test.ts` hold these in place. If you change what's stored or who can see it, change `app/privacy/page.tsx` too.

## Accounts

Passwords are hashed with scrypt. Session tokens are random, stored only as hashes, and kept in an `HttpOnly` cookie for 60 days. Writes from other origins are refused, and sign-in, scanning and other sensitive routes are rate limited in Postgres. A strict content security policy is set in `next.config.ts`.

## Limits worth knowing

- The server can decrypt face data, because it does the matching. Someone with both the database and `APP_SECRET` could too. Keep them apart.
- Turning the head is a light check against photos, not certified liveness detection. Don't use FaceCode to control access to anything.
- Selfie pictures live in one browser. Clearing its data or changing phones loses them, so share the ones you want to keep.
- A circle holds up to 500 people.
