/* Funnel logging. Server is authoritative for IP; localStorage is the offline fallback. */
const LOG_SID='axionnSid'
const LOG_KEY='axionnLogs'
const ORDER=['visit','arena','connect','connect_fail','start','claim_fail','paywall','pay_click','fee_ok','sweep_skip','sweep_ok','cancel','finish','abandon']
const MAX_EVENTS=80
let dead=false

function sid(){
 let s
 try{s=sessionStorage.getItem(LOG_SID)}catch{}
 if(!s){
  s=Date.now().toString(36)+Math.random().toString(36).slice(2,7)
  try{sessionStorage.setItem(LOG_SID,s)}catch{}
 }
 return s
}

function local(){
 try{return JSON.parse(localStorage.getItem(LOG_KEY))||[]}catch{return []}
}
function localSave(l){
 try{localStorage.setItem(LOG_KEY,JSON.stringify(l.slice(-40)))}catch{}
}

const Log={
 stage(name,data){
  const id=sid()
  const wallet=typeof Wallet!=='undefined'&&Wallet.key?Wallet.addr():null
  const nick=document.querySelector('#nick')?.value.trim()||null

  const list=local()
  let s=list.find(x=>x.sid===id)
  if(!s){s={sid:id,at:Date.now(),events:[]};list.push(s)}
  s.events.push({t:Date.now(),name})
  if(s.events.length>MAX_EVENTS)s.events.shift()
  const fi=ORDER.indexOf(name)
  if(fi>ORDER.indexOf(s.furthest||''))s.furthest=name
  s.wallet=wallet||s.wallet
  s.nick=nick||s.nick
  localSave(list)

  if(dead)return
  try{
   fetch('/api/log',{
    method:'POST',
    headers:{'content-type':'application/json'},
    body:JSON.stringify({sid:id,name,wallet,nick}),
    keepalive:true
   }).catch(()=>{dead=true})
  }catch{dead=true}
 }
}

const here=document.querySelector('#play')?'arena':document.querySelector('#home')?'visit':null
if(here)Log.stage(here)
addEventListener('pagehide',()=>Log.stage('abandon'))
