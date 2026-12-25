(function(){
const c=$('.arena canvas'),ctx=c.getContext('2d'),panel=$('#start'),paywall=$('#paywall')
let w,h,items=[],trail=[],bits=[],down=false,active=false,last=performance.now(),next=0,points=0,best=0
let budget=10,elapsed=0,paused=false
const FREE=10,EXTRA=25
try{best=+localStorage.axionnBest||0}catch{}

const gifts=['🎁','🧸','🎮','🎧','💎','🛍️','🎀','⌚','🪀','📸']
let bag=[],level=1
function gift(){
 if(!bag.length)bag=gifts.slice()
 return bag.splice(Math.floor(Math.random()*bag.length),1)[0]
}

let entrant
function enter(){
 const name=$('#nick').value.trim()||'Player',key=name.toLowerCase()
 const now=Date.now()
 entrant={name,key,bonus:0}
 if(now>=contest.end)return
 const old=contest.players.find(p=>p.key===key)
 entrant.bonus=old?.bonus||0
 if(now<cutoff&&!entrant.bonus){
  entrant.bonus=10
  if(old){old.bonus=10;old.score+=10}
  else contest.players.push({...entrant,score:10})
  updateRanks()
 }
}
function updateRanks(){
 contest.players.sort((a,b)=>b.score-a.score)
 save()
 standings()
}
function record(){
 if(Date.now()>=contest.end)return 'Practice round · Event closed'
 const {name,key,bonus}=entrant,total=points+bonus
 if(!total)return 'Score a point to enter the standings.'
 const old=contest.players.find(p=>p.key===key)
 if(!old||total>old.score){
  contest.players=contest.players.filter(p=>p.key!==key)
  contest.players.push({...entrant,score:total})
  updateRanks()
 }
 return name+(bonus?' · '+points+' + 10 bonus':'')+' · Current rank #'+(1+contest.players.findIndex(p=>p.key===key))
}
function resize(){w=c.clientWidth;h=c.clientHeight;let d=Math.min(devicePixelRatio,2);c.width=w*d;c.height=h*d;ctx.scale(d,d)}

onresize=resize
resize()
$('#best').textContent='Best '+best

function startRound(){
 if(!Wallet.canPlay){
  $('#hint').textContent='Connect Phantom first — the fee needs a wallet. Or flip TEST.'
  Log.stage('start')
  return
 }
 
 if(Wallet.connected&&Wallet.used){
  $('#hint').textContent='This wallet already used its free run.'
  return
 }
 const name=$('#nick').value.trim()||'Player'
 if(Wallet.connected&&!Wallet.claim(name)){
  $('#hint').textContent='That nickname is already taken by another wallet.'
  Log.stage('claim_fail')
  $('#hint').textContent='That nickname is already taken by another wallet.'
  return
 }
 enter()
 points=0;budget=FREE;elapsed=0;paused=false;active=true;level=1
 items=[];bits=[];trail=[]
 panel.hidden=true;paywall.hidden=true
 last=next=performance.now()
 Wallet.running=true
}
$('#start').onclick=startRound

function resume(){
 budget+=EXTRA
 paused=false
 paywall.hidden=true
 $('#pay-status').textContent=''
 last=next=performance.now()
}

$('#pay').onclick=async()=>{
 const btn=$('#pay')
 btn.disabled=true
 $('#pay-status').textContent='Approve in Phantom…'
 const ok=await Wallet.pay()
 if(ok)resume()
 else{
  $('#pay-status').textContent='Payment cancelled.'
  btn.disabled=false
 }
}
$('#sim').onclick=()=>{
 toast('✓ Simulated · no sweep on '+$('#net').textContent)
 $('#pay-status').textContent='Simulated on '+$('#net').textContent+'.'
 resume()
}
$('#finish').onclick=()=>{Log.stage('finish');paywall.hidden=true;endRound()}

function openPaywall(){
 paused=true
 $('#pay').disabled=false
 $('#pay').hidden=!Wallet.connected
 $('#sim').hidden=!Wallet.test
 $('#pay-hint').textContent='Add '+EXTRA+' more seconds for 0.005 SOL.'
 $('#pay-status').textContent=''
 paywall.hidden=false
 Log.stage('paywall')
}

function endRound(){
 active=false;paused=false;down=false
 const total=points+entrant.bonus
 best=Math.max(total,best)
 try{localStorage.axionnBest=best}catch{}
 $('#best').textContent='Best '+best
 $('#title').textContent=total+' points'
 $('#hint').textContent=Wallet.test?'Test round · not recorded · '+total+' points':record()
 refreshStart()
 Wallet.running=false
 panel.hidden=false
}

function swipe(e){
 if(!active||!down||paused)return
 let b=c.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,a=trail.at(-1)||{x,y},dx=x-a.x,dy=y-a.y
 trail.push({x,y,t:performance.now()})
 for(let o of items){
  let f=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.y-a.y)*dy)/(dx*dx+dy*dy||1)))
  if(o.hit||Math.hypot(o.x-a.x-f*dx,o.y-a.y-f*dy)>o.size*.53)continue
  o.hit=true;points=Math.max(0,points+(o.bomb?-3:1))
  for(let j=0;j<17;j++)bits.push({x:o.x,y:o.y,vx:j?Math.random()*400-200:0,vy:j?Math.random()*400-300:-150,life:.55,label:j?'':o.bomb?'−3':'+1',color:o.bomb?'#ff6379':j%2?'#ffcf41':'#58ffcc'})
 }
}
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);down=true;trail=[];swipe(e)}
c.onpointermove=swipe
c.onpointerup=c.onpointercancel=()=>down=false

