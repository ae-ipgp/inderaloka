const assert=require('node:assert/strict');
const fs=require('node:fs');
const seed=require('../data/seed-data.js');
const C=require('../core.js');
const S=global.InderalokaSeed;
let state=C.makeInitialState(S);
const profileCount=Object.keys(state.characters).length;
assert.ok(profileCount>=45,`expected 45+ seeded profiles, got ${profileCount}`);
assert.ok(state.characters.pm.postNominals.includes('D.M.I.'),'starter minister profile includes derived post-nominal from its recorded order');
assert.ok(Object.values(state.characters).every(p=>p.positions.some(pos=>pos.current)),'every seeded profile has at least one current position record');
assert.equal(state.districts.length,6);
assert.equal(state.districts.reduce((n,d)=>n+d.population,0),778561);
assert.equal(Number(state.districts.reduce((n,d)=>n+d.area,0).toFixed(1)),3250.7);
assert.equal(state.national.capital,'Bandar Astaputra');
assert.equal(state.national.currency,'Kencana');
assert.equal(state.ministries.length,13);
assert.equal(Number(state.treasury.allocations.reduce((n,a)=>n+a.percent,0).toFixed(2)),100);

// Single source of truth: one profile edit is reflected wherever that ID is referenced.
const oldName=C.displayName(state,'m_finance');
C.updateCharacter(state,'administrator','m_finance',{name:'Dato’ Seri Dr. Nadia binti Harun',title:'Menteri Kewangan',postNominals:['D.S.I.']});
assert.notEqual(C.displayName(state,'m_finance'),oldName);
assert.equal(state.ministries.find(m=>m.id==='mo_finance').ministerId,'m_finance');
assert.ok(C.displayName(state,state.ministries.find(m=>m.id==='mo_finance').ministerId).includes('Nadia'));

// Appointment updates ministry link and appointment histories.
C.addCharacter(state,'administrator',{id:'test_candidate',name:'Dr. Test Candidate',title:'Pegawai Awam'});
C.appointMinister(state,'government','mo_trade','test_candidate');
assert.equal(state.ministries.find(m=>m.id==='mo_trade').ministerId,'test_candidate');
assert.ok(state.characters.test_candidate.positions.some(x=>x.current&&x.institution==='Kementerian Perdagangan, Industri dan Digital'));

// District and senior-office assignments update the central pointers and profile histories.
C.addCharacter(state,'administrator',{id:'test_officer',name:'Puan Ujian Pegawai',title:'Pegawai Awam'});
const formerDistrictOfficer=state.districts.find(x=>x.id==='bagan-suri').districtOfficerId;
C.updateDistrict(state,'administrator','bagan-suri',{districtOfficerId:'test_officer'});
assert.equal(state.districts.find(x=>x.id==='bagan-suri').districtOfficerId,'test_officer');
assert.ok(state.characters.test_officer.positions.some(x=>x.current&&x.institution==='Pentadbiran Daerah'));
C.updateDistrict(state,'administrator','bagan-suri',{name:'Bagan Suri Baharu'});
assert.equal(state.characters.test_officer.title,'Pegawai Daerah Bagan Suri Baharu');
assert.ok(state.characters[formerDistrictOfficer].positions.some(x=>!x.current&&x.endDate===state.calendar.date));
C.assignOffice(state,'administrator','office_speaker_rakyat','test_officer');
assert.equal(state.parliament.speakerRakyatId,'test_officer');

// Honours are linked to the same person and enrich their current profile.
const beforeAwards=state.honours.recipients.length;
C.conferHonour(state,'state','test_candidate','ord-dsi','Sumbangan cemerlang kepada negeri.');
assert.equal(state.honours.recipients.length,beforeAwards+1);
assert.ok(C.displayName(state,'test_candidate').includes('D.S.I.'));
assert.ok(state.characters.test_candidate.honours.some(x=>x==='Darjah Setia Inderaloka (D.S.I.)'));

// Budget transfers preserve 100% and reject overspending.
const before=state.treasury.allocations.reduce((n,a)=>n+a.percent,0);
C.transferBudget(state,'government','mo_culture','mo_education',0.5);
const after=state.treasury.allocations.reduce((n,a)=>n+a.percent,0);
assert.equal(Number(after.toFixed(2)),Number(before.toFixed(2)));
assert.throws(()=>C.transferBudget(state,'government','mo_culture','mo_education',1000),/tidak mencukupi/);

// Constitutional dissolution advice requires a distinct royal decision.
C.requestDissolution(state,'government','Kerajaan memerlukan mandat baharu.');
assert.equal(state.parliament.dissolved,false);
C.decideDissolution(state,'state','refuse','Belum wajar dibubarkan.');
assert.equal(state.parliament.dissolved,false);
C.requestDissolution(state,'government','Permohonan kedua.');
C.decideDissolution(state,'state','approve','Diperkenankan.');
assert.equal(state.parliament.dissolved,true);
assert.ok(state.elections.nextElection);

