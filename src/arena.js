'use strict'
const {W,H,Y,X,MAX,HZ,LIMIT,GOAL,RELOAD,clamp,trajectory,sample,targetAt} = require('./sim')
const {INK,CREAM,WHITE,COLORS,TAU,Ink,path} = require('./ink')
const {SKILL,TEAM,NAME} = require('./memes')
const {modes} = require('./game')
const mix=(a,b,t)=>a+(b-a)*t
class Arena extends Ink {
  sky(t) {
    this.image('sea',0,-this.extra,420,760+2*this.extra)
    for(let i=0;i<12;i++) {
      const x=(i*101+t*.27)%409, y=434+(i*49)%148
      const r=Math.sin(t*.062+i*57)*4
      if(r>0)this.star(x,y,r,WHITE,null,4,.22)
    }
    for(let i=0;i<3;i++) {
      let x=452-(t*.36+i*12)%500,y=151+Math.sin(t*.03+i)*5+i*6
      this.line([x-6,y-2,x,y+1,x+5,y-3],'#fffde7',1.9)
    }
  }
  coast(t) {
    this.poly([-6,525,112,525,127,538,136,556,120,568,121,610,-6,625],'#b45723',INK,3)
    this.poly([-6,534,56,549,25,603,-6,582],'#f49a41')
    this.poly([61,536,106,537,78,585,43,596],'#ed8b37')
    this.poly([110,539,126,551,108,581,89,593],'#e88c39')
    for(let x of [12,53,95])this.line([x,553,x+6,562,x+3,565,x-14,587],'#723923',2.8)
    this.poly([-6,521,20,517,48,521,78,517,112,518,133,530,131,540,117,537,109,546,87,539,68,546,55,539,38,542,23,552,19,541,-6,544],'#86ae19',INK,3)
    this.poly([-6,522,27,518,68,522,104,518,127,528,92,527,72,531,57,527,24,534,-5,530],'#dbf538')
    for(let x of [4,19,39,68,88,106]){
      this.poly([x,530,x-7,519,x+2,523,x+6,515,x+7,525,x+18,522,x+9,531],'#afde28','#446017',1.1)
    }
    this.oval(356,540,85,9,'rgba(3,74,139,.5)')
    for(let i=0;i<11;i++){
      const x=278+15*i,y=536+Math.cos(t*.09+i)*3
      this.oval(x,y,14,4,'#b8f9ff')
      this.oval(x+2,y-1,10,3,WHITE)
    }
  }
  ball(b,t) {
    const s=b.side
    this.save(b.x,b.y,Math.atan2(b.vy,b.vx))
    this.poly([-9,-4,-45,0,-9,4],s?'#2f8cf3':'#749b17')
    this.poly([-9,-2,-31,0,-9,2],s?'#8bfcff':'#fff589')
    if(b.burst)this.star(-6,0,13,'#ffdb3d',null,7,.45,t*.14)
    if(!s) {
      this.rect(-13,-6,25,13,'#fff6ca',INK,2,2)
      this.oval(11,0,4,6,'#fff4ce',INK,1.9)
      this.line([-9,-3,4,-3],'#92644a',1.3)
      this.line([-9,0,0,0],'#92644a',1.1)
      this.rect(1,-9,6,12,'#ff512c',INK,1,1.25)
      this.line([2,-9,1,-12,3,-13,5,-9],INK,1.6)
    } else {
      this.poly([15,0,-14,-9,-9,0,-14,10],WHITE,INK,2.3)
      this.poly([-9,0,11,0,-11,6],'#6cdfff',INK,1.3)
    }
    this.end()
  }
  cannon(s,aim,t) {
    const m=this.a.m,p=m.p[s],c=COLORS[s],v=aim?trajectory(s,aim,m.wind):null
    const angle=v?Math.atan2(v.vy,v.vx):p.angle
    const kick=clamp(1-(m.tick-p.last)/9,0,1)
    const sea=Math.sin(t*.068)*2.5
    const recoil=-Math.cos(angle)*kick*6
    const bob=s?sea:0
    this.save(recoil,bob)
    this.crew(s,this.a.data.skin,s?353:59,(s?539:527)-Math.sin(kick*Math.PI)*1.8,s?140:119)
    this.save(X[s],Y,angle)
    this.rect(-4,-7,41-kick*6,14,c.bottom,INK,4,2.6)
    this.rect(1,-5,26-kick*6,5,c.main,null,1.8)
    this.rect(28-kick*6,-10,14,20,c.main,INK,3,2.6)
    this.oval(40-kick*6,0,3,7,INK,c.shade,1.5)
    this.circle(0,0,11,c.bottom,INK,2.6)
    this.circle(0,0,6,c.lite,INK,2)
    if(kick>.22)this.star(50,0,23*kick,'#fff477','#ff8326',9,.54,t*.055)
    this.end()
    this.end()
    if(p.shield>m.tick) {
      this.save(s?357:58,474)
      const g=this.g
      g.beginPath();g.arc(0,0,58,0,TAU)
      this.finish('rgba(179,255,252,.14)','#bcffff',2.3)
      this.end()
    }
    if(s){
      for(let i=0;i<5;i++){
        const t2=(t+i*7)%29
        this.oval(296-t2*.74,537-Math.sin(Math.PI*t2/29)*(13+i*3),3.1,3.7,WHITE)
      }
      for(let i=0;i<7;i++){
        const x=285+i*22
        this.line([x-7,535,x+1,530+Math.sin(t*.08+i)*3,x+22,537],WHITE,3.2)
      }
    }
  }
  guide(s,a,t) {
    const m=this.a.m,v=trajectory(s,a,m.wind), c=COLORS[s]
    const b=sample(v,v.t)
    const charged=m.p[s].power===MAX
    if(charged){
      for(const dx of [-1,1]) {
        const w=trajectory(s,{x:a.x+dx*53,y:a.y+dx*(s?-9:9)},m.wind)
        for(let i=3;i<14;i++){
          const dot=sample(w,w.t*i/14)
          this.circle(dot.x,dot.y,2.3,'#ffef6e',INK,1)
        }
      }
    }
    for(let i=1;i<16;i++) {
      const k=(i+(t%12)/12)/16, dot=sample(v,v.t*k)
      if(k<.105)continue
      this.circle(dot.x,dot.y,2.6,c.hi,INK,1.2)
    }
    this.save(b.x,b.y,t*.012)
    this.circle(0,0,18,null,INK,4.3)
    this.circle(0,0,18,null,c.hi,2.1)
    for(let i=0;i<4;i++){this.save(0,0,i*TAU/4);this.line([0,11,0,25],INK,4);this.line([0,11,0,25],WHITE,1.8);this.end()}
    this.end()
    this.circle(b.x,b.y,3,c.hi,INK,1.4)
  }
  particle(f) {
    const r=1-f.age/f.life
    this.save(f.x,f.y,f.angle)
    this.alpha(Math.min(1,r*3))
    const c=f.side===-1?'#ffdd36':COLORS[f.side].hi
    if(f.kind==='paper') {
      this.rect(-3,-4,6,9,WHITE,INK,.5,.8)
      this.line([-2,-2,2,-2],c,2)
    } else if(f.kind==='star') this.star(0,0,7*r+1,f.age%10<4?WHITE:c,INK,4,.39,0,1)
    else if(f.kind==='water')this.oval(0,0,2*r+1,5*r+1,WHITE,'#7dfdfe',1)
    else {this.alpha(.65);this.circle(0,0,2+7*(1-r),WHITE)}
    this.end()
  }
  speech(text,x,y,s,size=14,tilt=0,above=false,stretch=1) {
    const w=Math.max(76,Math.min(181,text.length*size+24))
    this.save(x,y,tilt,stretch)
    const dy=above?-1:1,dx=s?1:-1
    this.rect(-w/2+1,-13,w,31,INK,null,12)
    this.rect(-w/2,-16,w,31,CREAM,INK,12,2.6)
    this.poly([dx*6,dy*14,dx*23,dy*22,dx*19,dy*12],CREAM)
    this.line([dx*6,dy*15,dx*23,dy*22,dx*19,dy*14],INK,2.5)
    this.text(text,0,-1,size,INK,w-10)
    this.end()
  }
  topHud() {
    const a=this.a,m=a.m,t=a.clock
    const rise=.76*this.extra
    this.save(0,-rise)
    const secs=Math.ceil((LIMIT-m.tick)/HZ), warning=secs<=5
    const duo=m.mode==='duo'
    this.rect(0,-this.extra*.24,W,126+this.extra*.24,this.gradient(0,126,'rgba(9,33,82,.62)','rgba(9,37,78,0)'))
    this.roundButton(a.screen==='replay'?'skip':'pause',28,26,a.screen==='replay'?'close':'pause',16)
    this.text(a.screen==='replay'?'本局回放':(m.hard?'高手对战':modes[m.mode])+'  #'+m.seed,56,26,13,WHITE,177,'left',INK,2)
    if(!a.host.capsule)this.roundButton('sound',391,26,a.data.sound?'sound':'mute',16)
    for(const b of a.boxes)b.y-=rise
    for(let s=0;s<2;s++){
      const p=m.p[s], c=COLORS[s], x=s?252:13
      const who=duo?(s?'2P':'1P'):(s===m.side?'我方':m.mode==='ghost'?'影子':'对手')
      this.rect(x,54,155,55,INK,null,14)
      this.rect(x,50,155,55,c.main,INK,14,3)
      this.rect(x+4,54,147,24,c.lite,null,10)
      this.text(TEAM[s],x+15,67,19,INK,60,'left')
      this.text(who,x+73,67,12,c.accent,39)
      this.headline(p.score,x+131,66,25,WHITE,30)
      for(let j=0;j<GOAL;j++) {
        const lit=p.score>j
        this.rect(x+11+27*j,83,24,13,lit?'#ffdb3d':c.shade,INK,4,1.9)
        if(lit)this.line([x+15+27*j,86,x+29+27*j,86],'#fff8b2',2.2)
      }
    }
    this.circle(210,76,35,INK)
    this.circle(210,73,34,warning?'#ff5b38':CREAM,INK,3)
    const g=this.g
    g.beginPath();g.arc(210,73,28.5,-Math.PI/2,TAU*(1-m.tick/LIMIT)-Math.PI/2);this.finish(null,warning?'#ffe55a':'#fba11a',4)
    this.text(secs,210,72,28,warning?WHITE:INK,46)
    this.rect(115,116,190,25,'rgba(5,33,65,.83)',null,13)
    const wind=m.wind===0?'无风': (m.wind>0?'风向 → ':'风向 ← ')+Math.ceil(Math.abs(m.wind)/75)+' 级'
    this.text('先抢 '+GOAL+' 分  ·  '+wind,210,129,13,WHITE,178)
    if(warning && t%54<18)this.star(247,44,7,'#ffe265',INK)
    this.end()
  }
  tray() {
    const a=this.a, m=a.m, duo=m.mode==='duo',t=a.clock
    const e=this.extra
    this.rect(0,546,420,214+e,this.gradient(546,760+e,'rgba(4,37,72,0)','rgba(6,38,72,.58)','rgba(3,24,56,.93)'))
    this.save(0,e*.27)
    for(let s=0;s<2;s++){
      const p=m.p[s], c=COLORS[s], x=s?307:113
      const count=Math.max(0,m.readyIn(s)), up=p.power===MAX
      this.rect(x-91,567,182,37,INK,null,12)
      this.rect(x-88,570,176,31,up?'#ffb52f':'#f9f4df',null,10)
      this.text(up?SKILL[s]:(s?'论文':'工单')+'  '+p.power+'/3',x-48,585,14,INK,72)
      for(let j=0;j<3;j++){
        const lit=p.power>j
        this.rect(x-5+j*27,577,24,16,lit?(up?'#fff28f':c.main):'#bcc4cd',INK,4,1.8)
        if(lit)this.line([x-1+j*27,580,x+14+j*27,580],WHITE,2)
      }
      const pct=1-clamp(count/RELOAD,0,1)
      this.rect(x-76,608,152,8,INK,null,5)
      if(pct>0)this.rect(x-74,610,148*pct,4,p.locked>m.tick?'#ff7260':c.hi,null,3)
      if(duo){
        const held=a.aims[s], ready=!count
        this.save(0,e*.24)
        this.rect(x-91,631-e*.13,182,98+e*.26,INK,null,18)
        this.rect(x-91,626+(held?3:0)-e*.13,182,98+e*.26,held?c.lite:c.main,INK,18,3)
        this.text(TEAM[s]+'  '+(s?'2P':'1P'),x,651,18,INK)
        this.text(!ready?'装填 '+(count/60).toFixed(1)+'s':held?'松手发射！':'按住滑动瞄准',x,679,20,INK,160)
        this.text(a.host.keys?(s?'方向键 + 回车':'WASD + 空格'):'拖动准星 · 松手开炮',x,705,12,c.accent)
        this.end()
      }
    }
    if(!duo) {
      this.save(0,e*.28)
      const s=m.side, c=COLORS[s], p=m.p[s], count=m.readyIn(s), up=p.power===MAX
      const pressed=a.aims[s]
      const waiting=p.locked>m.tick
      const status = !a.live?'瞄准显卡，松手开炮':waiting?'被拉进工作群':count?'正在装填  '+(count/60).toFixed(1)+'s':up?SKILL[s]+'  ·  三连发':pressed?'松手发射！':'按住滑动瞄准'
      this.rect(23,633-e*.16,374,91+e*.32,INK,null,20)
      this.rect(23,628+(pressed?3:0)-e*.16,374,91+e*.32,this.gradient(629,722,...(waiting?['#ffd69a','#ff946d']:up?['#fff692','#ffbb23']:[c.lite,c.main])),INK,20,3)
      this.rect(30,635+(pressed?3:0)-e*.16,360,77+e*.32,null,'rgba(255,255,255,.7)',15,2)
      this.save(70,674,Math.sin(t*.05)*.12)
      this.circle(0,0,26,INK);this.circle(0,0,19,null,CREAM,2.5)
      this.circle(0,0,10,null,CREAM,2);this.circle(0,0,4,c.hi)
      for(let j=0;j<4;j++){this.save(0,0,TAU*j/4);this.line([0,15,0,27],CREAM,2.4);this.end()}
      this.end()
      this.text(status,242,662,23,INK,263)
      const hint=!a.live?'也可直接点空中的金色显卡':waiting?'恢复后短暂无敌':up?'左右散射，专治走位':m.tick<270?'打中对方可短暂打断装填':m.block?'「周会」会挡掉一发炮弹':'预判显卡走位，留一点提前量'
      this.text(hint,242,692,14,c.accent,263)
      this.end()
    }
    this.end()
    const label=duo?'各用一侧，谁先开炮谁开局':m.mode==='ghost'?'对手会复现朋友的开炮记录':a.host.keys?'拖动或点射  /  方向键瞄准  /  空格开炮':'一指点射  ·  攒满三格，下一炮自动三连发'
    this.text(label,210,744+e*.85,12,'#dbf8ff',390)
  }
  arena() {
    const a=this.a,m=a.m,t=a.clock
    this.sky(t)
    this.save()
    if(a.shake&&!a.host.reduced)this.g.translate(Math.sin(t*2.3)*a.shake,Math.cos(t*2.1)*a.shake*.62)
    this.coast(t)
    if(m.card) {
      const x=m.card.x,y=m.card.y
      this.gpu(x,y,79,t)
      if(!a.live) {
        this.save(x,y-57+Math.sin(t*.09)*3)
        this.rect(-48,-13,96,26,INK,null,13)
        this.poly([-6,11,6,11,0,18],INK)
        this.text('点我抢算力',0,0,14,'#ffdf51',90)
        this.end()
      }
    } else if(!m.result && m.born-m.tick<29) {
      const spot=targetAt(m.seed,m.n,0)
      this.save();this.alpha((29-m.born+m.tick)/42)
      this.gpu(spot.x,spot.y,45,t,false)
      this.end()
    }
    if(m.block) {
      const b=m.block
      this.save(b.x,b.y,Math.sin(t/19)*.07)
      this.rect(-34,-15,68,30,'#ff6e47',INK,9)
      this.rect(-30,-12,60,5,'#ffac7d',null,3)
      this.poly([15,13,22,22,25,13],'#ff6e47',INK,2)
      this.headline('周会',0,0,16,WHITE)
      this.end()
    }
    for(let s=0;s<2;s++){
      if(a.aims[s])this.guide(s,a.aims[s],t)
      this.cannon(s,a.aims[s],t)
    }
    for(const b of m.shots)this.ball(b,t)
    for(const f of a.fx)this.particle(f)
    this.end()
    for(let s=0;s<2;s++){
      const l=a.bubbles[s]
      const x=s?338:82, y=s?411:390
      const underMeeting=m.block&&Math.abs(m.block.x-x)<112&&Math.abs(m.block.y-y)<44
      const underImpact=a.popup&&Math.abs(a.popup.x-x)<176&&Math.abs(a.popup.y-(t-a.popup.birth)*.57-y)<47
      if(l && !underMeeting && !underImpact)
        this.speech(l.text,x,y,s,14,s?.047:-.047,false,Math.min(1,(t-l.birth+4)/8))
    }
    if(a.popup) {
      const f=a.popup, age=t-f.birth, color=f.team===-1?'#ffdf48':COLORS[f.team].hi
      this.save(f.x,f.y-age*.57,-.07,Math.min(1,(age+4)/8)*(1+Math.sin(Math.min(1,age/15)*Math.PI)*.18))
      this.alpha((f.until-t)/9)
      this.star(-79,0,20,'#ffdb43',INK,6)
      this.star(77,2,16,color,INK,6)
      this.headline(f.text,0,0,24,color,190)
      this.end()
    }
    this.topHud()
    if(a.screen==='replay'){
      this.rect(0,562,420,198+this.extra,this.gradient(562,750,'rgba(8,32,62,0)','rgba(8,32,62,.96)'))
      this.headline('精彩回放',210,613,26,'#ffdf42')
      this.rect(45,645,330,10,INK,null,5)
      this.rect(47,647,326*m.tick/a.review.m.tick,6,'#ffdf42',null,4)
      this.button('skip',210,700,201,48,'返回战报',3)
    } else this.tray()
  }
}
module.exports={Arena}
