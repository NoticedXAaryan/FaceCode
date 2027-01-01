![FaceCode: photos that find you](docs/images/website.png)

# FaceCode

Everyone drops in the photos they took, and each person gets the ones they're in, straight away. For trips, parties, weddings and flats, where the photos end up on six phones and nobody ever sends them.

Photos only find people who joined the same **circle** and agreed to it, so it can't identify strangers. Photos are deleted after 30 days: it passes them on, it doesn't store them.

It's a web app that installs to the home screen on iPhone and Android. There's no app store step.

![An invite with photos waiting, photos of you, one photo, and a circle](docs/images/app.png)

## What it does

- **Circles.** Start one, share the link or QR code, set an end date if it's a one-off.
- **Photos.** Pick as many as you like. Each one is read on your phone, sent small first so people see it within seconds, then in full size.
- **Photos of you.** They arrive by themselves. Join late or add your face later, and the ones you're in are already there.
- **Photos for everyone.** The cake, the view, the decorations: pictures with nobody in them go to the whole circle.
- **Rules.** Each circle chooses who gets what. If there's a face it doesn't know, it asks whoever added the photo. Anyone in a photo can take it down.
- **Good ones to post.** Of several alike, it suggests the sharp one with everybody's eyes open.
- **Selfies.** Take one with the app's camera and the day counts for everyone in it. The picture stays on your phone.
- **Days together.** How many days you've had with each friend, from photos and selfies, and how many weeks in a row a circle has met.
- **Waves.** A nudge for someone you haven't seen in a while. One a day, no messages.
- **Cards.** A name tag with your links. Each link is visible to anyone, your circles, or only your connections.
- **Name quiz.** Learn the faces in a circle before you meet them.
- **People and activity.** Connections, private notes, and a record of every time a photo finds you.

## Run it

You need Node 20.9 or later.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Nothing else to set up: without a `DATABASE_URL` it uses an embedded Postgres in `.data/`, photos are kept in a folder there, and emails are printed in the terminal.

Phones only allow the camera over HTTPS, so to try it on a phone, deploy it or put a tunnel in front of your computer.

## Put it online

It needs a Node host and a Postgres database (version 14 or later). On Vercel with Neon, import the repository and set these variables. Migrations run as part of each deploy.

| Variable | Needed | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string |
| `APP_SECRET` | recommended | Encrypts face data. Make one with `openssl rand -base64 48`. **If you change or lose it, everyone has to scan their face again.** Without it, the database password is used, so changing that password has the same effect. You can add it later without losing anything. |
| `APP_URL` | yes, except on Vercel | Public address, such as `https://facecode.example.com`. On Vercel the project's own address is used. |
| `OPERATOR_NAME`, `CONTACT_EMAIL` | before inviting anyone | Who is responsible for people's data. Shown on the privacy and terms pages. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | for photos | A private bucket on Cloudflare R2, AWS S3 or anything compatible. **Without it, adding photos is switched off.** See [Photo storage](#photo-storage). |
| `CRON_SECRET` | for photos on Vercel | Any long random string. Lets the daily clean-up delete old photos. |
| `RESEND_API_KEY`, `MAIL_FROM` | recommended | Password resets and email confirmation, through [Resend](https://resend.com). Without them, nobody can recover a lost password. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | "Continue with Google". Redirect address: `{APP_URL}/api/auth/google/callback` |

### Photo storage

Phones upload straight to the bucket, so it needs to accept that. On Cloudflare R2:

1. Create a bucket. Leave public access off.
2. In its settings, add this CORS policy, with your own address:

   ```json
   [{ "AllowedOrigins": ["https://facecode.example.com"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
   ```

3. Create an API token that can read and write objects in that bucket only. Its access key ID and secret are `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`. `S3_ENDPOINT` is `https://<account-id>.r2.cloudflarestorage.com`.
4. Redeploy. The address is part of the security policy, which is fixed when the app is built.

On AWS, also set `S3_REGION`. On a server with its own disk you can set `PHOTO_DIR` to a folder instead, and call `GET /api/cron` once a day with `Authorization: Bearer $CRON_SECRET`.

### Other hosts

On any other host, run `npm run migrate`, `npm run build` and `npm start`. The app reads visitor addresses from `x-real-ip` or `x-forwarded-for` to limit password guessing, so your proxy must set one of them itself.

Everything lives in a Postgres schema called `fc`. Tables from the first version of FaceCode are left alone, and their accounts and faces are not carried over.

**Before a public launch**, have a lawyer read `/privacy` and `/terms`. Face data is regulated as biometric data in many places, including under GDPR in Europe, BIPA in Illinois and the DPDP Act in India.

## Check it

```bash
npm run typecheck && npm run lint && npm test
```

The browser tests run against a production build and a real, disposable Postgres:

```bash
npm run build && E2E_DATABASE_URL=postgres://postgres@localhost:5432/facecode_test npm run e2e
```

Some of them use real faces: a simulated camera, and photos of people. Those files aren't in the repository because they show real people, so the tests are skipped unless `E2E_FACES` points to a folder with your own. `e2e/face.spec.ts` and `e2e/photos.spec.ts` say what to put in it.

## Read more

- [How it works](docs/HOW-IT-WORKS.md): how photos are sorted, the privacy rules and where they're enforced
- [Brand](docs/BRAND.md): logo, colour, type, motion, voice, the cast

## Licence

See [LICENSE](LICENSE).
