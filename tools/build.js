'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const esbuild=require('esbuild')
const {zipSync}=require('fflate')
const {createCanvas}=require('@napi-rs/canvas')
const {assets,save,font}=require('./art')
const {View}=require('../src/view')
const {MEDIA,SFX}=require('../src/media')
const {writeSounds}=require('./sfx')
const {makeStickers}=require('./stickers')
const {INK,CREAM,WHITE}=require('../src/ink')
const root=path.resolve(__dirname,'..')
process.chdir(root)
const mkdir=dir=>fs.mkdirSync(dir,{recursive:true})
const write=(dest,text)=>{mkdir(path.dirname(dest));fs.writeFileSync(dest,text)}
const json=(dest,obj)=>write(dest,JSON.stringify(obj,null,2)+'\n')
const media=[...Object.values(MEDIA),'battle.mp3',...SFX.map(id=>id+'.wav')]
const commitTime=new Date('2026-12-31T12:00:00Z')
function zip(dir,out,files) {
  const entries={}
  for (const rel of files)entries[rel]=fs.readFileSync(path.join(dir,rel))
  write(out,zipSync(entries,{level:6,mtime:commitTime}))
}
const target=(entry,out,define={})=>esbuild.buildSync({
  entryPoints:[entry],outfile:out,platform:'browser',bundle:true,minify:true,target:'es2018',
  charset:'utf8',format:'iife',legalComments:'none',define
})
function artForWeb(art) {
  for(const size of [192,256,512]){
  const icon=createCanvas(size,size),ig=icon.getContext('2d')
  ig.scale(size/256,size/256)
  const iv=new View(ig,art,font)
  ig.lineJoin='round';ig.lineCap='round'
  iv.rect(0,0,256,256,'#118cda',null,55)
  iv.face(0,true,124,129,237,-.055)
  iv.gpu(178,198,128,0,false)
  save('docs/media/icon'+(size===256?'':'-'+size)+'.png',icon)
  }
  const banner=createCanvas(1200,630),bg=banner.getContext('2d'),v=new View(bg,art,font)
  bg.lineJoin='round';bg.lineCap='round'
  v.image('sea',0,-312,1200,1315)
  v.rect(0,0,1200,630,v.gradient(0,630,'rgba(0,100,188,.1)','rgba(48,210,232,.08)','rgba(0,52,97,.28)'))
  v.save(600,320)
  for(let i=0;i<25;i++) {
    v.save(0,0,Math.PI*2*i/25)
    v.poly([0,0,0,-900,55,-900],'rgba(255,255,230,.27)')
    v.end()
  }
  v.end()
  v.crew(0,0,245,594,415)
  v.crew(1,0,920,606,473)
  v.gpu(590,328,223,0)
  v.save(600,88,-.035)
  v.headline('陆军大战海军',0,0,108,'#ffec4b',890)
  v.end()
  v.save(590,199,-.055)
  v.rect(-228,-35,456,70,INK,WHITE,16,4)
  v.text('最后一张显卡',0,0,48,CREAM,405)
  v.end()
  v.headline('先救线上，还是先炼大模型？',600,558,44,WHITE,850)
  save('docs/card.jpg',banner)
}
async function build() {
  writeSounds('assets')
  mkdir('docs/media')
  mkdir('dist')
  const art=await assets()
  artForWeb(art)
  makeStickers(art)
  for(const name of media)fs.copyFileSync('assets/'+name,'docs/media/'+name)
  const html=fs.readFileSync('src/index.html','utf8')
  write('docs/index.html',html)
  write('docs/.nojekyll','')
  target('src/web.js','docs/game.js')
  const notices=['qrcode/license','dijkstrajs/LICENSE.md'].map(file=>
    file.split('/')[0]+'\n'+fs.readFileSync(path.join('node_modules',file),'utf8').trim()).join('\n\n')
  write('docs/game.js','/*!\n'+notices.replace(/\*\//g,'* /')+'\n*/\n'+fs.readFileSync('docs/game.js','utf8'))
  const embedded={}
  for(const name of [...media,'icon.png']) {
    const ext=name.split('.').pop()
    const type={jpg:'image/jpeg',png:'image/png',mp3:'audio/mpeg',wav:'audio/wav'}[ext]
    embedded[name]='data:'+type+';base64,'+fs.readFileSync('docs/media/'+name).toString('base64')
  }
  const js=fs.readFileSync('docs/game.js','utf8').replace(/<\/script/gi,'<\\/script')
  const standalone=html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^\n]*\n/g,'')
    .replace(/media\/(sea.jpg|icon.png|reactions.png)/g,(_,name)=>embedded[name])
    .replace('<script src="game.js"></script>',()=>'<script>window.__duelMedia='+JSON.stringify(embedded)+';\n'+js+'</script>')
  write('dist/last-gpu.html',standalone)
  const mediaFiles=media.map(s=>'media/'+s)
  fs.copyFileSync('src/manifest.webmanifest','docs/manifest.webmanifest')
  const precache=['game.js','index.html','manifest.webmanifest','media/icon.png','media/icon-192.png','media/icon-512.png',...mediaFiles]
  const revision=createHash('sha256')
  for(const file of precache)revision.update(file).update(fs.readFileSync('docs/'+file))
  const worker=fs.readFileSync('src/offline.js','utf8')
    .replace('__STATIC_FILES__',JSON.stringify(precache))
    .replace('__BUILD_ID__',JSON.stringify(revision.digest('hex').slice(0,16)))
  write('docs/worker.js',worker)
  zip('docs','dist/last-gpu-web.zip',['worker.js','card.jpg','.nojekyll',...precache])
  for (const name of ['wechat','douyin']) {
    const dy=name==='douyin'
    const dir='dist/'+name
    mkdir(dir+'/media')
    for(const file of mediaFiles)fs.copyFileSync('docs/'+file,dir+'/'+file)
    target('src/mini.js',dir+'/game.js',{IS_DY:JSON.stringify(dy)})
    json(dir+'/game.json',{deviceOrientation:'portrait',showStatusBar:false})
    const project={
      compileType:'game',appid:dy?'testappid':'touristappid',
      projectname:'最后一张显卡-'+(dy?'抖音':'微信'),
      setting:{urlCheck:true,es6:true,postcss:false,minified:false}
    }
    if(!dy)project.libVersion='latest'
    json(dir+'/project.config.json',project)
    const files=['game.js','game.json','project.config.json',...mediaFiles]
    zip(dir,'dist/last-gpu-'+name+'.zip',files)
    const total=files.reduce((n,f)=>n+fs.statSync(dir+'/'+f).size,0)
    console.log(name+' '+files.length+' files · '+(total/1048576).toFixed(2)+' MiB')
  }
  console.log('Web, offline HTML, WeChat and Douyin bundles ready.')
}
build().catch(err=>{console.error(err);process.exitCode=1})
