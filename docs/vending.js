RoomFeatures.register(c=>c.id==='vending_room',(c,ui)=>{
 const {T,scene,groups,nodes,items,tell,H}=c
 const bins=[1.92,2.4,2.88,3.36], machines=[1.845,2.945,4.045,5.145]
 const names=['감자칩','쿠키','웨하스','크래커','팝콘','프레첼','생수','레몬','복숭아','콜라','포도','사과']
 const colors=[0xee9c24,0x995439,0xda4356,0x41ac9b,0xfaca45,0x8d5380,0x50beef,0xfbd043,0xfc827e,0xbd303a,0x865cc1,0x5cbc73]
 const panel=document.createElement('dialog')
 document.body.append(panel)
 panel.style.cssText='width:min(360px,85vw);max-height:83vh;overflow:auto;background:#102737;color:white;border:1px solid #487084;border-radius:20px;text-align:center;padding:16px'
 const pending=new Map(),empty=new Set(),pool=[]
 let machine,choice,display,timer,motion
 const box=new T.BoxGeometry(),materials=new Map()
 function part(g,x,y,z,w,d,h,color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color}))
  const p=new T.Mesh(box,materials.get(color))
  p.position.set(x,y,z);p.scale.set(w,d,h);g.add(p)
 }
 const receiver=new T.Group(),door=new T.Group()
 scene.add(receiver,door)
 part(receiver,0,0,0,.06,.23,.055,0xffffff)
 for(const y of [-.09,.09])part(receiver,0,y,-.02,.08,.07,.065,0xffffff)
 part(door,1,1.17,1.06,.065,.94,2.12,0x995737)
 part(door,1.04,1.17,1.62,.025,.32,.35,0x363639)
 part(door,1.07,1.52,.95,.09,.07,.08,0xbcc4c7)
 function close(){
  clearInterval(timer);timer=null;panel.close()
  scene.add(receiver);receiver.position.set(5.85,4.76,.98);receiver.rotation.x=0
 }
 panel.oncancel=close
 function button(label,fn,w='46%'){
  let b=document.createElement('button');b.textContent=label
  b.style.cssText='display:inline-block;position:static;width:'+w+';background:#26506a;color:white;border-radius:9px;padding:10px 2px;margin:4px;font-size:15px'
  b.onclick=fn;panel.append(b)
 }
 function input(k){
  if(timer)return
  if(machine===4){choice=(choice+k).slice(0,15);display.textContent=choice}
  else if(/^[1-6]$/.test(k)){
   choice=Number(k);display.textContent=names[choice-1+(machine>=2?6:0)]+' · '+(900+100*choice)+'원'
  }
 }
 function confirm(m1=false){
  if(timer||!panel.open)return
  if(machine===4){
   if(m1)choice='M1'
   if(!choice)return
   const start=Date.now(),update=()=>display.textContent=choice+' 연결됨 · '+Math.floor((Date.now()-start)/1000)+'초'
   update();timer=setInterval(update,500);return
  }
  if(!choice||pending.has(machine))return
  const k=choice-1+(machine>=2?6:0),i=pool.pop()??groups.length
  const g=groups[i]=new T.Group()
  scene.add(g);nodes[i]=[names[k]]
  const w=k<6?.13:.08
  part(g,0,0,.075,w,.075,.15,colors[k])
  part(g,0,0,.074,w+.003,.078,.046,0xffffdd)
  part(g,0,0,.157,k<6?w:.045,.05,.016,0xffffff)
  const p=[machines[machine]-.106,4.095,.175]
  g.position.set(...p);g.position.z=.315;items.push([i,p,.14,.09,.17]);pending.set(machine,i)
  close();motion={type:'vend',i,t:0};tell(names[k]+' 배출 중 · E로 집기')
 }
 function use(){
  const {x,y,held,v,z}=c.state
  if(held||v||z||motion||panel.open)return tell('빈손으로 바닥에서 이용하세요')
  machine=x>5.51&&y>3.63?4:machines.findIndex(a=>Math.abs(x-a)<=.55&&y>3.03)
  if(machine<0)return tell('자판기 또는 전화기 가까이 가세요')
  if(pending.has(machine))return tell('먼저 E로 상품을 집어 주세요')
  choice='';panel.replaceChildren()
  const phone=machine===4
  const title=document.createElement('strong')
  title.textContent=phone?'전화기 · 모의 통화':(machine+1)+'번 자판기 · 모의 결제'
  display=document.createElement('p');display.style.color='#75eed7'
  display.textContent=phone?'번호를 입력하거나 M1을 누르세요':'상품 번호를 선택하세요'
  panel.append(title,display)
  if(phone){
   c.hero.add(receiver);receiver.position.set(.21,.06,1.48);receiver.rotation.x=1.4
   for(let k of '123456789*0#')button(k,()=>input(k),'28%')
   button('M1',()=>confirm(true),'28%');button('지우기',erase,'28%');button('통화',()=>confirm(),'28%')
  }else{
   for(let j=0;j<6;j++)button((j+1)+' · '+names[j+(machine>=2?6:0)],()=>input(String(j+1)))
   button('결제하기 · Enter',()=>confirm(),'95%')
  }
  button(phone?'전화 끊기':'취소',close,'95%');panel.showModal()
 }
 function erase(){if(!timer){choice='';display.textContent='다시 입력하세요'}}
 window.addEventListener('keydown',e=>{
  if(!panel.open)return
  e.preventDefault();e.stopImmediatePropagation()
  if(e.repeat)return
  if(/^\d$/.test(e.key))input(e.key)
  if(e.key==='Enter')confirm()
  if(e.code==='KeyM'&&machine===4)confirm(true)
  if(e.key==='Backspace')erase()
  if(['Escape','f','F'].includes(e.key))close()
 },true)
 function eat(){
  const {held:i,x,y,v}=c.state
  if(motion||v||panel.open)return
  if(!i)return tell('먼저 E로 상품을 집으세요')
  if(!empty.has(i)){motion={type:'eat',i,t:0};return}
  const b=bins.find(b=>Math.hypot(x-1.25,y-b)<1.1)
  if(!b)return tell('파란 분리수거함 앞으로 가세요')
  motion={type:'bin',i,t:0,b,start:groups[i].position.clone()}
 }
 ui.add('KeyF','F 이용',use);ui.add('KeyC','C 섭취·버리기',eat)
 ui.help.textContent='E 상품 집기·놓기 / 1~6 선택 / Enter 결제'
 function remove(i){
  scene.remove(groups[i]);pool.push(i);empty.delete(i)
  items.splice(items.findIndex(a=>a[0]===i),1)
 }
 return {use,busy:()=>!!motion||panel.open,reset(){
  motion=null;close();pending.clear();for(const [i] of [...items])remove(i)
 },after(dt){
  const {x,y,held,mode}=c.state
  door.visible=mode<3&&(x>2.1||Math.abs(y-1.17)>.94)
  if(panel.open&&machine===4)groups[H+4].rotation.x=2.75
  for(let [m,i] of pending)if(held===i)pending.delete(m)
  if(!motion)return
  const {i,type,b,start}=motion,g=groups[i],t=Math.min(1,motion.t+=dt/(type==='vend'?.43:type==='eat'?1.2:.62)),u=Math.sin(Math.PI*t)
  if(type==='vend')g.position.z=.175+.14*(1-t*t)
  else if(type==='eat'){
   g.position.z+=.48*u;g.rotation.x=u
   groups[H+4].rotation.x+=.98*u;groups[H+1].rotation.x+=.98*u
  }else{
   g.position.copy(start).lerp(new T.Vector3(1.25,b,.58),t);g.position.z+=.61*u
   g.rotation.x=t*6.28;groups[H+4].rotation.x+=u
  }
  if(t>=.999999){if(type==="vend")g.position.z=.175
   motion=null
   if(type==='eat'){empty.add(i);nodes[i][0]='빈 포장';g.scale.z=.48;tell('분리수거함 앞에서 C')}
   if(type==='bin'){remove(i);c.release();tell('분리배출 완료')}
   c.sync()
  }
 }}
})
