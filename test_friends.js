// 실제 HTML에 적힌 스크립트 순서를 사용해 선택 흐름, 동작, 공간 이동을 검사한다.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const T=require(process.cwd()+'/docs/three.min.js')
const files=name=>fs.readFileSync('docs/'+name,'utf8')
const catalog=JSON.parse(files('catalog.json'))
class Element{
  constructor(name=''){
    this.tagName=name.toUpperCase();this.children=[];this.hidden=false;this.dataset={};this.style={setProperty(){}}
    this.textContent='';this.className='';this.classList={add(){},remove(){},toggle(){}}
    this.clientWidth=380;this.clientHeight=325;this.attributes={}
  }
  setAttribute(k,v){this.attributes[k]=v}
  getAttribute(k){return this.attributes[k]}
  focus(){}blur(){}addEventListener(){}remove(){}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  click(){this.onclick?.()}
  toDataURL(){return 'data:image/jpeg;base64,'}
  replaceWith(el){this.replaced=el}
  getContext(){return {createRadialGradient(){return {addColorStop(){}}},arc(){},fill(){},fillRect(){},fillText(){},ellipse(){},quadraticCurveTo(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},scale(){},translate(){}}}
}
class Renderer{
  constructor(){this.domElement=new Element('canvas');this.capabilities={getMaxAnisotropy(){return 4}}}
  setPixelRatio(){}setSize(){}setClearColor(){}render(){}dispose(){}
}
const pause=()=>new Promise(resolve=>setImmediate(resolve))
async function env(path){
  const store={},dom={},handlers={}
  const start=new URL(path,'https://example.invalid/test/')
  const location={
    get href(){return start.href},set href(v){start.href=new URL(v,start).href},
    get pathname(){return start.pathname},get search(){return start.search},get hash(){return start.hash},
    get searchParams(){return start.searchParams},toString(){return start.href}
  }
  const document={body:new Element('body'),getElementById(id){return dom[id]??=new Element(id)},createElement:n=>new Element(n),querySelectorAll:()=>Array.from({length:5},()=>new Element('button')),addEventListener(){}}
  document.getElementById("book-panel").hidden=true
  let scene,frame,time=10
  const w={console,document,location,history:{pushState(_,__,url){location.href=url}},URLSearchParams,scrollTo(){},matchMedia:()=>({matches:false}),
    sessionStorage:{getItem:key=>store[key]||null,setItem:(k,v)=>store[k]=String(v)},
    setTimeout,clearTimeout,addEventListener(k,v){handlers[k]=v},removeEventListener(){},
    THREE:{...T,WebGLRenderer:Renderer,TextureLoader:class{load(){return new T.Texture()}}},
    devicePixelRatio:1,innerWidth:1100,innerHeight:700,performance:{now:()=>time},
    requestAnimationFrame(f){frame=f;return 1},cancelAnimationFrame(){frame=null},
    async fetch(file){return {ok:true,json:async()=>JSON.parse(files(file))}}}
  w.window=w
  vm.createContext(w)
  const html=files(location.pathname.split('/').pop())
  const scripts=[...html.matchAll(/<script\s+src="([^"?]+)/g)].map(m=>m[1])
  for(const file of scripts){
    if(file==='three.min.js')continue
    if(file==='game.js'){
      const attach=w.RoomFeatures.attach
      w.RoomFeatures.attach=c=>{scene=c;return attach(c)}
    }
    vm.runInContext(files(file),w,{filename:file})
  }
  await pause()
  const draw=(ms=16)=>{time+=ms;assert(frame,'프레임 없음');frame(time)}
  const press=(code,typing=false)=>{w.onkeydown({code,target:{matches(){return typing}},preventDefault(){}});w.onkeyup({code})}
  return {dom,scene,w,draw,press,location,store}
}
async function navigation(){
  const {dom,w,location,draw,store}=await env('index.html')
  assert.equal(catalog.classroom.name,'교실');assert.equal(catalog.studyroom.name,'자습실')
  assert(files('index.html').includes('<title>먼작귀와 함께하는 구산고 탐방</title>'))
  assert.equal(dom.home.hidden,false);assert(dom.rooms.hidden&&dom.friends.hidden)
  assert.equal(dom.lineup.children.length,8)
  dom.start.click()
  assert(!dom.friends.hidden&&dom.rooms.hidden)
  assert.equal(dom.picks.children.length,8)
  const list=w.Friends.list
  assert.equal(new Set(list.map(o=>o.action)).size,8)
  for(let i=0;i<8;i++){
    const p=list[i]
    dom.picks.children[i].click()
    assert.equal(dom.picks.children.filter(b=>b.getAttribute('aria-pressed')==='true').length,1)
    assert.equal(dom.name.textContent,p.name)
    assert.equal(dom.move.textContent,p.action)
    assert(dom.standIn.hidden)
    dom.replay.click();draw();draw(480);draw(1900)
    dom.choose.click();await pause()
    assert.equal(location.hash,'#rooms')
    assert(!dom.rooms.hidden&&dom.home.hidden&&dom.friends.hidden)
    assert.equal(store['gusan-avatar'],p.id)
    assert.equal(dom.tiles.children.length,Object.keys(catalog).length)
    for(const card of dom.tiles.children)if(card.children[0].className==='tile')assert(card.children[0].replaced,card.dataset.room+' 미리보기')
    for(const a of dom.tiles.children){
      const url=new URL(a.href,location)
      assert.equal(url.searchParams.get('avatar'),p.id)
      assert.equal(url.searchParams.get('room'),a.dataset.room)
      assert(a.children.some(child=>child.textContent===catalog[a.dataset.room].name))
    }
    dom.again.click()
  }
  dom.homeLink.click();assert.equal(dom.home.hidden,false)
  console.log('PASS 시작 → 캐릭터 8명과 동작 미리보기 → '+Object.keys(catalog).length+'개 공간 → 캐릭터 변경')
  return list
}
async function gameplay(list){
  const poses=new Set()
  for(const [i,person] of list.entries()){
    const id=['classroom','clinic','science_lab','studyroom'][i%4]
    const {w,dom,scene:C,draw,press,location}=await env('play.html?room='+id+'&avatar='+person.id)
    draw()
    assert.equal(C.hero.userData.avatar,person.id)
    assert.equal(dom.moveName.textContent,person.action)
    assert.equal(dom.area.textContent,id==='classroom'?'교실':id==='clinic'?'진료 공간':catalog[id].name)
    const body=C.hero.getObjectByName('friend-body'),head=C.hero.getObjectByName('friend-head')
    const old=C.hero.position.clone()
    press('KeyZ',true);draw();assert(!C.hero.userData.performing)
    press('Digit1');press('KeyZ');draw();assert.equal(C.state.mode,2)
    assert(C.hero.userData.performing)
    draw(650);C.hero.updateMatrixWorld(true)
    poses.add([...body.matrix.elements,...head.matrix.elements].map(v=>v.toFixed(4)).join('/'))
    assert(C.hero.position.distanceTo(old)<.0001)
    assert(head.matrixWorld.elements.every(Number.isFinite))
    draw(1500);assert(!C.hero.userData.performing)
    dom.gesture.click();draw();assert(C.hero.userData.performing)
    press('KeyR');draw();assert(!C.hero.userData.performing)
    assert.equal(new URL(dom.other.href,location).searchParams.get('avatar'),person.id)
    press('Escape')
    assert.equal(location.hash,'#rooms')
    assert.equal(location.searchParams.get('avatar'),person.id)
    assert.equal(w.Friends.fromURL('?avatar=unknown').id,person.id)
  }
  assert.equal(poses.size,8)
  const fallback=await env('play.html?room=classroom&avatar=unknown')
  assert.equal(fallback.scene.hero.userData.avatar,list[0].id)
  console.log('PASS 서로 다른 3D 자세 8종, Z와 터치 버튼, 입력 보호, 초기화, 교실·자습실 표시, 이동 중 선택 유지')
}
navigation().then(gameplay).catch(e=>{console.error(e);process.exitCode=1})
