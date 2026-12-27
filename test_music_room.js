// Node에서 공통 입력과 물리를 한 프레임씩 검사한다. 브라우저 화질은 별도로 확인한다.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const T=require(process.cwd()+'/docs/three.min.js')
async function run(id,check){
  const dom={}; let C,frame,time=1,attached,painted=[]
  class El {
    constructor(name=''){this.tagName=name;this.style={};this.dataset={};this.children=[];this.classList={toggle(){}};this.hidden=false;this.textContent=''}
    append(...ch){this.children.push(...ch)}
    replaceChildren(...ch){this.children=ch}
    addEventListener(){}
    setAttribute(){}
    blur(){} setPointerCapture(){}
    getContext(){return {createRadialGradient(){return {addColorStop(){}}},arc(){},fill(){},fillRect(){},fillText(txt){painted.push(txt)},ellipse(){},quadraticCurveTo(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},scale(){},translate(){}}}
  }
  class Renderer{
    constructor(){this.domElement=new El()}
    setPixelRatio(){}setSize(){}setClearColor(){}render(){}
  }
  const document={body:new El('body'),getElementById(id){return dom[id]??=new El(id)},createElement:name=>new El(name),querySelectorAll:()=>Array.from({length:5},()=>new El('button')),addEventListener(){}}
  document.getElementById("book-panel").hidden=true
  const g={THREE:{...T,WebGLRenderer:Renderer},document,location:{search:'?room='+id},console,URLSearchParams,
    innerWidth:1200,innerHeight:800,devicePixelRatio:1,performance:{now:()=>time},
    requestAnimationFrame(fn){frame=fn},fetch:async url=>({json:async()=>JSON.parse(fs.readFileSync('docs/'+url,'utf8'))}),
    sessionStorage:{getItem(){return null},setItem(){}}}
  g.window=g
  vm.createContext(g)
  // HTML과 같은 순서로 실제 기능을 등록한다. 그리기와 DOM만 모의 처리한다.
  const html=fs.readFileSync('docs/play.html','utf8')
  const scripts=[...html.matchAll(/<script\s+src="([^"?]+)/g)].map(m=>m[1])
  for(const file of scripts){
    if(file==='three.min.js')continue
    if(file==='game.js'){
      const attach=g.RoomFeatures.attach
      g.RoomFeatures.attach=c=>{C=c;return attached=attach(c)}
    }
    vm.runInContext(fs.readFileSync('docs/'+file,'utf8'),g,{filename:file})
  }
  const advance=(n=1)=>{for(let i=0;i<n;i++){time+=1000/60;frame(time)}}
  function key(k,n=0){
   const e={target:{matches:()=>false},code:k.length===1?'Key'+k:k,preventDefault(){}}
   g.onkeydown(e);advance(n);g.onkeyup(e)
  }
  function close(a,b){assert.ok(Math.abs(a-b)<.025,a+' != '+b)}
  function here(x,y){C.sportMove(x,y);advance(20);close(C.state.x,x);close(C.state.y,y)}
  await new Promise(resolve=>setImmediate(resolve))
  assert(attached&&frame, id+' 기능 연결 실패')
  check({C,advance,key,here,close,document,painted,dom,attached})
}
function music({C,key,advance,here,close,dom}){
  const {state:s,items,groups,nodes,featureData:fd}=C
  const [sit,fan]=dom['room-tools'].children[0].children
  const reset=()=>key('R',2)
  const turn=angle=>{
    C.canvas.onpointerdown({clientX:0,clientY:0,pointerId:1})
    C.canvas.onpointermove({clientX:angle/.007,clientY:0,pointerId:1})
    C.canvas.onlostpointercapture();advance(2)
  }
  advance(2)
  assert.equal(dom.area.textContent,'음악실')
  assert.equal(items.length,45)
  assert.equal(fd.seats.length,33)
  assert.equal(fd.fans.length,2)
  const doors=groups.filter((_,i)=>nodes[i][0]==='slider')
  assert.equal(doors.length,2)
  reset();close(C.state.x,4.94);close(C.state.y,3.12)
  for(const n of [1,2,3,4]){
    key('Digit'+n,1);assert.equal(C.state.mode,n)
    assert(C.camera.position.toArray().every(Number.isFinite))
  }
  reset();key('Z',6);assert(C.hero.userData.performing)
  reset();key('W',60);close(C.state.y,5.22)
  here(6.23,10.24);key('D',40)
  assert(C.state.x>7.34&&C.state.x<7.38)
  close(doors[0].position.y,9.01);close(doors[1].position.y,11.47)
  key('A',60);advance(35);close(doors[0].position.y,9.83);close(doors[1].position.y,10.65)
  here(3.82,10.58);key('W',78);assert(C.state.y>13.2);close(C.state.z,.24)
  key('S',78);close(C.state.z,0);close(C.state.y,10.58)
  here(1.42,10);key('S',23);close(C.state.y,9.452)
  key('Space',1);key('S',16);advance(56);close(C.state.z,.8)
  reset()
  const chairs=items.filter(([i])=>C.label(i)==='의자')
  for(const [idx,[x,y]] of chairs.slice(0,30)){
    here(x,y-.456);key('F',2)
    assert(C.state.seat,'착석 '+idx)
    close(C.state.x,x);close(C.state.y,y)
    sit.onclick();advance(1);assert(!C.state.seat);close(C.state.y,y-.456)
  }
  for (const [index,dx] of [[30,.50],[31,.5],[32,-.5]]) {
    const [i,[x,y,z]]=chairs[index]
    here(x+dx,y);close(C.state.z,z);key('F',2)
    assert(C.state.seat,'별도 의자 '+i);close(C.state.x,x);close(C.state.y,y)
    key('F',1);assert(!C.state.seat);close(C.state.z,z)
  }
  for(const [label,x,y] of [['의자',4.132,2.964],['악보',3.285,2.91],['연필',4.75,2.22]]){
    reset();here(x,y);key('E',1);const i=C.state.held;assert.equal(C.label(i),label)
    here(3.64,10.32);key('E',1);assert(!C.state.held);close(groups[i].position.z,0)
    dom.use.onclick();advance(1);assert.equal(C.state.held,i)
    here(.23,7.55);key('Digit1',1);turn(-Math.PI/2);key('E',1)
    assert.equal(C.state.held,i)
  }
  reset();here(3.285,2.91);dom.use.onclick();advance(1);const book=C.state.held
  here(3.44,9.65);key('Digit1',1);turn(Math.PI);key('E',1)
  assert(!C.state.held);close(groups[book].position.z,.8)
  reset();key('G',5)
  for(const f of fd.fans)assert(groups[f.node].rotation.z>.08)
  const angle=groups[fd.fans[0].node].rotation.z
  fan.onclick();advance(20);close(groups[fd.fans[0].node].rotation.z,angle)
  reset()
  for(const f of fd.fans)close(groups[f.node].rotation.z,0)
  for(const [i,[x,y,z]] of items){
    const p=groups[i].position;close(p.x,x);close(p.y,y);close(p.z,z)
  }
  console.log('PASS 음악실 · 33석 착석, 45개 소품 원위치, 악보·연필·의자 이동, 선풍기 2대, 문, 단상과 점프, 4시점, 고유 동작')
}
run('music_room',music).catch(e=>{console.error(e);process.exitCode=1})
