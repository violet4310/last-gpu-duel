'use strict'
const {assets,studio,save}=require('./art')
const match=require('../examples/comeback.json')
const {pack}=require('../src/challenge')
;(async()=>{
  const {game:a,draw,tick}=studio(await assets(),1.5)
  tick(20)
  save('gallery/home.jpg',draw())
  a.choose(0,{seed:match.seed})
  a.live=true
  for (const move of match.commands){
    tick(move.tick-a.m.tick)
    if(!a.throwAt(0,move)&&a.m.p[0].last!==move.tick)throw Error('Mismatched launch at tick '+move.tick)
    if(move.tick===257){
      tick(11)
      save('gallery/battle.jpg',draw())
    }
  }
  tick(170)
  if(a.screen!=='end'||a.m.result.score.join()!=='5,4')throw Error('Expected a 5-4 finish')
  save('gallery/result.jpg',draw())
  console.log(pack(match.seed,0,match.commands))
})()
