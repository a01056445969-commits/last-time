// Node에서 공통 입력과 물리를 한 프레임씩 검사한다. 브라우저 화질은 별도로 확인한다.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const T=require(process.cwd()+'/docs/three.min.js')
async function run(id,check){
  const dom={}; let C,frame,time=1,attached,painted=[]
  class El {
    constructor(name=''){this.tagName=name;if(name==='iframe')this.contentWindow={postMessage(data){this.message=data}};this.style={};this.dataset={};this.children=[];this.classList={toggle(){}};this.hidden=false;this.textContent=''}
    append(...ch){this.children.push(...ch)}
    replaceChildren(...ch){this.children=ch}
    addEventListener(){}
    setAttribute(){}
    blur(){} focus(){} remove(){this.hidden=true} setPointerCapture(){}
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
  const events={}
  g.addEventListener=(n,f)=>events[n]=f
  g.removeEventListener=(n,f)=>{if(events[n]===f)delete events[n]}
  g.setTimeout=setTimeout;g.clearTimeout=clearTimeout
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
  check({events,C,advance,key,here,close,document,painted,dom,attached})
}
function lab({events,C,key,advance,here,close,dom,document,attached}){
 const [labButton,use,seat,power]=dom['room-tools'].children[0].children
 const reset=()=>key('R',2)
 reset()
 assert.equal(dom.area.textContent,'기술·가정실')
 assert.equal(C.items.length,30)
 close(C.state.yaw,Math.PI+.1)
 const y=C.state.y
 key('W',12);assert(C.state.y<y)
 reset();key('Z',6);assert(C.hero.userData.performing)
 for(const n of [1,2,3,4]){
    key('Digit'+n,1);assert.equal(C.state.mode,n)
    assert(C.camera.position.toArray().every(Number.isFinite))
 }
 reset();here(4.13,10.86)
 seat.onclick();advance(2);assert(C.state.seat)
 key('C',2);assert(!C.state.seat)
 reset();key('L',2);key('T',1)
 const overlay=document.body.children.at(-1),[bar,frame]=overlay.children
 assert(attached.busy());assert(frame.srcdoc.includes('카트'))
 new vm.Script(frame.srcdoc.split('<script>')[1].split('</script>')[0])
 const reply=(type,extra={})=>events.message({source:frame.contentWindow,data:{tag:'gusan-tech-v1',type,...extra}})
 reply('ready')
 let entered=frame.contentWindow.message; assert.equal(entered.layout.length,30)
 assert.equal(entered.power.lights.join(''),'000')
 bar.children[0].onclick();assert.equal(frame.contentWindow.message.type,'leave')
 let layout=entered.layout.map(r=>[...r]);layout[0][2]=(layout[0][2]+1)%4
 reply('left',{layout,power:{...entered.power,fans:2,taps:[1,0]}});advance(4)
 assert(!attached.busy()); assert(overlay.hidden)
 power.onclick();assert.equal(frame.contentWindow.message.tool,'power')
 assert.equal(frame.contentWindow.message.layout[0][2],layout[0][2])
 assert.equal(frame.contentWindow.message.power.fans,2)
 key('Escape',1); reply('left',{layout,power:entered.power});reset()
 assert(!events.message)
 console.log('PASS 기술·가정실 캐릭터, 시점, 의자, 실습 화면 전환 및 설비 연동')
}
run('tech_lab',lab).catch(e=>{console.error(e);process.exitCode=1})
