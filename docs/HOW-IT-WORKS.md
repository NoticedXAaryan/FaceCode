# How it works

Next.js (App Router), React, Tailwind and Postgres. Photos go to any S3-compatible bucket. No other services are required.

```
app/            pages and API routes
  (app)/        signed-in screens
  (auth)/       sign in, sign up, reset
  api/          every write goes through here
components/     UI; face/ holds the camera and enrolment, moments/ the selfie, photos/ adding and seeing photos
lib/            everything the server decides
db/migrations/  SQL, applied in order by scripts/migrate.mjs
```

## From a face to a name

1. **Enrol.** The browser finds the face, checks the lighting, size and angle, and asks for a turn of the head. That turn makes a printed photo harder to use, but it isn't proof against a determined faker. Three views each become 128 numbers.
2. **Store.** Only those numbers are uploaded. They're encrypted with AES-256-GCM, using a key derived from `APP_SECRET` and tied to the person's ID, so one person's data can't be swapped for another's.
3. **Compare.** Faces in a photo or selfie become 128 numbers on the phone. The server loads only the people who agreed to be found there and compares.
4. **Decide.** `lib/face-match.ts` returns the closest person within the limit. If two are nearly tied, a selfie asks which one it is and a photo counts as unknown. Otherwise there's no match.

The models and library are served from the app itself. There's no live name lookup: nothing is sent until someone takes a selfie or adds a photo.

## From a photo to the people in it

1. **Read.** `components/photos/read.ts` runs on the phone. It makes a small and a medium version, finds the faces, and scores sharpness and open eyes (`lib/look.ts`). If it sees nobody, or only distant people, it looks again up close, a quarter of the picture at a time.
2. **Announce.** `POST /api/photos` gets the face numbers and details, not the picture. `lib/photos.ts` matches the faces, applies the circle's rules and returns signed upload addresses.
3. **Send.** The phone uploads the two smaller versions straight to the bucket. When they've arrived, the right people see the photo. Full-size files follow once every small one has gone. `components/photos/jpeg.ts` removes location and other hidden details first.
4. **Claim.** Faces nobody matched are stored encrypted with the photo. When someone joins, adds their face or switches photo finding on, `findMe` checks those faces and hands over their photos.
5. **Forget.** After 30 days, or when someone takes a photo down, the row goes, a database trigger queues its files, and `emptyTrash` in `lib/storage.ts` deletes them. It deletes them a second time after 70 minutes, in case an upload address was still valid.

| Circle rule | Default | Other choice |
| --- | --- | --- |
| Photos of people | Whoever's in them | The whole circle |
| Photos with nobody in them | The whole circle | Nobody, until shared |
| A face it doesn't know | Ask whoever added it | Send to the people it knows |

Two people matched in the same dated photo also get a day together. People tagged by hand don't, because that would let anyone invent one.

**Good ones to post** (`lib/picks.ts`) groups photos that look alike, keeps the best of each group, and ranks them by how you look, how everyone looks and how sharp they are. It's arithmetic on the phone's own measurements, with no outside service.

### How well it finds people

Measured in Chromium on a small set of pictures, mostly one group photo of six people and shrunken copies of it. Treat it as a sanity check, not a benchmark.

| Test | Result |
| --- | --- |
| Group of six, full size down to a quarter of the size | 5 to 7 faces found each time |
| Pictures with no people | No faces, except that a cat counts as one |
| Same person in two photos | Distance 0.14 to 0.47 when the face is at least 65 pixels wide |
| Different people | Distance 0.56 or more |

The limit for photos is 0.5 (`PHOTO_DISTANCE`), stricter than for selfies, because nobody checks each one. Faces under 40 pixels wide aren't measured at all. Photos lying on their side are mostly missed.

## From a selfie to a day together

1. **Look.** The camera marks the faces it can see. This stays on the phone and names nobody.
2. **Take.** The photo is read with a slower, more careful pass, and only then are faces sent. For someone who blinked, the look from a moment earlier is used.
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

These are small samples of mostly well-lit faces. Models like this one are known to do worse in poor light and for some skin tones and ages. Try it with your own group before relying on it. The limit for selfies is `MATCH_DISTANCE` in `lib/face-match.ts`; lower is stricter.

## The privacy rules

| Rule | Enforced in |
| --- | --- |
| You're only compared with people in a circle you share that hasn't ended | `lib/recognise.ts` |
| Both people must have a face saved and recognition on in that circle | `lib/recognise.ts` |
| Faces in a photo are only compared, or kept, if whoever added it has a face saved and photo finding on there | `lib/photos.ts` |
| A photo is only shown to the people its audience allows, checked again for every file | `canSee` in `lib/photos.ts` |
| Anyone in a photo can take it down, and it can't be added to that circle again | `takeDown` in `lib/photos.ts` |
| Photos and the faces in them are gone after 30 days | `lib/housekeeping.ts`, daily and at every sign-in |
| Blocking works both ways, everywhere | `NOT_BLOCKED` in `lib/people.ts` |
| An unknown face gets the same answer whether or not they use FaceCode | `lib/recognise.ts` |
| The recognised person is told, at most once an hour per scanner | `lib/recognise.ts` |
| A moment is visible only to the people in it; a circle sees only the days it met | `lib/moments.ts` |
| Nobody added by hand is counted until they agree, and anyone can take themselves out | `lib/moments.ts` |
| Cards are private unless made public; each link has its own audience | `getCard` in `lib/people.ts` |
| Faces from a selfie are compared and dropped, never stored | `app/api/scan/route.ts` |
| Faces are erased after 12 months without a sign-in, recognitions and activity after 90 days, IP addresses after about a day | `lib/housekeeping.ts`, run at every sign-in |
| Deleting a face or account removes it from the database immediately | foreign keys in `db/migrations` |

`tests/photos.test.ts`, `tests/recognition.test.ts`, `tests/moments.test.ts` and `tests/privacy.test.ts` hold these in place. If you change what's stored or who can see it, change `app/privacy/page.tsx` too.

## Accounts

Passwords are hashed with scrypt. Session tokens are random, stored only as hashes, and kept in an `HttpOnly` cookie for 60 days. Writes from other origins are refused, and sign-in, scanning and other sensitive routes are rate limited in Postgres. A strict content security policy is set in `next.config.ts`.

## Limits worth knowing

- The server can decrypt face data, because it does the matching. Someone with both the database and `APP_SECRET` could too. Keep them apart.
- Turning the head is a light check against photos, not certified liveness detection. Don't use FaceCode to control access to anything.
- Selfie pictures live in one browser. Clearing its data or changing phones loses them, so share the ones you want to keep.
- Uploads stop if the phone closes the app. Picking the same photos again carries on where it stopped.
- There are no push notifications. New photos show up in the app.
- HEIC files work where the browser can open them. iPhones convert them to JPEG when you pick them.
- A circle holds up to 500 people.
