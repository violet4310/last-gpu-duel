'use strict'
const {Game}=require('./game')
const {View}=require('./view')
const {W,H,HZ}=require('./sim')
function mount(canvas,art,host,raf) {
  const game=new Game(host),ctx=canvas.getContext('2d')
  const view=new View(ctx,art,host.font)
  let then=0,left=0,asleep=false,slow=0
  let viewport={x:0,y:0,k:1,d:1,width:W,height:H}
  function resize(w,h,d=1,insets={}) {
    const top=insets.top||0,bottom=insets.bottom||0
    const k=Math.min(w/W,(h-top-bottom)/H)
    viewport={x:(w-W*k)/2,y:top+((h-top-bottom)-H*k)/2,k,d,width:w,height:h}
    view.extra=Math.max(0,Math.min(152,(h-top-bottom-H*k)/(2*k)))
    canvas.width=Math.max(1,Math.round(w*d))
    canvas.height=Math.max(1,Math.round(h*d))
    paint()
  }
  function paint() {
    const {x,y,k,d,width,height}=viewport
    ctx.save()
    ctx.scale(d,d)
    if(x>.1||y>.1||height-y-H*k>.1) {
      ctx.fillStyle=view.gradient(0,height,'#0499ef','#7aedff','#0a7090','#071d3e')
      ctx.fillRect(0,0,width,height)
    }
    ctx.translate(x,y)
    ctx.scale(k,k)
    view.frame(game)
    ctx.restore()
    host.after?.(game)
  }
  function frame(ms) {
    if(asleep)return
    if(!Number.isFinite(ms))ms=Date.now()
    const delta=then?Math.min(110,Math.max(0,ms-then)):0
    then=ms
    left+=delta*HZ/1000
    let count=0
    while(left>=1){ game.update();left--;count++ }
    if(count && ((game.screen==='play'||game.screen==='replay')||(++slow%2===0)))paint()
    nativeRaf(loop)
  }
  function point(action,id,x,y) {
    const v=viewport
    game[action](id,(x-v.x)/v.k,(y-v.y)/v.k)
    if(action==='up'||action==='down')paint()
  }
  let generation=0
  const guarded=()=>{
    const index=++generation
    const loop=ms=>{
      if(index!==generation||asleep)return
      frame(ms)
    }
    return loop
  }
  const nativeRaf=raf
  let loop=guarded()
  return {
    game,view,paint,point,resize,
    start(){nativeRaf(loop)},
    pause(){if(asleep)return;asleep=true;generation++;game.suspend();host.hush?.();paint()},
    wake(){if(!asleep)return;asleep=false;then=0;left=0;loop=guarded();nativeRaf(loop)}
  }
}
module.exports={mount}
