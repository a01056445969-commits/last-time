"""last-time • Firebase Realtime Database 소규모 탐방. Git과 Firebase 서버를 직접 변경하지 않음."""
from pathlib import Path
import json, re, shutil, sys, tempfile, zipfile, subprocess, os
root=Path(__file__).resolve().parent
os.chdir(root)
docs=Path('docs')
def check(ok,msg):
    if not ok:sys.exit(msg)
def read(p):return Path(p).read_text(encoding='utf8')
def write(p,s):Path(p).write_text(s,encoding='utf8')
check(root.name!='gusan-team' and Path('app.py').is_file() and (docs/'friends.js').is_file() and '먼작귀' in read(docs/'index.html'),'개인용 last-time의 app.py 옆에 설치 파일을 넣으세요.')
rules=Path('multiplayer.rules.json')
cfg=Path('firebase-web.txt')
auth="auth != null && root.child('members').child(auth.uid).val() === true"
checks={k:"newData.isNumber() && newData.val() >= -100 && newData.val() <= 100" for k in 'xyzr'}
checks.update(a="newData.isString() && newData.val().matches(/^(chiikawa|hachiware|usagi|momonga|kuri|shisa|rakko|kani)$/)",s="newData.isBoolean()",g="newData.isNumber() && newData.val() >= 0 && newData.val() < 100000000",t="newData.isNumber() && newData.val() >= now - 20000 && newData.val() <= now + 2000")
player={".write":"auth != null && auth.uid === $uid && (!newData.exists() || ("+auth+" && $room.matches(/^[a-z0-9_]{1,45}$/)))",".validate":"newData.hasChildren(['x','y','z','r','a','s','g','t'])",**{k:{".validate":v} for k,v in checks.items()},"$other":{".validate":False}}
ruletext=json.dumps({"rules":{".read":False,".write":False,"members":{"$uid":{".read":"auth != null && auth.uid === $uid"}},"rooms":{"$room":{".read":auth,"$uid":player}}}},indent=2)+'\n'
if not rules.exists():write(rules,ruletext)
check(read(rules)==ruletext,'기존 규칙 파일이 달라 중단합니다.')
if not cfg.exists():
    write(cfg,'// Firebase 웹 앱의 const firebaseConfig = { ... }; 부분만 여기에 붙여넣고 저장하세요.\n')
    print('준비 완료. firebase-web.txt를 채우고 다시 실행하세요.')
    sys.exit(0)
s=read(cfg)
check('PRIVATE KEY' not in s and 'private_key' not in s,'서비스 계정 키를 넣지 마세요.')
config={}
for k in ['apiKey','projectId','appId','databaseURL','authDomain','messagingSenderId']:
    m=re.search(r"""(?:^|[,{\s])["']?"""+k+r"""["']?\s*:\s*["']([^"'\s]+)["']""",s)
    if m:config[k]=m[1]
for k in ['apiKey','projectId','appId','databaseURL']:
    check(k in config,'firebase-web.txt에 '+k+' 값이 필요합니다. Realtime Database를 만든 뒤 웹 앱 설정을 다시 복사하세요.')
