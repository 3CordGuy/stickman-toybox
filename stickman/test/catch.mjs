import {load,DT} from './load.mjs';
const run=(name,mk,n=40,pre)=>{let caught=0,duck=0,fell=0,tried=0,hit=0;for(let k=1;k<=n;k++){const s=load(k*3),B=s.brain,m=s.man;let x=k*7919;const R=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};s.place(6.5+R(),0);if(k%2)s.place(3.2+R()*.4,0);for(let i=0;i<1.4/DT;i++)s.step(DT);pre&&pre(s);const c=m.pos(m.pelvis),t=mk(R,c);const b=s.addBall(t.x,t.y);b.setLinearVelocity({x:t.vx,y:t.vy});s.tossT=s.time;let C=0,D=0,F=0,T=0;for(let i=0;i<2.2/DT;i++){s.step(DT);s.events.length=0;if(B.carry===b)C=1;if(B.duck>0)D=1;if(B.act.name=='catch')T=1;if(B.st=='fall'||B.st=='down')F=1;if(C)break}caught+=C;duck+=D;fell+=F;tried+=T}console.log(name.padEnd(34),'caught',caught+'/'+n,'tried',tried,'ducked',duck,'fell',fell)};
// lob aimed so it lands near him
const lob=(d0,d1,T0,T1,off)=>(R,c)=>{const side=c.x>5?-1:1,x=Math.min(13,Math.max(.4,c.x+(c.x>5?1:1)*(d0+R()*(d1-d0))*(c.x>5?-1:1))),y=.8+R()*.9,T=T0+R()*(T1-T0),tx=c.x+(R()-.5)*off,ty=1.2;return{x,y,vx:(tx-x)/T,vy:(ty-y)/T+5*T}};
run('gentle toss, at him',lob(1.5,3,.55,.8,.3));
run('gentle toss, up to 0.6 m off',lob(1.5,3,.6,.85,1.2));
run('after being thrown around (scared)',lob(1.5,3,.55,.8,.3),40,s=>{s.brain.fear=1;s.brain.throws=6});
run('dropped from above',(R,c)=>({x:c.x+(R()-.5)*.8,y:c.x>4.2&&c.x<7.8?2:4.2,vx:0,vy:0}));
run('flat medium throw, 6-8 m/s',(R,c)=>{const s=c.x>5?-1:1,v=6+R()*2,x=c.x+s*2.2;return{x,y:1.35,vx:-s*v,vy:1.2}});
run('flung hard, 13-16 m/s',(R,c)=>{const s=c.x>5?-1:1,v=13+R()*3,x=c.x+s*2.6;return{x,y:1.3,vx:-s*v,vy:.8}});
run('one bounce first',(R,c)=>{const s=c.x>5?-1:1,x=c.x+s*(2.4+R()*.6);return{x,y:1.3,vx:-s*(2.6+R()*.6),vy:.6}});
