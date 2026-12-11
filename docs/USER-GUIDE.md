# User Guide — Inderaloka Digital State 4.3

## First launch

1. Extract the project ZIP.
2. From the project root, run `python3 -m http.server 8000` (Windows: `py -m http.server 8000`).
3. Open `http://localhost:8000` in a modern browser.
4. The application starts with the established Inderaloka canon and 53 editable provisional character profiles. Changes are automatically saved to that browser.
5. The role selector changes the simulated institutional identity.

## Visual appearance

The default theme is **Royal Ivory**, inspired by the supplied InderaMaya screenshot: white institutional header, horizontal navigation, navy editorial typography, fine neutral borders, gold highlights and spacious national-statistic cards. Midnight Sovereign and Emerald Sovereign remain available in Settings. UI icons are bundled locally in `assets/icons.svg`; the state crest is `assets/crest.svg`.

## Simulated identities

| Identity | Intended functions |
|---|---|
| Ketua Negara | Royal decrees, honours, emergency declarations/reviews, dissolution decisions and royal assent |
| Ketua Kerajaan | Cabinet appointments, legislative sponsorship/voting, budgets, diplomacy, elections and coalition formation |
| Ketua Kehakiman | Judicial case administration |
| Pentadbir | Canon, characters, offices, ministries, districts, configuration and backup management |
| Pelawat | Read-only public information |

The role selector is a solo-game role-play feature, not server-enforced authorisation. Supabase authenticates the owner of the shared snapshot; it does not turn the five simulated identities into separate protected accounts.

## Character management

1. Open **Daftar Individu Negara**.
2. Search by name, position, award or institution.
3. Open a profile to inspect biography, family links, education, career, honours, current appointments and institutional references.
4. Select **Sunting** to change the master profile, or create a new person and then assign the person's permanent ID to an office.
5. Reuse existing character IDs for subsequent appointments. Do not create duplicate people for a change of office.

Institutional pages resolve names and styles through the master character registry. Editing a profile therefore updates current references in the household, cabinet, ministries, judiciary, foreign missions, district administration and other linked views. Historical Gazette publications retain the name printed when the event occurred.

The default Tengku Mahkota profile uses an automatic `ibni` patronymic linked to `royal_sultan`. Its exact initial display name is **Duli Yang Teramat Mulia Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Ahmad Firdaus Shah**. To update the Sultan's name, edit `royal_sultan`; the heir's patronymic is recomputed automatically. The same rule is applied after import/normalisation. See [Royal Patronymic Linkage](ROYAL-PATRONYMIC.md).

## Government and royal workflows

### Ministerial appointment

Select **Ketua Kerajaan**, open the ministry workspace and appoint an existing registry profile. The previous office-holder's active appointment is closed and the new holder is linked by character ID.

### Ministry initiative

Open a ministry workspace, inspect the initiative's cost and expected effect, and submit the action. The simulator checks the available treasury before recording the transaction and updating national indicators.

### Royal conferment

Select **Ketua Negara**, open **Darjah Kebesaran**, choose a recipient and order, and provide a citation. The conferral is added to the person's master profile, honours register, Gazette and archive.

### Royal decree

Select **Ketua Negara**, open **Setiausaha Diraja**, and compose a decree using a template or custom wording. The instrument receives a reference and is added to the Gazette and archives.

### Parliamentary Bill

1. The Head of Government introduces a Bill.
2. Record the Dewan Rakyat vote.
3. If it passes, record the Dewan Negara vote.
4. The Head of State may grant or return Royal Assent after both chambers approve it.
5. Granted Bills become Acts in the simulation.

The seed constitutional thresholds are provisional; amend the constitutional settings when the final Inderaloka constitutional model is settled.

### Dissolution and election

1. The Head of Government submits advice to dissolve Parliament.
2. The Head of State separately approves or refuses the advice.
3. If approved, Parliament enters dissolved/caretaker status and the election timetable begins.
4. Choose PR or FPTP and run the election.
5. Register candidates against constituencies before an FPTP election. Constituencies without candidates use the simplified party-strength model.
6. A hung Parliament triggers coalition negotiations; the coalition builder records whether a minority government is permitted.

### Treasury and budget