check(re.fullmatch(r'https://[a-z0-9-]+(?:\.firebaseio\.com|\.[a-z0-9-]+\.firebasedatabase\.app)/?',config['databaseURL']),'Realtime Database 주소를 확인하세요.')
check(all(re.fullmatch(r'[A-Za-z0-9_.:/-]+',v) for v in config.values()),'웹 설정의 형식을 확인하세요.')
code="// 구산고 탐방 • 승인된 기기만 같은 공간에서 서로 표시\nwindow.gusanMulti=function({T,scene,id,person,hero}){\n if(!window.addEventListener || !/^https?:$/.test(location.protocol))return\n const config=__CONFIG__\n const btn=document.createElement('button')\n btn.type='button'\n Object.assign(btn.style,{position:'fixed',left:'8px',top:'45%',padding:'9px',borderRadius:'16px',background:'#154455',color:'white',fontSize:'12px',zIndex:20})\n document.body.append(btn)\n const peers=new Map()\n let pending=false,active=false,ready=false,owner='',DB,db,me,auth,modules,epoch=0,stops=[],timer,offset=0,last='',sent=0,check=0,seq=0,was=false,pose\n function title(){btn.textContent=pending?'접속 중…':active?(ready?'멀티 '+(1+peers.size)+'명 · 끝내기':'재연결 중 · 종료'):'멀티 입장'}\n title()\n function drop(k){\n  const r=peers.get(k);if(!r)return\n  scene.remove(r.root);peers.delete(k)\n  const trash=new Set()\n  r.root.traverse(o=>{if(o.geometry)trash.add(o.geometry);if(o.material){trash.add(o.material);if(o.material.map)trash.add(o.material.map)}})\n  r.actor.dispose?.(trash);trash.forEach(o=>o.dispose?.());title()\n }\n function leave(){\n  epoch++;active=pending=ready=false;clearTimeout(timer)\n  stops.splice(0).forEach(f=>f())\n  if(me){DB.remove(me).catch(()=>{});me=null}\n  for(const k of [...peers.keys()])drop(k)\n  title()\n }\n function fail(e){\n  leave()\n  const reason=String(e?.code||e?.message||e)\n  alert('멀티 연결 실패 · '+reason.slice(0,135)+'\\n인증, 승인 목록, 데이터베이스 주소와 규칙을 확인해 주세요.')\n }\n function change(s){\n  if(!active||s.key===owner)return\n  const v=s.val(),p=Friends.find(v?.a)\n  if(!p||![v.x,v.y,v.z,v.r,v.t].every(Number.isFinite)||Date.now()+offset-v.t>30000)return drop(s.key)\n  if(peers.get(s.key)?.p!==p)drop(s.key)\n  let r=peers.get(s.key)\n  if(!r){\n   if(peers.size>=9)return\n   const g=Array.from({length:7},()=>new T.Group()),root=g[0]\n   root.scale.setScalar(.82)\n   const actor=TourActors.create(T,g,0,p,makeSchoolMascot)\n   actor.reset();root.position.set(v.x,v.y,v.z);root.rotation.z=v.r\n   scene.add(root);r={actor,g,root,p};peers.set(s.key,r);title()\n  }\n  if(r.v&&v.g!==r.v.g)r.actor.play()\n  r.v=v\n }\n function send(now,force=false){\n  if(!active||!ready||!pose||!me||(!force&&now-check<125))return\n  check=now\n  const str=JSON.stringify(pose)\n  if(!force&&str===last&&now-sent<8000)return\n  last=str;sent=now\n  const n=epoch\n  DB.set(me,{...pose,t:DB.serverTimestamp()}).catch(e=>{if(epoch===n)fail(e)})\n }\n async function join(){\n  if(active||pending)return leave()\n  pending=true;title()\n  const n=++epoch,guard=e=>{if(epoch===n)fail(e)}\n  timer=setTimeout(()=>guard(Error('연결 시간 초과')),25000)\n  try{\n   const cdn='https://www.gstatic.com/firebasejs/13.5.1/firebase-'\n   modules??=Promise.all(['app','auth','database'].map(k=>import(cdn+k+'.js')))\n   const [A,U,D]=await modules\n   if(n!==epoch)return\n   if(!db){\n    const app=A.initializeApp(config,'gusan')\n    auth=U.getAuth(app);DB=D;db=D.getDatabase(app)\n   }\n   await auth.authStateReady()\n   const user=auth.currentUser||(await U.signInAnonymously(auth)).user\n   if(n!==epoch)return\n   owner=user.uid\n   const member=await D.get(D.ref(db,'members/'+owner))\n   if(n!==epoch)return\n   if(member.val()!==true){\n    leave()\n    window.prompt('승인 대기 · 이 UID를 복사해 운영자에게 보내세요. 승인 후 같은 브라우저에서 멀티 입장을 다시 눌러 주세요.',owner)\n    return\n   }\n   const base=D.ref(db,'rooms/'+id)\n   me=D.child(base,owner)\n   active=true;pending=false;title()\n   stops.push(D.onValue(D.ref(db,'.info/serverTimeOffset'),s=>offset=s.val()||0))\n   stops.push(D.onChildAdded(base,change,guard),D.onChildChanged(base,change,guard),D.onChildRemoved(base,s=>drop(s.key),guard))\n   let version=0\n   stops.push(D.onValue(D.ref(db,'.info/connected'),async s=>{\n    const ver=++version\n    ready=false;title()\n    if(!s.val())return\n    try{\n     await D.onDisconnect(me).remove()\n     if(epoch!==n||ver!==version)return\n     clearTimeout(timer);ready=true;title();send(performance.now(),true)\n    }catch(e){guard(e)}\n   }))\n  }catch(e){guard(e)}\n }\n btn.onclick=()=>{btn.blur();join()}\n window.addEventListener('pagehide',leave)\n document.addEventListener('visibilitychange',()=>{if(document.hidden&&(pending||active))leave()})\n const round=x=>Math.round(x*100)/100\n return function(now,dt,seat,playing){\n  if(playing&&!was)seq++\n  was=playing\n  if(!active)return\n  const {x,y,z}=hero.position\n  pose={x:round(x),y:round(y),z:round(z),r:round(Math.atan2(Math.sin(hero.rotation.z),Math.cos(hero.rotation.z))),a:person.id,s:!!seat,g:seq}\n  send(now)\n  const f=1-Math.exp(-15*dt)\n  for(const [k,{root,g,actor,v}] of peers){\n   if(Date.now()+offset-v.t>30000){drop(k);continue}\n   const b=root.position,d=Math.hypot(v.x-b.x,v.y-b.y),u=d>3?1:f\n   for(const a of ['x','y','z'])b[a]+=(v[a]-b[a])*u\n   const delta=v.r-root.rotation.z\n   root.rotation.z+=Math.atan2(Math.sin(delta),Math.cos(delta))*f\n   const q=v.s?0:Math.sin(now*.014)*Math.min(.49,d*1.7)\n   g[1].rotation.x=g[5].rotation.x=-q;g[2].rotation.x=g[4].rotation.x=q\n   actor.update(now,v.s,false,-v.r,1)\n  }\n }\n}\n"
code=code.replace('__CONFIG__',json.dumps(config))
game=docs/'game.js';play=docs/'play.html';multi=docs/'gusan-multi.js'
g=read(game);p=read(play)
a='const actor=TourActors.create(T,groups,H,person,makeSchoolMascot)'
b="gesture.classList.toggle('playing',playing)"
c='<script src="game.js'
pairs=[(a,a+'\nconst net=window.gusanMulti?.({T,scene,id,person,hero})'),(b,b+'\n net?.(now,dt,seat,playing)')]
tag='<script src="gusan-multi.js"></script>'
for old,new in pairs:
    check(g.count(old)==1,'game.js 형식이 달라 중단합니다.')
    if new not in g:g=g.replace(old,new)
