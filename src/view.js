'use strict'
const {Arena}=require('./arena')
const {INK,CREAM,WHITE,COLORS,TAU,path}=require('./ink')
const {TEAM,ROLE,NAME,SKILL,pick}=require('./memes')
const {modes}=require('./game')
const {stickers,drawSticker}=require('./stickers')
const {W,H,HZ,daySeed,clamp}=require('./sim')
const fmt=n=>n?(n/60).toFixed(1)+' 秒':'待挑战'
class View extends Arena {
  frame(a) {
    const g=this.g
    this.a=a
    a.boxes=[]
    g.save();g.lineJoin='round';g.lineCap='round'
    g.beginPath();g.rect(0,-this.extra,W,H+this.extra*2);g.clip()
    a.extra=this.extra
    if(['play','replay','pause'].includes(a.screen)) {
      this.arena()
      if(a.screen==='pause') {
        a.boxes=[]
        this.pause()
      }
    } else if(a.screen==='end') this.results()
    else {
      this.home()
      if(a.screen!=='home'){
        a.boxes=[]
        this[a.screen]()
      }
    }
    if(a.focus) {
      const b=a.boxes.find(z=>z.id===a.focus)
      if(b) this.rect(b.x-4,b.y-4,b.w+8,b.h+8,null,'#fff86b',17,3)
    }
    if(a.toast) {
      const y=['end','play','replay'].includes(a.screen)?183:391
      const w=Math.min(392,Math.max(150,a.toast.text.length*16+44))
      this.rect(210-w/2,y-22,w,44,INK,WHITE,21,2.4)
      this.text(a.toast.text,210,y,16,WHITE,w-20)
    }
    g.restore()
  }
  hit(id,cx,cy,w,h) {
    this.a.boxes.push({id,x:cx-w/2,y:cy-h/2,w,h})
    return [...this.a.fingers.values()].some(f=>f.b?.id===id)
  }
  roundButton(id,x,y,icon,r=19,k=3) {
    const down=this.hit(id,x,y,Math.max(42,r*2+2),Math.max(42,r*2+2)),c=COLORS[k]
    this.save(x,y+(down?2:0))
    this.circle(0,down?0:3,r+1,INK)
    this.circle(0,0,r,c.main,INK,2.4)
    this.icon(icon,0,0,r*1.19,k===5?WHITE:INK)
    this.end()
  }
  button(id,cx,cy,w,h,title,k=2,opts={}) {
    const down=this.hit(id,cx,cy,w,h+4)
    const c=COLORS[k],r=opts.r||Math.min(15,h*.29)
    const x=-w/2,y=-h/2
    const h2=down?1:Math.max(4,Math.min(7,h*.12))
    this.save(cx,cy+(down?4:0),opts.angle||0)
    this.rect(x,y+h2+1,w,h,INK,null,r)
    this.rect(x,y+h2-1,w,h,c.bottom,INK,r,3)
    this.rect(x,y,w,h,this.gradient(y,y+h,c.lite,c.main,c.main),INK,r,3)
    this.rect(x+4,y+4,w-8,h-8,null,'rgba(255,255,255,.58)',Math.max(3,r-4),1.6)
    if(opts.stripes) {
      this.save();path(this.g,x+3,y+3,w-6,h-6,r-3);this.g.clip()
      for(let i=0;i<3;i++)this.poly([x+w-15-i*14,y,x+w+15-i*14,y,x+w-14-i*14,y+h,x+w-44-i*14,y+h],'rgba(255,255,255,.22)')
      this.end()
    }
    const color=k===5?WHITE:INK
    let textWidth=w-(opts.icon?57:16)
    const ix=opts.icon?Math.max(20,(w-Math.min(title.length*(opts.size||19),textWidth)-27)/2):0
    if(opts.icon)this.icon(opts.icon,x+ix+5,0,opts.iconSize||22,color)
    const tx=opts.icon?13:0
    if(opts.sub) {
      this.text(title,tx,-10,opts.size||24,color,textWidth)
      this.text(opts.sub,tx,15,opts.subsize||13,c.accent,w-15)
    } else this.text(title,tx,-.3,opts.size||19,color,textWidth)
    this.end()
  }
  home() {
    const a=this.a,t=a.clock,e=this.extra
    this.rect(0,-e,420,760+2*e,'#009df2')
    const h=642+e*1.30
    this.image('cover',0,-e,420,h)
    this.rect(0,573+e*.17,420,187+e*.83,this.gradient(573+e*.17,760+e,'rgba(0,86,123,0)','#035589','#072e57','#071d3e'))
    for(let i=0;i<6;i++) {
      const x=[125,270,332,92,300,74][i],y=[175,151,203,240,247,165][i],r=4+Math.sin(t*.073+i*23)*3.7
      this.star(x,y*h/642-e,r,WHITE,'#ffc834',4,.26,.1,1)
    }
    const round=Math.floor(t/240),lift=Math.min(1,(t%240)/13)
    for(let s=0;s<2;s++){
      const label=pick('menu',round,s)
      this.speech(label,s?320:99,445*h/642-e+Math.sin(t*.046+s)*2,s,15,s?.055:-.055,true,.92+.08*lift)
    }
    this.save(210,488+e*.10,-.012)
    this.rect(-94,-14,188,29,INK,WHITE,14,1.7)
    this.text(a.data.hard?'高手局  ·  选择你的阵营':'显卡只剩一张，你帮谁？',0,0,14.5,'#ffea68',177)
    this.end()
    this.button('land',109,551+e*.25,184,75+e*.11,'加入陆军',0,{sub:'甩工单  ·  保上线',angle:-.028,size:26,stripes:true})
    this.button('sea',311,551+e*.25,184,75+e*.11,'加入海军',1,{sub:'扔论文  ·  炼大模型',angle:.028,size:26,stripes:true})
    this.button('duo',109,630+e*.49,184,49+e*.09,'双人同屏',3,{icon:'duo',size:18})
    if(a.pending?.mode==='ghost'||a.pending?.mode==='code')
      this.button('incoming',311,630+e*.49,184,49+e*.09,'好友约战',2,{icon:'play',size:18})
    else this.button('daily',311,630+e*.49,184,49+e*.09,'今日一战',2,{icon:'calendar',size:18})
    const items=[['help','help','玩法'],['code','code','约战码'],['album','smile','表情包'],['locker','cup','战绩'],['sound',a.data.sound?'sound':'mute',a.data.sound?'声音开':'声音关']]
    if(a.host.sideReady)items.splice(2,0,['gift','gift','侧边栏礼'])
    items.forEach(([id,icon,label],i)=>{
      const space=400/items.length
      const x=10+space*(i+.5),down=this.hit(id,x,706+e*.73,space,76)
      this.save(x,693+e*.73+(down?3:0))
      this.circle(0,0,19,'#133f65','#71ccdf',1.6)
      this.icon(icon,0,0,20,WHITE)
      this.text(label,0,33,13,WHITE,76)
      this.end()
    })
  }
  pane(title,top=148,h=464,k=2) {
    this.rect(0,-this.extra,420,760+2*this.extra,'rgba(3,18,47,.72)')
    this.rect(23,top+9,374,h,INK,null,26)
    this.rect(23,top,374,h,CREAM,INK,26,4)
    this.rect(30,top+7,360,h-14,null,'#edce98',21,2)
    this.save(210,top+3,-.041)
    this.poly([-150,-23,148,-23,135,1,148,28,-148,28,-136,1],INK,INK,3)
    this.poly([-145,-27,145,-27,132,0,145,22,-145,22,-132,0],COLORS[k].main,INK,3)
    this.text(title,0,-2,24,INK,241)
    this.end()
  }
  select() {
    const a=this.a,p=a.pending, ghost=p.mode==='ghost',daily=p.mode==='daily'
    const special=p.seed===require('../examples/comeback.json').seed
    this.pane(modes[p.mode],145,478,2)
    if(ghost){
      const s=1-p.side
      this.crew(s,0,210,323,s?157:135)
      this.text(p.featured?'你能拦下陆军翻盘的那一炮吗？':'朋友用'+TEAM[s]+'给你下了战书',210,355,22,INK,325)
      this.text('对手会按原来的时机和落点开炮',210,388,15,'#40516a',313)
      this.text('你可以拦截，改写这局的胜负',210,413,15,'#40516a',313)
      this.button('ghost',210,476,302,60,'用'+TEAM[p.side]+'迎战',p.side,{icon:'play',size:23})
      this.text('战局码   '+p.seed,210,533,14,'#40516a')
    } else {
      this.gpu(210,248,101,a.clock)
      this.text('战局码   '+p.seed,210,319,24,INK)
      this.text(daily?'每天一题，和朋友比谁先抢到 5 分':'风向、障碍与开局相同，重打同一题',210,355,16,INK,329)
      if(special&&!daily)this.button('demo',210,407,307,46,'挑战视频里的翻盘鹅',2,{icon:'play',size:18})
      else this.text(daily?(a.data.daily===p.seed?'今日最快   '+fmt(a.data.dailyTicks):'北京时间每日 0 点换题'):'战局码不含个人的操作记录',210,390,14,'#3b5e78')
      const y=special&&!daily?491:471
      this.button('land',128,y,148,65,'加入陆军',0,{size:21})
      this.button('sea',292,y,148,65,'加入海军',1,{size:21})
    }
    this.button('home',210,574,192,43,'返回首页',3,{size:17})
  }
  code() {
    const a=this.a
    this.pane('输入约战码',113,550,1)
    this.text('输入朋友战报中的 6 位数字，重开同一题',210,174,15,INK,336)
    for(let i=0;i<6;i++){
      const x=84+50*i
      this.rect(x-20,202,40,53,WHITE,i===a.entry.length?'#0289da':INK,9,2.3)
      this.text(a.entry[i]||'·',x,228,28,a.entry[i]?INK:'#a6b9c8')
    }
    for(let j=0;j<12;j++) {
      const v=j===9?'erase':j===10?'num0':j===11?'join':'num'+(j+1)
      const str=j===9?'退格':j===10?'0':j===11?'进入':String(j+1)
      this.button(v,108+j%3*102,301+Math.floor(j/3)*67,90,51,str,j===11?2:j===9?1:3,{size:21})
    }
    this.button('demo',140,599,157,47,'挑战翻盘鹅',2,{size:17,icon:'play'})
    this.button('home',296,599,128,47,'返回首页',3,{size:17})
  }
  help() {
    const a=this.a
    this.pane('抢卡说明书',89,596,0)
    const rules=[
      ['先拿 5 分，显卡归你','35 秒内，击中移动的金色显卡得 1 分。','时间到看比分，同分就握手言和。'],
      ['拖动瞄准，松手开炮','点天空直接射击，也能从下方滑动瞄准。','显卡会跑，朝它前方多瞄一点。'],
      ['抢不到卡？干扰对手！','打中对方会干扰装填，周会会挡掉一炮。','两发相撞，双方额外攒一格能量。'],
      ['攒够三格，自动放大招','普通攻击也能攒能量，满格后下一炮三发。','陆军全员抄送，海军并行训练！'],
      ['双人同屏各用一侧',a.host.keys?'陆军用 WASD 和空格，海军用方向键和回车。':'两人分别按住下方左右两块区域调整准星。','按住下方的操作区滑动，手指松开就发射。']
    ]
    rules.forEach(([title,line,more],i)=>{
      const y=151+i*93
      this.circle(62,y,14,COLORS[i%3].main,INK,2.2)
      this.text(i+1,62,y,16)
      this.text(title,87,y,18,INK,270,'left')
      this.text(line,53,y+28,14,'#3e5370',318,'left',null,0,600)
      this.text(more,53,y+50,14,'#3e5370',318,'left',null,0,600)
    })
    this.button('return',210,631,220,48,'知道了',2)
  }
  album() {
    const a=this.a
    this.pane('企鹅打工表情包',96,580,1)
    this.rect(65,153,290,296,INK,null,9)
    this.save(68,156,0,284/300)
    drawSticker(this,a.sticker)
    this.end()
    this.roundButton('stickerPrev',51,300,'back',19,3)
    this.roundButton('stickerNext',369,300,'next',19,3)
    for(let i=0;i<stickers.length;i++){
      const x=210+(i-(stickers.length-1)/2)*20
      this.circle(x,475,i===a.sticker?6:4,i===a.sticker?'#ffc526':'#b8c6ca',i===a.sticker?INK:null,1.8)
    }
    this.text((a.sticker+1)+' / '+stickers.length+'   ·   '+(a.host.keys?'按左右键切换':'左右滑动切换'),210,505,14,'#364d68')
    this.button('stickerSave',210,560,290,55,'保存这张表情',2,{icon:'save',size:21})
    this.button('albumExit',210,628,193,43,a.albumOrigin==='end'?'返回战报':'返回首页',3,{size:16})
  }
  gift() {
    const a=this.a,got=a.data.medals.includes('侧门显卡侠')
    this.pane('侧边栏见面礼',145,475,2)
    this.face(0,true,210,250,125)
    this.text('专属称号 · 侧门显卡侠',210,341,21,INK,315)
    this.text('从抖音首页侧边栏点游戏图标回来',210,381,16,INK,330)
    this.text('即可领取，称号保存在「战绩」中',210,410,15,'#3c5670')
    if(got)this.text('奖励已领取',210,480,22)
    else if(a.host.fromSide)this.button('collect',210,480,275,56,'领取奖励',2)
    else this.button('sidebar',210,480,275,56,'前往抖音首页侧边栏',1)
    this.button('home',210,566,177,43,'返回首页',3)
  }
  locker() {
    const a=this.a,d=a.data
    this.pane('我的战绩',87,593,2)
    this.text('已打 '+d.plays+' 局   ·   单人连胜 '+d.chain+' 局',210,149,17)
    for(let s=0;s<2;s++){
      const x=131+s*158
      this.rect(x-70,178,140,213,COLORS[s].lite,INK,17,2.4)
      this.crew(s,d.skin,x,291,s?125:100)
      this.text(TEAM[s]+'  ·  '+(d.skin?(s?'海獭':'柴犬'):NAME[s]),x,316,16,INK,125)
      this.text('单人胜场  '+d.wins[s],x,346,14,INK)
      this.text('最快  '+fmt(d.best[s]),x,370,13,COLORS[s].accent,128)
    }
    this.text('最快成绩仅统计首页单人对战',210,414,13,'#416078')
    this.button('skin',210,459,298,49,d.plays>=3?(d.skin?'换回企鹅小队':'换上动物外援'):'动物外援  ·  已打 '+d.plays+'/3 局',d.plays>=3?2:3,{size:17})
    this.button('hard',137,530,140,50,d.hard?'难度 · 高手':'难度 · 普通',d.hard?4:1,{size:16})
    this.button('badges',286,530,140,50,'称号 × '+d.medals.length,0,{icon:'cup',size:16})
    this.button('home',210,619,210,43,'返回首页',3,{size:17})
  }
  badges() {
    const list=this.a.data.medals.slice().reverse()
    this.pane('我的称号',108,550,2)
    this.text('不同打法能解锁不同称号',210,166,16)
    if(!list.length) {
      this.face(0,true,138,309,128,-.16)
      this.face(1,false,285,319,124,.14)
      this.text('还没打过？赢输都有梗！',210,445,17)
    }
    for(let i=0;i<Math.min(list.length,18);i++) {
      const x=132+156*(i%2),y=213+43*Math.floor(i/2)
      this.rect(x-72,y-16,144,34,COLORS[(i+2)%3].lite,INK,9,2)
      this.text(list[i],x,y,15,INK,134)
    }
    this.button('locker',210,606,210,45,'返回战绩',3,{size:17})
  }
  resultArt(a,exporting=false) {
    const m=a.m,t=a.clock,w=m.result.winner,side=a.endSide,p=m.p[side],duo=m.mode==='duo'
    const winner=w===-1?'握手言和':TEAM[w]+'抢到了显卡！'
    const color=w===-1?'#ffe642':COLORS[w].hi
    this.sky(t)
    this.save(210,207,t*.0014)
    for(let i=0;i<20;i++){
      this.save(0,0,TAU*i/20)
      this.poly([0,0,-21,-360,17,-360],'rgba(255,252,198,.255)')
      this.end()
    }
    this.end()
    this.rect(0,-this.extra,420,560+this.extra,this.gradient(0,560,'rgba(3,38,91,.52)','rgba(0,108,213,0)','rgba(7,43,80,.70)'))
    if(w===side || duo || exporting){
      for(let i=0;i<28;i++) {
        const x=(39+i*107+14*Math.cos(i*14+t*.031))%420,y=(i*71+t*(1+(i%5)/8))%472
        this.save(x,y,.2*i+t*.07)
        if(i%3)this.rect(-3,-5,6,11,COLORS[i%3].main,INK,1,1)
        else this.star(0,0,9,'#fff892',INK,4,.31,0,1.4)
        this.end()
      }
    }
    this.rect(90,24,240,29,INK,WHITE,14,1.7)
    this.text('陆军大战海军  ·  最后一张显卡',210,38,14,'#ffeb83',221)
    this.save(210,92,-.042)
    this.headline(winner,0,0,w===-1?43:36,color,374)
    this.end()
    for(let s=0;s<2;s++) {
      const x=s?324:96
      if(a.data.skin) this.crew(s,1,x,267,s?164:145)
      else this.face(s,w!==-1?w===s:false,x,199,(w===s?155:144),.05*Math.sin(t*.052+s)+(s?.07:-.07))
      this.headline(TEAM[s]+(!duo&&side===s?' · 我':''),x,277,17,COLORS[s].hi)
    }
    this.gpu(210,181,66,t)
    this.headline(m.p[0].score+' : '+m.p[1].score,210,239,36,WHITE,117)
    this.rect(26,311,368,180,INK,null,20)
    this.rect(26,305,368,180,CREAM,INK,20,3.3)
    this.save(210,309,-.03)
    this.rect(-129,-19,258,41,COLORS[2].main,INK,10,3)
    this.text(a.badge[0],0,0,23,INK,239)
    this.end()
    this.text(a.badge[1],210,357,18,INK,338)
    this.line([51,382,369,382],'#e5c99a',1.7)
    const stat=[[fmt(m.tick),'本局用时'],[p.shots+' 炮',TEAM[side]+'出手'],[m.duels+' 次','空中拦截']]
    stat.forEach(([v,k],i)=>{
      const x=100+i*110
      if(i>0)this.line([x-55,399,x-55,444],'#e5c99a',1.5)
      this.text(v,x,409,19,INK,100)
      this.text(k,x,435,13,'#51677c',100)
    })
    this.text((m.hard?'高手对战':modes[m.mode])+'   /   战局码  '+m.seed,210,465,14,'#2f5372',326)
  }
  results() {
    const a=this.a,m=a.m
    this.resultArt(a)
    this.rect(0,475,420,285+this.extra,this.gradient(475,720,'rgba(4,44,82,0)','rgba(3,42,81,.90)','#061e3e'))
    const detail=a.unlock?'解锁动物外援，去战绩页换装！':a.record?'刷新最快纪录！':a.newBadge?'新称号已加入你的战绩':m.mode==='duo'?'带上胜方操作记录，邀朋友对战':'把你的开炮记录发给朋友，等他来战'
    this.text(detail,210,518,15,'#ffef88',367,'center',INK,2.6)
    this.button('share',210,573,364,64,'发起好友挑战',2,{size:24,icon:'share',stripes:true})
    this.button('save',116,648,175,51,'保存战报',3,{icon:'save',size:18})
    this.button('again',304,648,175,51,'再来一局',m.mode==='duo'?0:m.side,{icon:'play',size:18})
    const buttons=[['home','home','首页'],['replay','play','回放'],['album','smile','表情包']]
    if(!['duo','ghost'].includes(m.mode))buttons.push(['swap','duo','换阵营'])
    buttons.forEach(([id,icon,label],i)=>{
      const gap=buttons.length===4?96:118
      const x=210+(i-(buttons.length-1)/2)*gap
      this.hit(id,x,715,gap-2,52)
      this.icon(icon,x-23,715,18,WHITE)
      this.text(label,x+13,715,15,WHITE)
    })
  }
  poster(a,qr) {
    this.g.save()
    this.g.lineCap='round';this.g.lineJoin='round'
    this.resultArt(a,true)
    this.rect(0,489,420,161,this.gradient(489,631,'rgba(5,52,96,0)','#09264a','#091935'))
    if(qr) {
      this.headline('只剩一张卡，你站哪边？',154,543,20,'#ffdc43',264)
      this.text('扫码打我的影子，或输入战局码重开',154,582,13,WHITE,265)
      const n=qr.size,u=100/(n+8)
      this.rect(295,507,106,106,WHITE,INK,7,2)
      this.g.fillStyle=INK
      const g=this.g
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        if(qr.get(i,j))g.fillRect(298+(j+4)*u,510+(i+4)*u,u+.09,u+.09)
      }
    } else {
      this.headline('最后一张卡，你站哪边？',210,543,25,'#ffdc43',360)
      this.text('在「约战码」输入 '+a.m.seed+' ，重开同一题',210,588,16,WHITE,360)
    }
    this.g.restore()
  }
  pause() {
    this.pane('暂停摸鱼',162,433,2)
    this.text('战局码  '+this.a.m.seed,210,223,17,INK)
    this.button('resume',210,286,285,62,'继续战斗',2,{size:23,icon:'play'})
    this.button('retry',210,369,285,53,'重开这一局',1)
    this.button('help',140,447,142,50,'玩法',3,{icon:'help'})
    this.button('sound',292,447,136,50,this.a.data.sound?'静音':'开声音',3,{icon:this.a.data.sound?'sound':'mute'})
    this.button('home',210,530,210,46,'返回首页',3,{size:17,icon:'home'})
  }
}
module.exports={View,fmt}
