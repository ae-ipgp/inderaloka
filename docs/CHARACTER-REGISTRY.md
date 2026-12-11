# Character Registry — Single Source of Truth

## Design principle

Every person is stored once in `state.characters`, keyed by a permanent ID. Institutional modules store that ID, not a duplicated name.

Example:

```js
state.characters.m_finance = {
  id: "m_finance",
  name: "Dato’ Seri Mariam binti Yusof",
  style: "Yang Berhormat",
  title: "Menteri Kewangan",
  honorifics: [],
  postNominals: [],
  honours: [],
  positions: []
};

state.ministries.find(m => m.id === "mo_finance").ministerId = "m_finance";
```

A view resolves the name at render time with `InderalokaCore.displayName(state, personId)`. This is why changing the name, official style, honorifics or post-nominals updates the current ministry, court, office, district, diplomatic and other linked pages without manually editing each page.

## Profile fields

| Field | Purpose |
|---|---|
| `id` | Permanent unique identifier; do not rename it after linking |
| `name` | Full personal name |
| `gender` | Fictional record field |
| `style` | Formal style / mode of address |
| `title` | Current principal title or office description |
| `honorifics` | Personal titles such as Tun / Dato’ Seri |
| `postNominals` | Letters displayed after the name |
| `dob`, `birthplace` | Personal details |
| `biography` | Narrative biography |
| `education` | Educational background |
| `career` | Career history |
| `honours` | Orders and awards in profile display |
| `positions` | Appointment history with start/end dates and current flag |
| `familyRelationships` | Relationship label and another character's stable ID |
| `status` | `provisional` or `established` |
| `notes` | Editorial notes |

## Pre-filled registry

The seed includes 53 provisional profiles. Every starter profile has a current position record, and 38 include pre-filled orders and derived post-nominal letters. Profiles span:

- Royal household and succession.
- Royal Court and palace administration.
- Prime Minister, Deputy Prime Minister and 13 ministry portfolios.
- Principal public-service offices.
- Parliament and opposition leadership.
- Supreme, appellate, high and Syariah judicial institutions.
- Police, defence and election administration.
- Six foreign-service representatives.
- Six district officers.

All generated personal names and biographies are fictional, editable starter content. They are not asserted as established canon.

## Adding a person

1. Open **Daftar Individu → Daftar individu baharu**.
2. Complete their name, styles, office/title, personal profile, biography and background.
3. Add family relationships using `Relationship label|characterId` on separate lines. Example: `Ayahanda|royal_sultan`.
4. Save. The new person receives a unique ID.
5. Appoint the person through the relevant ministry/office workflow.

## Updating a person

Edit the profile from any linked view or from the central registry. Current views retrieve the profile by ID and therefore show the new name and formal display on their next render. Awards issued through the Royal Honours form update the same profile's award and post-nominal arrays. The current directory resolves the character's latest name; historic Gazette and conferment instruments preserve the text published at the time.

Historical Gazette and archive text is immutable by design: it records the name and facts that were published at the time. Current directories and profile views use the current profile.

## Deleting a person

Deletion is blocked while the ID is referenced by an appointment, ministry, district, court, foreign mission, honours entry, family relationship, election candidacy/result, constituency membership, state visit or legislative sponsor. Reassign or remove the linked reference first. Keep historical profiles when possible rather than deleting people with a public record.

## Export

Use **Eksport daftar individu** to save only the registry. Use full-state export for a complete restorable copy. The registry-only export is an archive/reference file; restore the entire simulation through full-state import.
