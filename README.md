![FaceCode: you had to be there](docs/images/website.png)

# FaceCode

The social app that only works in person. Take one selfie with your friends, name tags land on everyone in it, and that day counts for all of them. Over time it shows who you really spend your time with, and who you haven't seen in far too long.

No feed, no followers, no posting. The picture stays on your phone. Names only appear between people who joined the same **circle** and both agreed to it, so it can't identify strangers.

It's a web app that installs to the home screen on iPhone and Android. There's no app store step.

![Home, a circle, a friend's card and the name quiz](docs/images/app.png)

## What it does

- **Circles.** Start one, share the link or QR code, set an end date if it's a one-off.
- **Selfies.** One picture, and the day counts for everyone in it. Anyone without a face saved can be added by hand, and it counts once they say they were there.
- **Days together.** Your week at a glance, how many days you've had with each friend, and how many weeks in a row a circle has met.
- **Waves.** A nudge for someone you haven't seen in a while. One a day, no messages.
- **Who's that?** Point the camera at a new group and see their names. It reads FaceCode QR codes too.
- **Cards.** A name tag with your links. Each link is visible to anyone, your circles, or only your connections.
- **Name quiz.** Learn the faces in a circle before you meet them.
- **People and activity.** Connections, private notes, and a record of every time someone recognises you.

## Run it

You need Node 20.9 or later.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. Nothing else to set up: without a `DATABASE_URL` it uses an embedded Postgres in `.data/`, and emails are printed in the terminal.

Phones only allow the camera over HTTPS, so to try it on a phone, deploy it or put a tunnel in front of your computer.

## Put it online

It needs a Node host and a Postgres database (version 14 or later). On Vercel with Neon, import the repository and set these variables. Migrations run as part of each deploy.

| Variable | Needed | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string |
| `APP_SECRET` | recommended | Encrypts face data. Make one with `openssl rand -base64 48`. **If you change or lose it, everyone has to scan their face again.** Without it, the database password is used, so changing that password has the same effect. You can add it later without losing anything. |
| `APP_URL` | yes, except on Vercel | Public address, such as `https://facecode.example.com`. On Vercel the project's own address is used. |
| `OPERATOR_NAME`, `CONTACT_EMAIL` | before inviting anyone | Who is responsible for people's data. Shown on the privacy and terms pages. |
| `RESEND_API_KEY`, `MAIL_FROM` | recommended | Password resets and email confirmation, through [Resend](https://resend.com). Without them, nobody can recover a lost password. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | "Continue with Google". Redirect address: `{APP_URL}/api/auth/google/callback` |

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

One of them feeds video of real faces to a simulated camera, from enrolment to a name on screen. The clips aren't in the repository because they show real people, so it's skipped unless `E2E_FACES` points to a folder with your own. `e2e/face.spec.ts` says what to record.

## Read more

- [How it works](docs/HOW-IT-WORKS.md): the recognition pipeline, the privacy rules and where they're enforced
- [Brand](docs/BRAND.md): logo, colour, type, motion, voice, the cast

## Licence

See [LICENSE](LICENSE).
