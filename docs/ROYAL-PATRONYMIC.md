# Royal patronymic linkage — Version 4.3

## Default heir name

The starter profile displays:

**Duli Yang Teramat Mulia Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Ahmad Firdaus Shah**

The style `Duli Yang Teramat Mulia` is stored in the heir's `style` field. The personal-name stem and patronymic relationship are stored separately:

```json
{
  "id": "royal_heir",
  "givenName": "Tengku Mahkota Iskandar Zainal Abidin",
  "autoPatronymic": true,
  "patronymicFromId": "royal_sultan",
  "patronymicConnector": "ibni"
}
```

The current Sultan is a character record with the permanent ID `royal_sultan`. The heir's patronymic is computed from that record. It is not a hard-coded copy of the Sultan's name.

## What happens after a Sultan profile edit?

1. An authorised profile editor changes the Sultan's name in **Daftar Individu Negara**.
2. `updateCharacter()` updates the Sultan master profile.
3. `syncDerivedCharacterNames()` recalculates each auto-linked descendant's patronymic.
4. The updated heir name is available to the Royal Household, national dashboard, character directory, family relationships, office directories and any other live view that resolves the same `royal_heir` ID.
5. The change is saved locally and queued for automatic cloud synchronisation when Supabase is configured and the owner is signed in.

The same derivation is applied during initial state creation and state normalisation/import. Legacy 4.2.x data containing the former full heir name is migrated to the linked form.

## Canon status

The heir profile is marked provisional in the starter data. The automatic link works before and after canon finalisation. Changing the Sultan's name or marking the relevant canon records as established does not require manually editing the heir's patronymic.

## Editing the heir

Open **Daftar Individu Negara → Tengku Mahkota → Sunting**. Keep **Jana patronimik secara automatik** selected, edit the name stem if needed, choose the source person and choose `ibni` or `binti`. The live preview shows the computed full name. Uncheck automatic patronymic only when the full name must be entered manually.

## Historical records

Current institutional pages resolve the latest master-profile display name. Historical Gazette entries, awards and instruments preserve the name and authority text captured when the event occurred, maintaining a time-accurate record.
