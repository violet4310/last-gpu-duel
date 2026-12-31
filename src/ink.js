'use strict'
const INK='#0b1a37', CREAM='#fff8de', WHITE='#ffffff'
const COLORS = [
  {main:'#c5f039',lite:'#f3ff95',bottom:'#6f9c14',shade:'#4a711c',hi:'#efff67',accent:'#386329'},
  {main:'#39d8ff',lite:'#aafaff',bottom:'#087cda',shade:'#124ea0',hi:'#73efff',accent:'#084e99'},
  {main:'#ffcb32',lite:'#fff184',bottom:'#ee7b18',shade:'#b84112',hi:'#ffed5b',accent:'#983319'},
  {main:'#fff9e8',lite:'#ffffff',bottom:'#c8d9e2',shade:'#6e8caa',hi:'#fff',accent:INK},
  {main:'#ff6a46',lite:'#ffac69',bottom:'#d93525',shade:'#8f1827',hi:'#ff7d54',accent:INK},
  {main:'#224668',lite:'#315a7f',bottom:'#0f2743',shade:INK,hi:'#aeeaff',accent:WHITE}
]
const TAU=Math.PI*2
function path(g,x,y,w,h,r=0) {
  r=Math.min(h*.5,w*.5,Math.max(0,r))
  g.beginPath()
  g.moveTo(x+r,y)
  g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r)
  g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h)
  g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r)
  g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y)
  g.closePath()
}
class Ink {
  constructor(g,art,font) {
    this.g=g
    this.art=art
    this.font=font || '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
    this.lineWidth=2.5
    this.extra=0
    this.cache=new Map()
  }
  save(x=0,y=0,a=0,s=1,sy=s) {
    const g=this.g
    g.save();g.translate(x,y)
    if(a)g.rotate(a)
    if(s!==1||sy!==1)g.scale(s,sy)
  }
  end() {this.g.restore()}
  alpha(a){this.g.globalAlpha*=Math.max(0,Math.min(1,a))}
  finish(fill,stroke,w) {
    const g=this.g
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.lineWidth=w||this.lineWidth;g.strokeStyle=stroke;g.stroke()}
  }
  rect(x,y,w,h,fill,stroke,r=0,line=2.5) {path(this.g,x,y,w,h,r);this.finish(fill,stroke,line)}
  oval(x,y,rx,ry,c,st,w=2.5) {
    const g=this.g
    if(rx<=0||ry<=0)return
    this.save(x,y,0,rx,ry)
    g.beginPath();g.arc(0,0,1,0,TAU)
    this.end();this.finish(c,st,w)
  }
  circle(x,y,r,c,st,w) {if(r<=0)return;const g=this.g;g.beginPath();g.arc(x,y,r,0,TAU);this.finish(c,st,w)}
  poly(vertices,c,st,w) {
    const g=this.g;g.beginPath();g.moveTo(vertices[0],vertices[1])
    for(let i=2;i<vertices.length;i+=2)g.lineTo(vertices[i],vertices[i+1])
    g.closePath();this.finish(c,st,w)
  }
  line(vertices,st,w) {
    const g=this.g;g.beginPath();g.moveTo(vertices[0],vertices[1])
    for(let i=2;i<vertices.length;i+=2)g.lineTo(vertices[i],vertices[i+1])
    this.finish(null,st,w)
  }
  gradient(y,y2,...colors) {
    const gr=this.g.createLinearGradient(0,y,0,y2)
    colors.forEach((c,i)=>gr.addColorStop(i/(colors.length-1),c))
    return gr
  }
  star(x,y,r,c='#ffdc37',edge=INK,points=4,ratio=.33,a=0,w=1.8) {
    const xy=[]
    for(let i=0;i<points*2;i++) {
      const theta=Math.PI*i/points+a,dist=i%2?r*ratio:r
      xy.push(x+dist*Math.sin(theta),y-dist*Math.cos(theta))
    }
    this.poly(xy,c,edge,w)
  }
  text(str,x,y,size=16,c=INK,max=400,align='center',edge=null,thick=3,weight=900) {
    const g=this.g
    str=String(str)
    g.textBaseline='middle';g.textAlign=align
    g.font=weight+' '+size+'px '+this.font
    let key=size+'|'+weight+'|'+str
    let width=this.cache.get(key)
    if(!width) {
      width=g.measureText(str).width
      if(this.cache.size>800)this.cache.clear()
      this.cache.set(key,width)
    }
    const s=Math.min(1,max/Math.max(1,width))
    if(s<1){this.save(x,y,0,s,1);x=0;y=0}
    if(edge){g.lineWidth=thick;g.strokeStyle=edge;g.strokeText(str,x,y)}
    g.fillStyle=c;g.fillText(str,x,y)
    if(s<1)this.end()
  }
  headline(str,x,y,size,color=WHITE,max=380,edge=INK) {
    const stroke=Math.max(3,size*.19)
    this.text(str,x+1,y+Math.max(2,size*.095),size,edge,max,'center',edge,stroke+1)
    this.text(str,x,y,size,color,max,'center',edge,stroke)
  }
  image(name,x,y,w,h) {
    const i=this.art[name]
    if(i)this.g.drawImage(i,x,y,w,h)
  }
  crew(side,skin,x,bottom,width) {
    const i=this.art[skin?'guests':'heroes']
    if(!i)return
    const rect=(skin?[[277,5,662,619],[239,632,786,618]]:[[277,0,655,627],[188,636,878,618]])[side]
    const k=i.width/1254
    const h=width*rect[3]/rect[2]
    this.g.drawImage(i,rect[0]*k,rect[1]*k,rect[2]*k,rect[3]*k,x-width*.5,bottom-h,width,h)
  }
  face(s,won,x,y,size,angle=0) {
    const i=this.art.reactions
    if(!i)return
    this.save(x,y,angle)
    const rw=i.width/2,rh=i.height/2
    this.g.drawImage(i,s*rw,won?0:rh,rw,rh,-size/2,-size/2,size,size)
    this.end()
  }
  gpu(x,y,size,t=0,gleam=true) {
    this.save(x,y,-.13,size/80)
    if(gleam) {
      const g=this.g, glow=g.createRadialGradient(0,0,5,0,0,66)
      glow.addColorStop(0,'rgba(255,248,127,.98)')
      glow.addColorStop(.6,'rgba(255,233,88,.67)')
      glow.addColorStop(1,'rgba(255,244,116,0)')
      this.circle(0,0,66,glow)
      this.save(0,0,0,1,.78)
      this.star(0,0,57+Math.sin(t*.13)*3,'#fff48f',null,13,.55,t*.013)
      this.end()
    }
    this.rect(-25,12,50,12,'#ffbf23',INK,1,2.6)
    for(let i=-22;i<=21;i+=4)this.line([i,17,i,22],'#9f4c12',1.4)
    this.rect(-39,-16,80,37,'#bb5213',INK,6,3)
    this.rect(-39,-20,79,36,this.gradient(-20,16,'#fff58b','#ffb91d','#ff8511'),INK,5,2.8)
    this.line([-33,-16,33,-16],'#fffbbc',2.2)
    this.rect(-44,-22,7,44,'#ffdc36',INK,2,2.4)
    this.rect(-43,-13,5,10,INK,null,1)
    for(const i of [-17,18]){
      this.save(i,-2)
      this.circle(0,0,14,INK,'#7a390b',1.8)
      this.circle(0,0,12,'#364362')
      for(let j=0;j<7;j++){
        this.save(0,0,t*.085+j*TAU/7)
        this.poly([0,0,-5,-8,-2,-12,2,-11,4,-7],'#121f38')
        this.line([-4,-8,-1,-11],'#6a7c94',1.3)
        this.end()
      }
      this.circle(0,0,5,'#ffcb29','#793300',1.5)
      this.circle(-1,-1,2,'#fff7a6')
      this.end()
    }
    if(gleam){this.star(32,-20,8+3*Math.sin(t*.13),WHITE,'#ffb400',4,.25,0,1.2);this.star(-40,16,6,WHITE,null)}
    this.end()
  }
  icon(id,x,y,size=20,c=INK) {
    this.save(x,y,0,size/24)
    const g=this.g
    switch(id){
      case 'sound': case 'mute':
        this.poly([-11,-4,-7,-4,-1,-9,-1,9,-7,4,-11,4],c,c,1.6)
        if(id==='mute'){this.line([4,-4,11,4],c,2.6);this.line([4,4,11,-4],c,2.6)}
        else for(const r of [6,10]){g.beginPath();g.arc(0,0,r,-.8,.8);this.finish(null,c,2.5)}
        break
      case 'pause':this.rect(-8,-9,6,18,c,null,1.5);this.rect(2,-9,6,18,c,null,1.5);break
      case 'play':this.poly([-6,-9,10,0,-6,9],c,c,2);break
      case 'home':this.poly([-11,-1,0,-10,11,-1,8,-1,8,9,2,9,2,2,-2,2,-2,9,-8,9,-8,-1],c,c,1.8);break
      case 'back':this.line([4,-8,-5,0,4,8],c,3.6);break
      case 'next':this.line([-4,-8,5,0,-4,8],c,3.6);break
      case 'smile':
        this.circle(0,0,10,null,c,2.4)
        for(const xx of [-4,4])this.circle(xx,-3,1.6,c)
        g.beginPath();g.arc(0,0,5,Math.PI*.15,Math.PI*.85)
        this.finish(null,c,2.1)
        break
      case 'duo':
        for(let i of [-6,6]){this.circle(i,-5,4,c);this.rect(i-5,1,10,8,c,null,4)}
        break
      case 'gift':
        this.rect(-9,-2,18,12,null,c,2,2.6)
        this.rect(-11,-5,22,5,c,null,1)
        this.line([0,-5,0,9],c,2.5)
        for(let v of [-4,4])this.circle(v,-8,3.8,null,c,2.4)
        break
      case 'calendar':
        this.rect(-10,-8,20,18,null,c,3,2.6);this.line([-9,-3,9,-3],c,2.7)
        for (let xx of [-5,5])this.line([xx,-11,xx,-6],c,2.8)
        this.line([-4,3,-1,6,5,1],c,2.5);break
      case 'share':this.line([-8,0,7,-8,7,-4,7,-8,-8,0,7,8],c,2.8);for(let p of [[-8,0],[7,8],[7,-8]])this.circle(...p,3.6,c);break
      case 'save':this.line([0,-10,0,3],c,3);this.line([-5,-1,0,4,5,-1],c,3);this.line([-9,4,-9,10,9,10,9,4],c,2.7);break
      case 'help':this.circle(0,0,10,null,c,2.5);this.text('?',0,-.5,17,c);break
      case 'cup':
        this.rect(-10,-8,20,9,null,c,4,2.5);this.rect(-7,-9,14,14,c,null,6.5)
        this.line([0,3,0,9],c,3.5);this.line([-6,10,6,10],c,3);break
      case 'code':for(const d of [-5,5]){this.line([d+1,-9,d-1,9],c,3);this.line([-10,d,10,d],c,2.8)}break
      case 'close':this.line([-7,-7,7,7],c,3.2);this.line([7,-7,-7,7],c,3.2);break
    }
    this.end()
  }
}
module.exports={INK,CREAM,WHITE,COLORS,TAU,Ink,path}
