'use strict'
const {Match,HZ,daySeed,random,aim,clamp,MAX,LIMIT} = require('./sim')
const {pick,SKILL,award,TEAM} = require('./memes')
const {unpack,getShare} = require('./challenge')
const comeback=require('../examples/comeback.json')
const {stickers}=require('./stickers')
const modes={solo:'抢卡大战',duo:'双人同屏',daily:'今日一战',code:'约战局',ghost:'影子挑战'}
const defaults = { sound:true,skin:0,hard:false,wins:[0,0],plays:0,best:[0,0],daily:0,dailyTicks:0,chain:0,medals:[] }
const profile = raw => {
  const r=Object.assign({},defaults,{wins:[0,0],best:[0,0],medals:[]})
  if (!raw || typeof raw!=='object') return r
  for(const k of ['wins','best']) if (Array.isArray(raw[k])) r[k]=[0,1].map(i=>Math.max(0,raw[k][i]|0))
  for(const k of ['plays','daily','dailyTicks','chain']) r[k]=Math.max(0,raw[k]|0)
  for(const k of ['sound','hard']) if(typeof raw[k]==='boolean') r[k]=raw[k]
  if(Array.isArray(raw.medals)) r.medals=raw.medals.filter(n=>typeof n==='string').slice(0,30)
  r.skin=Number(raw.skin===1 && r.plays>=3)
  return r
}
function inBox(b,x,y) { return x>=b.x && y>=b.y && x<=b.x+b.w && y<=b.y+b.h }
class Game {
  constructor(host) {
    this.host=host
    this.data=profile(host.read?.())
    this.clock=0
    this.screen='home'
    this.changed=0
    this.boxes=[]
    this.fingers=new Map()
    this.keys=new Set()
    this.aims=[null,null]
    this.keyboard=[{x:210,y:270},{x:210,y:270}]
    this.fx=[]
    this.bubbles=[null,null]
    this.popup=null
    this.toast=null
    this.m=null
    this.opts={}
    this.entry=''
    this.pending=null
    this.invite=null
    this.focus=null
    this.lastSeed=0
    this.sticker=0
    this.albumOrigin='home'
    this.cut=0
    this.notice=''
    this.music=false
    this.recv(host.challenge)
  }
  recv(str) {
    const data=unpack(str)
    if (!data) return
    // Keep a warm-start invite separate from the daily or friend match that
    // is being selected or played. A newer valid invitation replaces it.
    this.invite=data
    if(this.screen==='home') this.openInvite()
    else this.say('已收到约战，回首页查看')
  }
  openInvite() {
    if(!this.invite)return
    this.pending=this.invite
    this.invite=null
    this.go('select')
  }
  now() { return this.host.now ? this.host.now() : Date.now() }
  write() { this.host.write?.(this.data) }
  go(screen) {
    this.cancel()
    this.screen=screen
    this.boxes=[]
    this.changed=this.clock
    this.focus=null
    this.toast=null
    this.host.state?.(this)
    this.sync()
  }
  sync() {
    const wanted = this.data.sound && this.screen==='play' && !this.m?.result
    if(wanted!==this.music) { this.music=wanted; this.host.music?.(wanted) }
  }
  cue(name) { if(this.data.sound) this.host.sound?.(name) }
  say(text,t=125) { this.toast={text,until:this.clock+t} }
  choose(side, opts={}) {
    let seed=opts.seed
    if(!seed) {
      seed=100000+Math.floor(Math.random()*900000)
      if(seed===this.lastSeed) seed=seed===999999 ? 100000 : seed+1
    }
    this.lastSeed=seed
    const mode=opts.mode||'solo'
    this.opts={mode,side,seed,ghost:opts.ghost,hard:mode==='solo' ? this.data.hard : false}
    this.m=new Match(this.opts)
    this.rand=random(seed+9661)
    this.live=false
    this.cut=0
    this.freeze=0
    this.shake=0
    this.fx=[]
    this.popup=null
    this.bubbles=[null,null]
    this.queue=[null,null]
    this.unlock=false
    this.record=false
    this.newBadge=false
    this.endDelay=0
    this.keyboard=[0,1].map(()=>({...this.m.card}))
    this.go('play')
    this.banter(0,pick('ready',seed,0),180)
    this.banter(1,pick('ready',seed,1),180)
  }
  handle(id) {
    const d=this.data, m=this.m
    this.host.unlock?.()
    if(id!=='sound') this.cue('tap')
    switch(id) {
      case 'land':case 'sea':
        this.choose(Number(id==='sea'),this.screen==='select' ? this.pending : {})
        break
      case 'duo': this.choose(0,{mode:'duo'});break
      case 'daily': this.pending={seed:daySeed(this.now()),mode:'daily'};this.go('select');break
      case 'ghost': if(this.pending?.mode==='ghost') this.choose(this.pending.side,this.pending);break
      case 'demo':
        this.pending={seed:comeback.seed,side:1,mode:'ghost',ghost:comeback.commands,featured:true}
        this.go('select')
        break
      case 'incoming': this.openInvite();break
      case 'code': this.entry='';this.go('code');break
      case 'erase': this.entry=this.entry.slice(0,-1);break
      case 'join':
        if(this.entry.length!==6 || this.entry[0]==='0') {this.say('请输入 6 位战局码，首位不能为零');break}
        this.pending={seed:Number(this.entry),mode:'code'}
        this.go('select')
        break
      case 'hard': d.hard=!d.hard;this.write();this.say(d.hard?'对手升级了，祝你好运':'已切回普通难度');break
      case 'locker': this.go('locker');break
      case 'album':
        this.albumOrigin=this.screen==='end'?'end':'home'
        if(this.albumOrigin==='end'){
          const won=m.result.winner===this.endSide
          this.sticker=this.endSide+(won?0:2)+(m.duels>1?4:0)
        }
        this.go('album')
        break
      case 'stickerPrev': case 'stickerNext':
        this.sticker=(this.sticker+(id==='stickerPrev'?-1:1)+stickers.length)%stickers.length
        break
      case 'stickerSave': this.host.poster?.(this,msg=>this.say(msg),true);break
      case 'albumExit': this.go(this.albumOrigin);break
      case 'badges': this.go('badges');break
      case 'gift': this.go('gift');break
      case 'sidebar':
        this.go('home')
        this.host.sidebar?.(()=>this.say('打开抖音首页侧边栏，再点游戏图标'))
        break
      case 'collect':
        if(this.host.fromSide&&!d.medals.includes('侧门显卡侠')){
          d.medals.push('侧门显卡侠');this.write();this.go('home')
          this.say('专属称号「侧门显卡侠」已入库')
        }
        break
      case 'skin':
        if(d.plays>=3){d.skin=1-d.skin;this.write();this.say(d.skin?'动物外援已就位':'企鹅小队归队')}
        else this.say('再打 '+(3-d.plays)+' 局解锁外援')
        break
      case 'sound': d.sound=!d.sound;this.sync();this.write();this.cue('tap');this.say(d.sound?'声音已开启':'已静音',68);break
      case 'help':this.from=this.screen;this.go('help');break
      case 'return': this.go(this.from==='pause'?'pause':'home');break
      case 'pause': if(this.screen==='play'&&!m.result)this.go('pause');break
      case 'resume': this.go('play');break
      case 'retry':this.choose(this.opts.side,this.opts);break
      case 'swap':
        this.choose(1-this.opts.side,this.opts.mode==='ghost'?{seed:this.m.seed,mode:'code'}:this.opts)
        break
      case 'again':
        if(['code','daily','ghost'].includes(m.mode)) this.choose(this.opts.side,this.opts)
        else this.choose(m.side,{mode:m.mode})
        break
      case 'home': this.pending=null;this.go('home');break
      case 'share': this.host.post?.(this.share(),msg=>this.say(msg));break
      case 'save': this.host.poster?.(this,msg=>this.say(msg));break
      case 'replay':
        if(m?.result) {
          this.review = {m,side:this.endSide,badge:this.badge}
          this.m=new Match({...this.opts,mode:'duo'})
          this.streams=this.review.m.p.map(p=>p.history.slice())
          this.fx=[];this.bubbles=[null,null];this.popup=null;this.shake=0
          this.live=true
          this.go('replay')
        }
        break
      case 'skip': this.leaveReplay();break
      default:
        if(id?.startsWith('num') && this.entry.length<6) this.entry+=id.slice(-1)
    }
  }
  leaveReplay() {
    if(!this.review) return
    this.m=this.review.m
    this.endSide=this.review.side
    this.badge=this.review.badge
    this.review=null
    this.go('end')
  }
  share() { return getShare(this.m,this.endSide,this.host.base) }
  cancel(id) {
    if(id!=null) {
      const f=this.fingers.get(id)
      if(f?.side!=null)this.aims[f.side]=null
      this.fingers.delete(id)
    } else {
      this.fingers.clear();this.keys.clear();this.aims=[null,null]
      this.queue=[null,null]
    }
  }
  suspend() {
    this.cancel()
    if(this.screen==='play') { if(this.m.result)this.conclude();else this.go('pause') }
    else if(this.screen==='replay') this.leaveReplay()
  }
  down(id,x,y) {
    this.host.unlock?.()
    this.focus=null
    if(this.screen==='album'&&x>=66&&x<=354&&y>=157&&y<=445){
      this.fingers.set(id,{swipe:true,x,y})
      return
    }
    const b=this.boxes.slice().reverse().find(b=>inBox(b,x,y))
    if(b) {this.fingers.set(id,{b}); return}
    if(this.screen!=='play'||this.m.result||y<112||y>760+(this.extra||0))return
    const side=this.m.mode==='duo'?Number(x>=210):this.m.side
    if([...this.fingers.values()].some(f=>f.side===side))return
    const pad=y>=565
    const f={side,x,y,pad,base:this.m.card?{...this.m.card}:{x:210,y:275}}
    this.fingers.set(id,f)
    this.move(id,x,y)
  }
  move(id,x,y) {
    const f=this.fingers.get(id)
    if(!f || f.b || f.swipe) return
    const a=f.pad ? aim(f.base.x+(x-f.x)*1.7,f.base.y+(y-f.y)*1.65) : aim(x,y)
    this.aims[f.side]=a
    this.keyboard[f.side]=a
  }
  up(id,x,y) {
    const f=this.fingers.get(id)
    if(!f)return
    this.move(id,x,y)
    this.fingers.delete(id)
    if(f.swipe) {
      if(Math.abs(x-f.x)>30&&Math.abs(x-f.x)>Math.abs(y-f.y))this.handle(x>f.x?'stickerPrev':'stickerNext')
      return
    }
    if(f.b) { if(inBox(f.b,x,y))this.handle(f.b.id);return }
    const a=this.aims[f.side]
    this.aims[f.side]=null
    if(x>=-12&&x<=432&&y>=60&&y<=772+(this.extra||0)&&a)this.throwAt(f.side,a)
  }
  throwAt(side,a) {
    if(this.screen!=='play'||this.m.result)return
    this.live=true
    if(this.m.fire(side,a.x,a.y)) {
      this.queue[side]=null
      this.process()
    } else if(this.m.readyIn(side)<=14) this.queue[side]=a
    else {
      const p=this.m.p[side]
      if(p.locked>this.m.tick)this.banter(side,'正在回消息！',42)
      else this.banter(side,'装填中…',20)
    }
  }
  keyDown(k,reverse=false) {
    if(this.keys.has(k))return
    this.host.unlock?.()
    if(k==='Escape'||(k==='KeyP'&&['pause','play'].includes(this.screen))) {
      const back={play:'pause',pause:'resume',help:'return',replay:'skip',badges:'locker',album:'albumExit'}[this.screen]||'home'
      this.handle(back);return
    }
    if(k==='KeyM') {this.handle('sound');return}
    if(this.screen==='album' && (k==='ArrowLeft'||k==='ArrowRight')){
      this.handle(k==='ArrowLeft'?'stickerPrev':'stickerNext');return
    }
    if(this.screen==='code'){
      if(/^Digit\d$/.test(k)||/^Numpad\d$/.test(k)){this.focus=null;this.handle('num'+k.slice(-1));return}
      if(k==='Backspace'){this.focus=null;this.handle('erase');return}
      if(k==='Enter'&&!this.focus){this.handle('join');return}
    }
    if(this.screen!=='play') {
      if(k==='Tab'||k.startsWith('Arrow')) {
        const sign=(k==='ArrowLeft'||k==='ArrowUp'||(k==='Tab'&&reverse))?-1:1
        const i=this.boxes.findIndex(b=>b.id===this.focus)
        const from=i<0&&sign<0?0:i
        if(this.boxes.length)this.focus=this.boxes[(from+sign+this.boxes.length)%this.boxes.length].id
      } else if(k==='Enter'||k==='Space') {
        const id=this.focus||({home:'land',end:'again',pause:'resume',album:'stickerSave',select:this.pending?.mode==='ghost'?'ghost':'land',replay:'skip'}[this.screen])
        if(id)this.handle(id)
      } else if(this.screen==='home'&&['Digit1','Digit2','Digit3'].includes(k)) this.handle(['land','sea','duo'][Number(k.slice(-1))-1])
      return
    }
    this.keys.add(k)
    if(k==='Enter'||k==='Space'){
      const s=this.m.mode==='duo'?Number(k==='Enter'):this.m.side
      this.throwAt(s,this.keyboard[s])
    }
  }
  keyUp(k) { this.keys.delete(k) }
  moveKeys() {
    const dual=this.m.mode==='duo'
    for(const s of dual?[0,1]:[this.m.side]) {
      const held = (a,b)=>Number(((!dual||s===0)&&this.keys.has('Key'+a))||((!dual||s===1)&&this.keys.has('Arrow'+b)))
      const dx=held('D','Right')-held('A','Left'),dy=held('S','Down')-held('W','Up')
      if(dx||dy) {
        const a=this.keyboard[s]
        this.keyboard[s]=this.aims[s]=aim(a.x+dx*4.4,a.y+dy*4.4)
      }
    }
  }
  banter(side,text,n=72) {this.bubbles[side]={text,until:this.clock+n,birth:this.clock}}
  boom(text,x,y,team=-1,n=49) {this.popup={text,x:clamp(x,115,305),y:clamp(y,170,412),team,until:this.clock+n,birth:this.clock}}
  emit(x,y,kind,n,side) {
    for(let i=0;i<n;i++) {
      const a=this.rand()*Math.PI*2, v=1.2+this.rand()*4.2
      this.fx.push({kind,x,y,dx:Math.cos(a)*v,dy:Math.sin(a)*v-2,side,life:20+Math.floor(this.rand()*17),age:0,angle:a})
    }
    if(this.fx.length>144)this.fx.splice(0,this.fx.length-144)
  }
  process() {
    const m=this.m
    for(const e of m.drain()) {
      const s=e.side, n=m.seed + m.tick
      switch(e.kind) {
        case 'fire':{
          this.cue(e.burst?'burst':'launch')
          const x=e.x+Math.cos(e.angle)*38,y=e.y+Math.sin(e.angle)*38
          this.emit(x,y,'smoke',e.burst?9:5,s)
          if(e.burst) {this.banter(s,SKILL[s]+'！');this.shake=4}
          else if(m.p[s].shots===1 || (!this.bubbles[s] && n%2===0))this.banter(s,pick('fire',n,s),53)
          break
        }
        case 'spawn':this.emit(e.x,e.y,'star',6,-1);break
        case 'splash':
          this.emit(e.x,e.y,'water',6,s)
          if(!this.bubbles[s] && n%3===0)this.banter(s,pick('miss',n,s),58)
          break
        case 'block':this.emit(e.x,e.y,'paper',15,-1);this.boom(pick('block',n),e.x,e.y-25);this.cue('bonk');break
        case 'clash':
          this.emit(e.x,e.y,'paper',19,-1);this.boom(m.duels===1?'需求终于对齐了':pick('ties',n),e.x,e.y-24)
          this.cue('bonk');this.shake=5
          break
        case 'score':
          this.cue('point')
          this.shake=6
          this.emit(e.x,e.y,'star',21,s);this.emit(e.x,e.y,'paper',15,s)
          this.banter(s,pick('score',n,s));this.banter(1-s,pick('lose',n,1-s))
          this.boom(TEAM[s]+(e.streak>=2?' '+e.streak+' 连中！':' 算力 +1'),e.x,e.y,s,45)
          if((s===m.side||m.mode==='duo')&&this.screen==='play')this.host.buzz?.()
          break
        case 'jam':this.banter(1-s,pick('jam',n,1-s),68);this.boom('拉进工作群！',e.x,382,s);this.cue('bonk');this.emit(e.x,e.y,'paper',11,s);break
        case 'shield':this.banter(s,'消息免打扰',48);break
        case 'finish':this.endDelay=49;this.sync();break
      }
    }
  }
  conclude() {
    const d=this.data,m=this.m
    if(this.screen!=='play'||!m?.result)return
    const w=m.result.winner
    this.endSide=m.mode==='duo'&&w!==-1?w:m.side
    const won=this.endSide===w
    this.badge=award(m,this.endSide)
    this.newBadge=!d.medals.includes(this.badge[0])
    if(this.newBadge)d.medals.push(this.badge[0])
    d.plays++
    this.unlock=d.plays===3
    if(m.mode!=='duo') {
      d.chain=won?d.chain+1:0
      if(won) {
        d.wins[m.side]++
        if(m.mode==='daily') {
          this.record=d.daily!==m.seed || !d.dailyTicks || d.dailyTicks>m.tick
          if(this.record){d.daily=m.seed;d.dailyTicks=m.tick}
        } else if(m.mode==='solo'&&(!d.best[m.side]||m.tick<d.best[m.side])) {
          this.record=true
          d.best[m.side]=m.tick
        }
      }
    }
    this.write()
    this.go('end')
    this.cue(won?'win':'over')
  }
  update() {
    this.clock++
    if(this.toast && this.clock>=this.toast.until)this.toast=null
    if(!['play','replay'].includes(this.screen))return
    const review=this.screen==='replay'
    const m=this.m
    if(!review)this.moveKeys()
    for(let s=0;s<2;s++)if(this.bubbles[s] && this.clock>=this.bubbles[s].until)this.bubbles[s]=null
    if(this.popup && this.clock>=this.popup.until)this.popup=null
    this.shake=Math.max(0,this.shake-.6)
    for (const f of this.fx) {f.x+=f.dx;f.y+=f.dy;f.dy+=.175;f.age++;f.angle+=.12}
    this.fx=this.fx.filter(f=>f.age<f.life)
    if(m.result) {
      if(--this.endDelay<=0)review?this.leaveReplay():this.conclude()
      return
    }
    if(!this.live) return
    for(const s of [0,1]) {
      if(review){
        const a=this.streams[s][0]
        if(a && a.tick===m.tick){m.fire(s,a.x,a.y);this.streams[s].shift()}
      } else if(this.queue[s]&&!m.readyIn(s)) {
        const a=this.queue[s]
        m.fire(s,a.x,a.y);this.queue[s]=null
      }
    }
    m.step()
    this.process()
    if(m.tick===LIMIT-300)this.boom('下班倒计时！',210,188)
  }
}
module.exports={Game,modes,profile}
