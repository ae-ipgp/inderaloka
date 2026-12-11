const assert = require('node:assert/strict');
const Core = require('../core.js');
const Seed = require('../data/seed-data.js');

const state = Core.makeInitialState(Seed);
assert.equal(Core.VERSION, '4.5.2');
assert.equal(
  Core.displayName(state, 'royal_heir'),
  'Duli Yang Teramat Mulia Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Ahmad Firdaus Shah',
  'The default heir display name must match the requested full royal style.'
);
assert.equal(state.characters.royal_heir.autoPatronymic, true);
assert.equal(state.characters.royal_heir.patronymicFromId, 'royal_sultan');

Core.updateCharacter(state, 'administrator', 'royal_sultan', {
  name: 'Sultan Ahmad Wafi Shah ibni Almarhum Sultan Firdaus Shah',
  status: 'established'
});
assert.equal(
  state.characters.royal_heir.name,
  'Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Ahmad Wafi Shah',
  'Heir patronymic should follow the current Sultan profile.'
);
assert.equal(
  Core.displayName(state, 'royal_heir'),
  'Duli Yang Teramat Mulia Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Ahmad Wafi Shah',
  'Royal style should remain intact when the paternal name is updated.'
);

// Canon finalisation does not break the live relationship.
Core.updateCharacter(state, 'administrator', 'royal_heir', {status:'established'});
Core.updateCharacter(state, 'administrator', 'royal_sultan', {name:'Sultan Ahmad Firdaus Wafi Shah'});
assert.equal(state.characters.royal_heir.name, 'Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Ahmad Firdaus Wafi Shah');

// Backward migration recognises the former hard-coded heir full name.
const legacy = Core.makeInitialState(Seed);
legacy.schemaVersion = '4.2.1';
legacy.ui.theme = 'midnight';
legacy.characters.royal_heir.autoPatronymic = undefined;
legacy.characters.royal_heir.givenName = undefined;
legacy.characters.royal_heir.patronymicFromId = undefined;
const migrated = Core.normalizeState(legacy, Seed);
assert.equal(migrated.characters.royal_heir.autoPatronymic, true);
assert.equal(migrated.characters.royal_heir.patronymicFromId, 'royal_sultan');
assert.equal(migrated.ui.theme, 'ivory', 'Legacy default theme should migrate to the new official portal style.');

// Manually controlled names must not be overwritten by subsequent parent edits.
Core.updateCharacter(migrated, 'administrator', 'royal_heir', {
  name: 'Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Nama Pilihan',
  autoPatronymic: false,
  givenName: '',
  patronymicFromId: ''
});
Core.updateCharacter(migrated, 'administrator', 'royal_sultan', {name:'Sultan Nama Baharu'});
assert.equal(migrated.characters.royal_heir.name, 'Tengku Mahkota Iskandar Zainal Abidin ibni Sultan Nama Pilihan');

console.log(JSON.stringify({status:'passed',checks:12,defaultHeir:Core.displayName(Core.makeInitialState(Seed),'royal_heir'),livePatronymic:'passed',legacyMigration:'passed'},null,2));
