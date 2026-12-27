// 구산고 탐방 · 공간별 자동 채널
window.gusanMulti=function({T,scene,id,person,hero}){
 if(!window.addEventListener || !/^https?:$/.test(location.protocol))return
 const config={"apiKey": "AIzaSyCuLih8_X3tWBhtxyN4y6JuBXCS552jdHU", "projectId": "gusan-multiplayer", "appId": "1:891611336948:web:bb689cfe0ddf9bf7ea0ea1", "databaseURL": "https://gusan-multiplayer-default-rtdb.asia-southeast1.firebasedatabase.app", "authDomain": "gusan-multiplayer.firebaseapp.com", "messagingSenderId": "891611336948"}
 if(new URLSearchParams(location.search).get('multi')!=='1')return
 const btn=document.createElement('button')
 btn.type='button'
 Object.assign(btn.style,{position:'fixed',left:'8px',top:'45%',padding:'9px',borderRadius:'16px',background:'#154455',color:'white',fontSize:'12px',zIndex:20})
 document.body.append(btn)
 const peers=new Map()
 let pending=false,active=false,ready=false,owner='',DB,db,me,auth,modules,epoch=0,stops=[],timer,offset=0,last='',sent=0,check=0,seq=0,was=false,pose
 let channel=0,slot='',resume=true
 function title(){btn.textContent=pending?'배정 중 · 취소':active?channel+'번 방 · '+(1+peers.size)+'/8명 · 나가기':'멀티 재입장'}
 title()
 function drop(k){
  const r=peers.get(k);if(!r)return
  scene.remove(r.root);peers.delete(k)
  const trash=new Set()
  r.root.traverse(o=>{if(o.geometry)trash.add(o.geometry);if(o.material){trash.add(o.material);if(o.material.map)trash.add(o.material.map)}})
  r.actor.dispose?.(trash);trash.forEach(o=>o.dispose?.());title()
 }
 function leave(){
  window.GusanSocial?.leave();
  epoch++;active=pending=ready=false;clearTimeout(timer)
  stops.splice(0).forEach(f=>f())
  const leftAt=epoch
  const close=()=>{if(db&&leftAt===epoch)DB.goOffline(db)}
  if(me){DB.remove(me).catch(()=>{}).finally(close);me=null;setTimeout(close,900)}
  else close()
  for(const k of [...peers.keys()])drop(k)
  title()
 }
 function fail(e){
  resume=false;leave()
  const reason=String(e?.code||e?.message||e)
  alert('멀티 연결 실패 · '+reason.slice(0,135)+'\n혼자 탐방할 수 있어요. 잠시 후 멀티 재입장을 눌러 주세요.')
 }
 function change(s){
  if(!active||s.key===slot)return
  const v=s.val(),p=Friends.find(v?.a)
  if(!p||![v.x,v.y,v.z,v.r,v.t].every(Number.isFinite)||Date.now()+offset-v.t>30000)return drop(s.key)
  if(peers.get(s.key)?.p!==p)drop(s.key)
  let r=peers.get(s.key)
  if(!r){
   if(peers.size>=7)return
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
  if(!active||!ready||!pose||!me||(!force&&now-check<200))return
  check=now
  const str=JSON.stringify(pose)
  if(!force&&str===last&&now-sent<8000)return
  last=str;sent=now
  const n=epoch
  DB.set(me,{...pose,u:owner,t:DB.serverTimestamp()}).catch(e=>{if(epoch===n)fail(e)})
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
   D.goOnline(db)
   await auth.authStateReady()
   const user=auth.currentUser||(await U.signInAnonymously(auth)).user
   if(n!==epoch)return
   owner=user.uid
   stops.push(D.onValue(D.ref(db,'.info/serverTimeOffset'),s=>offset=s.val()||0))
   let seen=false
   stops.push(D.onValue(D.ref(db,'.info/connected'),s=>{
    if(n!==epoch)return
    if(s.val())seen=true
    else if(seen){leave();resume=true;if(!document.hidden)setTimeout(()=>{if(resume&&!pending&&!active&&!document.hidden)join()},2000)}
   }))
   for(let ch=1;ch<=13&&n===epoch;ch++){
    const base=D.ref(db,'tour2/'+id+'/c'+ch)
    const data=(await D.get(base)).val()||{}
    if(n!==epoch)return
    const free=Array.from({length:8},(_,i)=>'s'+i).filter(k=>!data[k]||data[k].t<Date.now()+offset-30000)
    while(free.length&&n===epoch){
     const k=free.splice(Math.floor(Math.random()*free.length),1)[0]
     const target=D.child(base,k)
     const result=await D.runTransaction(target,old=>{
      if(n!==epoch||old&&old.t>=Date.now()+offset-30000)return
      const {x,y,z}=hero.position
      return {x,y,z,r:0,s:false,g:seq,a:person.id,u:owner,t:D.serverTimestamp()}
     },{applyLocally:false})
     if(!result.committed)continue
     if(n!==epoch){D.remove(target).catch(()=>{});return}
     me=target;slot=k;channel=ch
     await D.onDisconnect(target).remove()
     if(n!==epoch)return
     clearTimeout(timer);active=ready=true;pending=false;title()
     stops.push(D.onChildAdded(base,change,guard),D.onChildChanged(base,change,guard),D.onChildRemoved(base,s=>drop(s.key),guard))
     send(performance.now(),true)
     window.GusanSocial?.join({D,db,id,channel:ch,slot:k,owner,hero,peers,T,offset:()=>offset});
     return
    }
   }
   guard(Error('모든 방이 가득 찼어요.'))
  }catch(e){guard(e)}
 }
 btn.onclick=()=>{btn.blur();resume=!(active||pending);join()}
 window.addEventListener('pagehide',leave)
 function restore(){if(!document.hidden&&resume&&!active&&!pending)join()}
 window.addEventListener('pageshow',restore)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else restore()})
 restore()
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

