'use strict'
const {mount}=require('./runtime')
const {View}=require('./view')
const {MEDIA,SFX}=require('./media')
const {BASE}=require('./challenge')
const {pick,NAME,TEAM}=require('./memes')
const {drawSticker,stickers}=require('./stickers')
const QR=require('qrcode/lib/core/qrcode')
const $=s=>document.querySelector(s)
const canvas=$('#game'), stage=$('#stage'), loading=$('#loading'), save=$('#save'), copy=$('#copy')
const wings=Array.from(document.querySelectorAll('.wing'))
const local=window.__duelMedia||{}
const file=name=>local[name]||'media/'+name
const key='last_gpu.v1'
let app,art,previous=''
const linkBase=/^https?:$/.test(location.protocol) ? location.origin+location.pathname : BASE

function layout() {
  const safe=$('#safe').getBoundingClientRect()
  const w=window.innerWidth,h=safe.height||window.innerHeight
  const wide=matchMedia('(min-aspect-ratio:11/10) and (min-width:780px) and (min-height:510px)').matches
  const k=Math.min(w/420,(h-(wide?56:0))/760)
  const width=k*420, height=wide?k*760:Math.min(h,k*1064)
  stage.style.width=width+'px';stage.style.height=height+'px'
  stage.style.transform='translateY('+((safe.top-(innerHeight-safe.bottom))/2-(wide?4:0))+'px)'
  document.body.style.setProperty('--cw',width+'px')
  document.body.style.setProperty('--wing',Math.min((w-width)/2*.76,h*.35,380)+'px')
  app?.resize(width,height,Math.max(1,Math.min(devicePixelRatio||1,3,1620/height)))
}
layout()
function load() {
  let count=0
  return Promise.all(Object.entries(MEDIA).map(([name,url])=>new Promise((resolve,reject)=>{
    const i=new Image()
    i.onload=()=>{loading.querySelector('progress').value=++count;resolve([name,i])}
    i.onerror=()=>reject(new Error('载入失败 '+name))
    i.src=file(url)
  }))).then(parts=>Object.fromEntries(parts))
}
function mixer() {
  const track=new Audio(file('battle.mp3'))
  track.loop=true;track.volume=.27;track.preload='metadata'
  let ctx=null,effects={},active=false
  const play=a=>{try{a.play()?.catch(()=>{})}catch{}}
  function unlock() {
    if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
    const AudioContext=window.AudioContext||window.webkitAudioContext
    if(!AudioContext||location.protocol==='file:'&&!window.__duelMedia)return
    try{
      ctx=new AudioContext()
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
      for(const id of SFX)fetch(file(id+'.wav')).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buf=>effects[id]=buf).catch(()=>{})
    }catch{ctx=null}
  }
  const pool={}
  function sound(id) {
    if(document.hidden)return
    if(effects[id] && ctx && ctx.state==='running') {
      const src=ctx.createBufferSource(),volume=ctx.createGain()
      volume.gain.value=.46
      src.buffer=effects[id]
      src.connect(volume);volume.connect(ctx.destination)
      src.onended=()=>{src.disconnect();volume.disconnect()}
      src.start()
    } else {
      const a=pool[id] || (pool[id]=new Audio(file(id+'.wav')))
      a.volume=.42
      try{a.currentTime=0}catch{}
      play(a)
    }
  }
  function music(want) {
    active=want
    if(want&&!document.hidden){play(track)}
    else track.pause()
  }
  function hush() {
    music(false)
    for(const a of Object.values(pool))a.pause()
    if(ctx?.state==='running')ctx.suspend().catch(()=>{})
  }
  track.addEventListener('playing',()=>{if(!active)track.pause()})
  return {music,unlock,sound,hush}
}
let imageURL=null,readyFile=null,exportId=0
function closeLayer(){
  exportId++
  save.hidden=copy.hidden=true
  stage.inert=false
  save.removeAttribute('aria-busy')
  if(imageURL){URL.revokeObjectURL(imageURL);imageURL=null}
  readyFile=null
  save.querySelector('img').removeAttribute('src')
  save.querySelector('a').removeAttribute('href')
  canvas.focus({preventScroll:true})
}
$('#closeSave').onclick=copy.querySelector('button').onclick=closeLayer
$('#imageShare').onclick=async()=>{
  if(!readyFile||!navigator.share)return
  try{await navigator.share({files:[readyFile]})}
  catch(e){if(e.name!=='AbortError')save.querySelector('span').textContent='此浏览器不能分享文件，请下载图片保存'}
}
function poster(game,notify,sticker=false){
  if(!save.hidden||!copy.hidden)return
  const job=++exportId
  const name=sticker?'表情':'战报'
  try{
    // PNG encoding is asynchronous, especially on low-power devices. Give
    // immediate feedback and let the user leave without reopening the dialog.
    $('#closeSave').textContent=sticker?'返回相册':'返回战局'
    save.setAttribute('aria-label','保存'+name)
    save.setAttribute('aria-busy','true')
    save.querySelector('span').textContent='正在生成'+name+'…'
    $('#imageShare').hidden=true
    stage.inert=true
    save.hidden=false
    $('#closeSave').focus({preventScroll:true})
    const c=document.createElement('canvas')
    c.width=sticker?900:1260;c.height=sticker?900:1890
    const ctx=c.getContext('2d')
    ctx.scale(3,3)
    const view=new View(ctx,art)
    if(sticker)drawSticker(view,game.sticker)
    else {
      let qr
      if(game.m.p[game.endSide].shots>0 && /^https:\/\//.test(game.share().url)) {
        try{qr=QR.create(game.share().url,{errorCorrectionLevel:'M'}).modules}catch{}
      }
      view.poster(game,qr)
    }
    const fileName=(sticker?'企鹅-'+stickers[game.sticker][2]:'最后一张显卡-'+game.m.seed)+'.png'
    c.toBlob(blob=>{
      if(job!==exportId)return
      if(!blob){closeLayer();notify('未生成图片，请再试一次');return}
      if(imageURL)URL.revokeObjectURL(imageURL)
      imageURL=URL.createObjectURL(blob)
      const image=save.querySelector('img'),link=save.querySelector('a')
      image.src=imageURL;image.alt=sticker?'企鹅打工表情':'本局抢卡战报'
      link.href=imageURL;link.download=fileName;link.textContent='下载'+name
      try{
        readyFile=new File([blob],fileName,{type:'image/png'})
        $('#imageShare').hidden=!(navigator.share && navigator.canShare?.({files:[readyFile]}))
      }catch{readyFile=null}
      save.querySelector('span').textContent=navigator.maxTouchPoints?'长按图片保存，或点下方下载':name+'已生成，可右键保存或直接下载'
      save.removeAttribute('aria-busy')
    },'image/png')
  }catch{closeLayer();notify('当前浏览器限制导出，可截屏保存图片')}
}
async function post(info,done) {
  const {title,url}=info
  if(navigator.share&&navigator.maxTouchPoints){
    try{await navigator.share({title:'陆军大战海军',text:title,url});return}
    catch(e){if(e.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(title+'\n'+url);done('挑战链接已复制，发给朋友来应战！')}
  catch{
    $('#link').value=url
    stage.inert=true
    copy.hidden=false
    $('#link').select()
  }
}
const names={home:'选阵营',play:'对战中',pause:'暂停摸鱼',end:'对局结束',code:'输入约战码',select:'选择阵营',help:'玩法说明',album:'企鹅打工表情包',locker:'战绩与换装',badges:'我的称号',replay:'精彩回放'}
function after(a) {
  const m=a.m, idx=Math.floor(a.clock/240)
  const state=a.screen+((a.screen==='play'||a.screen==='replay')?m.p.map(p=>p.score).join(''):'')+(a.screen==='home'?idx:'')+(a.screen==='end'?m.seed:'')
  if(a.screen==='album'){
    const label=names.album+' '+(a.sticker+1)+' / '+stickers.length+' '+stickers[a.sticker][2]
    if(previous!==label){$('#announce').textContent=label;previous=label}
    return
  }
  if(state===previous)return
  previous=state
  const play=['play','replay','pause'].includes(a.screen), end=a.screen==='end'
  document.body.classList.toggle('playing',play)
  const scores=m ? '  陆军 '+m.p[0].score+' 比 海军 '+m.p[1].score:''
  $('#announce').textContent=names[a.screen]+(play||end?scores:'')
  wings.forEach((wing,s)=>{
    const sad=end?m.result.winner!==s:play?m.p[s].score<m.p[1-s].score:false
    wing.querySelector('.portrait').style.backgroundPositionY=sad?'100%':'0%'
    wing.querySelector('strong').textContent=end?(sad?['工单还在！','再跑一遍！'][s]:['准时下班！','显存自由！'][s]):play?(TEAM[s]+'  '+m.p[s].score+' 分'):pick('menu',idx+1,s)
    wing.querySelector('span').textContent=play&&m.mode==='duo'?(s?'方向键 + 回车':'WASD + 空格'):TEAM[s]+' · '+NAME[s]
  })
}
function input(){
  const pos=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button>0)return
    e.preventDefault()
    canvas.focus({preventScroll:true})
    try{canvas.setPointerCapture(e.pointerId)}catch{}
    app.point('down',e.pointerId,...pos(e))
  })
  canvas.addEventListener('pointermove',e=>{
    if(app.game.fingers.has(e.pointerId))app.point('move',e.pointerId,...pos(e))
    else{
      const [x,y]=pos(e),k=420/canvas.getBoundingClientRect().width
      const py=y*k-(canvas.getBoundingClientRect().height*k-760)/2
      const box=app.game.boxes.find(b=>x*k>=b.x&&x*k<=b.x+b.w&&py>=b.y&&py<=b.y+b.h)
      canvas.style.cursor=box?'pointer':app.game.screen==='play'?'crosshair':'default'
    }
  })
  canvas.addEventListener('pointerup',e=>app.point('up',e.pointerId,...pos(e)))
  for(const what of ['pointercancel','lostpointercapture'])canvas.addEventListener(what,e=>app.game.cancel(e.pointerId))
  canvas.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(!copy.hidden||!save.hidden){if(e.code==='Escape')closeLayer();return}
    if(!/^(Space|Enter|Digit\d|Numpad\d|Key[AWSDPM]|Arrow\w+|Escape|Tab|Backspace)$/.test(e.code))return
    e.preventDefault()
    if(e.repeat)return
    app.game.keyDown(e.code,e.shiftKey)
    app.paint()
  })
  window.addEventListener('keyup',e=>app.game.keyUp(e.code))
  window.addEventListener('resize',layout)
  document.addEventListener('visibilitychange',()=>document.hidden?app.pause():app.wake())
  window.addEventListener('pagehide',()=>app.pause())
  window.addEventListener('pageshow',()=>app.wake())
  window.addEventListener('blur',()=>{app.game.suspend();app.paint()})
}
load().then(images=>{
  art=images
  const host={
    ...mixer(),base:linkBase,keys:matchMedia('(pointer:fine)').matches,after,
    challenge:new URLSearchParams(location.search).get('d'),
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
    read:()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}},
    write:data=>{try{localStorage.setItem(key,JSON.stringify(data))}catch{}},
    poster,post
  }
  app=mount(canvas,art,host,fn=>window.requestAnimationFrame(fn))
  layout();input()
  loading.hidden=true
  app.start()
  if(location.protocol==='https:' && !window.__duelMedia && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./worker.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
  }
}).catch(error=>{
  loading.querySelector('span').textContent='资源未加载完整，请重新载入'
  loading.querySelector('progress').remove()
  const reload=document.createElement('button')
  reload.textContent='重试'
  reload.onclick=()=>location.reload()
  loading.appendChild(reload)
  console.error(error)
})
