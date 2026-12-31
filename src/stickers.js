'use strict'
const {INK,CREAM,WHITE,COLORS,TAU}=require('./ink')
const stickers=[
  [0,true,'行，今晚就上','先把显卡给我'],
  [1,true,'我就跑亿轮','明天一定出结果'],
  [0,false,'就改一个小需求','怎么全组都来了'],
  [1,false,'没事，能复现','先把显卡还我'],
  [0,true,'需求对齐了','我的工单撞上了你的论文'],
  [1,true,'不是幻觉','这回真的有卡了'],
  [0,false,'线上明明好好的','谁动了最后一张卡'],
  [1,false,'这也要写周报？','模型还没醒呢']
]
function drawSticker(v,index){
  const [s,happy,headline,under]=stickers[index]
  v.g.save()
  v.g.lineJoin='round'
  v.g.lineCap='round'
  v.g.beginPath()
  v.g.rect(0,0,300,300)
  v.g.clip()
  const color=COLORS[s]
  v.rect(0,0,300,300,v.gradient(0,300,color.lite,color.main))
  v.save(150,139,-.05)
  for(let j=0;j<26;j++){
    v.save(0,0,j*TAU/26)
    v.poly([0,0,-12,-278,17,-280],'rgba(255,255,255,.32)')
    v.end()
  }
  v.end()
  v.save(150,32,-.036)
  v.headline(headline,0,0,31,WHITE,275)
  v.end()
  v.face(s,happy,145,146,201,s?-.077:.09)
  v.save(150,252,-.035)
  v.rect(-131,-22,262,43,INK,null,14)
  v.rect(-131,-24,262,42,CREAM,INK,14)
  v.text(under,0,-3,21,INK,243)
  v.end()
  v.text('陆军大战海军   /   最后一张显卡',150,286,10.3,INK,205)
  v.g.restore()
}
module.exports={stickers,drawSticker}
