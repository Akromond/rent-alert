# Rent Alert

Direct landlord-to-tenant rentals across Ghana with **proximity alerts**: walk or drive past a place for rent and your phone tells you, with photos, the move-in cost, the verified landlord, and directions to the door. No agents.

| Path | What |
|---|---|
| `apps/mobile` | Expo SDK 58 app for iOS and Android (expo-router, routes in `src/app`) |
| `apps/admin` | Next.js 16 admin console: Ghana Card checks, property proof, listing moderation, reports, people, settings |
| `packages/shared` | Ghana data, money and map helpers, alert rules, validation, database types (+ unit tests) |
| `supabase` | Migrations, row level security, functions, seed data, pgTAP tests, Edge Functions. See `supabase/README.md` |
| `brand` | Logo, app icons, favicons and social card. See `brand/README.md` |
| `docs/store-listing.md` | Store text, Google Play background location declaration, App Store review notes |

## Getting started (Windows, macOS, Linux)

Prerequisites: Node 24, pnpm 10, Docker Desktop (for local Supabase).

```bash
pnpm install
pnpm db:start            # local Supabase in Docker, prints the API URL and publishable key
pnpm db:test             # 39 database tests: security, search, alerts, notifications, payments
pnpm test                # unit tests
pnpm typecheck

cp apps/mobile/.env.example apps/mobile/.env              # Supabase URL + publishable key
cp supabase/functions/.env.example supabase/functions/.env
pnpm functions:serve     # Edge Functions locally
pnpm mobile              # Metro dev server
pnpm admin               # admin console on http://localhost:3001 (copy apps/admin/.env.example to .env.local)
```

Background location, geofencing, spoken alerts and push notifications need a **development build** (not Expo Go):

```bash
cd apps/mobile
npx eas-cli@latest build --profile development --platform android   # or ios
```

End-to-end flows for a development build are in `apps/mobile/.maestro` (`maestro test .maestro`).

## Web app (PWA)

The browser build is a proper Progressive Web App: installable, opens standalone
and survives offline (a service worker caches the app shell; saved results keep
working through the app's own offline cache).

```bash
pnpm web:build     # exports apps/mobile/dist and finishes it into a PWA
pnpm web:preview   # serves the build on http://localhost:3000
```

`apps/mobile/dist` is a static folder — deploy it to any static host that
rewrites unknown paths to `index.html`. The build bakes in the `EXPO_PUBLIC_*`
values from `apps/mobile/.env`, so rebuild with the Supabase URL your visitors
will actually reach (a LAN IP for phone testing, the production URL to deploy).

The browser build degrades gracefully where a phone cannot: maps show a
placeholder, geofenced background alerts are native-only, and spoken Twi/Fante/
Ga/Ewe need the `speak` function (see below). The native app stays the primary
experience — build it with EAS as shown above.

### Seed accounts (local only)

| Who | Login |
|---|---|
| Tenant: Yaw Asante | phone `+233 24 000 0010`, code `123456` |
| Landlord: Kwame Mensah (verified, Accra/Spintex) | phone `+233 24 000 0001`, code `123456` |
| Caretaker: Ama Owusu (verified) | phone `+233 24 000 0006`, code `123456` |
| Unverified landlord: Adjoa Frimpong | phone `+233 24 000 0011`, code `123456` |
| Admin | `admin@rentalert.local` / `rentalert-admin` |

## How proximity alerts work

See `packages/shared/src/alerts.ts` and `apps/mobile/src/features/alerts/engine.ts`.

- **iOS:** the 19 nearest matching listings are OS geofences, plus one 2 km "refresh" fence around the person (iOS allows 20). iOS wakes the app for geofence events even when it is closed. Driving mode adds live location updates.
- **Android:** Android does not wake a closed app for geofences. Background alerts run on a low-power location service, with the required "Rent Alert is on" notification.
- **Rules for every alert:** each place alerts at most once a week; quiet hours and a daily limit apply; featured listings rank slightly closer.

Each alert shows a notification whose sound is a chime plus a spoken sentence in the person's language (`apps/mobile/assets/sounds`). With "Speak alerts" on, the price and place are read aloud too.

## Languages and voice

English is the source (`apps/mobile/src/i18n/en.ts`). The app currently offers English and a complete Twi draft. Fante, Ga and Ewe are shown as coming soon because their dictionaries are not complete; they are not offered as working choices.

| Language | Status |
|---|---|
| English | Complete |
| Twi | Complete machine draft of every sentence, needs native review |
| Fante, Ga, Ewe | Translation in progress, not selectable yet |

Run `pnpm i18n:check` to verify that every selectable language has complete UI copy.

To translate or review:

```bash
pnpm i18n:export   # writes apps/mobile/src/i18n/review/translations.csv (opens in Excel or Google Sheets)
# native speakers fill in or correct the Twi, Fante, Ga and Ewe columns
pnpm i18n:import   # writes the language files back; checks every {placeholder} is kept
```

Machine first drafts with Khaya AI (GhanaNLP), for any sentence a language is still missing:

```bash
KHAYA_API_KEY=... pnpm i18n:khaya fat ga ee   # fills only empty lines, marks each one "machine draft" in the notes column
```

Machine drafts are a starting point for reviewers, not a finished translation. Reviewed lines are never overwritten.

Push notification and SMS wording per language is in `supabase/functions/_shared/push-copy.ts` and `sms-copy.ts`.

**Voice:**

- English uses the phone's own voice, so it works offline.
- Phones have no Twi, Fante, Ga or Ewe voices. Those sentences are spoken by Khaya AI (GhanaNLP) through the `speak` Edge Function and cached, so each sentence is generated once.
- Without a Khaya key, the app says the English version instead.
- The spoken alert sounds are built with `pnpm sounds:alerts`, either from a native speaker's recording or, until those exist, from a Khaya AI voice (see `apps/mobile/assets/sounds/README.md`).

## Before launch

- Replace the placeholder app id `com.rentalert.app` in `apps/mobile/app.config.ts` with your own domain.
- Accounts and keys:
  - Google Maps keys (Android and iOS), restricted to the app
  - an EAS project
  - Supabase Pro
  - Arkesel or Hubtel with the "RentAlert" sender ID
  - Paystack
  - Khaya AI
  - the Apple and Google developer accounts
- Native-speaker review of all translations, and recordings of the four alert sentences (run `pnpm sounds:alerts` with a Khaya key for interim voices).
- A Ghanaian lawyer to review `apps/mobile/src/content/legal.ts`, and registration with the Data Protection Commission.
- Real photos for the welcome screen and store screenshots.
