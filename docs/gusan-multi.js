// 구산고 탐방 • 승인된 기기만 같은 공간에서 서로 표시
window.gusanMulti=function({T,scene,id,person,hero}){
 if(!window.addEventListener || !/^https?:$/.test(location.protocol))return
 const config={"apiKey": "AIzaSyCuLih8_X3tWBhtxyN4y6JuBXCS552jdHU", "projectId": "gusan-multiplayer", "appId": "1:891611336948:web:bb689cfe0ddf9bf7ea0ea1", "databaseURL": "https://gusan-multiplayer-default-rtdb.asia-southeast1.firebasedatabase.app", "authDomain": "gusan-multiplayer.firebaseapp.com", "messagingSenderId": "891611336948"}
 const btn=document.createElement('button')
 btn.type='button'
 Object.assign(btn.style,{position:'fixed',left:'8px',top:'45%',padding:'9px',borderRadius:'16px',background:'#154455',color:'white',fontSize:'12px',zIndex:20})
 document.body.append(btn)
 const peers=new Map()
 let pending=false,active=false,ready=false,owner='',DB,db,me,auth,modules,epoch=0,stops=[],timer,offset=0,last='',sent=0,check=0,seq=0,was=false,pose
 function title(){btn.textContent=pending?'접속 중…':active?(ready?'멀티 '+(1+peers.size)+'명 · 끝내기':'재연결 중 · 종료'):'멀티 입장'}
 title()
 function drop(k){
  const r=peers.get(k);if(!r)return
  scene.remove(r.root);peers.delete(k)
  const trash=new Set()
  r.root.traverse(o=>{if(o.geometry)trash.add(o.geometry);if(o.material){trash.add(o.material);if(o.material.map)trash.add(o.material.map)}})
  r.actor.dispose?.(trash);trash.forEach(o=>o.dispose?.());title()
 }
 function leave(){
  epoch++;active=pending=ready=false;clearTimeout(timer)
  stops.splice(0).forEach(f=>f())
  if(me){DB.remove(me).catch(()=>{});me=null}
  for(const k of [...peers.keys()])drop(k)
  title()
 }
 function fail(e){
  leave()
  const reason=String(e?.code||e?.message||e)
  alert('멀티 연결 실패 · '+reason.slice(0,135)+'\n인증, 승인 목록, 데이터베이스 주소와 규칙을 확인해 주세요.')
 }
 function change(s){
  if(!active||s.key===owner)return
  const v=s.val(),p=Friends.find(v?.a)
  if(!p||![v.x,v.y,v.z,v.r,v.t].every(Number.isFinite)||Date.now()+offset-v.t>30000)return drop(s.key)
  if(peers.get(s.key)?.p!==p)drop(s.key)
  let r=peers.get(s.key)
  if(!r){
   if(peers.size>=9)return
   const g=Array.from({length:7},()=>new T.Group()),root=g[0]
   root.scale.setScalar(.82)
   const actor=TourActors.create(T,g,0,p,makeSchoolMascot)
   actor.reset();root.position.set(v.x,v.y,v.z);root.rotation.z=v.r
   scene.add(root);r={actor,g,root,p};peers.set(s.key,r);title()
  }
  if(r.v&&v.g!==r.v.g)r.actor.play()
  r.v=v
 }
 function send(now,force=false){
  if(!active||!ready||!pose||!me||(!force&&now-check<125))return
  check=now
  const str=JSON.stringify(pose)
  if(!force&&str===last&&now-sent<8000)return
  last=str;sent=now
  const n=epoch
  DB.set(me,{...pose,t:DB.serverTimestamp()}).catch(e=>{if(epoch===n)fail(e)})
 }
 async function join(){
  if(active||pending)return leave()
  pending=true;title()
  const n=++epoch,guard=e=>{if(epoch===n)fail(e)}
  timer=setTimeout(()=>guard(Error('연결 시간 초과')),25000)
  try{
   const cdn='https://www.gstatic.com/firebasejs/13.5.1/firebase-'
   modules??=Promise.all(['app','auth','database'].map(k=>import(cdn+k+'.js')))
   const [A,U,D]=await modules
   if(n!==epoch)return
   if(!db){
    const app=A.initializeApp(config,'gusan')
    auth=U.getAuth(app);DB=D;db=D.getDatabase(app)
   }
   await auth.authStateReady()
   const user=auth.currentUser||(await U.signInAnonymously(auth)).user
   if(n!==epoch)return
   owner=user.uid
   const member=await D.get(D.ref(db,'members/'+owner))
   if(n!==epoch)return
   if(member.val()!==true){
    leave()
    window.prompt('승인 대기 · 이 UID를 복사해 운영자에게 보내세요. 승인 후 같은 브라우저에서 멀티 입장을 다시 눌러 주세요.',owner)
    return
   }
   const base=D.ref(db,'rooms/'+id)
   me=D.child(base,owner)
   active=true;pending=false;title()
   stops.push(D.onValue(D.ref(db,'.info/serverTimeOffset'),s=>offset=s.val()||0))
   stops.push(D.onChildAdded(base,change,guard),D.onChildChanged(base,change,guard),D.onChildRemoved(base,s=>drop(s.key),guard))
   let version=0
   stops.push(D.onValue(D.ref(db,'.info/connected'),async s=>{
    const ver=++version
    ready=false;title()
    if(!s.val())return
    try{
     await D.onDisconnect(me).remove()
     if(epoch!==n||ver!==version)return
     clearTimeout(timer);ready=true;title();send(performance.now(),true)
    }catch(e){guard(e)}
   }))
  }catch(e){guard(e)}
 }
 btn.onclick=()=>{btn.blur();join()}
 window.addEventListener('pagehide',leave)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&(pending||active))leave()})
 const round=x=>Math.round(x*100)/100
 return function(now,dt,seat,playing){
  if(playing&&!was)seq++
  was=playing
  if(!active)return
  const {x,y,z}=hero.position
  pose={x:round(x),y:round(y),z:round(z),r:round(Math.atan2(Math.sin(hero.rotation.z),Math.cos(hero.rotation.z))),a:person.id,s:!!seat,g:seq}
  send(now)
  const f=1-Math.exp(-15*dt)
  for(const [k,{root,g,actor,v}] of peers){
   if(Date.now()+offset-v.t>30000){drop(k);continue}
   const b=root.position,d=Math.hypot(v.x-b.x,v.y-b.y),u=d>3?1:f
   for(const a of ['x','y','z'])b[a]+=(v[a]-b[a])*u
   const delta=v.r-root.rotation.z
   root.rotation.z+=Math.atan2(Math.sin(delta),Math.cos(delta))*f
   const q=v.s?0:Math.sin(now*.014)*Math.min(.49,d*1.7)
   g[1].rotation.x=g[5].rotation.x=-q;g[2].rotation.x=g[4].rotation.x=q
   actor.update(now,v.s,false,-v.r,1)
  }
 }
}
