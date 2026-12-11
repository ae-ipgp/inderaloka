/* Public-country enrichment through Wikidata and Wikimedia REST APIs.
 * Facts are cached in the user's state; provenance and retrieval time are retained.
 * Wikipedia/Wikidata are reference sources, not the fictional Inderaloka canon.
 */
(function(){
  const cache=new Map();
  const entityCache=new Map();
  const claim=(e,p)=>{
    const statements=e?.claims?.[p]||[];
    const preferred=statements.filter(x=>x.rank==='preferred');
    const chosen=(preferred.length?preferred:statements.filter(x=>x.rank!=='deprecated'))[0];
    return chosen?.mainsnak?.datavalue?.value??null;
  };
  const entityId=v=>v&&typeof v==='object'&&v.id?v.id:null;
  const commonsFile=v=>v?`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(String(v).replace(/^File:/,''))}?width=720`:'';
  async function entities(ids){
    const unique=[...new Set(ids.filter(Boolean))];
    if(!unique.length)return {};
    const missing=unique.filter(id=>!entityCache.has(id));
    if(missing.length){
      const url='https://www.wikidata.org/w/api.php?action=wbgetentities&ids='+encodeURIComponent(missing.join('|'))+'&props=labels|claims|sitelinks&languages=en|ms&format=json&origin=*';
      const r=await fetch(url,{headers:{Accept:'application/json'}});if(!r.ok)throw new Error('Wikidata request failed: '+r.status);
      const data=(await r.json()).entities||{};Object.entries(data).forEach(([id,e])=>entityCache.set(id,e));
    }
    return Object.fromEntries(unique.map(id=>[id,entityCache.get(id)]).filter(([,v])=>v));
  }
  async function summary(title,lang='en'){
    if(!title)return null;
    const url=`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g,'_'))}`;
    const r=await fetch(url,{headers:{Accept:'application/json'}});if(!r.ok)return null;return r.json();
  }
  function label(e){return e?.labels?.en?.value||e?.labels?.ms?.value||e?.id||'—';}
  async function personRecord(id,all){
    const e=all[id];if(!e)return null;
    const title=e.sitelinks?.enwiki?.title||e.sitelinks?.mswiki?.title||label(e);
    const wikiLang=e.sitelinks?.mswiki?'ms':'en';
    let page=null;try{page=await summary(title,wikiLang);}catch(_){}
    const photo=claim(e,'P18');
    return {wikidataId:id,name:label(e),wikipediaTitle:title,wikipediaUrl:`https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,image:page?.thumbnail?.source||page?.originalimage?.source||commonsFile(photo)||'',description:page?.description||'',extract:page?.extract||'',retrievedAt:new Date().toISOString(),source:'Wikidata + Wikipedia'};
  }
  async function load(country){
    if(cache.has(country.wikidataId))return cache.get(country.wikidataId);
    const job=(async()=>{
      const all=await entities([country.wikidataId]);const root=all[country.wikidataId];if(!root)throw new Error('Country entity unavailable');
      const stateId=entityId(claim(root,'P35')),govId=entityId(claim(root,'P6'));
      const leaderEntities=await entities([stateId,govId]);
      const flagFile=claim(root,'P41'),armsFile=claim(root,'P94'),official=claim(root,'P1448');
      const countryPage=await summary(country.wikipediaTitle,'en').catch(()=>null);
      const pageMs=await summary(country.wikipediaTitle,'ms').catch(()=>null);
      const flag=commonsFile(flagFile)||country.flagUrl||'';
      const coatOfArms=commonsFile(armsFile)||'';
      const officialName=(official&&typeof official==='object'&&official.text)?official.text:country.officialName||label(root);
      const data={
        country:country.name,officialName,officialNameNative:officialName,officialNameEnglish:label(root),officialNameLanguage:official?.language||'',
        wikidataId:country.wikidataId,flag,coatOfArms,
        headOfState:await personRecord(stateId,leaderEntities),
        headOfGovernment:await personRecord(govId,leaderEntities),
        description:countryPage?.description||'',extract:pageMs?.extract||countryPage?.extract||'',
        countryWikipedia:`https://en.wikipedia.org/wiki/${encodeURIComponent(country.wikipediaTitle)}`,
        wikidataUrl:`https://www.wikidata.org/wiki/${country.wikidataId}`,
        retrievedAt:new Date().toISOString(),source:'Wikidata claims + Wikipedia page summary',
        attribution:'Data dan imej diambil daripada Wikidata/Wikipedia; sila semak halaman sumber dan lesen imej sebelum penerbitan luar.'
      };
      return data;
    })();
    cache.set(country.wikidataId,job);try{return await job;}catch(e){cache.delete(country.wikidataId);throw e;}
  }
  window.InderalokaWiki={load,summary,autoRefresh:async(countries,profiles,onUpdate)=>{
    const now=Date.now();let refreshed=0;
    for(const country of countries){
      const prior=profiles?.[country.wikidataId];const age=prior?.retrievedAt?now-Date.parse(prior.retrievedAt):Infinity;
      if(age<7*24*60*60*1000)continue;
      try{const result=await load(country);profiles[country.wikidataId]=result;onUpdate?.(country,result);refreshed++;}
      catch(_){/* retain last-known cached data and continue with the remaining countries */}
      await new Promise(r=>setTimeout(r,180));
    }
    return refreshed;
  }};
})();