// FPTP uses registered candidate profiles when they exist and links elected candidates to constituencies.
state.elections.method='FPTP';
C.registerCandidate(state,'government',{constituencyId:'seat-01',partyId:'parti-warisan',personId:'court_keeper',support:100});
assert.ok(C.getReferences(state,'court_keeper').includes('Calon pilihan raya'));
const outcome=C.resolveElection(state,'government','FPTP');
assert.equal(outcome.results.reduce((n,r)=>n+r.seats,0),60);
assert.equal(state.parliament.dissolved,false);
assert.ok(outcome.candidateResults.some(x=>x.personId==='court_keeper'&&x.elected));
assert.equal(state.constituencies.find(x=>x.id==='seat-01').memberId,'court_keeper');
assert.ok(state.characters.court_keeper.positions.some(x=>x.title==='Ahli Dewan Rakyat'&&x.current));
assert.throws(()=>C.removeCharacter(state,'administrator','court_keeper'),/masih dirujuk/);

// PR election correctly allows a hung Parliament; coalition formation is a separate confidence action.
const prState=C.makeInitialState(S);
C.requestDissolution(prState,'government','Mandat baharu diperlukan.');
C.decideDissolution(prState,'state','approve','Perkenan.');
const prOutcome=C.resolveElection(prState,'government','PR');
assert.equal(prOutcome.results.reduce((n,r)=>n+r.seats,0),60);
assert.equal(prOutcome.majority,false);
assert.equal(prState.parliament.confidence,'hung');
const coalition=C.formCoalition(prState,'government',['parti-warisan','parti-kemajuan']);
assert.equal(coalition.confidence,'majority');
assert.ok(coalition.seats>=31);

// Emergency has expiry/review dates and is role-gated.
assert.throws(()=>C.declareEmergency(state,'government',{reason:'test'}),/Akses tidak dibenarkan/);
C.declareEmergency(state,'state',{level:2,scope:'Bagan Suri',reason:'Ancaman bencana',durationDays:30});
assert.equal(state.security.emergency.active,true);
assert.ok(state.security.emergency.expiresAt);
C.endEmergency(state,'state','Keadaan pulih');
assert.equal(state.security.emergency.active,false);

// Bicameral legislative process and assent.
const bill=C.submitBill(state,'government',{title:'Akta Perkhidmatan Awam',type:'Biasa'});
C.voteBill(state,'government',bill.id,{support:45,oppose:10});
assert.equal(bill.status,'Lulus Dewan Rakyat');
C.voteUpperHouse(state,'government',bill.id,{support:22,oppose:4});
assert.equal(bill.status,'Lulus Kedua-dua Dewan');
C.royalAssent(state,'state',bill.id,'grant','Diluluskan.');
assert.equal(bill.status,'Menjadi Akta');

// Scenario and timeline functions process calendar months and recurring annual events.
const start=state.calendar.date;
C.decideScenario(state,'government','flood-crisis','relief-first');
C.advanceTime(state,'government','month');
assert.notEqual(state.calendar.date,start);
const calendarState=C.makeInitialState(S);
C.advanceTime(calendarState,'government','month');
assert.equal(calendarState.calendar.date,'2027-02-01');
C.advanceTime(calendarState,'government','month');
const opening=calendarState.calendar.events.find(x=>x.id==='opening-parliament');
assert.equal(opening.lastTriggered,'2027-02-10');
assert.equal(opening.date,'2028-02-10');

// Reassigning a principal office changes the stable actor reference used by royal instruments.
const authorityState=C.makeInitialState(S);
C.addCharacter(authorityState,'administrator',{id:'test_sultan',name:'Sultan Ujian Shah'});
C.assignOffice(authorityState,'administrator','office_sultan','test_sultan');
const decree=C.issueRoyalDecree(authorityState,'state','Titah Ujian','Titah Diraja untuk ujian integrasi.');
assert.equal(decree.issuedBy,'test_sultan');
assert.equal(authorityState.auditLog[0].actorId,'test_sultan');

// JSON backup round trip retains the central registry and linked references.
const backup=C.exportState(state);
const restored=C.importState(backup,S);
assert.equal(restored.characters.test_candidate.name,'Dr. Test Candidate');
assert.equal(restored.ministries.find(m=>m.id==='mo_trade').ministerId,'test_candidate');
assert.equal(Object.keys(restored.characters).length,profileCount+2);
assert.throws(()=>C.removeCharacter(state,'administrator','test_candidate'),/masih dirujuk/);

console.log(JSON.stringify({status:'passed',profileCount,ministries:state.ministries.length,districts:state.districts.length,constituencies:state.constituencies.length,checks:(fs.readFileSync(__filename,'utf8').match(/assert\./g)||[]).length,finalVersion:C.VERSION},null,2));
