# Inderaloka Cloud Sync — Supabase setup

This build retains authenticated, automatic per-account cloud synchronisation in Inderaloka Digital State 4.5.2. It uses Supabase Auth (email magic links), a private Postgres snapshot, revision-checked writes and automatic cloud revision polling (six-second interval). After sign-in, local changes upload automatically; no manual sync action is needed during normal use.

## What synchronises

The cloud snapshot contains the national simulation data: character registry, appointments, honours, ministries, offices, districts, constitution, Parliament, elections, judiciary, treasury, economy, diplomacy, security, scenarios, calendar, Gazette, archives and audit history.

The following remain local to each browser/device: theme, selected page and selected simulated game identity. This prevents a theme or game-role choice on one device from changing another device's presentation.

Use the **same Supabase account/e-mail** on every device to access the same private national-state snapshot. A different Supabase account gets a separate snapshot. This implementation is for one owner's devices; it is not yet a multi-user collaboration or invite system.

## 1. Create a Supabase project

1. Open the Supabase Dashboard and create a project.
2. Choose a project name and database password; save the database password securely.
3. Once the project is ready, open **Project Settings → API** (or the API Keys page in the current Dashboard).
4. Copy the **Project URL** and the **Publishable key** (`sb_publishable_...`). The legacy `anon` key is also accepted.
5. Do not use or expose the `service_role` key. The browser application must only receive a public publishable/anon key; access is restricted by Auth and database RLS.

## 2. Create the private snapshot table and permissions

1. In Supabase, open **SQL Editor**.
2. Open `backend/supabase/inderaloka-cloud-sync.sql` from this project.
3. Paste the complete file into a new SQL query and run it.
4. Confirm that `public.inderaloka_state_snapshots` exists and RLS is enabled.
5. No Realtime publication configuration is required in Version 4.5.2. The first-party adapter checks the private snapshot revision every six seconds.

The SQL script creates one row per authenticated owner. It allows an authenticated user to read only their own row. Browser writes are routed through `save_inderaloka_state`, which checks the caller's authenticated ID and expected revision before changing the snapshot. Direct table INSERT, UPDATE and DELETE are not granted to the browser role.

## 3. Configure Supabase email authentication

1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to your deployed Vercel URL, for example `https://YOUR-PROJECT.vercel.app`.
3. Add these Redirect URLs (replace the production hostname with your actual Vercel URL):
   - `http://localhost:8000/**`
   - `http://127.0.0.1:8000/**`
   - `https://YOUR-PROJECT.vercel.app/**`
   - Your custom domain, if you use one: `https://YOUR-DOMAIN/**`
4. Open **Authentication → Providers → Email** and ensure email sign-in/magic links are enabled.
5. Configure an SMTP provider for reliable delivery if your project needs higher-volume or production e-mail delivery. The built-in test e-mail service may be rate-limited.

The application uses Supabase Auth email OTP with PKCE and an e-mail redirect. Supabase sends the user a sign-in link; when the user opens it, the first-party adapter exchanges the one-time code for a persistent browser session.

## 4. Configure Vercel environment variables

From Terminal, open the project folder and link it to the Vercel project if you have not already done so:

```bash
npx vercel login
npx vercel link
```

Add the Supabase Project URL:

```bash
npx vercel env add SUPABASE_URL --environment production
```

Paste the Project URL when prompted.

Add the public Publishable key:

```bash
npx vercel env add SUPABASE_PUBLISHABLE_KEY --environment production
```

Paste the `sb_publishable_...` key when prompted. If you are using the legacy `anon` key, it can be stored as `SUPABASE_ANON_KEY` instead.

For preview deployments, repeat the commands using `--environment preview`. For local Vercel development, repeat using `--environment development`.

The endpoint `/api/config` (implemented by `api/config.js`) returns only the Supabase Project URL and public publishable/anon key. It does not return or read a service-role key.

Redeploy after adding or changing environment variables:

```bash
npx vercel deploy --prod
```

## 5. Configure local development (optional)

For a basic Python server, the Vercel `/api/config` route is not available. Use a local-only config file instead:

1. Copy `config.example.json` to `config.local.json`.
2. Edit `config.local.json` and enter the Project URL and public Publishable/anon key:

```json
{
  "url": "https://YOUR-PROJECT-REF.supabase.co",
  "anonKey": "sb_publishable_YOUR_PUBLIC_KEY"
}
```

3. Run:

```bash
python3 -m http.server 8000
```

4. Open `http://localhost:8000`.

`config.local.json` is ignored by Git and Vercel. Keep it in your local working copy only. The key is a public client key, but it must still be protected by the database RLS policies; never put a service-role key in this file.