Record revenue and expenditure in the national ledger. Transfers move allocation from one ministry to another and cannot exceed the source ministry's available allocation. Ministry initiatives debit the treasury using their configured costs.

### Diplomacy

Use the Foreign Relations module to record treaties, missions, ambassador appointments and state visits. Relationship indicators are fictional simulation values.

### Emergency

The Head of State may declare an emergency by level, scope, reason and duration. The system records review and expiry dates; advancing the national clock beyond the expiry ends the active emergency. This is a fictional gameplay workflow, not legal advice or a claim about real constitutional law.

## National calendar

Open **Kalendar Negara** to advance one day, week, month, quarter or year. Scheduled events crossed by the date change are recorded; recurring annual events roll forward. Month, quarter and year transitions apply the simplified fiscal and indicator rules.

## Cloud synchronisation across devices

Cloud synchronisation is automatic after a Supabase project is configured and you sign in. Follow [Cloud Sync Setup](CLOUD-SYNC-SETUP.md). In summary:

1. Create a Supabase project and run `backend/supabase/inderaloka-cloud-sync.sql` in its SQL Editor.
2. Configure Supabase email magic-link sign-in and the allowed redirect URLs.
3. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Vercel environment variables.
4. Redeploy the Vercel website.
5. Open **Tetapan & Sandaran → Inderaloka Cloud Sync**, request a magic link and sign in.
6. Repeat on every device using the same Supabase account/email.

After sign-in, changes are autosaved locally and uploaded automatically after a short quiet period. Other signed-in devices detect changes through automatic six-second cloud revision checks. The app also checks the cloud when connectivity returns and when a device becomes active again. Transient network errors trigger automatic retries with backoff. No manual sync button is required during normal use.

A new device with untouched starter data downloads the account's existing cloud snapshot. If the new device has its own edits, the portal asks which complete snapshot to keep. It does not silently merge conflicting states. The browser theme, current page and simulated role remain device-specific.

The Settings page displays the current state: **Menyegerakkan**, **Disegerakkan**, **Offline**, **Belum disegerakkan** or **Konflik data**. The **Segerakkan sekarang · Manual** button remains as an emergency/manual reconciliation action only.

Cloud sync currently shares one owner's state between that owner's devices. It is not a multi-user collaboration system with separate Sultan, Prime Minister and minister accounts.

## Conflict handling

Each cloud snapshot has a revision. Concurrent writes based on the same older revision are rejected instead of overwriting a newer copy. The Settings panel offers two actions:

- **Gunakan versi awan** — back up the local state, then download the remote snapshot.
- **Kekalkan peranti ini dan gantikan versi awan** — back up the remote snapshot, then replace it with the current local snapshot.

This is whole-state conflict resolution, not field-by-field merging. Avoid editing the same national state on multiple devices at the same time. Compare the local and cloud backups before selecting a version when both contain valuable changes.

## Backups and restore

- **Character export**: JSON file containing the character registry.
- **Full backup**: JSON file containing the national state, settings, institutional records, Gazette/archives, audit history and characters.
- **Import**: use the full-state JSON backup in Settings. Import replaces the current local simulation; when signed into cloud sync, the change will then be queued for the shared snapshot.
- **Reset**: restores the seed data. Export a full backup first.

## Themes and offline behaviour

The settings page offers Midnight Sovereign, Royal Ivory and Emerald Sovereign. The service worker caches the application shell for offline access, but cloud sign-in, remote saves and Automatic cross-device cloud checks require an internet connection. Local changes remain saved in that browser and can be synced when connectivity returns.


### Browser storage protection
Version 4.5.2 serves the Supabase-compatible client adapter from the Inderaloka domain itself. The page no longer loads the Supabase SDK from jsDelivr, so Edge's warning about a CDN-hosted SDK being denied access to browser storage should no longer occur. The Supabase API remains a separate HTTPS service for authentication and database requests.


### Browser storage protection (4.5.2)
Version 4.5.2 serves the Supabase-compatible client adapter from the Inderaloka domain itself. The page no longer loads the Supabase SDK from jsDelivr, so Edge's warning about a CDN-hosted SDK being denied access to browser storage should no longer occur. Supabase API requests still use the configured Supabase project over HTTPS.
