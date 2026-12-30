const cv = document.getElementById("sky"), g = cv.getContext("2d");
let W,H,stars=[],sparks=[],party=0;
function size(){ W=cv.width=innerWidth; H=cv.height=innerHeight;
  stars=Array.from({length:Math.min(160,W*H/6000)},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.4+.3,p:Math.random()*7})); }
addEventListener("resize",size); size();
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
export function fireworks(ms=6000){ if(!still) party=Date.now()+ms; }
function boom(){
  const x=W*(.15+Math.random()*.7), y=H*(.1+Math.random()*.4), h=[340,35,285,10][Math.random()*4|0];
  for(let i=0;i<60;i++){ const a=Math.PI*2*i/60, s=1+Math.random()*3; sparks.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:1,h}); }
}
(function draw(t){
  g.clearRect(0,0,W,H);
  for(const s of stars){ g.globalAlpha=still?.7:.45+.45*Math.sin(t/700+s.p); g.fillStyle="#fff"; g.beginPath(); g.arc(s.x,s.y,s.r,0,7); g.fill(); }
  if(Date.now()<party && Math.random()<.045) boom();
  sparks=sparks.filter(p=>p.l>0);
  for(const p of sparks){ p.x+=p.vx; p.y+=p.vy; p.vy+=.03; p.l-=.012; g.globalAlpha=Math.max(p.l,0); g.fillStyle=`hsl(${p.h} 100% 75%)`; g.fillRect(p.x,p.y,3,3); }
  g.globalAlpha=1; requestAnimationFrame(draw);
})(0);
