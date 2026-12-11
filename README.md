# Inderaloka Digital State 4.5.2

**InderaMaya.ir — Portal Rasmi Negara Inderaloka**

A fictional official-state portal and constitutional-monarchy simulator. It includes 25 modules, 208 seeded profiles, 13 ministries, a 70-article constitution draft, 60 House seats, 30 Senate seats, 30 foreign-country profiles and 30 date-triggered scenarios.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Tests

```bash
npm test
```

## Vercel deployment

```bash
npx vercel login
npx vercel
npx vercel deploy --force --prod
```

The project is static-host compatible. Set Supabase environment variables and run the included SQL migration if cloud synchronisation is required. See `docs/` for the complete guide.

## Key capabilities

- Central character registry with stable IDs and linked names, titles, awards, roles and appointments.
- Profile updates are audit-logged in Archives/Chronology, not published as Gazette announcements.
- Award/title reconciliation report and rules by order code.
- Local portrait illustrations for every seeded character and SVG insignia illustrations.
- Royal family, court and regalia visual directories.
- 13 ministry workspaces and senior personnel.
- Bicameral Parliament with interactive semicircular chamber seating.
- Editable succession order and 70-article constitution draft in a book-like reader.
- Game clock with auto-run, pause/resume, rewind and fast-forward controls; dated events/scenarios follow the simulation date.
- Thirty categorized scenarios and a diplomacy strategy system.
- Thirty country profiles enriched using Wikidata/Wikipedia public endpoints, with source links and retrieval dates.
- Passport, currency, national symbols and draft anthem player/lyrics.
- BM/EN UI switch, finalisation checklist, archives and local backups.
- First-party Supabase-compatible cloud client; PKCE email sign-in, revision-checked saves and six-second cross-device polling.

## Important distinctions

This project is a local-first fiction simulator. User-supplied canon is retained; uncertain facts are labelled provisional or recorded in the canon decision register. The working territory interpretation and the draft constitution are documented for review. Country leader data comes from external public sources and must be verified. SVG profile art is illustrative, not real photographic likenesses.

The five in-app identities are simulated gameplay permissions and are not a secure multi-user constitutional authorisation model. Supabase sync requires a configured project, database migration and authenticated account. Production security, browser compatibility, privacy review and legal/constitutional sign-off are not implied by passing the included automated tests.

## Documentation

- `docs/HONOURS-AUDIT-REPORT.md`
- `docs/CANON-DECISIONS.md`
- `docs/CONSTITUTION-AND-PARLIAMENT.md`
- `docs/WIKIPEDIA-ATTRIBUTION.md`
- `docs/DEPLOY-VERCEL-TERMINAL.md`
- `docs/CLOUD-SYNC-SETUP.md`


## Version 4.5.2 updates
Use **Direktori → Daftar Individu Negara → Audit gaya rasmi** to inspect potential inconsistencies. Open each profile to edit its formal style; the display is derived from the master profile, gender, office style and honour record. The simulation clock now displays Malay 12-hour time beside the date. System-only changes and profile audit logs appear in Archives and Chronology, not the National Gazette.

The directorate register is available under Public Administration. Each ministry can have multiple directorate records. The legacy `directorGeneralId` is retained for backwards compatibility with existing saves.


## Cloud client compatibility note (4.5.2)
The page no longer loads the Supabase JavaScript SDK from jsDelivr. It serves `supabase-client.js` from the Inderaloka origin. This compact adapter implements only the Supabase Auth and PostgREST operations used by this application; it is not a general-purpose replacement for the full Supabase SDK. Other devices are detected using a six-second snapshot revision poll rather than a Supabase Realtime WebSocket.


Production hostname configured in deployment guidance: `https://inderaloka-ds.vercel.app`.
