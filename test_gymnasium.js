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
function gym({C,key,advance,here,close,dom,attached}){
  const [shot,sit]=dom['room-tools'].children[0].children
  const reset=()=>key('R',2)
  const aim=angle=>{
    C.canvas.onpointerdown({clientX:0,clientY:0,pointerId:1})
    C.canvas.onpointermove({clientX:angle/.007,clientY:0,pointerId:1})
    C.canvas.onlostpointercapture()
    advance(1)
  }
  reset()
  assert.equal(C.items.length,4)
  assert.equal(dom.area.textContent,'체육관')
  for(let i of [1,2,3,4]){
    key('Digit'+i,1);assert.equal(C.state.mode,i)
    assert(C.camera.position.toArray().every(Number.isFinite))
  }
  reset();key('Z',1);advance(19);assert(C.hero.userData.performing)
  reset();key('S',110);assert(C.state.y<4.6,'입구')
  key('W',110);assert(C.state.y>7.7)
  here(18.73,7.36);key('S',214);assert(C.state.y<.55)
  key('W',200);assert(C.state.y>6.83)
  for(const y of [14.33,22.33,30.33]){
    here(8.39,y);key('Space',1);key('D',85)
    assert(C.state.x>9.62&&C.state.x<9.70,'네트 '+C.state.x)
    close(C.state.z,0)
  }
  for(const y of [9.31,35.51]){
    here(8.38,y);key('D',82);assert(C.state.x>10.85,'옆길')
  }
  for(const y of [15.195,29.465]){
    here(18.65,y);key('D',75)
    assert(C.state.x>20.95,'계단 '+y+' '+C.state.x);close(C.state.z,.72)
    key('A',85);advance(25);close(C.state.z,0);assert(C.state.x<18.88)
  }
  here(19.01,22.33);key('D',26);assert(C.state.x<19.7&&C.state.x>19.51)
  key('Space',1);key('D',57);assert(C.state.x>20.7);close(C.state.z,.72)
  for(const [i,[x,y]] of C.items){
    reset();here(x,y-.84);key('E',1);assert.equal(C.state.held,i,C.label(i))
    here(3.79,16.83);key('E',1);assert.equal(C.state.held,0)
    assert(C.groups[i].position.y>C.state.y+.4)
  }
  for(const [x,y] of [[7.37,35.801],[16.287,37.424]]){
    reset();here(x,y);key('C',2);key('Space',1);key('W',20)
    assert(C.state.seat,'자리 '+x);close(C.state.x,x)
    assert(C.state.y>y+.69);sit.onclick();advance(1)
    assert(!C.state.seat);close(C.state.y,y)
  }
  for(const side of [-1,1]){
    reset();here(5.37,10.86);key('Digit1',1)
    key('F',1);assert(!attached.stats().flight)
    if(side===1){
      dom.use.onclick();advance(1)
      assert.equal(C.label(C.state.held),'농구공')
      here(14.33,10.86)
    }
    aim(side*Math.PI/2)
    assert.equal(shot.textContent,'F 슛 준비')
    if(side===1)shot.onclick()
    else key('F',1)
    assert(attached.stats().flight)
    assert.equal(C.state.held,0)
    key('E',1);assert.equal(C.state.held,0)
    advance(133);assert.equal(attached.stats().score,1)
    advance(221);assert(!attached.stats().flight)
    assert.equal(attached.stats().score,1)
  }
  reset();here(5.37,10.86);aim(-Math.PI/2);key('F',18)
  assert(attached.stats().flight)
  reset();advance(155)
  assert(!attached.stats().flight&&!attached.stats().score&&!C.state.held)
  for(const [i,[x,y]] of C.items){close(C.groups[i].position.x,x);close(C.groups[i].position.y,y)}
  console.log('PASS 체육관 · 네트 3개, 양옆 통과, 무대 양쪽 계단과 점프, 소품 4개, 의자와 벤치, 양쪽 슛, 터치 버튼 이벤트, 득점과 초기화')
}
run('gymnasium',gym).catch(e=>{console.error(e);process.exitCode=1})
