'use strict'
// Cache only the static game files in this scope. Challenge inputs stay in
// the URL so a shared battle never becomes the next player's start page.
const prefix='last-gpu-duel@'+self.registration.scope+'#'
const store=prefix+"b1127443e7125bc6"
const scope=new URL(self.registration.scope)
const files=["game.js","index.html","manifest.webmanifest","media/icon.png","media/icon-192.png","media/icon-512.png","media/cover.jpg","media/sea.jpg","media/heroes.png","media/guests.png","media/reactions.png","media/battle.mp3","media/tap.wav","media/launch.wav","media/burst.wav","media/point.wav","media/bonk.wav","media/win.wav","media/over.wav"].map(name=>new URL(name,scope).href)
const index=new URL('index.html',scope).href

async function mediaPart(response,range) {
  const match=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!match||(!match[1]&&!match[2]))return response
  const data=await response.arrayBuffer()
  const size=data.byteLength
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1
  if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  const headers={
    'Content-Type':response.headers.get('content-type')||'application/octet-stream',
    'Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':'bytes '+start+'-'+end+'/'+size
  }
  return new Response(data.slice(start,end+1),{status:206,headers})
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(store)
    await cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==store).map(k=>caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET')return
  const url=new URL(request.url)
  if(url.origin!==scope.origin)return
  const path=url.origin+url.pathname
  const file=path===scope.href?index:path
  if(!files.includes(file))return
  // Keep arbitrary cache-busting or platform-specific media requests on the
  // network. Only navigations may carry a game query.
  if(url.search&&file!==index)return
  event.respondWith((async()=>{
    const cached=await caches.open(store).then(c=>c.match(file)).catch(()=>null)
    if(!cached)return fetch(request)
    const range=request.headers.get('range')
    return range?mediaPart(cached,range):cached
  })())
})
