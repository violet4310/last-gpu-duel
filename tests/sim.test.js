'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {Match,windAt,daySeed,targetAt,RELOAD,trajectory,sample,MAX,HZ,LIMIT,GOAL,random}=require('../src/sim')
const {pack,unpack,getShare}=require('../src/challenge')
const {Game}=require('../src/game')
const {award}=require('../src/memes')

test('featured six-digit challenge works offline and returns to the regular daily menu',()=>{
  const a=new Game({})
  a.handle('code')
  for (const digit of '884479')a.handle('num'+digit)
  a.handle('join')
  assert.equal(a.pending.seed,884479)
  a.handle('demo');a.handle('ghost')
  assert.equal(a.m.side,1)
  assert.equal(a.m.ghost.length,10)
  a.live=true
  for(let i=0;i<16;i++)a.update()
  assert.equal(a.m.p[0].shots,1)
  a.handle('home')
  assert.equal(a.pending,null)
  a.handle('daily')
  assert.equal(a.pending.mode,'daily')
})

test('a new invitation waits through an active match and is consumed only when opened',()=>{
  const a=new Game({})
  a.handle('daily')
  const own=a.pending
  a.recv('123456')
  assert.equal(a.pending,own)
  a.handle('sea')
  assert.equal(a.m.seed,own.seed)
  a.suspend()
  const link=pack(723459,1,[{tick:5,x:165,y:202}])
  a.recv(link)
  a.recv('not-a-challenge')
  assert.equal(a.screen,'pause')
  assert.equal(a.m.seed,own.seed)
  a.handle('resume')
  a.handle('pause')
  a.handle('home')
  a.handle('locker')
  a.handle('home')
  assert.deepEqual(a.invite,unpack(link))
  a.handle('incoming')
  assert.equal(a.screen,'select')
  assert.equal(a.invite,null)
  assert.deepEqual(a.pending,unpack(link))
  a.handle('ghost')
  assert.equal(a.m.seed,723459)
  assert.equal(a.m.side,0)
  a.handle('home')
  a.handle('incoming')
  assert.equal(a.screen,'home')
  const cold=new Game({challenge:link})
  assert.equal(cold.screen,'select')
  assert.deepEqual(cold.pending,unpack(link))
  assert.equal(cold.invite,null)
})

test('code entry honors the focused button, reverse tab and direct digit entry',()=>{
  const a=new Game({})
  a.handle('code')
  a.boxes=['num1','num2','join','demo','home'].map(id=>({id}))
  a.keyDown('Tab',true)
  assert.equal(a.focus,'home')
  a.keyDown('Tab',true)
  assert.equal(a.focus,'demo')
  a.keyDown('Enter')
  assert.equal(a.screen,'select')
  assert.ok(a.pending.featured)
  a.handle('home')
  a.handle('code')
  a.boxes=['num1','num2','join','demo','home'].map(id=>({id}))
  a.keyDown('Tab')
  a.keyDown('Enter')
  a.keyDown('Tab')
  a.keyDown('Enter')
  assert.equal(a.entry,'12')
  a.keyDown('Backspace')
  for(const d of '23456')a.keyDown('Digit'+d)
  a.keyDown('Enter')
  assert.equal(a.screen,'select')
  assert.equal(a.pending.seed,123456)
})

