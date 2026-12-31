'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const test=require('node:test'),assert=require('node:assert/strict')
const {createCanvas}=require('@napi-rs/canvas')
const {unzipSync}=require('fflate')
const {View}=require('../src/view')
const {Game}=require('../src/game')
const {assets,font}=require('../tools/art')
const {mount}=require('../src/runtime')
const {unpack}=require('../src/challenge')
const {MEDIA}=require('../src/media')

const root=path.resolve(__dirname,'..')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const imagePromise=assets()
for(const system of ['wechat','douyin'])test(system+' bundled entry, touches and lifecycle under a simulated mini-game API',async()=>{
  const images=await imagePromise
  const dy=system==='douyin', listeners={},queue=[],canvas=createCanvas(420,760)
  const loaded=[],messages=[]
  const settings=JSON.parse(read('dist/'+system+'/project.config.json'))
  assert.equal(settings.compileType,'game')
  assert.equal(settings.appid,dy?'testappid':'touristappid')
  let main=true,mode,cache,checked=false
  const api={
    createCanvas(){
      if(main){main=false;return canvas}
      return createCanvas(420,760)
    },
    createImage(){
      const fake={}
      Object.defineProperty(fake,'src',{set(name){
        const k=Object.keys(MEDIA).find(id=>'media/'+MEDIA[id]===name)
        assert.ok(k)
        fake.data=images[k]
        fake.width=images[k].width
        fake.height=images[k].height
        loaded.push(k)
        fake.onload()
      }})
      return fake
    },
    createInnerAudioContext:()=>({pause(){},stop(){},play(){},onError(){}}),
    getSystemInfoSync:()=>({windowWidth:420,windowHeight:760,pixelRatio:1}),
    getStorageSync:()=>cache,
    setStorageSync:(k,o)=>{cache=o},
    getLaunchOptionsSync:()=>({}),
    onShow(fn){listeners.show=fn},
    onHide(fn){listeners.hide=fn},
    onTouchStart(fn){listeners.start=fn},
    onTouchEnd(fn){listeners.end=fn},
    onTouchCancel(fn){listeners.cancel=fn},
    onTouchMove(fn){listeners.move=fn},
    onWindowResize(fn){listeners.resize=fn},
    onShareAppMessage(fn){listeners.share=fn},
    checkScene(o){assert.equal(o.scene,'sidebar');checked=true;o.success({isExist:true})},
    navigateToScene(o){mode=o.scene},
    shareAppMessage(o){messages.push(o)}
  }
  const ctx=canvas.getContext('2d'),realDraw=ctx.drawImage.bind(ctx),texts=[]
  const actual=ctx.fillText.bind(ctx)
  ctx.drawImage=(img,...args)=>realDraw(img.data||img,...args)
  ctx.fillText=(t,...args)=>{texts.push(t);actual(t,...args)}
  const env={[dy?'tt':'wx']:api,requestAnimationFrame:fn=>queue.push(fn),console,setTimeout}
  vm.runInNewContext(read('dist/'+system+'/game.js'),env,{timeout:10000})
  assert.equal(checked,dy)
  assert.deepEqual(loaded.sort(),Object.keys(MEDIA).sort())
  assert.ok(texts.includes('加入陆军'))
  const fire=(type,x,y,id=0)=>listeners[type]({changedTouches:[{identifier:id,clientX:x,clientY:y}]})
  const tap=(x,y)=>{fire('start',x,y);fire('end',x,y)}
  const frames=(n,start=1)=>{for(let j=0;j<n;j++){const cb=queue.shift();assert.equal(typeof cb,'function');cb((j+start)*17)}}
  if(dy){
    tap(177,705);tap(210,480)
    assert.equal(mode,'sidebar')
    listeners.hide()
    listeners.show({launch_from:'homepage',location:'sidebar_card'})
    tap(210,480)
    assert.ok(cache.medals.includes('侧门显卡侠'))
    frames(3)
  }
  tap(110,550)
  assert.ok(texts.includes('点我抢算力'))
  fire('start',196,320);fire('move',214,273);fire('end',214,273)
  frames(7,10)
  listeners.hide()
  assert.ok(texts.includes('暂停摸鱼'))
  listeners.show({})
  frames(3,25)
  tap(210,286)
  frames(3,30)
  assert.equal(queue.length,1)
  assert.match(listeners.share().query,/^d=\d{6}$/)
  tap(28,26);tap(210,530)
  listeners.show({query:{d:'556677'}})
  frames(4,36)
  assert.ok(texts.some(s=>s.includes('556677')))
  tap(128,471)
  listeners.hide()
  listeners.show({query:{d:'672349'}})
  texts.length=0
  tap(210,530)
  assert.ok(texts.includes('好友约战'))
  texts.length=0
  tap(311,630)
  assert.ok(texts.some(s=>s.includes('672349')))
  texts.length=0
  tap(210,574)
  assert.ok(texts.includes('今日一战'))
  assert.equal(messages.length,0)
})

