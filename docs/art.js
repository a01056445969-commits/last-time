RoomFeatures.register(c=>c.id==='art_room',(c,ui)=>{
 const {T,scene,tell}=c,colors=[0xd84352,0xedaf31,0x379a80,0x336cca,0x8954b0],names=['빨강','노랑','초록','파랑','보라']
 function mesh(geo,color,x,y,z){
  const o=new T.Mesh(geo,new T.MeshStandardMaterial({color}))
  o.position.set(x,y,z);scene.add(o);return o
 }
 const lights=scene.children.filter(o=>o.isLight).map(o=>[o,o.intensity])
 const doors=[1.35,11.65].map(y=>{
  const door=new T.Group();scene.add(door);door.position.set(8.13,y,0)
  for(const s of [-1,1]){
   for(const [w,d,h,col,b,z] of [[.08,.82,2.18,0xb57b49,.4125,1.09],[.095,.29,.33,0xb0c9d3,.41,1.58],[.115,.036,.18,0x344350,.07,1]]){
    door.add(mesh(new T.BoxGeometry(w,d,h),col,0,s*b,z))
   }
  }return door
 })
 const taps=[2.35,3.55,4.75].map(x=>{
  const water=mesh(new T.CylinderGeometry(.012,.016,.356,12),0x62caff,x,.364,.942)
  water.rotation.x=Math.PI/2
  const ring=mesh(new T.TorusGeometry(.075,.005,6,32),0x8eeaff,x,.364,.77)
  return {water,ring,x,on:false}
 })
 const marks=Array.from({length:9},(_,i)=>{
  const o=mesh(new T.SphereGeometry(1,16,10),colors[0],2.83+.18*Math.cos(i*2.4),11.84,1.07+.29*Math.sin(i*2.4))
  o.scale.set(.095,.008,.07);return o
 })
 let lit,index,stroke
 function light(on){lit=on;for(const [o,k] of lights)o.intensity=k*(lit?1:.25);lamp.textContent=lit?'L 불 끄기':'L 불 켜기'}
 function color(i){
  index=i;swatch.textContent='C '+names[i];swatch.style.borderBottom='4px solid #'+colors[i].toString(16)
  for(const [id] of c.items)if(['붓','물감'].includes(c.label(id)))c.groups[id].traverse(o=>{
   if(!o.isInstancedMesh)return
   if(!o.userData.ink){o.userData.ink=[];for(let j=0;j<o.count;j++){let col=new T.Color();o.getColorAt(j,col);if(col.getHex()===0xb82e48)o.userData.ink.push(j)}}
   for(const j of o.userData.ink)o.setColorAt(j,new T.Color(colors[i]))
   o.instanceColor.needsUpdate=true
  })
 }
 ui.add('KeyF','F 착석 / 일어나기',()=>ui.sit())
 ui.add('KeyT','T 수도',()=>{
  const t=ui.nearest(taps,t=>[t.x,.364],1.48)
  if(!t)return tell('뒤쪽 싱크대에 가까이 가세요')
  t.on=!t.on;tell((taps.indexOf(t)+1)+'번 수도 '+(t.on?'켜짐':'꺼짐'))
 })
 const lamp=ui.add('KeyL','조명',()=>light(!lit))
 const swatch=ui.add('KeyC','색',()=>color((index+1)%5))
 ui.add('KeyB','B 칠하기',()=>{
  const {held,x,y}=c.state
  if(!held||!['붓','물감','팔레트'].includes(c.label(held)))return tell('창가 준비대에서 E로 붓이나 물감, 팔레트를 집으세요')
  if(Math.hypot(x-2.83,y-11.85)>1.48)return tell('칠판 왼쪽 이젤에 가까이 가세요')
  const o=marks[stroke++%9];o.visible=true;o.material.color.set(colors[index]);tell(names[index]+'으로 칠했어요')
 })
 ui.help.textContent='창가에서 E로 도구 집기 → 앞쪽 이젤에서 B로 칠하기'
 return {reset(){light(true);color(0);stroke=0;marks.forEach(o=>o.visible=false);taps.forEach(t=>t.on=false)},
 update(dt,now){
  const {mode,x,y}=c.state
  for(const d of doors)d.visible=mode<3&&(Math.abs(x-8.13)>=1.25||Math.abs(y-d.position.y)>=1.57)
  for(const t of taps){t.water.visible=t.ring.visible=t.on;t.ring.scale.setScalar(.55+(now%650)/900)}
 }}
})
