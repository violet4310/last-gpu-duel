'use strict'
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const {View}=require('../src/view')
const {Game}=require('../src/game')
const {MEDIA}=require('../src/media')
const fs=require('fs'),path=require('path')
const dir=path.resolve(__dirname,'..')
const fontFile=process.env.GAME_FONT || 'C:/Windows/Fonts/msyhbd.ttc'
const installed=fs.existsSync(fontFile)&&GlobalFonts.registerFromPath(fontFile,'ArcadeFont')
const font=installed?'"ArcadeFont", "Microsoft YaHei", sans-serif':'"Noto Sans CJK SC", "PingFang SC", sans-serif'
async function assets() {
  const art={}
  for(const [id,filename] of Object.entries(MEDIA))
    art[id]=await loadImage(path.resolve(dir,'assets',filename))
  return art
}
function studio(art,scale=1,host={}) {
  const canvas=createCanvas(420*scale,760*scale)
  const ctx=canvas.getContext('2d')
  ctx.scale(scale,scale)
  const view=new View(ctx,art,font)
  const game=new Game(host)
  const draw=()=>{view.frame(game);return canvas}
  const tick=(n)=>{for(let i=0;i<n;i++)game.update()}
  return {canvas,game,view,ctx,draw,tick}
}
function save(name,canvas){
  fs.mkdirSync(path.dirname(name),{recursive:true})
  fs.writeFileSync(name,name.endsWith('.jpg')?canvas.encodeSync('jpeg',92):canvas.encodeSync('png'))
}
module.exports={font,studio,assets,save}
