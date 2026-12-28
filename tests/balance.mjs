// node tests/balance.mjs <matches> <arena> : plays bot matches and reports how they unfold
import { Match } from '../vipera/js/sim.js';
const N=+process.argv[2]||10, arena=+process.argv[3]||1, dt=1/45;
const S={lead:0,win:0,lv:[],boss:[],bt:[],bounty:[],coins:[],why:{},deathAt:[]}, T={};
for(let i=0;i<N;i++){ const m=new Match({arena,autoplay:true,upgrades:process.env.UP?{speed:3,size:3}:{},aspect:i%2?1.78:.46}); let b=false,next=15,n=0;
  while(!m.result){ if(++n>170/dt) throw Error('stuck'); m.step(dt); m.events.length=0;
   for(const s of m.snakes) if(![...s.p,...s.h,...s.up,s.alt].every(Number.isFinite)) throw Error('NaN');
   if(m.phase==='boss'&&!b){b=true;S.lead++;S.lv.push(m.player.level);S.boss.push(m.boss.level)}
   if(m.phase==='hunt'&&90-m.time>=next){const r=m.ranking,t=T[next]??={top:[],second:[],mid:[],me:[],alive:[],mass:[]};t.top.push(r[0].level);t.second.push(r[1]?.level||0);t.mid.push(r[r.length>>1].level);t.me.push(m.player.level);t.alive.push(r.length);t.mass.push(r.reduce((a,s)=>a+s.level,0));next+=next==75?14.9:15}}
  const r=m.result; S.why[r.why]=(S.why[r.why]||0)+1; if(r.why==='eaten')S.deathAt.push(90-m.time); if(r.won){S.win++;S.bt.push(r.time);S.bounty.push(r.bounty)} S.coins.push(r.coins);}
const f=a=>a.length?(a.reduce((x,y)=>x+y)/a.length).toFixed(0)+`[${Math.min(...a).toFixed(0)}-${Math.max(...a).toFixed(0)}]`:'-';
console.log(`ARENA ${arena}: reachedBoss ${S.lead}/${N} won ${S.win} ${JSON.stringify(S.why)} deathAt ${f(S.deathAt)}\n  me@boss ${f(S.lv)} boss ${f(S.boss)} killTime ${f(S.bt)} bounty ${f(S.bounty)} coins ${f(S.coins)}`);
for(const t in T) console.log('  t='+(+t).toFixed(0),Object.entries(T[t]).map(([k,v])=>k+' '+f(v)).join('  '));
