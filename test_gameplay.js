// Node에서 공통 입력과 물리를 한 프레임씩 검사한다. 브라우저 화질은 별도로 확인한다.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const T=require(process.cwd()+'/docs/three.min.js')
async function run(id,check){
  const dom={}; let C,frame,time=1,attached,painted=[]
  class El {
    constructor(name=''){this.tagName=name;this.style={};this.children=[];this.classList={toggle(){}};this.hidden=false;this.textContent=''}
    append(...ch){this.children.push(...ch)}
    replaceChildren(...ch){this.children=ch}
    addEventListener(){}
    setAttribute(){}
    blur(){}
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
  check({C,advance,key,here,close,document,painted,dom,attached,model:id==="auditorium"?g.AuditoriumStage.surface(C.featureData.auditorium):null})
}
function sports({C,key,close}){
  key('Digit5',1)
  close(C.state.x,7.35);close(C.state.y,10.18)
  key('E',1);assert.equal(C.label(C.state.held),'풋살공')
  key('Digit6',1);close(C.state.x,7.35)
  key('F',1);assert.equal(C.state.held,0)
  key('Digit6',1)
  close(C.state.x,19.88);close(C.state.y,2.8)
  key('C',1);assert(C.state.seat)
  key('C',1);assert(!C.state.seat)
  key('Digit7',1)
  close(C.state.x,29.13);close(C.state.y,21.15)
  key('E',1);assert.equal(C.label(C.state.held),'농구공')
  key('F',1);assert.equal(C.state.held,0)
  key('R',1);close(C.state.x,7.35);close(C.state.y,10.18)
  for (const [i,start] of C.items)assert.deepEqual(C.groups[i].position.toArray(),start)
  console.log('PASS 체육공간 5·6·7 이동, 공 집기, 킥·슛, 벤치 착석, 초기화')
}
function auditorium({C,advance,key,here,close,document,painted,dom,attached,model}){
 advance()
 const part=n=>C.groups[C.nodes.findIndex(row=>row[0]===n)]
 const screen=part('av-screen'),surface=screen.children.find(m=>m.geometry?.type==='PlaneGeometry')
 const monitor=C.group.children.find(m=>m.geometry?.type==='PlaneGeometry')
 assert(surface&&monitor&&surface.material===monitor.material)
 assert.equal(C.featureData.seats.length,60)
 assert.equal(C.items.length,3)
 assert.equal(dom.area.textContent,'시청각실')
 close(C.state.x,7.31);close(C.state.y,2.68)
 for(let i=1;i<=4;i++){key('Digit'+i,1); assert.equal(C.state.mode,i);assert.equal(C.groups[2].visible,i<3);assert.equal(part('av-outline').visible,i>=3)}
 key('R',1)
 key('W',112);key('D',140)
 close(C.state.x,12.21)
 key('F');assert.equal(document.body.children.at(-1).hidden,false)
 key('F');assert.equal(document.body.children.at(-1).hidden,true)
 key('E',1);assert.equal(C.label(C.state.held),'리모컨')
 key('A',140);key('S',95);close(C.state.x,7.31);key('C',1);assert(C.state.seat)
 key('N',1);assert(painted.includes('지구를 도는 힘'))
 key('B',1);assert(painted.includes('인공위성의 원리'))
 key('V',12);assert(painted.includes('재생 중'));const v=monitor.material.map.version
 advance(30);assert(monitor.material.map.version>v)
 key('V',1);assert(painted.includes('일시 정지'))
 key('T',1);assert(painted.includes('시청각실 컴퓨터'))
 key('J');assert(surface.material!==monitor.material)
 key('J');assert(surface.material===monitor.material)
 key('I');assert(surface.material.map!==monitor.material.map);key('I');assert(!surface.material.map);key('I')
 key('P');assert(surface.material!==monitor.material);key('P');assert(surface.material===monitor.material)
 key('K',60);assert(!surface.visible);assert(screen.scale.z<.01)
 key('K',60);assert(surface.visible);assert.equal(screen.scale.z,1)
 const sun=C.scene.children.find(n=>n.isDirectionalLight),bright=sun.intensity
 key('L',1);assert(sun.intensity<bright);key('M',1);assert.match(dom.hint.textContent,/음악/)
 key('C',1);assert(!C.state.seat)
 key('E',1);assert.equal(C.state.held,0)
 key('R',1);assert.equal(sun.intensity,bright)
 console.log('PASS 4 views, continuous walk to lectern, zoom, remote, seated slides, monitor, video, screen, projector, audio and lighting, reset')
 for(let x of [2.12,9.74]){
   here(x,.72);key('S',72);assert(C.state.y< -1.35);key('W',60);assert(C.state.y>.6)
 }
 here(13.79,7.6);key('W',39);assert(C.state.y>8.92);key('A',30);key('M',1);assert.match(dom.hint.textContent,/음악/);key('D',30);key('S',39);close(C.state.y,7.6)
 for(const x of [3.15,10.47]){
   here(x,6.94);key('W',42);close(C.state.z,.50);key('S',46);advance(10);close(C.state.z,0)
 }
 here(3.15,6.94);key('W',70);key('A',42);assert(C.state.x<2);close(C.state.z,.5)
 key('D',42);assert(C.state.x>3)
 here(7.31,7.18);key('W',30);assert(C.state.y<7.81)
 key('Space');key('W',28);advance(36);close(C.state.z,.5)
 here(6.18,6.91);key('S',20);assert(C.state.y>6.5)
 key('Space');key('S',12);advance(54);close(C.state.z,.46)
 for(let [x,name] of [[1.716,'마이크'],[.858,'안내 책자']]){
    here(x,7.45);key('E',1);assert.equal(C.label(C.state.held),name)
    key('F',1);key('S',26);key('E',1);assert.equal(C.state.held,0)
 }
 console.log('PASS 4 doors, stairs, stage jump, seat collision and landing, microphone, guide')
 const {floor,edge,support,elevation,stage}=model
 const exact=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<=eps,a+' != '+b)
 const {rise,frontY,rearY}=C.featureData.auditorium
 const mesh=C.group.getObjectByName('av-curved-stage')
 assert(mesh&&mesh.geometry.index.count>1000)
 C.scene.updateMatrixWorld(true)
 const ray=new T.Raycaster(),down=new T.Vector3(0,0,-1)
 function topOf(obj,x,y){
   ray.set(new T.Vector3(x,y,2),down)
   const hit=ray.intersectObject(obj,true)[0]
   assert(hit,'교차점 누락 '+[x,y])
   return hit.point.z
 }
 exact(edge(stage.left),stage.shoulder);exact(edge(stage.right),stage.shoulder)
 exact(edge(7.31),stage.tip)
 for(let j=0;j<=40;j++){
   const x=7.31+(stage.right-7.31)*j/40
   exact(edge(x),edge(14.62-x))
   if(j)assert(edge(x)>edge(x-.01))
   if(j<40){
     exact(topOf(mesh,x,edge(x)+.003),.5,.001)
     exact(elevation(x,edge(x)+.003),.5)
     assert(elevation(x,edge(x)-.003)<.5)
   }
 }
 for(const x of stage.stairs){
   for(const dx of [-.52,0,.52]){
     for(let j=0;j<3;j++){
       const y=edge(x+dx)+.10-j*stage.tread
       exact(topOf(mesh,x+dx,y),elevation(x+dx,y),.001)
       exact(elevation(x+dx,y),(3-j)*.5/3)
     }
   }
 }
 for(const x of [4,5.12,6.27,7.31,8.19,9.5,11.235]){
   here(x,7.06)
   key('W',52)
   assert(C.state.y<=edge(x)-.16&&C.state.y>edge(x)-.19,'곡선 충돌 '+x+' '+C.state.y)
   exact(C.state.z,0)
 }
 assert.equal(support(7.31,stage.tip,.1,.2),null)
 exact(support(7.31,stage.tip+.125,.1,.2),.5)
 exact(support(4,stage.tip+.1,.1,.1),0)
 for(let i=0;i<6;i++){
   const y=rearY+(frontY-rearY)*i/5
   here(7.31,y)
   const standing=C.state.z
   exact(standing,floor(7.31,y))
   key('C',1);assert(C.state.seat);exact(C.state.z,standing-.08)
   key('C',1);assert(!C.state.seat);exact(C.state.z,standing)
 }
 here(7.31,.82);exact(C.state.z,rise)
 for(const dir of ['W','S']){
   for(let j=0;j<170;j++){
     key(dir,1)
     exact(C.state.v,0)
     exact(C.state.z,floor(7.31,C.state.y))
     if(j%15===0 && C.state.y>rearY && C.state.y<frontY){
       exact(topOf(part('av-floor-slope'),7.19,C.state.y),C.state.z,.003)
     }
   }
   close(C.state.y,dir==='W'?6.77:.82)
 }
 key('Space',19);assert(C.state.z>rise+.7);advance(60);exact(C.state.z,rise)
 key('R',1);exact(C.state.z,floor(7.31,2.68))
 const remote=C.items.find(([i])=>C.label(i)==='리모컨')[0]
 C.take(remote);key('E',1);assert.equal(C.state.held,0)
 const accessory=C.groups[remote]
 exact(accessory.position.z,floor(accessory.position.x,accessory.position.y))
 exact(accessory.rotation.x,model.tilt(accessory.position.y))
 key('E',1);assert.equal(C.state.held,remote);exact(accessory.rotation.x,0)
 key('R',1)
 for(const k of ['Digit5','Digit6']){
   key(k,2);assert.equal(C.state.mode,3)
   assert(C.camera.position.toArray().every(Number.isFinite))
   key('Digit2',1);assert.equal(C.state.mode,2)
 }
 console.log('PASS 객석 6줄 착석, 연속 경사 보행·점프·소품, 무대 원호·계단의 실제 메시와 충돌, 5·6 시점')
}
run('sports_courts',sports)
  .then(()=>run('auditorium',auditorium))
  .catch(error=>{console.error(error);process.exitCode=1})
