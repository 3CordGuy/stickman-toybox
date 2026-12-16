import {load,DT} from './load.mjs';
const verb=process.argv[2];let kick=0,hit=0,thr=0,rel=0,falls=0,none=0,N=40,errs=[];
for(let k=1;k<=N;k++){const s=load(k),B=s.brain;const ptr=k%3==0;s.pointer.active=ptr;s.pointer.x=4;s.pointer.y=4;const bx=k%2?6.4:3.6;s.addBall(bx,.24);B.playN=(k>>1)%2;for(let i=0;i<1.4/DT;i++)s.step(DT);s.events.length=0;s.askToPlay();
let K=0,H=0,T=0,R=0,F=0,log=[],last='';for(let i=0;i<14/DT;i++){s.step(DT);const key=B.act.name+(B.act.ph?':'+B.act.ph:'');if(B.st!='stand')F=1;if(key!=last){log.push(s.time.toFixed(1)+key);last=key}if(B.act.name=='kick')K=1;if(B.act.name=='throw')T=1;for(const e of s.events){if(e.type=='kick')H=1;if(e.type=='throw'){R=1;if(ptr){const b=s.props[0];let m=9;s._b=b}}}s.events.length=0;if(s._b){const q=s._b.getPosition();s._m=Math.min(s._m??9,Math.hypot(q.x-4,q.y-4))}if((H||R)&&!s._e)s._e=s.time;if(s._e&&s.time>s._e+1.2)break}
kick+=K;hit+=H;thr+=T;rel+=R;falls+=F;if(!H&&!R){none++}if(verb&&(!(H||R)||F))console.log(k,F?'FELL':'',log.join(' '));if(s._m!=null)errs.push(s._m.toFixed(2))}
console.log({N,kick,hit,thr,rel,falls,none,cursorMiss:errs.join()});
