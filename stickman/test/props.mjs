import {load,DT} from './load.mjs';
const want=process.argv[2],verb=process.argv[3];
const R=(name,n,setup,done,T=14)=>{if(want&&want!=='all'&&want!==name)return;let ok=0,fell=0,tm=[],logs=[];for(let k=1;k<=n;k++){const s=load(k*3),B=s.brain,m=s.man;const N=t=>{for(let i=0;i<t/DT;i++){s.step(DT);s.events.length=0}};const c=setup(s,N,k)||{};let f=0,d=0,log=[],last='';const t0=s.time;for(let i=0;i<T/DT;i++){s.step(DT);s.events.length=0;const key=B.st+':'+(B.st=='ladder'?B.lc.ph:B.st=='vault'?B.vl.ph:B.act.name+(B.act.ph?'.'+B.act.ph:''))+(B.tr?'*'+B.tr.n+(B.tr.trick||''):'')+(B.bal.length?'~'+B.bal.length:'');if(key!=last){log.push((s.time-t0).toFixed(1)+key);last=key}if(B.st=='down')f=1;if(done(s,c)){d=1;break}}ok+=d;fell+=f;if(d)tm.push(s.time-t0);if(!d||f)logs.push(k+(f?' FELL ':' ')+log.slice(-14).join(' ')+' at '+m.pos(m.pelvis).x.toFixed(2)+','+m.pos(m.pelvis).y.toFixed(2))}
console.log(name.padEnd(14),ok+'/'+n,'fell',fell,'avg',(tm.reduce((a,b)=>a+b,0)/(tm.length||1)).toFixed(1)+'s');if(verb)console.log(logs.slice(0,+verb).map(l=>'   '+l).join('\n'))};
const hook=(s,i)=>{const L=s.LEDGES[i];return s.addLadder(L.x+L.out*.3,1.7)};
const y=s=>s.man.pos(s.man.pelvis).y,x=s=>s.man.pos(s.man.pelvis).x;
R('ladder up',12,(s,N)=>{const b=hook(s,2);s.place(8.2,0);N(1.3);s.setAct('toLadder',10,{b,up:true})},s=>s.brain.st=='stand'&&y(s)>3.1);
R('ladder up cliff',12,(s,N)=>{const b=hook(s,0);s.place(3.6,0);N(1.3);s.setAct('toLadder',10,{b,up:true})},s=>s.brain.st=='stand'&&y(s)>3.8);
R('ladder down',12,(s,N)=>{const b=hook(s,2);s.place(6,2.43);N(1.3);s.setAct('toLadder',10,{b,up:false})},s=>s.brain.st=='stand'&&y(s)<1);
R('ladder yanked',8,(s,N)=>{const b=hook(s,2);s.place(8.2,0);N(1.3);s.setAct('toLadder',10,{b,up:true});for(let i=0;i<2400&&!(s.brain.st=='ladder'&&s.brain.lc.h>1.2);i++)s.step(DT);s.grabAt(7.9,3,.1)},s=>s.brain.st=='fall'||s.brain.st=='down',3);
R('haul ladder',12,(s,N,k)=>{const b=s.addLadder(6,.25,Math.PI/2);s.place(k%2?3.4:8.2,0);N(1.5);s.setAct('haul',14,{b,ph:'go'});return{b}},(s,c)=>!!c.b.getUserData().hook);
R('balloon grab',12,(s,N,k)=>{const b=s.addBalloon(6.8,1.2+k%3*.2);s.place(8.2,0);N(2.5);s.setAct('toBalloon',9,{b})},s=>s.brain.bal.length>0);
R('3 balloons',8,(s,N)=>{N(1.3);for(let i=0;i<3;i++){const b=s.addBalloon(8.2+i*.1,2.4);s.brain.bal.push(b)}s.brain.balT=0},s=>s.brain.st=='stand'&&s.brain.bal.length<3,30);
R('parachute',8,(s,N)=>{s.place(9,4.5);s.brain.bal=[s.addBalloon(9,6.6)]},s=>s.brain.st=='stand');
R('trampoline',12,(s,N,k)=>{const b=s.addTrampoline(12.3,1.8);s.place(11.3,1.55);N(1.5);s.setAct('toTramp',12,{b});return{}},(s,c)=>{c.max=Math.max(c.max||0,y(s));c.t=c.t||!!s.brain.tr;return c.t&&!s.brain.tr&&s.brain.st=='stand'},25);
R('thrown on tramp',12,(s,N,k)=>{const b=s.addTrampoline(3.5,.25);N(.5);s.place(3.5,3+k%3,0,0,(k%5-2)*.7)},(s,c)=>{c.t=c.t||!!s.brain.tr;return c.t&&!s.brain.tr&&s.brain.st=='stand'},25);
R('drop to crate',12,(s,N,k)=>{const c=s.addCrate(k%2?8.15:3.9,.345);c.setAngle(0);s.place(6,2.43);N(1.3);s.setAct('toDrop',9,{b:c,L:s.LEDGES[k%2?2:1]})},s=>s.brain.st=='stand'&&y(s)<1.8&&s.brain.refY>.5);
R('crate to floor',12,(s,N,k)=>{const X=k%2?8.2:3.5,c=s.addCrate(X,.345);c.setAngle(0);s.place(X,.69);N(1.3);s.setAct('walk',6,{x:k%2?7:4.6,v:1})},s=>s.brain.st=='stand'&&s.brain.refY<.05&&y(s)<1.0);
R('crate to cliff',12,(s,N,k)=>{const c=s.addCrate(2.96,.345);c.setAngle(0);s.place(4,0);N(1.3);s.setAct('toCrate',10,{b:c,L:s.LEDGES[0]})},s=>s.brain.st=='stand'&&y(s)>3.8,16);
