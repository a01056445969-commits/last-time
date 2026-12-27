(function(g){
'use strict';
g.RoomFeatures.register(c=>/studyroom|studyromm|studycafe/i.test(c.id)||/자습실|스터디카페/.test(c.meta.name),(c,ui)=>{
const T=c.T,fd=c.featureData;
const lamps=(fd.lamps||[]).map(l=>({...l,on:false,initial:false,bulb:c.groups[l.node],mats:[]}));
const lit=new T.MeshBasicMaterial({color:0xffe6b1});
const dark=new T.MeshBasicMaterial({color:0x656963});
for(const l of lamps)if(l.bulb)l.bulb.traverse(m=>{if(m.isMesh){const old=m.material;const glow=l.kind==='shared'?old.clone():null;if(glow){glow.emissive?.setHex(0xffd493);glow.emissiveIntensity=.34}l.mats.push({m,old,glow})}});
function showLamp(l){for(const {m,old,glow} of l.mats)m.material=l.kind==='shared'?(l.on?glow:old):(l.on?lit:dark)}
lamps.forEach(showLamp);
const pool=lamps.map(l=>{const p=new T.PointLight(0xffd99b,0,l.kind==='shared'?2.4:1.6,2);p.position.set(...l.position);c.scene.add(p);return p});
const fans=(fd.fans||[]).map(f=>({...f,initial:f.on,g:c.groups[f.node]})).filter(f=>f.g);
const doors=(fd.doors||[]).map(d=>({...d,opened:true,g:c.groups[d.node]})).filter(d=>d.g);
const books=new Map();
const panel=document.getElementById('book-panel');let activeNote=null;
function closeBook(){if(panel.hidden)return;panel.hidden=true;if(activeNote!==null&&books.has(activeNote))books.get(activeNote).visible=false;activeNote=null}
function bookPanel(index,pen=false){
 const key='study-note-'+c.id+'-'+index;
 panel.replaceChildren();
 const title=document.createElement('h2');title.textContent=pen?'학습 노트 · 필기':'책 펼치기 · 학습 노트';panel.append(title);
 const desc=document.createElement('p');desc.textContent='시뮬레이션용 빈 학습 노트입니다. 메모는 현재 탭에서만 저장됩니다.';panel.append(desc);
 const ta=document.createElement('textarea');ta.placeholder='학습 내용을 정리해 보세요.';
 try{ta.value=sessionStorage.getItem(key)||''}catch{}
 ta.addEventListener('input',()=>{try{sessionStorage.setItem(key,ta.value)}catch{}});
 panel.append(ta);
 const b=document.createElement('button');b.textContent='덮기 / 닫기';b.onclick=closeBook;panel.append(b);
 panel.hidden=false;activeNote=index;b.focus();
}
function book(){
 const s=c.state;let target=(s.held&&/책|book|펜|pen/i.test(c.label(s.held)))?s.held:null;
 if(!target){const i=ui.nearest(c.items.filter(([i])=>/책|book|펜|pen/i.test(c.label(i))),a=>c.position(a[0]),1.35);target=i?.[0]}
 if(!target)return c.tell('책이나 펜 가까이에서 시도하세요');
 const pen=/펜|pen/i.test(c.label(target));
 if(!pen){
   if(!books.has(target)){
    const grp=new T.Group();
    const white=new T.MeshStandardMaterial({color:0xfff8e4,roughness:1});
    for(const sign of [-1,1]){
      const page=new T.Mesh(new T.BoxGeometry(.10,.23,.008),white);
      page.position.set(sign*.048,0,.055);page.rotation.y=sign*.13;grp.add(page);
      for(let row=0;row<5;row++){const line=new T.Mesh(new T.BoxGeometry(.073,.002,.001),new T.MeshBasicMaterial({color:0xb4b3a7}));line.position.set(0,-.078+row*.032,.005);page.add(line)}
    }c.groups[target].add(grp);books.set(target,grp)
   }
   books.get(target).visible=true;
 }
 bookPanel(target,pen);c.tell(pen?'펜으로 메모할 수 있어요':'책을 펼쳤어요');
}
function seatedLamp(){
 const s=c.state;if(!s.seat)return null;
 let best=null,dist=.39;
 for(const l of lamps)for(const p of l.seatSpots||[]){const d=Math.hypot(p[0]-s.x,p[1]-s.y);if(d<dist){dist=d;best=l}}
 return best;
}
function lamp(){
 if(!c.state.seat)return c.tell('F 키로 책상 의자에 먼저 앉으세요');
 const l=seatedLamp();if(!l)return c.tell('책상 앞 의자에 앉아 주세요');
 l.on=!l.on;showLamp(l);window.GusanSocial?.publish("lamp"+lamps.indexOf(l),l.on);c.tell((l.kind==='shared'?'공용':'개인')+' 책상 조명 '+(l.on?'켜짐':'꺼짐'));
}
function fan(){const f=ui.nearest(fans,a=>c.position(a.node),1.7);if(!f)return c.tell('선풍기 가까이 가세요');f.on=!f.on;window.GusanSocial?.publish("fan"+fans.indexOf(f),f.on);c.tell(f.on?'선풍기 켜짐':'선풍기 꺼짐')}
function door(){const d=ui.nearest(doors,a=>c.position(a.node),2.2);if(!d)return c.tell('미닫이문에 가까이 가세요');d.opened=!d.opened;window.GusanSocial?.publish("door"+doors.indexOf(d),d.opened);c.tell(d.opened?'문 열기':'문 닫기')}
lamps.forEach((l,i)=>window.GusanSocial?.bind("lamp"+i,v=>{l.on=v;showLamp(l)}));
fans.forEach((f,i)=>window.GusanSocial?.bind("fan"+i,v=>{f.on=v}));
doors.forEach((d,i)=>window.GusanSocial?.bind("door"+i,v=>{d.opened=v}));
const sit=ui.add('KeyF','F 앉기',()=>ui.sit());
const lampButton=ui.add('KeyL','L 조명',lamp);ui.add('KeyG','G 선풍기',fan);ui.add('KeyO','O 문',door);ui.add('KeyB','B 책·펜',book);
ui.help.textContent='F 책상 의자에 앉기 → L 해당 책상 조명 · G 선풍기 · O 문 · B 학습';
return {key(code){if(!panel.hidden&&code==='Escape'){closeBook();return true}return false},
update(dt){
 const s=c.state;sit.textContent=s.seat?'F 일어나기':'F 앉기';const target=seatedLamp();lampButton.textContent=target?'L '+(target.on?'조명 끄기':'조명 켜기'):'L 조명 (앉아서)';
 pool.forEach((p,i)=>{p.intensity=lamps[i].on?(lamps[i].kind==='shared'?2.1:1.5):0});
 for(const f of fans)if(f.on)f.g.rotation.y+=dt*12;
 for(const d of doors){const target=new T.Vector3(...(d.opened?d.open:d.closed));const delta=target.sub(d.g.position);const dist=delta.length();if(dist>.001)d.g.position.add(delta.multiplyScalar(Math.min(1,1.65*dt/dist)))}
 if(panel.hidden&&activeNote!==null)activeNote=null;
},reset(){closeBook();for(const p of pool)p.intensity=0;for(const l of lamps){l.on=l.initial;showLamp(l)}for(const f of fans){f.on=f.initial;f.g.rotation.y=0}for(const d of doors){d.opened=true;d.g.position.set(...d.open)}for(const g of books.values())g.visible=false}};
});
})(window);
