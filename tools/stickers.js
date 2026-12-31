'use strict'
const {createCanvas}=require('@napi-rs/canvas')
const {zipSync}=require('fflate')
const fs=require('node:fs')
const {assets,save,font}=require('./art')
const {View}=require('../src/view')
const {stickers,drawSticker}=require('../src/stickers')
function makeStickers(art) {
  const files={}
  const preview=createCanvas(1200,600)
  for(let i=0;i<stickers.length;i++) {
    const img=createCanvas(900,900)
    const ctx=img.getContext('2d')
    ctx.scale(3,3)
    drawSticker(new View(ctx,art,font),i)
    preview.getContext('2d').drawImage(img,(i%4)*300,Math.floor(i/4)*300,300,300)
    const name=String(i+1).padStart(2,'0')+'-'+stickers[i][2]+'.png'
    files[name]=img.encodeSync('png')
  }
  fs.mkdirSync('dist',{recursive:true})
  fs.writeFileSync('dist/penguin-stickers.zip',zipSync(files,{level:6,mtime:new Date('2026-12-31T12:00:00Z')}))
  save('gallery/stickers.jpg',preview)
}
if(require.main===module)assets().then(makeStickers).catch(e=>{console.error(e);process.exitCode=1})
module.exports={makeStickers}
