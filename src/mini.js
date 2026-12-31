'use strict'
const {mount}=require('./runtime')
const {MEDIA}=require('./media')
const {View}=require('./view')
const {drawSticker}=require('./stickers')
const api=IS_DY?tt:wx
const key='last_gpu.v1'
const canvas=api.createCanvas()
const ctx=canvas.getContext('2d')
const storage=()=>{try{return api.getStorageSync(key)||null}catch{return null}}
const persist=data=>{try{api.setStorageSync(key,data)}catch{}}
let runtime,assets={},visible=true,attempt=0,failed=false
let launch=api.getLaunchOptionsSync?.()||{}
let lastChallenge=launch.query?.d
const fromSide=opts=>opts?.launch_from==='homepage'&&opts?.location==='sidebar_card'
const audio={}
function makeAudio(file,id) {
  if(audio[id])return audio[id]
  try{
    const src=api.createInnerAudioContext()
    src.src='media/'+file
    src.volume=id==='battle'?.28:.48
    src.loop=id==='battle'
    src.onError?.(()=>{})
    return audio[id]=src
  }catch{return null}
}
function sound(name) {
  if(!visible)return
  const a=makeAudio(name+'.wav',name)
  try{a?.stop();a?.play()}catch{}
}
function music(want) {
  const a=makeAudio('battle.mp3','battle')
  try{if(want&&visible)a?.play();else a?.pause()}catch{}
}
function hush(){for(const a of Object.values(audio)){try{a.pause()}catch{}}}
const failToast=text=>{try{api.showToast?.({title:text,icon:'none'})}catch{}}
function shareData() {
  const a=runtime?.game
  if(a?.screen==='end'){
    const info=a.share()
    return {title:info.title,query:info.query}
  }
  return {title:'最后一张显卡，先救线上还是先炼大模型？',query:a?.m?'d='+a.m.seed:''}
}
function post(info,done) {
  const alt=()=>done('可把战局码 '+info.code+' 告诉朋友')
  if(!api.shareAppMessage)return alt()
  try{api.shareAppMessage({title:info.title,query:info.query,fail:alt})}catch{alt()}
}
function poster(a,done,sticker=false) {
  const fail=()=>done('可截屏保存，或检查相册权限后再试')
  try{
    const c=api.createCanvas()
    c.width=sticker?900:840;c.height=sticker?900:1260
    const g=c.getContext('2d')
    g.scale(sticker?3:2,sticker?3:2)
    const view=new View(g,assets,host.font)
    if(sticker)drawSticker(view,a.sticker)
    else view.poster(a)
    const save=({tempFilePath:filePath})=>{
      if(!filePath||!api.saveImageToPhotosAlbum)return fail()
      api.saveImageToPhotosAlbum({filePath,success(){done((sticker?'表情':'战报')+'已保存到相册')},fail})
    }
    if(c.toTempFilePath)c.toTempFilePath({fileType:'png',success:save,fail})
    else if(c.toTempFilePathSync)save({tempFilePath:c.toTempFilePathSync({fileType:'png'})})
    else fail()
  }catch{fail()}
}
const host={capsule:true,fromSide:fromSide(launch),sideReady:false,read:storage,write:persist,
  font:'sans-serif',sound,music,hush,post,poster,challenge:lastChallenge,
  buzz(){try{api.vibrateShort?.({type:'light',fail:()=>{}})}catch{}},
  sidebar(fail){try{api.navigateToScene({scene:'sidebar',fail})}catch{fail()}}
}
// Register immediately. Cold / warm starts may arrive while art is loading.
api.onShow?.(o=>{
  visible=true
  launch=o||{}
  host.fromSide=fromSide(launch)
  const d=launch.query?.d
  if(d && d!==lastChallenge) {
    lastChallenge=d
    if(runtime)runtime.game.recv(d)
    else host.challenge=d
  }
  if(runtime){
    runtime.wake()
    if(host.fromSide&&host.sideReady&&runtime.game.screen==='home'&&!runtime.game.data.medals.includes('侧门显卡侠'))runtime.game.go('gift')
    runtime.paint()
  }
})
api.onHide?.(()=>{visible=false;runtime?.pause();hush()})
api.onAudioInterruptionBegin?.(()=>runtime?.game.suspend())
api.onShareAppMessage?.(shareData)
try{api.showShareMenu?.({withShareTicket:false,fail:()=>{}})}catch{}
if(IS_DY && api.checkScene){
  try{
    api.checkScene({scene:'sidebar',success(result){host.sideReady=!!result.isExist;runtime?.paint()},fail(){host.sideReady=false}})
  }catch{}
}
function size(){
  const p=api.getWindowInfo?.()||api.getSystemInfoSync()
  const w=p.windowWidth||p.screenWidth,h=p.windowHeight||p.screenHeight
  const ratio=Math.min(p.pixelRatio||1,3,1680/h)
  const safe=p.safeArea||{}
  let top=safe.top||p.statusBarHeight||0
  try{
    const bar=api.getMenuButtonBoundingClientRect?.()
    if(bar?.bottom && bar.bottom<h*.21)top=Math.max(top,bar.bottom+3)
  }catch{}
  const bottom=safe.bottom>0?Math.max(0,h-safe.bottom):0
  if(runtime)runtime.resize(w,h,ratio,{top,bottom})
  else {canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
}
size()
api.onWindowResize?.(size)
function touches(action,e) {
  if(failed&&action==='up'){load();return}
  if(!runtime)return
  for(const point of e.changedTouches||e.touches||[]){
    const id=point.identifier??0
    if(action==='cancel')runtime.game.cancel(id)
    else runtime.point(action,id,point.clientX??point.pageX,point.clientY??point.pageY)
  }
}
api.onTouchStart(e=>touches('down',e))
api.onTouchMove(e=>touches('move',e))
api.onTouchEnd(e=>touches('up',e))
api.onTouchCancel?.(e=>touches('cancel',e))
function progress(message){
  ctx.fillStyle='#092650'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#ffdd5c';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold '+Math.round(canvas.width*.054)+'px sans-serif'
  ctx.fillText(message,canvas.width/2,canvas.height/2)
}
function load(){
  const round=++attempt
  failed=false
  progress('陆军大战海军 · 正在装填')
  const rows=Object.entries(MEDIA)
  let count=0
  for(const [id,file] of rows){
    const img=api.createImage?api.createImage():canvas.createImage()
    img.onerror=()=>{if(attempt!==round)return;failed=true;progress('资源载入失败，点击重试')}
    img.onload=()=>{
      if(attempt!==round)return
      assets[id]=img
      count++
      if(count!==rows.length||failed)return
      const raf=typeof requestAnimationFrame==='function'?cb=>requestAnimationFrame(cb):
        canvas.requestAnimationFrame?cb=>canvas.requestAnimationFrame(cb):cb=>setTimeout(()=>cb(Date.now()),16)
      runtime=mount(canvas,assets,host,raf)
      size()
      if(visible)runtime.start()
      else runtime.pause()
    }
    img.src='media/'+file
  }
}
load()