check(p.count(c)==1,'play.html 형식이 달라 중단합니다.')
if tag not in p:p=p.replace(c,tag+c)
check(not multi.exists() or read(multi)==code,'기존 gusan-multi.js가 다릅니다. 덮어쓰지 않았습니다.')
changes={k:v for k,v in [(game,g),(play,p),(multi,code)] if not k.exists() or read(k)!=v}
if changes:
    backup=Path.home()/'.last-time-backups';backup.mkdir(exist_ok=True)
    folder=Path(tempfile.mkdtemp(prefix='multi-',dir=backup))
    for k in changes:
        if k.exists():shutil.copy2(k,folder/k.name)
    print('백업',folder)
    try:
        for k,v in changes.items():
            write(k,v)
            if k.suffix=='.js' and shutil.which('node'):subprocess.run(['node','--check',str(k)],check=True)
    except BaseException:
        for k in changes:
            if (folder/k.name).exists():shutil.copy2(folder/k.name,k)
            elif k.exists():k.unlink()
        raise
print('멀티 설정 완료. Firebase 규칙은 콘솔에서 직접 게시하세요.')
if '--zip' in sys.argv:
    subprocess.run([sys.executable,'app.py','--build'],check=True)
    files=set('actors.js art.js broadcast_pc.html broadcast_room.js cafeteria.js campus.svg catalog.json classroom.jpg clinic.jpg computer_lab.js friends.js game.js gusan-multi.js home.css home.js index.html mascot.js play.html preview.js robots.txt three.min.js title.svg vending.js THREE-LICENSE.txt'.split())
    files.update(re.findall(r'<script src="(features/[a-zA-Z0-9_-]+\.js)',p))
    for key in json.loads(read(docs/'catalog.json')):
        check(re.fullmatch('[a-zA-Z0-9_-]+',key),'잘못된 공간 이름')
        files.add('rooms/'+key+'.json')
    files.update(['rooms/clinic.png','rooms/classroom.png'])
    for f in files:
        path=docs/f
        check(path.is_file() and path.resolve().is_relative_to(docs.resolve()),'누락된 파일 '+f)
    z=Path('gusan-play.zip');i=1
    while z.exists():i+=1;z=Path('gusan-play-'+str(i)+'.zip')
    with zipfile.ZipFile(z,'x',zipfile.ZIP_DEFLATED) as out:
        for f in sorted(files):out.write(docs/f,f)
    print(z,'에는 학교 공간 자료와 웹 설정이 포함됩니다. 허가받은 사람에게만 전달하세요.')