test('mobile safe areas, two simultaneous touches and scorecard export',async()=>{
  const art=await imagePromise
  const canvas=createCanvas(420,760)
  const rt=mount(canvas,art,{font},()=>{})
  for(const [width,height,top,btm] of [[320,568,0,0],[390,844,47,34],[412,915,0,0],[720,1280,100,10],[768,1024,23,17],[1366,768,0,0]]){
    rt.resize(width,height,1,{top,bottom:btm})
    const k=Math.min(width/420,(height-top-btm)/760),dx=(width-420*k)*.5,dy=(height-top-btm-760*k)*.5+top
    const hit=(id)=>{
      const b=rt.game.boxes.find(b=>b.id===id)
      assert.ok(b,'button '+id)
      const x=dx+(b.x+b.w/2)*k,y=dy+(b.y+b.h/2)*k
      assert.ok(y>top&&y<height-btm)
      rt.point('down',0,x,y);rt.point('up',0,x,y)
    }
    hit('duo')
    rt.point('down',1,dx+103*k,dy+680*k)
    rt.point('down',2,dx+300*k,dy+680*k)
    rt.point('up',2,dx+290*k,dy+635*k)
    rt.point('up',1,dx+126*k,dy+685*k)
    assert.deepEqual(rt.game.m.p.map(p=>p.shots),[1,1])
    hit('pause');hit('home')
    assert.equal(rt.game.screen,'home')
  }
  rt.game.choose(0,{mode:'duo'})
  rt.game.throwAt(0,{x:211,y:286})
  for(let t=0;t<2160;t++)rt.game.update()
  rt.paint()
  assert.equal(rt.game.screen,'end')
  const out=createCanvas(420,630)
  const share=rt.game.share()
  const QR=require('qrcode/lib/core/qrcode')
  const qr=QR.create(share.url,{errorCorrectionLevel:'M'})
  new View(out.getContext('2d'),art,font).poster(rt.game,qr.modules)
  assert.ok(out.encodeSync('png').length>80000)
  if(rt.game.m.p[rt.game.endSide].shots)assert.ok(unpack(share.challenge).ghost.length)
})

test('standalone build contains all playable assets, packaged projects contain only intended files',()=>{
  const offline=read('dist/last-gpu.html')
  assert.ok(!offline.includes('<script src='))
  assert.ok(!offline.includes('url("media/'))
  assert.match(offline,/data:audio\/mpeg;base64,/)
  assert.match(offline,/data:image\/jpeg;base64,/)
  for(const name of ['douyin','wechat','web']) {
    const zip=unzipSync(fs.readFileSync(path.join(root,'dist','last-gpu-'+name+'.zip')))
    assert.ok(zip['game.js'] && zip['media/cover.jpg'] && zip['media/battle.mp3'])
    for(const f of Object.keys(zip))assert.ok(!/node_modules|work\/|private|\.env|\.dat|\.git|\.\./.test(f))
    if(name!=='web') {
      assert.ok(zip['game.json']&&zip['project.config.json'])
      const code=Buffer.from(zip['game.js']).toString()
      assert.ok(!/\b(window|document|localStorage)\./.test(code))
    }
  }
})
