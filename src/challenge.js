'use strict'
const {RELOAD,LIMIT} = require('./sim')
const {TEAM} = require('./memes')
const BASE = 'https://violet4310.github.io/last-gpu-duel/'
const abc = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
// A six digit arena code can be typed by hand. A link also carries a series
// of launch commands (12 tick bits, 9 x bits, 9 y bits). It never includes
// profile data, nicknames, playback code, or an authenticated score.
function pack(seed, side, moves = []) {
  if (moves.length===0) return String(seed)
  let str = String(seed) + (side ? 'B' : 'A')
  for(const a of moves) {
    const n = a.tick*262144 + a.x*512 + a.y-100
    for(let j=24;j>=0;j-=6) str += abc[(n >>> j) & 63]
  }
  return str
}
function unpack(raw) {
  if(typeof raw !== 'string' || raw.length>202 || !/^[1-9]\d{5}(?:[AB](?:[-\w]{5})+)?$/.test(raw)) return null
  const seed = Number(raw.slice(0,6))
  if(raw.length === 6) return {seed,mode:'code'}
  const ghost = []
  let last = -RELOAD
  for(let j=7;j<raw.length;j+=5) {
    let n = 0
    for(let i=j;i<j+5;i++) n = n*64 + abc.indexOf(raw[i])
    const tick=n>>>18, x=(n>>>9)&511, y=(n&511)+100
    if(tick>=LIMIT || tick-last<RELOAD || x<14 || x>406 || y<125 || y>515) return null
    last=tick
    ghost.push({tick,x,y})
  }
  return {seed,side:raw[6]==='A'?1:0,mode:'ghost',ghost}
}
function getShare(m,side,base=BASE) {
  const rec = m.p[side].history
  const challenge = pack(m.seed,side,rec)
  const score = m.p[side].score+' 比 '+m.p[1-side].score
  const title = rec.length ? '我在'+TEAM[side]+'打了个'+score+'，你能抢走最后一张显卡吗？' : '显卡只剩一张！你帮陆军还是海军？'
  return {title,query:'d='+challenge, url:base+'?d='+challenge, code:String(m.seed),challenge}
}
module.exports = {BASE,pack,unpack,getShare}
