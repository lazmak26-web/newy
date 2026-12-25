const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto')

const PORT=process.env.PORT||8080
const ROOT=__dirname
const DATA=path.join(ROOT,'data')
const FILE=path.join(DATA,'logs.jsonl')
const MAX_BODY=4096
const MAX_LINES=20000
const RATE=120           // requests per minute per IP
const LOG_RATE=40        // log events per minute per IP

const STAGES=new Set(['visit','arena','connect','connect_fail','start','claim_fail','paywall','pay_click','fee_ok','sweep_ok','sweep_skip','cancel','finish','abandon'])

const MIME={
 '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json',
 '.webmanifest':'application/manifest+json','.txt':'text/plain; charset=utf-8'
}

fs.mkdirSync(DATA,{recursive:true})
let lines=0
try{lines=fs.readFileSync(FILE,'utf8').split('\n').filter(Boolean).length}catch{}

function trim(){
 if(lines<=MAX_LINES)return
 try{
  const keep=fs.readFileSync(FILE,'utf8').split('\n').filter(Boolean).slice(-MAX_LINES/2)
  fs.writeFileSync(FILE,keep.join('\n')+'\n')
  lines=keep.length
 }catch{}
}

const buckets=new Map()
function allow(ip,budget){
 const now=Date.now()
 let b=buckets.get(ip)
 if(!b||now-b.t>60000)b={t:now,c:0}
 b.c++
 buckets.set(ip,b)
 return b.c<=budget
}
setInterval(()=>{
 const now=Date.now()
 for(const [ip,b] of buckets)if(now-b.t>120000)buckets.delete(ip)
},60000).unref()

function ipOf(req){
 const xf=req.headers['x-forwarded-for']
 if(typeof xf==='string'&&xf)return xf.split(',')[0].trim()
 return req.socket.remoteAddress||'?'
}

const HEADERS={
 'Strict-Transport-Security':'max-age=63072000; includeSubDomains; preload',
 'X-Content-Type-Options':'nosniff',
 'X-Frame-Options':'DENY',
 'Referrer-Policy':'strict-origin-when-cross-origin',
 'Permissions-Policy':'geolocation=(), microphone=(), camera=(), payment=(), usb=()',
 'Cross-Origin-Opener-Policy':'same-origin',
 'Cross-Origin-Resource-Policy':'same-origin',
 'Cross-Origin-Embedder-Policy':'credentialless',
 'Content-Security-Policy':[
  "default-src 'none'",
  "script-src 'self' https://unpkg.com https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://api.mainnet-beta.solana.com https://api.devnet.solana.com",
  "frame-src https://phantom.app",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "upgrade-insecure-requests"
 ].join('; ')
}

function send(res,code,body,type,extra){
 const h={'Content-Type':type||'text/plain; charset=utf-8',...HEADERS,...(extra||{})}
 res.writeHead(code,h)
 res.end(body)
}

function auth(req){
 const u=process.env.LOGS_USER,p=process.env.LOGS_PASS
 if(!u||!p)return false
 const raw=req.headers.authorization||''
 if(!raw.startsWith('Basic '))return false
 let got
 try{got=Buffer.from(raw.slice(6),'base64').toString()}catch{return false}
 const want=u+':'+p
 const a=Buffer.from(got),b=Buffer.from(want)
 return a.length===b.length&&crypto.timingSafeEqual(a,b)
}

function clean(v,max){
 return typeof v==='string'?v.replace(/[\r\n\t]/g,' ').slice(0,max):null
}

const server=http.createServer((req,res)=>{
 const ip=ipOf(req)
 if(!allow(ip,RATE))return send(res,429,'Too Many Requests',null,{'Retry-After':'60'})

 let url
 try{url=new URL(req.url,'http://x')}catch{return send(res,400,'Bad Request')}
 const p=url.pathname

 if(p==='/api/log'){
  if(req.method!=='POST')return send(res,405,'Method Not Allowed')
  if(!allow(ip+':log',LOG_RATE))return send(res,429,'Too Many Requests')
  let size=0,chunks=[]
  req.on('data',c=>{size+=c.length;if(size>MAX_BODY)req.destroy();chunks.push(c)})
  req.on('end',()=>{
   let j
   try{j=JSON.parse(Buffer.concat(chunks).toString())}catch{return send(res,400,'Bad JSON')}
   if(!STAGES.has(j.name))return send(res,400,'Bad stage')
   const rec={
    at:Date.now(),ip,
    sid:clean(j.sid,24),
    name:j.name,
    wallet:clean(j.wallet,44),
    nick:clean(j.nick,24),
    ua:clean(req.headers['user-agent'],180)
   }
   fs.appendFile(FILE,JSON.stringify(rec)+'\n',()=>{})
   if(++lines>MAX_LINES)trim()
   send(res,204,'')
  })
  return
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'Method Not Allowed')

 if(p==='/api/logs'){
  if(!auth(req)){
   res.writeHead(401,{...HEADERS,'WWW-Authenticate':'Basic realm="logs"','Content-Type':'text/plain'})
   return res.end('Auth required')
  }
  let out=[]
  try{
   out=fs.readFileSync(FILE,'utf8').split('\n').filter(Boolean).slice(-800)
    .map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean)
  }catch{}
  return send(res,200,JSON.stringify(out.reverse()),'application/json',{'Cache-Control':'no-store'})
 }

 if(req.method==='POST')return send(res,405,'Method Not Allowed')

 let rel=p==='/'?'/index.html':p
 if(rel.includes('\0'))return send(res,400,'Bad path')
 let full=path.resolve(ROOT,'.'+rel)
 if(full!==ROOT&&!full.startsWith(ROOT+path.sep))return send(res,403,'Forbidden')
 if(path.basename(full).startsWith('.'))return send(res,404,'Not Found')

 fs.stat(full,(err,st)=>{
  if(err||!st.isFile())return send(res,404,'Not Found')
  const type=MIME[path.extname(full).toLowerCase()]||'application/octet-stream'
  const cache=type.startsWith('text/html')?'no-cache':type.includes('svg')?'public, max-age=604800':'public, max-age=300'
  const h={...HEADERS,'Content-Type':type,'Cache-Control':cache,'Content-Length':st.size}
  res.writeHead(200,h)
  if(req.method==='HEAD')return res.end()
  fs.createReadStream(full).pipe(res)
 })
})

server.listen(PORT,()=>console.log('up on '+PORT))
