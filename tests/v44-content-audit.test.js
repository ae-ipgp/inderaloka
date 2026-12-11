const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Seed=require('../data/seed-data.js');
const C=require('../core.js');
const S=global.InderalokaSeed;
const state=C.makeInitialState(S);
assert.equal(C.VERSION,'4.5.2');
assert.equal(Object.keys(state.characters).length,208);
assert.equal(state.honours.recipients.length,37);
assert.deepEqual(C.auditHonours(state),[],'seed directory must have no internal title/award mismatch');
assert.equal(state.gazette.filter(x=>x.category==='Daftar Individu'||/profil individu dikemas kini/i.test(x.title||'')).length,0);
assert.equal(state.archives.filter(x=>x.category==='Audit Profil').length,9,'legacy honorific corrections must be kept in audit archives');
// D.M.I. always derives Dato Seri rather than Dato Paduka.
const dmi=state.characters.pm;
assert.deepEqual(dmi.honorifics,['Dato’ Seri']);
assert.ok(dmi.postNominals.includes('D.M.I.'));
// D.S.I. women derive Datin; S.M.I. takes precedence and derives Tun.
assert.deepEqual(state.characters.court_protocol.honorifics,['Datin']);
assert.deepEqual(state.characters.speaker_negara.honorifics,['Tun']);
// Legacy prefix without an award is not retained as an asserted honour.
assert.equal(state.characters.senator_01.name,'Abdul Wahid bin Ismail');
assert.deepEqual(state.characters.senator_01.honorifics,[]);
// A profile edit must never publish to Warta Negara.
const gazetteBefore=state.gazette.length;
C.updateCharacter(state,'administrator','m_finance',{biography:'Profil disemak untuk ujian audit.'});
assert.equal(state.gazette.length,gazetteBefore);
assert.equal(state.archives[0].category,'Daftar Individu');
// Female D.M.I. recipient's award and profile are both Datin Seri.
C.addCharacter(state,'administrator',{id:'test_female_dmi',name:'Dr. Ujian binti Contoh',gender:'Perempuan',title:'Pegawai Awam'});
const award=C.conferHonour(state,'state','test_female_dmi','ord-dmi','Sumbangan cemerlang.');
assert.equal(award.title,'Datin Seri');
assert.deepEqual(state.characters.test_female_dmi.honorifics,['Datin Seri']);
assert.deepEqual(C.auditHonours(state),[]);
// A wrong legacy record title is corrected by explicit reconciliation.
const wrong=state.honours.recipients.find(x=>x.personId==='pm'&&x.postNominal==='D.M.I.');
wrong.title='Dato’ Paduka';
assert.equal(C.auditHonours(state).length,1);
const report=C.reconcileHonours(state,'administrator');
assert.equal(wrong.title,'Dato’ Seri');
assert.equal(report.issues.length,0);
// Territorial, constitutional, parliamentary, scenario and diplomatic data completeness.
assert.equal(state.national.coreArea,3250.7);
assert.equal(state.islands.find(x=>x.id==='pulau-chendera').area,4962);
assert.equal(state.national.totalArea,8212.7);
assert.equal(state.districts.length,6);
assert.equal(state.mukim.length,26);
assert.equal(state.mukim.reduce((n,x)=>n+x.villageCount,0),147);
assert.equal(state.constitution.length,70);
assert.equal(state.scenarios.length,30);
assert.equal(state.countryCatalog.length,30);
assert.equal(state.constituencies.length,60);
assert.equal(state.parliament.senators.length,30);

// Visual and content regressions for the enhanced royal catalogue and principal appointment cards.
const featureSource=fs.readFileSync(path.join(__dirname,'..','features.js'),'utf8');
const styleSource=fs.readFileSync(path.join(__dirname,'..','assets','styles.css'),'utf8');
assert.ok(featureSource.includes('featured-principal-card'),'principal office holders must receive featured profile cards');
assert.ok(featureSource.includes('Balai Nobat Diraja')&&featureSource.includes('cap-mohor'),'royal facilities and regalia must have visual catalogue entries');
assert.ok(featureSource.includes('assets/icons.svg#music'),'anthem player uses a bundled interface icon, not an emoji');
assert.ok(styleSource.includes('.royal-family-grid .person-profile-card'),'royal family cards must use dedicated responsive styling');
assert.ok(styleSource.includes('.person-profile-card.featured-principal-card'),'Sultan, PM, DPM and SPR cards must have hierarchy styling');
assert.ok(featureSource.includes('Sahkan penyuntingan dwibahasa BM/EN'),'full bilingual copy review must be represented in finalisation checklist');

// All individual portrait assets are bundled locally.
for(const person of Object.values(state.characters)){
  const rel=person.portraitUrl||`assets/portraits/${person.id}.svg`;
  assert.ok(fs.existsSync(path.join(__dirname,'..',rel)),`missing portrait for ${person.id}: ${rel}`);
}
for(const p of ['assets/national/flag-indraloka.svg','assets/national/coat-of-arms.svg','assets/royal/royal-seal.svg','assets/national/national-animal.svg','assets/national/lagu-kebangsaan-draf.wav','assets/passport/passport-cover.svg','assets/currency/banknote-kencana.svg','assets/currency/coin-kencana.svg'])assert.ok(fs.existsSync(path.join(__dirname,'..',p)),`missing national asset ${p}`);
console.log(JSON.stringify({status:'passed',honourRecords:state.honours.recipients.length,honourAuditIssues:C.auditHonours(state).length,profileAuditOnly:state.gazette.length===gazetteBefore+1,profileCount:Object.keys(state.characters).length,territorialAreaKm2:state.national.totalArea,scenarios:state.scenarios.length,countries:state.countryCatalog.length,portraits:'all verified'},null,2));
