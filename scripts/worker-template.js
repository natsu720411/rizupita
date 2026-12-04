const cacheName='rizupita-offline-__VERSION__';
const urls=__URLS__;
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls)));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('rizupita-offline-')&&key!==cacheName)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
  let path=url.pathname.replace(/index\.html$/,'');
  if(!path.endsWith('/')&&urls.includes(path+'/'))path+='/';
  if(!urls.includes(path))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return await cache.match(path)||fetch(event.request);
  })());
});
