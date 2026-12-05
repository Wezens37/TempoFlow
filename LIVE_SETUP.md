# TempoFlow Personal Mobility — setup

## 1. Upgrade the existing website (no new Vercel or GitHub project)

Extract this ZIP. Keep a backup of your working project. Copy the contents of this archive's TempoFlow folder into your existing tracked project folder, **not** its `.git` directory. Preserve your existing `.env.local` and `.git` folders. Do not copy real keys into GitHub. Delete the previous `package-lock.json` before running `npm install`; the former lockfile did not contain web-push. Run:

```sh
npm install
npm test
npm run build
npm run dev
```

Open the localhost URL. Use public landmarks, not exact home addresses. Your current `TOMTOM_API_KEY` in Vercel remains unchanged. Commit the updated code and newly generated package-lock.json through GitHub Desktop. Make sure no `.env.local`, `.env`, private keys or real credentials are in the commit. Push origin; Vercel should redeploy the existing project. No new domain required.

Your previous live site remains active until you push and the build succeeds. On a fresh clone, the same npm commands work; the separate historical offline HTML needs no dependency or key. This release adds `web-push` 3.6.7 for server notifications. The registry was not accessible in the build environment, so actual npm installation and the production Web Push package were not tested here; `npm install` and Vercel deployment must be checked by you. The build script and tests work without that package because push loads it only when needed.

## 2. Try the new features before any database setup

- Live planner: choose public landmarks or use saved places. The Save button stores a local favorite. Home/Work/School are labels; use nearby public landmarks rather than private addresses.
- My places & routines: add two favorites, set earliest/usual departure, deadline, buffer, reminder time and days. Save the schedule, then open the next commute. Favorites and the routine persist in local browser storage. One recurring routine per browser in this pilot.
- Community reports: select a category, severity, and public location. Leave sharing unchecked for a local-only report. Reports expire after 48 hours. They will appear on the map and in route comparisons on that device. No fabricated extra minutes are added. For comparable routes within two minutes of the fastest provider estimate, the optional preference selects fewer nearby road-related reports, without sacrificing the arrival deadline. A report within 60 m does not establish an actual obstruction. Non-road categories remain visible but do not penalize car routes. Reports are not sent to the City of Cupertino.
- If travel times differ by less than one minute across sampled departures, TempoFlow says there is no significant traffic advantage. Cards for identical departure choices are grouped. The optimizer shows provider delay and time shifted relative to usual departure. The latest option is recommended by default in the no-advantage case.

## 3. Shared reports (optional)

Create a separate Supabase project for TempoFlow. This avoids touching your CivicFix database and avoids mixing data. Follow service terms and involve a parent/guardian where required. If you use an existing project, inspect the `tf_`-prefixed schema first. In its SQL Editor, run `supabase/tempoflow.sql` once. In Project Settings/API Keys, copy the project URL and a server-only secret key (or legacy service_role JWT).

In **Vercel > TempoFlow > Settings > Environment Variables**, add these two server-only production variables:

- `SUPABASE_URL` — your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — server-only Supabase secret or legacy service-role key. Mark Sensitive; never use a publishable/anon key for this variable.

For local testing, put the same values in `.env.local` (never in Git). Redeploy and verify the Community reports tab detects shared storage. Explicitly check Share, create a test report at a public landmark, then open a different browser and confirm it appears. Remove your test report. Reports are anonymous device-owned, fixed-category submissions with bounded coordinates, 48-hour expiration, a small active-report cap and a daily posting limit; no free-text notes or account sign-in. This is not a city-approved reporting or moderation system. A production release needs stronger anti-abuse and moderation controls.

## 4. Real daily notifications (optional; HTTPS and a supporting browser required)

After `npm install`, generate the server's Web Push VAPID keypair:

```sh
npm run push:keys
```

Create a long random scheduler secret locally, for example:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Add these values as Vercel **server-side** environment variables (and `.env.local` only if you want to test localhost). Do not paste them into chat or GitHub.

- `VAPID_PUBLIC_KEY`: the generated public key.
- `VAPID_PRIVATE_KEY`: the generated private key (Sensitive).
- `VAPID_SUBJECT`: `mailto:` followed by a valid project contact email you are authorized to use; use a parent/guardian or project contact if appropriate. This is server configuration, not a user's personal email.
- `CRON_SECRET`: the generated random string (Sensitive).
- Keep existing `TOMTOM_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` configured.

Redeploy. On the HTTPS site, save a routine and check consent. Enable daily notifications; Chrome should ask permission. Click **Send test notification**. Confirm it arrives. Do not use a file:// page for this test. Mobile support depends on the OS/browser; Chrome desktop is the first test target.

### Schedule the real daily briefing

Vercel Hobby scheduling is limited to daily runs with hourly precision, so this project uses optional Supabase Cron for flexible schedule times rather than a Vercel cron entry. In Supabase, enable the `pg_cron` and `pg_net` extensions, then use Vault to save the `tf_cron_url` (your HTTPS production URL ending in `/api/community?cron=1`) and `tf_cron_secret` (the exact same long secret as Vercel). Run `supabase/scheduler.sql`. It checks every five minutes and calls the authenticated endpoint only if a plan is due. There is no automatic setup by deploying the ZIP.

On the site, choose the travel days and a reminder at least 15 minutes before the earliest departure (30–60 minutes is preferable). Save, enable notifications, and test. Verify an actual scheduled notification by setting a future same-day routine and notification time, then waiting for the next eligible scheduler tick. At the scheduled time, the server requests up to six future estimates from TomTom, accounts for active shared road reports, chooses a feasible route and departure, and sends an ETA and distance. Clicking the notification opens My places & routines; choose View recommended route to see the stored route. The user can open the app and refresh the route before leaving. Delivery depends on service availability, quota, permission, and browser/OS. It is not guaranteed to arrive at an exact minute; missing API data or a missed window does not yield a fabricated route. Pilot is limited to ten device schedules and two per scheduler batch. Users must explicitly re-enable after editing the routine to sync changed details. Use Disable & delete server schedule to stop and remove the stored plan.

Data is stored only after explicit consent for scheduled push. Locally saved favorites are private to the browser, not synced across devices. Local-only hazard reports cannot be used in background cloud forecasts; shared ones can. No GPS tracking, no public user schedules, no exact private home addresses. Do not use this prototype for emergency navigation, safe-route guarantees or production traffic policy. Review TomTom data-use and caching terms before a public deployment; stored latest route is only for the user's daily briefing, and replaced on the next run or deleted on opt-out. Free quotas are not unlimited; restrict access and monitor usage.

## Verification status

54 automated logic/handler tests pass, and the production asset build passes. Tests use injected/mock provider responses; no real TomTom requests, database schema execution, push delivery, cron scheduling, or real shared report persistence were tested in this environment. The traffic-count Ridge model and historical city simulator are unchanged. The original report PDF describes the earlier historical prototype; update it to distinguish the new live features and background pilot before submission.

References: [TomTom Orbis v2 routing](https://docs.tomtom.com/routing-api/documentation/tomtom-orbis-maps/v2/calculate-route), [Supabase Cron](https://supabase.com/docs/guides/cron), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Supabase Vault](https://supabase.com/docs/guides/database/vault), [Web Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [Vercel scheduling](https://vercel.com/docs/cron-jobs/usage-and-pricing).
