/* Inderaloka Digital State 4.5.2 — update-safe offline shell.
   Network-first prevents old HTML/JS from shadowing a newer Vercel deployment. */
const BUILD='4.5.2';
const CACHE_PREFIX='inderaloka-digital-state-';
const CACHE=`${CACHE_PREFIX}${BUILD}`;
const ASSETS=[
  './','./index.html','./assets/styles.css','./assets/crest.svg','./assets/icons.svg',
  './data/seed-data.js','./core.js','./app.js','./features.js','./wiki-enrichment.js',
  './supabase-client.js','./cloud-sync.js','./manifest.webmanifest'
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(ASSETS.map(async path=>{
    const request=new Request(path,{cache:'reload'});
    const response=await fetch(request);
    if(!response.ok) throw new Error(`Precache failed: ${path} (${response.status})`);
    await cache.put(request,response);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>(key.startsWith('inderaloka-')||key.startsWith(CACHE_PREFIX))&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET') return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      // Bypass the browser HTTP cache: the service worker must see the deployed bytes.
      const response=await fetch(request,{cache:'no-store'});
      if(response && response.ok){
        const copy=response.clone();
        await cache.put(request,copy).catch(()=>{});
      }
      return response;
    }catch(error){
      const cached=await cache.match(request) || await caches.match(request);
      if(cached) return cached;
      if(request.mode==='navigate'){
        const shell=await cache.match('./index.html');
        if(shell) return shell;
      }
      return new Response('Inderaloka tidak dapat dicapai ketika luar talian. Sila sambung semula Internet.',{
        status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
      });
    }
  })());
});

self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
