(function(g){
'use strict';
g.RoomFeatures.register(c=>/science|laboratory|labroom|lab_room/i.test(c.id)||/과학실|실험실/.test(c.meta.name),(c,ui)=>{
const T=c.T,fd=c.featureData;
const effect=new T.Group();c.scene.add(effect);
const waters=(fd.scienceSinks||[]).map(s=>{
 const from=new T.Vector3(...s.outlet),to=new T.Vector3(...s.basin);
 // The only added geometry is animated water, at the existing spout.
 const bottom=from.clone();bottom.z=to.z;
 const len=Math.max(.025,from.z-bottom.z);
 const group=new T.Group();group.position.copy(from);group.visible=false;effect.add(group);
 const stream=new T.Mesh(new T.CylinderGeometry(.010,.018,len,12),new T.MeshBasicMaterial({color:0x83d8ff,transparent:true,opacity:.7,depthWrite:false}));
 stream.rotation.x=Math.PI/2;stream.position.z=-len/2;group.add(stream);
 const drops=[];
 for(let j=0;j<10;j++){
  const m=new T.Mesh(new T.SphereGeometry(.009,7,5),new T.MeshBasicMaterial({color:0xc8f2ff,transparent:true,opacity:.88}));
  group.add(m);drops.push(m);
 }
 const ring=new T.Mesh(new T.TorusGeometry(.035,.004,6,24),new T.MeshBasicMaterial({color:0x92e5ff,transparent:true,opacity:.62,depthWrite:false}));
 ring.position.z=-len;group.add(ring);
 return {from,group,drops,ring,len,on:false};
});
const cords=(fd.scienceCords||[]).map(d=>({...d,lineGroup:c.groups[d.line],plugGroup:c.groups[d.plug]})).filter(d=>d.lineGroup&&d.plugGroup&&d.length>0);
let down=false;
for(const d of cords){d.baseZ=d.plugGroup.position.z;d.amount=0}
function pose(d,amount){
 // Scale existing cable about ceiling anchor. Translate original socket body
 // upward by exactly the length decrease; no new socket or cable is generated.
 const min=Math.min(.18,d.length),length=min+(d.length-min)*amount;
 d.lineGroup.scale.z=length/d.length;
 d.plugGroup.position.z=d.baseZ+d.length-length;
}
for(const d of cords)pose(d,0);
const sit=ui.add('KeyF','F 앉기',()=>ui.sit());
const waterButton=ui.add('KeyQ','Q 수도',()=>{
 const target=ui.nearest(waters,a=>a.from,1.65);
 if(!target)return c.tell(waters.length?'싱크대 가까이 가세요':'원본 수도 연결 정보를 찾지 못했어요');
 const turnOn=!target.on;
 for(const [i,a] of waters.entries()){a.on=a===target&&turnOn;a.group.visible=a.on;window.GusanSocial?.publish("water"+i,a.on)}
 c.tell(turnOn?'가까운 싱크대 물 켜짐':'물 꺼짐');
});
const cordButton=ui.add('KeyC','C 전체 코드 내리기',()=>{
 if(!cords.length)return c.tell('원본 천장 코드 연결 정보를 찾지 못했어요');
 down=!down;window.GusanSocial?.publish("cord",down);cordButton.textContent=down?'C 전체 코드 올리기':'C 전체 코드 내리기';
 c.tell(down?'천장 코드 '+cords.length+'개 내리기':'천장 코드 '+cords.length+'개 올리기');
});
window.GusanSocial?.bind("cord",v=>{down=v;cordButton.textContent=v?"C 전체 코드 올리기":"C 전체 코드 내리기"});
waters.forEach((a,i)=>window.GusanSocial?.bind("water"+i,v=>{a.on=v;a.group.visible=v}));
ui.help.textContent='F 가까운 의자 · Q 가까운 싱크대 · C 천장 코드 전체';
return {update(dt,now){
 sit.textContent=c.state.seat?'F 일어나기':'F 앉기';
 waterButton.textContent=waters.some(a=>a.on)?'Q 수도 전환/끄기':'Q 수도 켜기';
 for(const a of waters)if(a.on){for(let j=0;j<a.drops.length;j++){const v=(now*.0025+j/a.drops.length)%1;a.drops[j].position.set(.008*Math.sin(j),.008*Math.cos(j),-a.len*v)}const s=.65+.35*Math.sin(now*.012);a.ring.scale.set(s,s,1)}
 for(const d of cords){d.amount+=(Number(down)-d.amount)*Math.min(1,dt*5);if(Math.abs(d.amount-Number(down))<.001)d.amount=Number(down);pose(d,d.amount)}
},reset(){
 down=false;cordButton.textContent='C 전체 코드 내리기';
 for(const a of waters){a.on=false;a.group.visible=false}
 for(const d of cords){d.amount=0;pose(d,0)}
}};
});
})(window);
