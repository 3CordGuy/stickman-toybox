import crypto from 'crypto';
export function golden(load,DT){const out=[];
for(let k=1;k<=14;k++){const s=load(k*17),B=s.brain,m=s.man;let x=k*7919;const R=()=>{x=(x*1103515245+12345)&0x7fffffff;return x/0x7fffffff};const h=crypto.createHash('md5');let says=0,n=0;
 s.addCrate(5.6,.345).setAngle(0);s.addBall(3.4,.25);s.addLadder(7.9,1.675);s.addTrampoline(12.35,1.79);s.addBalloon(3.9,2.6);if(k%3==0)s.addCrate(3.0,.345).setAngle(0);
 const N=(t,cb)=>{for(let i=0;i<t/DT;i++){cb&&cb(i*DT);s.step(DT);for(const e of s.events)if(e.type=='say'){says++;h.update(e.text)}s.events.length=0;if(++n%40==0)for(const p of m.parts){const q=p.b.getPosition();h.update(q.x+','+q.y+','+p.b.getAngle()+';')}}for(const b of s.props){const q=b.getPosition();h.update('p'+q.x+','+q.y)}h.update(B.st+B.act.name)};
 N(1.2);if(k%2)s.askToPlay();N(k%2?14:25);
 for(let t=0;t<7;t++){const c=R();if(c<.12&&s.props.length){s.duplicate(s.props[Math.floor(R()*s.props.length)]);N(1);continue}if(c<.2&&s.props.length>3){s.remove(s.props[Math.floor(R()*s.props.length)]);N(1);continue}
  const q=c<.6?m.parts[Math.floor(R()*m.parts.length)].b.getWorldCenter():s.props[Math.floor(R()*s.props.length)].getPosition();s.pointer.active=R()<.7;if(!s.grabAt(q.x,q.y,.3))continue;let px=q.x,py=q.y;for(let j=0;j<2;j++){const tx=.5+R()*12.5,ty=.5+R()*6,T=.25+R()*1.1,ox=px,oy=py;N(T,u=>{const X=ox+(tx-ox)*u/T,Y=oy+(ty-oy)*u/T;s.pointer.x=X;s.pointer.y=Y;s.moveGrab(X,Y)});px=tx;py=ty}s.release();N(2+R()*7)}
 out.push(k+' '+h.digest('hex')+' says'+says+' '+B.st+' '+m.pos(m.pelvis).x.toFixed(6))}
return out}
