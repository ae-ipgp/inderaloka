## 4.5.2 — First-party Supabase client and browser storage compatibility

- Removed the third-party jsDelivr Supabase SDK script from `index.html`.
- Added `supabase-client.js`, a compact first-party adapter served from the Inderaloka origin. It implements only the APIs this app uses: PKCE email magic-link authentication, session refresh/sign-out, PostgREST snapshot reads, revision-checked RPC saves and polling notifications.
- Reused the standard `sb-<project-ref>-auth-token` browser storage key to preserve existing Supabase sessions where compatible.
- Replaced browser Realtime subscription dependence with six-second snapshot revision polling while a tab is visible; focus/online reconciliation and automatic retries remain enabled.
- Removed the unnecessary preload of `assets/icons.svg`, eliminating the unused-preload warning.
- Advanced the service-worker cache/build version to 4.5.2 and added the first-party cloud client to its asset list.
- Updated documentation and deployment instructions for `https://inderaloka-ds.vercel.app`.
- Added 15 adapter tests covering PKCE, auth session storage, PostgREST reads, RPC writes, polling channel setup and sign-out.


# Inderaloka Digital State 4.4 — Changelog

## 4.4.0

- Reconciled 37 legacy honour-conferment records with the profile registry and standardised honorifics derived from order awards.
- Added an audit report; removed unsupported legacy honorific prefixes without inventing awards. Profile correction entries are recorded in Archives/Chronology and audit log only, never in Warta Negara.
- Adopted a working territorial interpretation: 3,250.7 km² core six-district area plus 4,962 km² Pulau Chendera outer-island territory = 8,212.7 km² working total.
- Added 26 mukim with Penggawa profiles and village allocations that sum to 147.
- Expanded personnel to 208 profiles and added deputy ministers, ministry secretaries-general, director-generals, 60 representatives, 30 senators, ambassadors and other senior officers; each profile has a locally bundled SVG portrait illustration.
- Added linked royal heir patronymic derived from the current Sultan profile.
- Expanded royal institutions and facilities, regalia, national identity artwork, passport/currency concepts, party logos and order insignia.
- Added bilingual BM/EN navigation and translated module labels.
- Added 70-article constitution draft in book-style reader, two chamber pages and interactive semicircular seat diagrams.
- Added 30 categorised date-triggered scenarios, simulation clock controls and event timeline.
- Added 30-country Wikidata/Wikipedia enrichment with country and leader images where available, retrieval timestamps and source links.
- Improved principal leader cards, royal facilities and regalia image cards, honour precedence table, responsive spacing and contrast.
- Added a live finalisation checklist and supporting canon, honours, constitution and source notes.
- Preserved 4.2.1 cloud-sync integration as an optional authenticated account-owned snapshot service.

## Known production boundaries

- Supabase cloud sync must be configured in the user's project before cross-device data is live.
- Client-side simulated identities are gameplay roles, not secure per-institution accounts.
- National and royal insignia, currency, passport, anthem, constitutional rules and many character identities remain fictional proposals until confirmed by the owner.
- Wikipedia/Wikidata leader information is dynamic and may be missing, delayed or out of date.
- Visual assets are locally bundled concept illustrations, not commissioned photographic portraits or officially approved heraldry.


## 4.5.0 — Directory Protocol & Readability
- Added formal-style audit and editor in the National Directory.
- Implemented dynamic forms of Yang Berhormat, Yang Berusaha, Yang Berbahagia and Yang Amat Berbahagia, including Tuan/Puan where applicable.
- Added the requested Inspector General / Chief of Police Negara styling and Panglima Angkatan Tentera title.
- Simulation date and time now sit side-by-side; time uses Malay 12-hour wording. Removed the directory avatar from the utility bar.
- Added six distinct status-ribbon colours and improved typography, spacing, controls and responsive sizing.
- Profile/system audit and simulation-time events route to Archives, not the National Gazette.
- Added ministry directorate records under Public Administration and a combined Economy & Treasury workspace.
