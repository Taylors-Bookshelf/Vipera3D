// node tests/boss.mjs <fights> <arena> : a scripted player survives to the showdown, then fights the
// boss the way a person would: sidestep the charge, then go for the exposed tail. 0.2 s reactions.
import { steer } from '../vipera/js/ai.js';
import { Match, tangent, spin, along, arc, dot, clear } from '../vipera/js/sim.js';
const N=+process.argv[2]||10, arena=+process.argv[3]||1, dt=1/45, W={}, me=[], bo=[], t=[], bounty=[]; const K={}, cutBy=[], early=[], MIN=+process.env.LEAD||0; let bites=0, charges=0, hits=0, heads=0, loss=[];
function tactic(m){ const p=m.player,b=m.boss,d=arc(b.p,p.p),toB=tangent(b.p,p.p),inWay=dot(b.h,tangent(p.p,b.p)), q=[0,0,0,0], bigger=p.level>b.level; let want;
  if(!bigger&&d<(b.brain.state==='charge'||b.brain.state==='windup'?20:9)+b.r&&inWay>0.5) { const L=spin(toB,p.p,1.75),R=spin(toB,p.p,-1.75); want=dot(L,p.h)>dot(R,p.h)?L:R; }
  else if(bigger){ let best=1e9; for(let s=0;s<b.len*.7;s+=2){ b.at(s,q); const c=arc(q,p.p)+s*.3; if(c<best){best=c;want=tangent(q,p.p)} } }
  else { b.at(b.len-b.rattle*.5,q); const c=arc(q,p.p); want=tangent(q,p.p); let best=b.tail>0?9:4; for(const i of m.items){ const e=arc(i.p,p.p); if(e>2&&e<best&&arc(i.p,b.p)>12){best=e;want=tangent(i.p,p.p)} } }
  b.at(b.len-b.rattle*.5,q); if(!bigger&&b.tail<=0&&arc(q,p.p)<11){ p.dir=tangent(q,p.p); return }
  p.dir=spin(steer(m,p,want,false),p.p,(Math.random()-.5)*.3); }
for(let i=0;i<N;i++){ const m=new Match({arena,autoplay:true,upgrades:process.env.UP?{speed:3,size:3}:{}}), p=m.player; p.power.armor=1e6; let next=0, hot=false;
  while(!m.result){ if(m.phase==='hunt'&&m.time<0.1&&m.leader!==p){p.level=m.leader.level+2;p.resize()} const was=m.phase; if(was==='hunt')p.power.armor=1e6;
    if(m.phase==='boss'){p.brain=null; if((next-=dt)<0){next=.2;tactic(m)}} m.step(dt);
    if(m.phase==='boss'&&was==='hunt'){if(MIN){p.level=Math.round(m.boss.level*MIN);p.resize()}me.push(p.level);bo.push(m.boss.level)} for(const e of m.events){ if(m.phase==='boss'&&e.a===m.boss&&e.type==='kill'){const k=m.boss.brain.state+(p.guard>0?'+guard':'');K[k]=(K[k]||0)+1} if(m.phase==='boss'&&e.a===m.boss&&e.type==='bite'&&!e.ram)cutBy.push(100*e.lost/(e.lost+p.level)); if(e.type==='bite'&&e.b.boss&&e.lost>2)bites++; if(e.type==='charge'){charges++;hot=true} if(hot&&e.b===p&&(e.type==='kill'||e.type==='bite'&&e.lost>2)&&(m.boss.brain.state==='charge'||e.ram)){hits++;hot=false; if(e.type==='kill')heads++; else loss.push(100*e.lost/(p.level+e.lost))} } m.events.length=0;}
  const r=m.result; W[r.why]=(W[r.why]||0)+1; t.push(r.time); if(r.why==='killed')early.push(r.time); if(r.won)bounty.push(r.bounty)}
const f=a=>a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(0):'-';
console.log(`boss arena ${arena}: ${JSON.stringify(W)} me ${f(me)} boss ${f(bo)} time ${f(t)}s big bites/fight ${(bites/N).toFixed(1)} charges ${charges}: head ${heads} (${(100*heads/Math.max(1,charges)).toFixed(0)}%), body ${loss.length} costing ${f(loss)}% each bounty ${f(bounty)}\n  killed while boss was ${JSON.stringify(K)}; other cuts ${cutBy.length} costing ${f(cutBy)}%; kill times ${early.sort((a,b)=>a-b).map(x=>x.toFixed(0))}`);