test('card, wind and ballistic preview stay finite and agree with integration',()=>{
  for(const seed of [100001,349931,512834,999999]){
    for(const s of [0,1]) {
      const m=new Match({mode:'duo',seed})
      // Keep a successful early hit from consuming the calibration shot.
      m.born=500
      const a={x:182,y:284}, t=trajectory(s,a,windAt(seed,0))
      assert.ok(m.fire(s,a.x,a.y))
      for(let i=1;i<=15;i++){
        m.step()
        const b=m.shots[0],pred=sample(t,i/HZ)
        assert.ok(Math.hypot(b.x-pred.x,b.y-pred.y)<1e-7)
      }
    }
    for(let i=0;i<600;i++) {
      const c=targetAt(seed,i%10,i)
      assert.ok(c.x>=118&&c.x<=302&&c.y>=210&&c.y<=344)
    }
  }
})
test('daily arena rolls over at 00:00 China time',()=>{
  const t=Date.parse('2026-12-31T16:00:00.000Z')
  assert.notEqual(daySeed(t-1),daySeed(t))
  assert.equal(daySeed(t),daySeed(t+86399999))
  assert.match(String(daySeed(t)),/^[1-9]\d{5}$/)
})
test('firing, reload and three-way special',()=>{
  const m=new Match({mode:'duo',seed:318461})
  assert.equal(m.fire(0,NaN,30),false)
  assert.equal(m.fire(-1,3,123),false)
  assert.equal(m.fire(0,112,180),true)
  assert.equal(m.fire(0,110,180),false)
  for(let i=0;i<RELOAD;i++)m.step()
  m.p[0].power=MAX
  m.fire(0,112,180)
  assert.equal(m.shots.filter(s=>s.burst).length,3)
  assert.equal(m.p[0].power,0)
  assert.equal(m.p[0].specials,1)
})
test('projectile intercepts, one-hit meeting and opponent interruption',()=>{
  const m=new Match({mode:'duo',seed:522735})
  m.fire(0,210,450);m.fire(1,210,450)
  for(let i=0;i<43;i++)m.step()
  assert.equal(m.duels,1)
  assert.equal(m.p[0].power,2)
  assert.equal(m.p[1].power,2)
  assert.equal(m.shots.length,0)
  m.tick=440
  m.shots=[{x:210,y:396,age:10,side:0,ax:0,vx:0,vy:0}]
  m.step()
  assert.equal(m.block,null)
  assert.ok(m.drain().some(e=>e.kind==='block'))
  m.step()
  assert.equal(m.block,null)
  m.fire(0,324,476)
  for(let i=0;i<36;i++)m.step()
  assert.equal(m.p[0].jams,1)
  assert.ok(m.readyIn(1)>0)
  assert.ok(m.p[1].shield>m.tick)
})
test('timeout is exact, can draw, final score is immutable to further inputs',()=>{
  const m=new Match({mode:'duo'})
  for(let i=0;i<LIMIT-1;i++)m.step()
  assert.equal(m.result,null)
  m.step()
  assert.deepEqual(m.result,{winner:-1,ticks:LIMIT,score:[0,0]})
  assert.equal(m.fire(1,120,210),false)
  m.step()
  assert.equal(m.tick,LIMIT)
  assert.match(award(m,0)[0],/和平/)
})
test('link codec round-trips every boundary and rejects malformed streams',()=>{
  const moves=[]
  for(let tick=0;tick<LIMIT;tick+=RELOAD)moves.push({tick,x:tick%4?14:406,y:tick%4?125:515})
  for(let side of [0,1]) {
    const raw=pack(987654,side,moves)
    assert.ok(raw.length<=202)
    assert.deepEqual(unpack(raw),{mode:'ghost',side:1-side,seed:987654,ghost:moves})
  }
  assert.deepEqual(unpack('142557'),{mode:'code',seed:142557})
  for (const raw of ['',null,undefined,{},'000055','100000A','123456A_____','123456B12345!','123456A999','<img src=x>',pack(123456,1,[moves[0],moves[0]]),'0'.repeat(100000)])assert.equal(unpack(raw),null)
})
test('300 different fights replay deterministically tick by tick with no platform state',()=>{
  const r=random(119809)
  for(let iteration=0;iteration<300;iteration++) {
    const side=iteration%2
    const m=new Match({side,seed:100000+Math.floor(900000*r()),hard:iteration%4<2})
    const marks=[]
    while(!m.result) {
      if(!m.readyIn(side)&&m.card&&r()>.2) {
        const c=targetAt(m.seed,m.n,m.tick-m.born+r()*28)
        m.fire(side,c.x+90*r()-45,c.y+90*r()-45)
      }
      m.step()
      marks.push(m.drain().map(e=>e.kind+e.side).join('|'))
    }
    const link=getShare(m,side)
    assert.ok(link.url.includes('?d='))
    const other=new Match(unpack(link.challenge))
    assert.equal(other.side,1-side)
    const stream=m.p[1-side].history.slice()
    while(!other.result) {
      const move=stream[0]
      if(move && move.tick===other.tick){other.fire(1-side,move.x,move.y);stream.shift()}
      other.step()
      const mark=other.drain().map(e=>e.kind+e.side).join('|')
      if(mark!==marks[other.tick-1]) {
        // Commands at the same tick may be ordered differently by the two devices.
        assert.deepEqual(mark.split('|').sort(),marks[other.tick-1].split('|').sort())
      }
    }
    assert.deepEqual(other.result,m.result)
    assert.ok(m.tick<=LIMIT&&Math.max(...m.result.score)<=GOAL)
  }
})
test('two fingers, cancel, pause and background return never leak a shot',()=>{
  const a=new Game({})
  a.choose(0,{mode:'duo',seed:841219})
  a.down(90,48,666);a.down(91,310,664)
  assert.ok(a.aims[0]&&a.aims[1])
  a.move(90,87,698);a.move(91,289,625)
  a.cancel(90);a.up(91,289,625)
  assert.deepEqual(a.m.p.map(p=>p.shots),[0,1])
  a.update()
  a.suspend()
  a.up(90,87,698)
  for(let i=0;i<100;i++)a.update()
  assert.equal(a.m.tick,1)
  a.handle('resume')
  a.update()
  assert.equal(a.m.tick,2)
  assert.equal(a.fingers.size,0)
  a.handle('home')
  a.handle('land')
  a.down(44,200,280)
  a.cancel(44)
  a.up(44,200,280)
  assert.equal(a.live,false)
})
test('input, storage, replay, awards, sound toggle and daily personal best',()=>{
  let saved,writeCount=0
  const a=new Game({write:d=>{saved=JSON.parse(JSON.stringify(d));writeCount++}})
  a.handle('sound')
  assert.equal(saved.sound,false)
  a.handle('daily');a.handle('sea')
  while(a.screen==='play'){
    const m=a.m
    if(!m.result&&m.card&&!m.readyIn(1))a.throwAt(1,targetAt(m.seed,m.n,m.tick-m.born+25))
    a.update()
  }
  assert.equal(saved.plays,1)
  assert.equal(saved.medals.length,1)
  const winner=a.m.result, count=writeCount
  a.handle('replay')
  while(!a.m.result)a.update()
  assert.deepEqual(a.m.result,winner)
  for(let i=0;i<100;i++)a.update()
  assert.equal(a.screen,'end')
  assert.equal(writeCount,count)
  assert.equal(a.m.result,winner)
  a.handle('again')
  assert.equal(a.m.seed,daySeed())
})
