CLOUD SYNC QUICK CHECKLIST — VERSION 4.5.2

[ ] Create a Supabase project.
[ ] Run backend/supabase/inderaloka-cloud-sync.sql in Supabase SQL Editor.
[ ] Confirm RLS is enabled for public.inderaloka_state_snapshots.
[ ] Confirm SELECT policy/RLS is enabled; no Realtime publication is required in 4.5.2.
[ ] Enable Email magic-link sign-in.
[ ] Set Supabase Site URL to the Vercel production URL.
[ ] Add localhost and Vercel redirect URLs to Supabase Auth.
[ ] Add SUPABASE_URL in Vercel production environment.
[ ] Add SUPABASE_PUBLISHABLE_KEY in Vercel production environment.
[ ] Redeploy: npx vercel deploy --prod
[ ] Log into Inderaloka on device 1 and initialise the cloud snapshot.
[ ] Log into Inderaloka on device 2 with the SAME account.
[ ] Confirm edits in the Character Registry are detected on the second device within approximately six seconds.

Never expose a Supabase service_role key or database password in client-side code.
See docs/CLOUD-SYNC-SETUP.md for full instructions.

[ ] Confirm /supabase-client.js loads from inderaloka-ds.vercel.app (HTTP 200).
[ ] Confirm no jsDelivr Supabase SDK request appears in Network.
