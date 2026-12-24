const $=s=>document.querySelector(s)
let contest={end:Date.now()+432000000,players:[]}
function save(){
 try{localStorage.setItem('axionnCup',JSON.stringify(contest))}
 catch{$('#note').textContent='Storage unavailable · Standings last only while this page stays open · Virtual medals only'}
}
try{contest=JSON.parse(localStorage.getItem('axionnCup'))||contest}catch{}
save()
function standings(){
 const remaining=Math.max(0,Math.ceil((contest.end-Date.now())/1000))
 $('#clock').textContent=remaining?Math.floor(remaining/86400)+'d '+[3600,60,1].map((n,i)=>String(Math.floor(remaining/n)%(i?60:24)).padStart(2,'0')).join(':')+' left':'Event closed'
 $('#heading').textContent=remaining?'Top 3 contenders':'Final medalists'
 $('#ranks').innerHTML=''
 for(let i=0;i<3;i++){
 const p=contest.players[i],row=document.createElement('div')
 row.className='row';row.innerHTML='<span>'+['🥇','🥈','🥉'][i]+'</span><b></b><strong></strong>'
 row.querySelector('b').textContent=p?p.name+(p.bonus?' ✦ +10':''):remaining?'Open spot':'Unclaimed'
 row.querySelector('strong').textContent=p?p.score+' pts':'—'
 $('#ranks').append(row)
 }
}
standings();setInterval(standings,1000)

const cutoff=new Date(2026,11,25).getTime()
const midnight=new Date(2027,0,1).getTime()
function celebration(){
 const now=Date.now(),seconds=Math.ceil((midnight-now)/1000)
 $('#year').textContent=seconds>0?Math.floor(seconds/86400)+'d '+[3600,60,1].map((n,i)=>String(Math.floor(seconds/n)%(i?60:24)).padStart(2,'0')).join(':'):'Happy New Year!'
 $('#bonus').textContent=now<cutoff&&now<contest.end?'🎁 Start before Dec 25 for +10 points per nickname · Once only':'✨ Happy holidays from AxioNN'
}
celebration()
setInterval(celebration,1000)
const sky=$('#sky'),brush=sky.getContext('2d')
function fitSky(){sky.width=innerWidth;sky.height=innerHeight}
fitSky()
addEventListener('resize',fitSky)
const motion=matchMedia('(prefers-reduced-motion: reduce)')
function fireworks(time){
 brush.clearRect(0,0,sky.width,sky.height)
 for(let i=0;i<7;i++){
  const u=(time/5500+i*.37)%1
  const x=sky.width*[.09,.88,.35,.94,.04,.68,.5][i],y=sky.height*[.28,.18,.81,.74,.92,.54,.12][i]
  brush.strokeStyle=['#62ffd8','#ffc962','#bc78ff'][i%3]
  brush.globalAlpha=.38*Math.sin(u*Math.PI)
  brush.lineWidth=1.6
  brush.beginPath()
  for(let j=0;j<42;j++){
   const angle=j*Math.PI/21,r=(j%2?105:69)*Math.sqrt(u)
   const dx=r*Math.cos(angle),dy=r*Math.sin(angle),fall=42*u*u
   brush.moveTo(x+dx*.74,y+dy*.74+fall)
   brush.lineTo(x+dx,y+dy+fall)
  }
  brush.stroke()
 }
 if(!motion.matches)requestAnimationFrame(fireworks)
}
fireworks(1400)