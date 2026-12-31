'use strict'
const fs=require('node:fs'),vm=require('node:vm')
const test=require('node:test'),assert=require('node:assert/strict')
const {unzipSync}=require('fflate')
const {createCanvas}=require('@napi-rs/canvas')
const {Game}=require('../src/game')
const {View}=require('../src/view')
const {stickers,drawSticker}=require('../src/stickers')
const {assets,font}=require('../tools/art')

const scope='https://example.test/game/'
const packageFiles=unzipSync(fs.readFileSync('dist/last-gpu-web.zip'))
async function offlineBundle() {
  const stored=new Map(),listeners={},cleaned=[]
  const bucket=new Map()
  const cache={
    async addAll(requests){
      for(const req of requests){
        const file=decodeURIComponent(req.url.slice(scope.length))
        const buf=packageFiles[file]
        assert.ok(buf,'precache file is distributed '+file)
        const type=file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.html')?'text/html':'application/octet-stream'
        bucket.set(req.url,new Response(buf,{headers:{'Content-Type':type}}))
      }
    },
    async match(key){return bucket.get(key)?.clone()}
  }
  stored.set('last-gpu-duel@https://example.test/game/#older',{})
  stored.set('third-party-cache',{})
  stored.set('last-gpu-duel@https://example.test/another-game/#old',{})
  const self={registration:{scope},clients:{claim(){}},addEventListener:(id,fn)=>listeners[id]=fn}
  const caches={
    async keys(){return [...stored.keys()]},
    async open(k){stored.set(k,cache);return cache},
    async delete(k){cleaned.push(k);stored.delete(k)}
  }
  vm.runInNewContext(Buffer.from(packageFiles['worker.js']).toString(),{
    URL,self,caches,Request,Response,fetch(){throw Error('network disabled')}
  })
  async function dispatch(name,request){
    let promise=null
    listeners[name]({request,waitUntil:p=>promise=p,respondWith:p=>promise=p})
    return promise
  }
  await dispatch('install')
  await dispatch('activate')
  return {dispatch,bucket,stored,cleaned}
}
test('offline startup keeps challenge parameters out of cached entries',async()=>{
  const {dispatch,bucket,cleaned}=await offlineBundle()
  assert.deepEqual(cleaned,['last-gpu-duel@https://example.test/game/#older'])
  for(const path of ['','?d=884479','index.html?d=111222']) {
    const response=await dispatch('fetch',new Request(scope+path))
    assert.equal(response.status,200)
    assert.equal(await response.text(),fs.readFileSync('docs/index.html','utf8'))
  }
  assert.equal([...bucket.keys()].some(s=>s.includes('?')),false)
  for(const path of ['https://example.test/another-game/',scope+'random',scope+'game.js?v=2027','https://elsewhere.test/game/'])
    assert.equal(await dispatch('fetch',new Request(path)),null)
  assert.equal(await dispatch('fetch',new Request(scope,{method:'POST'})),null)
})
test('audio byte ranges and game launches work from the static cache without a network',async()=>{
  const {dispatch}=await offlineBundle()
  const raw=Buffer.from(packageFiles['media/battle.mp3'])
  for(const [range,start,end] of [['bytes=0-1',0,1],['bytes=111-',111,raw.length-1],['bytes=-2048',raw.length-2048,raw.length-1]]) {
    const res=await dispatch('fetch',new Request(scope+'media/battle.mp3',{headers:{range}}))
    assert.equal(res.status,206)
    assert.equal(res.headers.get('content-range'),'bytes '+start+'-'+end+'/'+raw.length)
    assert.equal(res.headers.get('content-type'),'audio/mpeg')
    assert.ok(Buffer.from(await res.arrayBuffer()).equals(raw.subarray(start,end+1)))
  }
  const bad=await dispatch('fetch',new Request(scope+'media/battle.mp3',{headers:{range:'bytes=987654321-'}}))
  assert.equal(bad.status,416)
  const game=await dispatch('fetch',new Request(scope+'game.js'))
  assert.ok(Buffer.from(await game.arrayBuffer()).equals(fs.readFileSync('docs/game.js')))
})
test('web app manifest icons are actually packaged and the local HTML is self-contained',()=>{
  const manifest=JSON.parse(Buffer.from(packageFiles['manifest.webmanifest']).toString())
  assert.equal(manifest.start_url,'./')
  for(const icon of manifest.icons){
    const png=Buffer.from(packageFiles[icon.src])
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes)
  }
  const page=fs.readFileSync('dist/last-gpu.html','utf8')
  assert.ok(!page.includes('href="manifest.webmanifest"'))
  assert.ok(!page.includes('href="media/'))
  assert.ok(page.includes('window.__duelMedia='))
})
test('swiping the album wraps around and saves the square sticker without changing the result',async()=>{
  const images=await assets()
  const files=new Set()
  const a=new Game({poster:(game,notify,sticker)=>{
    assert.equal(sticker,true)
    const output=createCanvas(900,900)
    const g=output.getContext('2d')
    g.scale(3,3)
    drawSticker(new View(g,images,font),game.sticker)
    const png=output.encodeSync('png')
    assert.equal(png.readUInt32BE(16),900)
    assert.equal(png.readUInt32BE(20),900)
    files.add(png.toString('base64'))
  }})
  a.handle('album')
  a.down(7,92,304);a.up(7,279,304)
  assert.equal(a.sticker,stickers.length-1)
  a.down(8,242,338);a.up(8,104,329)
  assert.equal(a.sticker,0)
  for(let i=0;i<stickers.length;i++){
    a.handle('stickerSave')
    a.keyDown('ArrowRight')
  }
  assert.equal(files.size,stickers.length)
  assert.equal(a.sticker,0)
  a.handle('albumExit')
  assert.equal(a.screen,'home')
  a.choose(0,{seed:497493,mode:'duo'})
  a.live=true
  while(a.screen==='play')a.update()
  const before=JSON.stringify([a.m.result,a.badge,a.data])
  a.handle('album')
  a.handle('stickerNext')
  a.keyDown('Escape')
  assert.equal(a.screen,'end')
  assert.equal(JSON.stringify([a.m.result,a.badge,a.data]),before)
})
