RoomFeatures.register(c=>c.id==='cafeteria',(c,ui)=>{
 const {T,groups,items,nodes,tell}=c
 const [points,slot]=[[[1.975000023841858, 4.073684215545654, 2.484999895095825], [1.975000023841858, 10.184210777282715, 2.484999895095825], [1.975000023841858, 16.294736862182617, 2.484999895095825], [1.975000023841858, 22.405263900756836, 2.484999895095825], [1.975000023841858, 28.515789031982422, 2.484999895095825], [1.975000023841858, 34.62631607055664, 2.484999895095825], [5.925000190734863, 4.073684215545654, 2.484999895095825], [5.925000190734863, 10.184210777282715, 2.484999895095825], [5.925000190734863, 16.294736862182617, 2.484999895095825], [5.925000190734863, 22.405263900756836, 2.484999895095825], [5.925000190734863, 28.515789031982422, 2.484999895095825], [5.925000190734863, 34.62631607055664, 2.484999895095825], [9.875, 4.073684215545654, 2.484999895095825], [9.875, 10.184210777282715, 2.484999895095825], [9.875, 16.294736862182617, 2.484999895095825], [9.875, 22.405263900756836, 2.484999895095825], [9.875, 28.515789031982422, 2.484999895095825], [9.875, 34.62631607055664, 2.484999895095825], [13.824999809265137, 4.073684215545654, 2.484999895095825], [13.824999809265137, 10.184210777282715, 2.484999895095825], [13.824999809265137, 16.294736862182617, 2.484999895095825], [13.824999809265137, 22.405263900756836, 2.484999895095825], [13.824999809265137, 28.515789031982422, 2.484999895095825], [13.824999809265137, 34.62631607055664, 2.484999895095825]], [0.572, 33.1, 0.69]]
 const fans=points.map(p=>{
  const fan=new T.Group()
  fan.position.set(...p);groups[2].add(fan)
  const head=new T.Group(),rotor=new T.Group()
  fan.name='cafeteria fan';fan.add(head);head.rotation.x=-Math.PI/10;head.add(rotor)
  const ring=new T.Mesh(new T.TorusGeometry(.22,.009,6,32),new T.MeshStandardMaterial({color:0x8394a8}))
  ring.position.z=-.044;head.add(ring)
  const mark=new T.Mesh(new T.BoxGeometry(.07,.045,.045),new T.MeshStandardMaterial({color:0xf27523}))
  mark.position.set(0,-.19,-.055);head.add(mark)
  for(let i=0;i<3;i++){
   const a=i*2*Math.PI/3,b=new T.Mesh(new T.SphereGeometry(.5,10,6),new T.MeshStandardMaterial({color:0x415865}))
   b.scale.set(.086,.197,.028);b.rotation.z=a;b.position.set(-.112*Math.sin(a),.112*Math.cos(a),0);rotor.add(b)
  }
  return {fan,rotor}
 })
 const mobile=items.find(([i])=>nodes[i][0]==='Phone')[0]
 let spinning=false,stored=false,selected=0
 function candidates(chairs=false){
  const {x,y,z}=c.state
  const a=[]
  for(const [i,,w,d] of items){
   if(i===mobile&&stored||chairs&&nodes[i][0]!=='Chair')continue
   const p=groups[i].position,dx=Math.abs(x-p.x),dy=Math.abs(y-p.y)
   if(dx*dx+dy*dy<1.18**2&&Math.abs(z-p.z)<1&&c.clear(p.x,p.y,i))
    a.push([i,Math.hypot(Math.max(0,dx-w/2),Math.max(0,dy-d/2))])
  }
  return a.sort((a,b)=>a[1]-b[1]).map(t=>t[0])
 }
 function candidate(){
  const list=candidates()
  if(!list.includes(selected))selected=0
  return selected||list[0]||0
 }
 ui.add('KeyF','F 앉기',()=>{
  if(c.state.seat)return c.sitAt(null)
  const a=candidates(true),i=a.includes(selected)?selected:a[0]
  if(!i)return tell('의자 가까이로 이동하세요')
  const y=items.find(r=>r[0]===i)[1][1]
  c.sitAt(groups[i].position,Math.cos((y-6.09)*2*Math.PI/2.65)>0?Math.PI:0,.46)
 })
 ui.add('Tab','Tab 선택',()=>{
  const list=candidates()
  if(!list.length||c.state.held)return tell('빈손으로 물건 가까이 가세요')
  selected=list[(list.indexOf(candidate())+1)%list.length];tell('E · '+c.label(selected))
 })
 ui.add('KeyV','V 선풍기',()=>{spinning=!spinning;tell(spinning?'선풍기 켜짐':'선풍기 꺼짐')})
 ui.add('KeyP','P 휴대폰',()=>{
  const {x,y,z,held,seat}=c.state
  if(seat||z||x<.63||x>1.78||Math.abs(y-33.1)>.81)return tell('뒤쪽 왼쪽 나무 보관함 앞으로 가세요')
  if(held===mobile){stored=true;groups[mobile].position.set(...slot);c.release();tell('보관 완료 · P로 찾기')}
  else if(!held&&stored){stored=false;c.take(mobile);tell('휴대폰을 찾았어요')}
  else tell('끝줄 왼쪽 식탁에서 휴대폰을 집으세요')
 })
 ui.help.textContent='E 집기·놓기 / Tab 주변 물건 바꾸기'
 return {candidate,update(dt){if(spinning)for(const {fan,rotor} of fans){fan.rotation.z+=dt*Math.PI/4;rotor.rotation.z+=dt*Math.PI*2}},
 reset(){selected=0;stored=false;spinning=true;for(const {fan,rotor} of fans)fan.rotation.z=rotor.rotation.z=0}}
})