Alternatively, use `npx vercel dev` after pulling development environment variables with `npx vercel env pull .env.local`.

## 6. Connect a device

1. Deploy the site and open it on the first device.
2. Navigate to **Tetapan & Sandaran → Inderaloka Cloud Sync**.
3. Enter your e-mail address and select **Hantar pautan log masuk**.
4. Open the e-mail and complete the magic-link sign-in.
5. The first authenticated device creates the initial cloud snapshot from its existing local state.
6. On another device, open the same deployed URL and sign in using the same e-mail account.
7. If that device has only the untouched starter data, the existing cloud state is downloaded automatically. If both the device and cloud already contain separate changes, the application asks which complete state to keep rather than silently overwriting either one.

After sign-in, edits are saved locally and uploaded after a short quiet period. Updates are detected on other signed-in devices by a six-second revision check, and also reconciled when a tab becomes visible again. When a browser returns online or becomes visible again, the app checks for missed cloud changes. Failed uploads are retried automatically with capped exponential backoff. The top-bar indicator and Settings card report **Menyegerakkan**, **Disegerakkan**, **Offline**, **Belum disegerakkan** or **Konflik data**. The **Segerakkan sekarang · Manual** action is retained only as a fallback.

## 7. Conflict handling

The application uses an optimistic revision check. Every successful save increments the cloud revision. If two devices change the state from the same revision, the second write is rejected as a conflict. The application then offers two explicit choices:

- **Gunakan versi awan** — save a local pre-restore backup and download the current cloud snapshot.
- **Kekalkan peranti ini dan gantikan versi awan** — upload this device's snapshot against the latest cloud revision.

This prevents silent last-write-wins data loss. Conflict resolution is at whole-state level, not field-by-field merging. Avoid editing the same national state simultaneously on two devices; if a conflict occurs, compare the two copies and select the intended version.

## 8. Troubleshooting

### Cloud not configured

Check that Vercel has both `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`) in the correct environment, then redeploy.

### Magic link redirects to an error

Check that the exact deployed hostname and local development URLs are in Supabase **Authentication → URL Configuration → Redirect URLs**. Check spam/junk folders and the Email provider settings.

### `permission denied` or RLS error

Re-run `backend/supabase/inderaloka-cloud-sync.sql`. Confirm the user is signed in and that the table has the SELECT RLS policy. The browser should call the RPC for writes; it should not write directly to the table.

### No cross-device updates

Verify the user is authenticated and has SELECT access to their own row through the RLS policy. Version 4.5.2 checks the snapshot revision every six seconds while the tab is visible. Realtime publication configuration is not required. Use **Segerakkan sekarang · Manual** as a fallback after checking the cloud status.

### Cloud client unavailable

The application uses `supabase-client.js`, a first-party adapter served from the same Inderaloka domain. Check the Network panel for `/supabase-client.js` and confirm HTTP 200. No Supabase SDK JavaScript is loaded from jsDelivr or unpkg. Local saving remains available if the cloud client cannot load.

### Different data on devices

Confirm both devices are signed in with the same e-mail/account and same Supabase project. Separate Supabase accounts intentionally have separate private snapshots.

## Security boundaries

- The Supabase publishable/anon key is designed for browser use; it is not a secret. RLS and the RPC's authenticated-owner check protect the snapshot.
- Never expose `service_role`, database passwords, SMTP passwords or other secrets in browser JavaScript or the `/api/config` response.
- The simulated identities (Sultan, Prime Minister, Judiciary, Administrator, Visitor) remain game roles. Supabase login authenticates the data owner, but does not yet implement real multi-user institutional permissions or collaboration.
- The entire fictional national state is stored as a JSONB snapshot. This is appropriate for the current single-owner simulation. A future multi-user production release should normalise key entities and implement server-enforced institutional memberships and action permissions.


## Version 4.5.2 — First-party Supabase client

The application no longer loads `@supabase/supabase-js` from jsDelivr. A small first-party adapter now runs on the Inderaloka origin, implementing the specific Supabase Auth PKCE magic-link, PostgREST snapshot read, RPC save and six-second revision-polling operations used by this application. The adapter deliberately does not claim to be the complete Supabase SDK. Session storage is first-party, reducing the impact of Edge's third-party tracking prevention on CDN-hosted scripts.


## Version 4.5.2 — First-party Supabase client
The page no longer loads `@supabase/supabase-js` from jsDelivr. It uses a compact first-party adapter implementing only the application-required Supabase PKCE email login, session refresh, PostgREST snapshot reads, revision-checked RPC saves and six-second cross-device revision polling. This is not a general-purpose replacement for the full Supabase SDK.
