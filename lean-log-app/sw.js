// Lean Log offline support.
// The app page itself: fetch the newest copy when it opens, and fall back to the saved copy if there is no signal
// or the network takes more than 3 seconds. Everything else (icons, fonts, calibration): saved copy right away,
// refreshed in the background.
const C='leanlog-v1';
const CORE=['./','index.html','manifest.webmanifest','calibration.json','icon-192.png','icon-512.png','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  const page=url.origin===location.origin&&(e.request.mode==='navigate'||url.pathname.endsWith('/index.html'));
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(e.request,page?{ignoreSearch:true}:undefined);
    // 'no-cache' makes the browser check with the server instead of trusting a copy it fetched a few minutes ago
    const net=fetch(page?new Request(url.href,{cache:'no-cache'}):e.request).then(r=>{if(r&&(r.ok||r.type==='opaque'))c.put(e.request,r.clone());return r});
    if(page){
      if(!hit)return net;
      e.waitUntil(net.catch(()=>{}));
      return Promise.race([net.then(r=>r.ok?r:hit).catch(()=>hit),new Promise(res=>setTimeout(()=>res(hit),3000))]);
    }
    if(hit){e.waitUntil(net.catch(()=>{}));return hit}
    return net.catch(()=>Response.error());
  }));
});
