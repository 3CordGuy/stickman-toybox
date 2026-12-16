import {load,DT} from './load.mjs';
export function trace(s,n,log=true){let last='',seq=[];for(let i=0;i<n/DT;i++){s.step(DT);const B=s.brain,p=s.man.pelvis.b.getPosition();const k=B.st+':'+(B.st=='getup'?B.gu.phase:B.st=='hang'?'c'+B.climb:B.st=='fall'?B.mode||'':B.act.name);if(k!==last){last=k;seq.push(k);if(log)console.log(s.time.toFixed(2),k,'at',p.x.toFixed(2),p.y.toFixed(2),'v',B.v.x.toFixed(1),B.v.y.toFixed(1),'cp',B.cp.toFixed(2),B.say&&s.time<B.say.until?'"'+B.say.text+'"':'')}}return seq}
const [w,a,seed]=[process.argv[2],+process.argv[3],+process.argv[4]||1];
const push=(s,v)=>{for(const p of s.man.parts){p.b.setLinearVelocity({x:v,y:0})}};
if(w=='ledge'){const s=load(seed);s.place(7.25,2.43);trace(s,1,false);push(s,a);trace(s,7)}
if(w=='climb'){const s=load(seed);trace(s,1.3,false);s.setAct('toLedge',9,{x:7.87,v:1.15,L:s.LEDGES[2]});trace(s,8)}
if(w=='climbL'){const s=load(seed);s.place(3.4,0);trace(s,1.3,false);s.setAct('toLedge',9,{x:4.13,v:1.15,L:s.LEDGES[1]});trace(s,8)}
if(w=='stairs'){const s=load(seed);trace(s,1.3,false);s.setAct('walk',12,{x:12.5,v:1});trace(s,9)}
if(w=='down'){const s=load(seed);s.place(12.5,1.55);trace(s,1.3,false);s.setAct('walk',12,{x:8.2,v:1});trace(s,9)}

if(w=='stat'){let c=0,cl=0,fell=0,rec=0;for(let k=1;k<=60;k++){const s=load(k);const v=1.4+(k%12)*.16;s.place(7.25,2.43);trace(s,1,false);push(s,v);const q=trace(s,9,false).join(' ');if(q.includes('hang')){c++;if(q.includes('c3'))cl++}else if(q.includes('fall')||q.includes('down'))fell++;else rec++}console.log({recovered:rec,caught:c,climbed:cl,fell})}

if(w=='spec'){for(const v of [.6,.9,1.2,1.5,1.8,2.1,2.4,2.7,3]){const o={};for(let k=1;k<=12;k++){const s=load(k);s.place(7.2,2.43);trace(s,1.5,false);push(s,v);const q=trace(s,7,false).slice(0,14).join(' ');const r=q.includes('hang')?(q.includes('c3')?'climbed':'hung'):q.includes('fall')||q.includes('down')?'fell':(s.brain.sawTeeter?'teetered':'ok');o[r]=(o[r]||0)+1}console.log(v,JSON.stringify(o))}}
if(w=='stairstat'){let up=0,dn=0,t=0;for(let k=1;k<=20;k++){let s=load(k);trace(s,1.3,false);s.setAct('walk',12,{x:12.4,v:1});let q=trace(s,6.5,false);if(!q.join().match(/fall|down/)&&s.brain.refY>1.5)up++;s=load(k);s.place(12.4,1.55);trace(s,1.3,false);s.setAct('walk',12,{x:8.2,v:1});q=trace(s,6.5,false);if(!q.join().match(/fall|down/)&&s.brain.refY<.1)dn++}console.log('stairs up',up,'/20 down',dn,'/20')}
if(w=='dn2'){let falls=0,arr=0,x=[];for(let k=1;k<=40;k++){const s=load(k);s.place(12.4,1.55);trace(s,1.3,false);s.setAct('walk',12,{x:8.2,v:1});let a=0,f=0;for(let i=0;i<10/DT&&!a;i++){s.step(DT);if(s.brain.st!='stand')f=1;if(s.brain.refY<.02)a=s.time}if(f)falls++;if(a){arr++;x.push(a-1.3)}}console.log({falls,arr,avg:(x.reduce((p,c)=>p+c)/x.length).toFixed(2),max:Math.max(...x).toFixed(2)})}
