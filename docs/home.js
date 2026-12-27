(function(){
'use strict'
const $=id=>document.getElementById(id)
const {list,find,portrait,remember,fromURL}=Friends
let chosen=fromURL(location.search),scene=null,loaded=false,serial=0
const buttons=new Map()
for(const [i,key] of ['rakko','shisa','usagi','chiikawa','hachiware','momonga','kani','kuri'].entries()){
  const holder=document.createElement('div')
  holder.className='companion';holder.style.setProperty('--wait',(-.37*i)+'s')
  holder.innerHTML=portrait(find(key));$('lineup').append(holder)
}
for(const friend of list){
  const b=document.createElement('button')
  b.className='pick';b.type='button';b.setAttribute('aria-label',friend.name+' · '+friend.action)
  b.style.setProperty('--tint',friend.tint)
  b.innerHTML=portrait(friend)+'<span>'+friend.name+'</span>'
  b.onclick=()=>pick(friend)
  buttons.set(friend.id,b);$('picks').append(b)
}
// 하나의 WebGL 컨텍스트만 돌려 쓰고, 캐릭터를 바꾸면 이전 재질과 텍스처를 반납한다.
function studio(){
  const T=window.THREE,box=$('stage')
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2))
  renderer.setClearColor(0,0)
  const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.02,8)
  camera.up.set(0,0,1);camera.position.set(.05,3,.95);camera.lookAt(0,0,.624)
  const light=new T.DirectionalLight(0xfff5e9,1.65);light.position.set(2,4,5)
  world.add(light,new T.HemisphereLight(0xfff9ef,0xfff2f2,1.65))
  box.append(renderer.domElement)
  let actor,root,frame,finish=0
  function clean(){
    cancelAnimationFrame(frame)
    if(!root)return
    world.remove(root)
    const trash=new Set()
    root.traverse(obj=>{
      if(obj.geometry)trash.add(obj.geometry)
      if(obj.material){trash.add(obj.material);if(obj.material.map)trash.add(obj.material.map)}
    })
    actor.dispose?.(trash)
    trash.forEach(asset=>asset.dispose())
  }
  function size(){
    const w=Math.max(box.clientWidth,1),h=Math.max(box.clientHeight,1)
    const v=Math.max(.84,.73*h/w)
    camera.top=v;camera.bottom=-v;camera.left=-v*w/h;camera.right=-camera.left
    camera.updateProjectionMatrix();renderer.setSize(w,h,false)
    renderer.render(world,camera)
  }
  function step(now){
    actor.update(now,false,false,Math.PI,2)
    renderer.render(world,camera)
    if(now<finish)frame=requestAnimationFrame(step)
  }
  function play(){
    cancelAnimationFrame(frame);actor.play()
    finish=performance.now()+1990
    frame=requestAnimationFrame(step)
  }
  function show(person){
    clean()
    const groups=Array.from({length:7},()=>new T.Group())
    root=groups[0];root.scale.setScalar(.82);world.add(root)
    actor=TourActors.create(T,groups,0,person,makeSchoolMascot)
    actor.reset();actor.update(performance.now(),false,false,Math.PI,2)
    size()
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)play()
  }
  window.addEventListener('resize',size)
  return {show,play,dispose(){clean();window.removeEventListener('resize',size);renderer.dispose();renderer.domElement.remove()}}
}
let canPreview=true,fallbackTimer
function standIn(){
  const p=$('standIn')
  p.hidden=false;p.innerHTML=portrait(chosen)
  p.classList.remove('play')
  void p.offsetWidth
  p.classList.add('play')
  clearTimeout(fallbackTimer)
  fallbackTimer=setTimeout(()=>p.classList.remove('play'),1350)
}
function pick(person){
  chosen=person
  $('name').textContent=person.name
  $('origin').textContent=person===list[0]?'기존 캐릭터':''
  $('move').textContent=person.action
  $('replay').setAttribute('aria-label',person.action+' 다시 보기')
  $('display').style.setProperty('--tint',person.tint)
  for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===person.id))
  if(canPreview){
    try{
      if(!scene)scene=studio()
      scene.show(person);$('standIn').hidden=true
      return
    }catch(err){scene?.dispose();scene=null;canPreview=false;console.warn('캐릭터 그림으로 표시합니다.',err)}
  }
  standIn()
}
$('replay').onclick=()=>scene?scene.play():standIn()
const basics={
  clinic:['1F','진료 공간과 휴게실, 사무실을 둘러봐.'],
  classroom:['2F','자리에 앉고 선풍기를 켜거나 교탁에 휴대폰을 제출해 봐.']
}
function element(tag,text,className){
  const el=document.createElement(tag)
  if(text)el.textContent=text
  if(className)el.className=className
  return el
}
const mode=()=>new URLSearchParams(location.search).get('multi')==='1'?'&multi=1':''
function link(card){card.href='play.html?room='+encodeURIComponent(card.dataset.room)+'&avatar='+chosen.id+mode()}
async function rooms(){
  $('selected').innerHTML=portrait(chosen)+'<span>'+chosen.name+'</span>'
  $('selected').style.setProperty('--tint',chosen.tint)
  if(loaded){for(const tile of $('tiles').children)link(tile);return}
  const current=++serial
  $('notice').hidden=false;$('notice').textContent='공간을 불러오고 있어.'
  try{
    const response=await fetch('catalog.json',{cache:'no-store'})
    if(!response.ok)throw Error('catalog')
    const catalog=await response.json()
    if(current!==serial)return
    $('tiles').replaceChildren()
    for(const [id,meta] of Object.entries(catalog)){
      const card=element('a',null,'room')
      card.dataset.room=id;link(card)
      const fixed=Object.hasOwn(basics,id)
      const [floor,info]=fixed?basics[id]:[meta.floor,meta.description]
      const tile=fixed?element('img'):element('div',meta.name,'tile')
      if(fixed){tile.alt=meta.name+' 미리보기';tile.src=id+'.jpg'}
      card.append(tile)
      if(floor&&!['미지정','미확인'].includes(floor))card.append(element('span',floor,'floor'))
      card.append(element('h3',meta.name),element('p',info||''))
      $('tiles').append(card)
      if(!fixed)window.RoomPreview?.schedule(id,meta,tile)
    }
    loaded=true;$('notice').hidden=true
  }catch(err){$('notice').textContent='공간 목록을 열지 못했어. app.py로 서버를 실행하거나 단일 HTML 파일을 열어 줘.'}
}
function show(){
  $('roomHeading').textContent=mode()?'멀티 · 어디로 갈까?':'어디로 갈까?'
  const screen=location.hash==='#rooms'?'rooms':location.hash==='#friends'?'friends':'home'
  for(const page of ['home','friends','rooms'])$(page).hidden=page!==screen
  if(screen!=='friends'){scene?.dispose();scene=null}
  if(screen==='friends'){pick(chosen);$('pickHeading').focus({preventScroll:true})}
  if(screen==='rooms'){
    chosen=fromURL(location.search);remember(chosen);rooms()
    $('roomHeading').focus({preventScroll:true})
  }
  window.scrollTo(0,0)
}
function go(page,flag=mode()){
  const query=page==='home'?'':'?avatar='+chosen.id+flag+'#'+page
  history.pushState(null,'',location.pathname+query)
  show()
}
$('start').onclick=()=>go('friends','')
$('together').onclick=()=>go('friends','&multi=1')
$('homeLink').onclick=$('restart').onclick=()=>go('home')
$('choose').onclick=()=>{remember(chosen);go('rooms')}
$('again').onclick=$('selected').onclick=()=>go('friends')
window.addEventListener('popstate',show)
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'&&location.hash)go(location.hash==='#rooms'?'friends':'home')
  if(e.code==='KeyZ'&&!$('friends').hidden)$('replay').click()
  if(e.key==='Enter'&&!$('home').hidden&&e.target.tagName!=='BUTTON')$('start').click()
})
show()
})()

