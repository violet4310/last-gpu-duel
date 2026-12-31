'use strict'
const http=require('node:http')
const fs=require('node:fs')
const path=require('node:path')
const port=Number(process.env.PORT||49618)
const dir=path.join(__dirname,'../docs')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg','.wav':'audio/wav','.webmanifest':'application/manifest+json'}
const server=http.createServer((req,res)=>{
  let url=req.url.split('?')[0]
  if(url==='/')url='/index.html'
  if(!/^\/(?:index\.html|game\.js|worker\.js|manifest\.webmanifest|card\.jpg|media\/[A-Za-z0-9_-]+\.(?:jpg|png|mp3|wav))$/.test(url)){
    res.writeHead(404);res.end();return
  }
  const file=path.join(dir,url)
  fs.readFile(file,(e,bytes)=>{
    if(e){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(bytes)
  })
})
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
