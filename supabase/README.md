# Rent Alert backend (Supabase)

Postgres with PostGIS, row level security on every table, Edge Functions, Storage and scheduled jobs.

| Path | What |
|---|---|
| `migrations/` | Schema, business rules, security, notifications, admin helpers |
| `seed.sql` | Local test data: listings across six cities and test accounts |
| `tests/database/` | pgTAP tests (`pnpm db:test`) |
| `functions/` | Edge Functions (below) |

## Edge Functions

| Function | Called by | Job |
|---|---|---|
| `send-sms` | Supabase Auth (Send SMS hook) | Sends sign-in codes through Arkesel or Hubtel, in the person's language |
| `submit-verification` | The app | Ghana Card check under L.I. 2523: sends the card number and a live selfie to a certified provider for a biometric match with the National Identity Register, then deletes the selfie. The card number is encrypted; only the last 4 digits and a peppered hash are readable |
| `push-dispatch` | pg_cron, every minute | Sends queued notifications through Expo, in each person's language |
| `paystack-init` | The app | Starts a Mobile Money or card payment for a featured listing or Premium |
| `paystack-webhook` | Paystack | Confirms payments after checking the signature and the amount |
| `speak` | The app | Turns Twi, Fante, Ga and Ewe sentences into speech with Khaya AI, cached in Storage |
| `delete-account` | The app | Deletes a person's uploads and account |
| `purge-docs` | pg_cron, daily | Deletes any identity photos left from older checks 90 days after the decision |

Shared code is in `functions/_shared/`. The pure parts (signatures, encryption, notification wording) are unit tested in `packages/shared`.

## Running locally

```bash
pnpm db:start                 # Docker; applies migrations and seed
pnpm db:test                  # 39 pgTAP tests
cp supabase/functions/.env.example supabase/functions/.env   # local test secrets
pnpm functions:serve          # all Edge Functions on http://127.0.0.1:54321/functions/v1
```

Local sign-in uses fixed test codes (`123456`, see `config.jsonc` under `auth.sms.test_otp`), so no SMS is sent.
The dummy Twilio credentials under `auth.sms.twilio` only exist to satisfy the CLI's "a provider must be
configured" rule — without one the CLI disables phone login outright (`GOTRUE_EXTERNAL_PHONE_ENABLED=false`)
and the test codes become unreachable. GoTrue never calls Twilio for numbers listed in `test_otp`.

> **After a machine restart:** Docker auto-starts the containers, but some come up degraded — most often
> PostgREST loads an incomplete schema cache and every RPC answer fails with `PGRST202` (HTTP 404).
> Recover with `pnpm db:stop`, then
> `pnpm db:start -- --exclude studio,imgproxy,logflare,vector,supavisor`
> (those five images are not cached locally and their pull can stall; the app does not need them).
> Lighter fix for RPC 404s alone:
> `docker exec supabase_db_rent-alert psql -U postgres -d postgres -c "notify pgrst, 'reload schema';"`

## Going live

1. **Create the project** in the Supabase region closest to Ghana. Use the Pro plan for daily backups and image resizing.

2. **Push the database**
   ```bash
   supabase link --project-ref <project-ref>
   supabase db push
   ```

3. **Set the secrets**
   ```bash
   supabase secrets set \
     ARKESEL_API_KEY=... SMS_SENDER_ID=RentAlert \
     SEND_SMS_HOOK_SECRET='v1,whsec_...' \
     VERIFICATION_PEPPER="$(openssl rand -hex 32)" \
     VERIFICATION_KEY="$(openssl rand -base64 32)" \
     PAYSTACK_SECRET_KEY=sk_live_... PAYSTACK_CALLBACK_URL=rentalert://payments/done \
     KHAYA_API_KEY=... KHAYA_SPEAKER=female \
     EXPO_ACCESS_TOKEN=... \n     IDENTITY_PROVIDER=<provider>
   ```
   - `IDENTITY_PROVIDER` names the company that runs the biometric Ghana Card check. It must be certified for the NIA Identity Verification Services platform, and Rent Alert needs Data Protection Commission certification before going live. Add its request and response mapping in `functions/submit-verification/index.ts` (`checkWithProvider`). Until a provider is set, checks wait as "Provider not connected" and nobody can approve them.
   - Never set `IDENTITY_SANDBOX_ALLOWED` in production. The sandbox only runs against a local stack.
   - For Hubtel instead of Arkesel, set `SMS_PROVIDER=hubtel`, `HUBTEL_CLIENT_ID` and `HUBTEL_CLIENT_SECRET`.
   - Keep `VERIFICATION_KEY` safe. Without it nobody can read the stored Ghana Card numbers. The admin console needs the same value.

4. **Deploy the functions**
   ```bash
   supabase functions deploy
   ```

5. **Let the scheduled jobs call the functions.** In the SQL editor:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
   select vault.create_secret('<service role key>', 'service_role_key');
   ```
   Until these exist, the push and purge jobs do nothing.

6. **Auth settings** (Dashboard, Authentication):
   - Turn on the Phone provider and anonymous sign-ins.
   - Under Hooks, add the Send SMS hook as an HTTPS hook to `https://<project-ref>.supabase.co/functions/v1/send-sms`. Copy the generated secret into `SEND_SMS_HOOK_SECRET`.
   - Do not copy the local test codes to production.

7. **Paystack** (Dashboard, Settings, API Keys and Webhooks): set the webhook URL to `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`. Payments stay off until you switch them on in the admin console.

8. **First admin.** Create a user with email and password in the Dashboard, then run:
   ```sql
   update public.profiles set roles = array_append(roles, 'admin') where id = '<user id>';
   ```

9. **Ghana Data Protection Commission.** Register as a data controller before launch (Data Protection Act, 2012 (Act 843)).