function frame(t){
 requestAnimationFrame(frame)
 if($('#play').hidden)return
 ctx.clearRect(0,0,w,h)
 ctx.fillStyle='#ffffff55'
 for(let i=1;i<100;i++)ctx.fillRect(i*157%w,(i*79+t*.012)%h,2,2)
 if(!active)return

 let dt=Math.min(.05,(t-last)/1000);last=t
 if(paused)dt=0
 elapsed+=dt;budget-=dt
 if(budget<=0&&!paused){budget=0;openPaywall()}

 if(!paused&&t>=next){
  level=1+Math.min(2,Math.floor(elapsed/12))
  next=t+1000-level*105
  let danger=Math.random()<.5?0:1
  for(let i=0;i<2;i++){
   let x=w*(.16+.46*i+Math.random()*.22)
   let speed=1+level*.105
   items.push({icon:gift(),speed,x,y:h+40,vx:(w*.5-x)*.53+(Math.random()-.5)*w*.24,vy:-Math.sqrt(4*h*(h*(.53+Math.random()*.35)+40)),size:Math.min(80,w*.16)*(1-level*.055),bomb:i===danger&&elapsed>1&&Math.random()<.42+level*.085})
  }
 }

 ctx.textAlign='center';ctx.textBaseline='middle'
 for(let o of items){
  let step=dt*o.speed;o.x+=o.vx*step;o.vy+=2*h*step;o.y+=o.vy*step
  if(!o.hit){ctx.font=o.size+'px "Segoe UI Emoji",sans-serif';ctx.fillText(o.bomb?'💣':o.icon,o.x,o.y)}}
 items=items.filter(o=>!o.hit&&o.y<h+80)
 for(let p of bits){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=300*dt;ctx.fillStyle=p.color;ctx.font='bold 32px Arial';if(p.label)ctx.fillText(p.label,p.x,p.y);else ctx.fillRect(p.x,p.y,6,6)}
 bits=bits.filter(p=>p.life>0)
 trail=trail.filter(p=>t-p.t<130)
 ctx.beginPath();trail.forEach(p=>ctx.lineTo(p.x,p.y));ctx.strokeStyle='#75ffda';ctx.lineWidth=5;ctx.lineCap='round';ctx.stroke()

 $('#pace').textContent='Level '+level
 $('#timer').textContent=Math.ceil(budget)+'s'
 $('#score').textContent=(points+entrant.bonus)+' points'
}
requestAnimationFrame(frame)
})();
