'use strict'
// All simulation coordinates are in a 420 x 760 design space. No clock, DOM
// or platform RNG is read here. Replays advance in identical 1/60 s ticks.
const W = 420, H = 760, HZ = 60, LIMIT = 35 * HZ, GOAL = 5, G = 1310
const X = [96, 324], Y = 500, RELOAD = 54, MAX = 3, FUSE = 36
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
const quant = (v, a, b) => clamp(Math.round(v), a, b)
const rad = (x, y) => x * x + y * y
function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let a = Math.imul(state ^ (state >>> 15), state | 1)
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61)
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296
  }
}
function daySeed(time = Date.now()) {
  // China Standard Time. The same day is shared by phones in every timezone.
  return 100000 + ((Math.floor((time + 28800000) / 86400000) * 45289 + 16381) % 900000)
}
function targetAt(seed, n, age) {
  const t = age / HZ
  const p = (seed * 0.37 + n * 3.47) % 6.283
  const s = 1.08 + (seed % 13) / 50 + Math.min(.65, n * .09)
  return {
    x: 210 + Math.sin(p + t * s) * (n === 0 ? 54 : 80) + 12 * Math.cos(t * 2.12 + p),
    y: 277 + 55 * Math.sin(t * 1.47 + 2.4 * p) + 12 * Math.cos(3.1 * t + p)
  }
}
function windAt(seed, tick) {
  const phase = Math.floor(tick / 300)
  return [0, 110, -130, 200, -200, 80, -85][(seed + phase * 3) % 7]
}
function barrierAt(seed, tick) {
  if (tick < 275 || (tick - 275) % 450 >= 325) return null
  const t = ((tick - 275) % 450) / 325
  return { x: (seed + Math.floor((tick - 275) / 450)) % 2 ? 495 - 570*t : -75 + 570*t,
    y: 397 + Math.sin(t * 8) * 13, hp: 1 }
}
function aim(x, y) {
  return { x: quant(x, 14, 406), y: quant(y, 125, 515) }
}
function trajectory(side, a, wind) {
  const x = X[side], y = Y
  const dx = a.x - x, dy = a.y - y
  const t = .89 * Math.sqrt(2 * Math.max(65, -dy) / G) + Math.abs(dx) / 1850
  // Only partial wind compensation. The visible path includes the drift.
  return { x, y, vx: dx / t - .25 * wind * t, vy: dy / t - G * t / 2, ax: wind, t }
}
function sample(p, t) {
  return { x: p.x + p.vx * t + p.ax * t*t/2, y: p.y + p.vy * t + G * t*t/2 }
}
function player() {
  return { score:0, power:0, ready:0, locked:0, shield:0, last:-300, angle:-1.13,
    shots:0, blocks:0, jams:0, specials:0, streak:0, longest:0, lastScored:0, history:[] }
}
class Match {
  constructor(opts = {}) {
    this.seed = Number.isInteger(opts.seed) ? clamp(opts.seed, 100000, 999999) : 531441
    this.mode = opts.mode || 'solo'
    this.side = opts.side === 1 ? 1 : 0
    this.tick = 0
    this.p = [player(),player()]
    this.p[1].angle = -Math.PI + 1.13
    this.n = 0
    this.born = 0
    this.card = targetAt(this.seed,0,0)
    this.wind = windAt(this.seed,0)
    this.block = null
    this.cleared = -1
    this.shots = []
    this.events = []
    this.result = null
    this.sequence = 0
    this.aiAt = 68 + this.seed % 20
    this.rand = random(this.seed)
    this.ghost = opts.ghost || []
    this.cursor = 0
    this.hard = !!opts.hard
    this.first = -1
    this.maxGap = [0,0]
    this.duels = 0
  }
  emit(kind, side, x, y, extra = {}) {
    this.events.push({kind,side,x,y,tick:this.tick,...extra})
  }
  drain() { const q = this.events; this.events = []; return q }
  readyIn(side) {
    const p = this.p[side]
    return Math.max(0, p.ready - this.tick, p.locked - this.tick)
  }
  fire(side, x, y) {
    if ((side !== 0 && side !== 1) || this.result || !Number.isFinite(x) || !Number.isFinite(y) || this.readyIn(side)) return false
    const p = this.p[side]
    const a = aim(x,y)
    const burst = p.power >= MAX
    p.history.push({tick:this.tick, x:a.x, y:a.y})
    p.power = burst ? 0 : p.power+1
    p.shots++
    p.last = this.tick
    p.ready = this.tick + RELOAD
    const id = ++this.sequence
    const v = trajectory(side, a, this.wind)
    p.angle = Math.atan2(v.vy,v.vx)
    if (burst) p.specials++
    for (const offset of burst ? [-1,0,1] : [0]) {
      const jet = trajectory(side, {x:a.x+offset*53,y:a.y+offset*(side ? -9:9)},this.wind)
      this.shots.push({...jet,side,id,index:p.shots,age:0,burst,offset,dead:false,ricochet:false})
    }
    this.emit('fire',side,X[side],Y,{burst,angle:p.angle})
    return true
  }
  ai(side) {
    if (this.tick < this.aiAt || this.readyIn(side)) return
    const rng = this.rand
    if (this.born - this.tick > 14) return
    const jam = this.card && this.tick > 145 && rng() < .135 && this.p[1-side].shield <= this.tick
    const level = this.hard ? 1 : 0
    let goal = targetAt(this.seed,this.n,this.tick-this.born+ (level ? 23 : 13))
    if (jam) goal = {x:X[1-side], y:480}
    const error = jam ? 17 : level ? 41 : 63
    const x = goal.x + (rng() * 2 - 1) * error - this.wind * .045
    const y = goal.y + (rng() * 2 - 1) * error * .85
    this.fire(side,x,y)
    this.aiAt = this.tick + (level ? 60: 78) + Math.floor(rng() * (level ? 15:27))
  }
  step() {
    if (this.result) return
    if(this.mode === 'ghost') {
      while(this.cursor < this.ghost.length && this.ghost[this.cursor].tick <= this.tick) {
        const a = this.ghost[this.cursor++]
        this.fire(1-this.side,a.x,a.y)
      }
    } else if(this.mode !== 'duo') this.ai(1-this.side)
    this.tick++
    this.wind = windAt(this.seed,this.tick)
    const round = Math.floor((this.tick-275)/450)
    this.block = this.cleared === round ? null : barrierAt(this.seed,this.tick)
    this.card = this.tick >= this.born ? targetAt(this.seed,this.n,this.tick-this.born) : null
    if(this.card && this.tick === this.born) this.emit('spawn',-1,this.card.x,this.card.y)
    for (const b of this.shots) {
      b.age++
      b.x += b.vx/HZ + b.ax/(2*HZ*HZ)
      b.y += b.vy/HZ + G/(2*HZ*HZ)
      b.vx += b.ax/HZ
      b.vy += G/HZ
      if (b.x < -25 || b.x > W+25 || b.y > 569 || b.age > 112) {
        b.dead = true
        if (b.y > 569 && b.x >= 0 && b.x <= W) this.emit('splash',b.side,b.x,553)
        continue
      }
      if (this.block && Math.abs(b.x-this.block.x)<39 && Math.abs(b.y-this.block.y)<18) {
        // A meeting blocks one shot, then bursts. Spread shots can punch through.
        b.dead = true
        this.emit('block',b.side,this.block.x,this.block.y)
        this.block = null
        this.cleared = round
      }
    }
    // Opposing bundles can cancel. Award both crews a power pip for intercepts.
    for (let i=0;i<this.shots.length;i++) {
      const a = this.shots[i]
      if (a.dead) continue
      for (let j=i+1;j<this.shots.length;j++) {
        const b = this.shots[j]
        if (b.dead || b.side === a.side || rad(a.x-b.x,a.y-b.y) > 20*20) continue
        a.dead = b.dead = true
        this.emit('clash',-1,(a.x+b.x)*.5,(a.y+b.y)*.5)
        this.duels++
        for(const crew of this.p) {
          crew.power = Math.min(MAX, crew.power+1)
          crew.blocks++
        }
        break
      }
    }
    // Choose the nearest shot per crew on the same tick to avoid player-order bias.
    const catches = [null,null]
    for (const b of this.shots) {
      if (b.dead) continue
      const s = b.side, p = this.p[s], other = this.p[1-s]
      if (this.card && b.age > 5 && rad((b.x-this.card.x)/40,(b.y-this.card.y)/26) <= 1) {
        if (!catches[s]) catches[s] = b
        b.dead = true
      } else if (b.age > 9 && rad(b.x-X[1-s],b.y-(Y-17)) < 42*42) {
        b.dead = true
        if (this.tick >= other.shield) {
          p.jams++
          other.locked = Math.max(other.ready,this.tick) + FUSE
          other.shield = other.locked+78
          this.emit('jam',s,b.x,b.y)
        } else this.emit('shield',1-s,b.x,b.y)
      }
    }
    if(catches[0] || catches[1]) {
      for (let s=0;s<2;s++) if(catches[s]) {
        const p = this.p[s], c = catches[s]
        if(this.first === -1) this.first = s
        p.score++
        p.streak = p.lastScored === c.index-1 ? p.streak+1 : 1
        p.longest = Math.max(p.longest,p.streak)
        p.lastScored = c.index
        this.emit('score',s,this.card.x,this.card.y,{streak:p.streak,score:p.score,burst:c.burst})
      }
      this.n++
      this.born = this.tick + 52
      this.card = null
      for (let s=0;s<2;s++) this.maxGap[s] = Math.max(this.maxGap[s],this.p[1-s].score-this.p[s].score)
    }
    this.shots = this.shots.filter(b=>!b.dead)
    if (this.p.some(p=>p.score >= GOAL) || this.tick >= LIMIT) {
      const diff = this.p[0].score-this.p[1].score
      this.result = {winner:diff === 0 ? -1 : diff>0 ? 0:1, ticks:this.tick, score:this.p.map(p=>p.score)}
      this.emit('finish',this.result.winner,210,270)
    }
  }
}
module.exports = { W,H,HZ,LIMIT,GOAL,G,MAX,X,Y,RELOAD,FUSE,clamp,aim,daySeed,trajectory,sample,windAt,targetAt,barrierAt,random,Match }
