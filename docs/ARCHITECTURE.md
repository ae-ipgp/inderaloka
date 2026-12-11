# Architecture — Inderaloka Digital State 4.3

## Runtime layers

The v4.3 public-portal layer uses a responsive horizontal header and grouped navigation. `assets/icons.svg` supplies local vector icons; `assets/crest.svg` contains the provisional state emblem. The core data remains independent of the presentation layer.

1. **Presentation** — static HTML, CSS and client-side modules. The portal is hosted on Vercel and remains usable in local-only mode.
2. **Domain model** — `core.js` owns canonical state transitions, simulated roles, institutional workflows and migration of local state.
3. **Local persistence** — `localStorage` key `inderaloka-ds41`, retained for backward compatibility with existing v4.1 browser data.
4. **Authentication** — Supabase Auth email magic-link session. The same account is used on each device.
5. **Cloud persistence** — `public.inderaloka_state_snapshots` stores one JSONB state snapshot per authenticated owner.
6. **Conflict control** — `save_inderaloka_state` checks `p_expected_revision` under a per-owner advisory transaction lock; stale writes return the latest snapshot as a conflict.
7. **Cross-device change detection** — the first-party adapter polls the private snapshot revision every six seconds and notifies the cloud-sync controller when a newer revision appears. The current tab ignores its own client ID.
8. **Runtime configuration** — Vercel `api/config.js` returns only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_ANON_KEY`. Local development can use ignored `config.local.json`.

## Character identity linkage

`characters` is the canonical master registry. Institutional records reference a character by stable ID, rather than copying profile names. The Tengku Mahkota profile stores a `givenName`, `patronymicFromId`, `patronymicConnector` and `autoPatronymic` flag. `syncDerivedCharacterNames()` recalculates the display name from the current Sultan master profile after state creation, normalisation/import and character edits. Historical publications retain their captured wording.

## Cloud snapshot boundary

The snapshot includes the national state, character registry, institutional links, decisions and historical records. The `ui` object (theme, active page and simulated role) is deliberately not uploaded. Those are device-local preferences.

## Ownership and access

`owner_id` is derived from `auth.uid()` inside the database function. The client cannot choose another owner ID. RLS permits SELECT only when `auth.uid() = owner_id`. Table INSERT/UPDATE/DELETE are not granted to browser roles; writes execute via the checked RPC. The public browser key is not a secret and is not treated as authorisation.

## Conflict policy

Every successful cloud write increments a monotonically increasing revision. A client must submit the last revision it observed. If it is stale, the database returns `status = conflict` with the current payload and revision. The application asks the user to keep the cloud state or replace it with the local state. There is no automatic field-level merge.

## Offline behaviour

All normal simulator actions still save to localStorage. When the network returns, the application attempts to sync if the user is authenticated and no unresolved conflict exists. If Supabase is unreachable, the application remains available locally.

## Security and scope limitations

- The current cloud model is one owner account and one private national-state snapshot.
- It does not implement invited collaborators, granular institutional accounts or server-side validation of simulated game roles.
- The entire snapshot is JSONB; a future collaborative release should normalise major entities and enforce memberships and actions in server-side functions.
- Never deploy the Supabase service-role key or database password to browser or public runtime configuration.


## First-party Supabase adapter (4.5.2)
`supabase-client.js` is served from the Inderaloka origin and implements only the client methods consumed by `cloud-sync.js`: PKCE email magic-link auth, session refresh/sign-out, PostgREST `select().eq().maybeSingle()`, the `save_inderaloka_state` RPC, and six-second snapshot revision polling. It is not the complete `@supabase/supabase-js` SDK and does not expose unused Supabase services.


## First-party Supabase adapter (4.5.2)
`supabase-client.js` is served from the Inderaloka origin and implements only the APIs consumed by `cloud-sync.js`: PKCE email magic-link authentication, session refresh/sign-out, PostgREST `select().eq().maybeSingle()`, the `save_inderaloka_state` RPC, and six-second snapshot revision polling. It is not the complete `@supabase/supabase-js` SDK.
