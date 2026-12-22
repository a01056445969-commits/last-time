// 야외 체육공간 전용 기능
RoomFeatures.register(c=>c.id==='sports_courts',(c,ui)=>{
 const {groups,items,fixed,tell}=c
 const balls=items.map(([i,p,w])=>({i,p,r:w/2,pos:groups[i].position,foot:c.label(i)==='풋살공'}))
 const goals=[0,0],starts=[[7.35,10.18],[19.88,2.8],[29.13,21.15]]
 function score(){ui.help.textContent='풋살 '+goals[0]+'  ·  농구 '+goals[1]+'  |  E 공 집기·놓기'}
 function restore(b){b.pos.set(...b.p);b.speed=null;b.delay=0;groups[b.i].rotation.set(0,0,0);c.sync()}
 starts.forEach(([x,y],i)=>ui.add('Digit'+(5+i),(5+i)+' '+['풋살','벤치','농구'][i],()=>{
  if(c.state.held)return tell('공을 먼저 내려놓으세요')
  if(c.state.seat)c.sitAt(null)
  if(i!==1)restore(balls.find(b=>b.foot===(i===0)))
  c.sportMove(x,y)
 }))
 ui.add('KeyC','C 앉기',()=>{
  if(c.state.seat)return c.sitAt(null)
  const {x,y}=c.state
  const seats=fixed.filter(w=>Math.abs(w[4]-.456)<.001).map(([a,b,u,v])=>[(a+b)/2,(u+v)/2])
  const dist=([a,b])=>Math.hypot(x-a,y-b)
  const p=seats.sort((a,b)=>dist(a)-dist(b))[0]
  if(!p||dist(p)>1.2)return tell('벤치로 가까이 가세요')
  const s=Math.sign(p[0]-18.32)
  c.sitAt({x:p[0]+s*.11,y:Math.max(p[1]-.71,Math.min(p[1]+.71,y))},s*Math.PI/2,.456)
  if(c.state.seat)tell('C · 일어나기')
 })
 function candidate(){
  const {x,y,z}=c.state
  return balls.find(b=>!b.delay&&Math.hypot(x-b.pos.x,y-b.pos.y)<1.15&&Math.abs(z-b.pos.z)<1&&c.clear(b.pos.x,b.pos.y,b.i))?.i||0
 }
 function blocked(x,y,z,r){
  return x<r||y<r||x>38.02-r||y>29-r||fixed.some(([l,h,u,v,t])=>z<t&&x>l-r&&x<h+r&&y>u-r&&y<v+r)
 }
 ui.add('KeyF','F 킥 / 슛',()=>{
  const {x,y,z,held,seat}=c.state
  if(seat)return c.sitAt(null)
  const b=balls.find(o=>o.i===(held||candidate()))
  if(!b)return tell('공에서 1.15m 이내로 다가가세요')
  const [yaw,fast]=c.sportAim()
  let u=Math.sin(yaw),v=Math.cos(yaw)
  const X=x+.38*u,Y=y+.38*v,Z=z+(b.foot?.12:1.58)
  if(blocked(X,Y,Z-b.r,b.r))return tell('펜스에서 떨어져 주세요')
  const dx=(b.foot?7.86:29.62)-X, dy=(b.foot?[1.5,20.5]:[3.075,25.925]).map(n=>n-Y)
  const cos=d=>(dx*u+d*v)/Math.max(.001,Math.hypot(dx,d))
  const d=dy.sort((a,b)=>cos(b)-cos(a))[0],distance=Math.hypot(dx,d)
  if(!b.foot&&(distance<1||distance>12||cos(d)<.788))return tell('골대에서 1~12m 거리로 이동해 골대를 향하세요')
  if(cos(d)>Math.cos((b.foot?5:12)*Math.PI/180)){u=dx/distance;v=d/distance}
  const top=3.05+Math.max(1.2,distance*.235),rise=Math.sqrt(2*(top-Z)/9.81)
  const speed=b.foot?(fast?14.5:11.8):distance/(rise+Math.sqrt(2*(top-3.05)/9.81))
  b.pos.set(X,Y,Z-b.r);b.speed=[u*speed,v*speed,b.foot?(fast?4.6:3.22):rise*9.81];c.release()
 })
 function move(b,dt){
  const p=b.pos,r=b.r,a=b.speed,old=p.z+r,prev=p.y
  a[2]-=9.81*dt;p.z+=a[2]*dt
  if(p.z<.003){p.z=.003;a[2]=Math.abs(a[2])*(b.foot?.48:.69);if(a[2]<.32)a[2]=0
   a[0]*=Math.exp(-2*dt);a[1]*=Math.exp(-2*dt)}
  if(blocked(p.x+a[0]*dt,p.y,p.z,r))a[0]*=-.58;else p.x+=a[0]*dt
  if(blocked(p.x,p.y+a[1]*dt,p.z,r))a[1]*=-.58;else p.y+=a[1]*dt
  const goal=b.foot?Math.abs(p.x-7.86)<1.49&&p.z+2*r<2.13&&((prev>1.5&&p.y<=1.5)||(prev<20.5&&p.y>=20.5)):
    old>3.05&&p.z+r<=3.05&&[3.075,25.925].some(y=>Math.hypot(p.x-29.62,p.y-y)<.13)
  if(goal){goals[b.foot?0:1]++;score();tell(b.foot?'골!':'슛 성공!');b.delay=1.42;b.speed=null}
  else if(Math.hypot(...a)<.12)b.speed=null
 }
 score()
 return {candidate,update(dt){
  for(const b of balls){
   if(c.state.held===b.i){b.speed=null;continue}
   if(b.delay){b.delay-=dt;if(b.delay<=0)restore(b);continue}
   if(!b.speed)continue
   const n=Math.ceil(dt*180)
   for(let j=0;j<n&&b.speed;j++)move(b,dt/n)
   c.sync()
  }
 },reset(){goals.fill(0);score();balls.forEach(restore)}}
})
