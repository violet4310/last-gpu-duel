'use strict'
// Short original non-musical arcade foley. The independent soundtrack is
// supplied as battle.mp3. No sound is fetched over the network.
const fs=require('node:fs')
const path=require('node:path')
const {random}=require('../src/sim')
const {SFX}=require('../src/media')
function writeSounds(dir) {
  const r=random(318558)
  const durations=[.09,.245,.37,.36,.21,.61,.53]
  SFX.forEach((id,num)=>{
    const rate=22050,duration=durations[num], frames=Math.floor(duration*rate)
    const wave=Buffer.alloc(44+frames*2)
    wave.write('RIFF');wave.writeUInt32LE(36+frames*2,4);wave.write('WAVEfmt ',8)
    wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22)
    wave.writeUInt32LE(rate,24);wave.writeUInt32LE(rate*2,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34)
    wave.write('data',36);wave.writeUInt32LE(frames*2,40)
    let smooth=0
    const chirp=(t,f1,f2,len,decay=4)=> t<0||t>len ? 0:Math.min(1,t*1100)*Math.exp(-t*decay/len)*Math.sin(2*Math.PI*t*(f1+(f2-f1)*.5*t/len))
    for(let i=0;i<frames;i++){
      const t=i/rate, x=t/duration, noise=r()*2-1
      smooth=smooth*.81+noise*.19
      const crackle=smooth*Math.exp(-x*5)*1.3+noise*Math.exp(-x*41)*.15
      let sample=0
      if(id==='tap')sample=chirp(t,790,240,.087)*.48+crackle*.12
      if(id==='launch'||id==='burst'){
        sample=crackle+chirp(t,248,34,.14)*.6+chirp(t-.025,1320,270,.2)*.12
        if(id==='burst')sample+=chirp(t-.077,310,35,.19)*.55+chirp(t-.143,255,28,.21)*.35
      }
      if(id==='bonk')sample=chirp(t,510,63,.16)*.55+crackle*.61+chirp(t-.021,223,110,.17)*.37
      if(id==='point')sample=chirp(t,850,1730,.16)*.45+chirp(t-.035,1590,2100,.28)*.29+crackle*.31
      if(id==='win')sample=chirp(t,310,1170,.49,3)*.41+chirp(t-.05,460,1820,.55)*.21+smooth*(1-x)*.4
      if(id==='over')sample=chirp(t,386,52,.5,2)*.48+chirp(t,207,46,.49,2)*.24+smooth*(1-x)*.26
      const env=Math.min(1,t*1100,(duration-t)*130)
      wave.writeInt16LE(Math.round(Math.tanh(sample)*env*29500),44+i*2)
    }
    fs.writeFileSync(path.join(dir,id+'.wav'),wave)
  })
}
if(require.main===module)writeSounds(path.join(__dirname,'../assets'))
module.exports={writeSounds}
