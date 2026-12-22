// 야외 체육공간 전용 기능
RoomFeatures.register(c=>c.id==='sports_courts',(c,ui)=>{
 const {groups,items,fixed,tell}=c
 const balls=items.map(([i,p,w])=>({i,p,r:w/2,pos:groups[i].position,foot:c.label(i)==='풋살공'}))
 const goals=[0,0],starts=[[7.35,10.18],[19.88,2.8],[29.13,21.15]]
 function score(){ui.help.textContent='풋살 '+goals[0]+'  ·  농구 '+goals[1]+'  |  E 공 집기·놓기'}
 function restore(b){b.pos.set(...b.p);b.speed=null;b.delay=0;groups[b.i].rotation.set(0,0,0);c.sync()}
 starts.forEach(([x,y],i)=>ui.add('Digit'+(5+i),(5+i)+' '+['풋살','벤치','농구'][i],()=>{
  if(c.state.held)return tell('공을 먼저 내려놓으세요')
  if(c.state.seat)c.sitAt(null)
  if(i!==1)restore(balls.find(b=>b.foot===(i===0)))
  c.sportMove(x,y)
 }))
 ui.add('KeyC','C 앉기',()=>{
  if(c.state.seat)return c.sitAt(null)
  const {x,y}=c.state
  const seats=fixed.filter(w=>Math.abs(w[4]-.456)<.001).map(([a,b,u,v])=>[(a+b)/2,(u+v)/2])
  const dist=([a,b])=>Math.hypot(x-a,y-b)
  const p=seats.sort((a,b)=>dist(a)-dist(b))[0]
  if(!p||dist(p)>1.2)return tell('벤치로 가까이 가세요')
  const s=Math.sign(p[0]-18.32)
  c.sitAt({x:p[0]+s*.11,y:Math.max(p[1]-.71,Math.min(p[1]+.71,y))},s*Math.PI/2,.456)
  if(c.state.seat)tell('C · 일어나기')
 })
 function candidate(){
  const {x,y,z}=c.state
  return balls.find(b=>!b.delay&&Math.hypot(x-b.pos.x,y-b.pos.y)<1.15&&Math.abs(z-b.pos.z)<1&&c.clear(b.pos.x,b.pos.y,b.i))?.i||0
 }
 function blocked(x,y,z,r){
  return x<r||y<r||x>38.02-r||y>29-r||fixed.some(([l,h,u,v,t])=>z<t&&x>l-r&&x<h+r&&y>u-r&&y<v+r)
 }
 ui.add('KeyF','F 킥 / 슛',()=>{
  const {x,y,z,held,seat}=c.state
  if(seat)return c.sitAt(null)
  const b=balls.find(o=>o.i===(held||candidate()))
  if(!b)return tell('공에서 1.15m 이내로 다가가세요')
  const [yaw,fast]=c.sportAim()
  let u=Math.sin(yaw),v=Math.cos(yaw)
  const X=x+.38*u,Y=y+.38*v,Z=z+(b.foot?.12:1.58)
  if(blocked(X,Y,Z-b.r,b.r))return tell('펜스에서 떨어져 주세요')
  const dx=(b.foot?7.86:29.62)-X, dy=(b.foot?[1.5,20.5]:[3.075,25.925]).map(n=>n-Y)
  const cos=d=>(dx*u+d*v)/Math.max(.001,Math.hypot(dx,d))
  const d=dy.sort((a,b)=>cos(b)-cos(a))[0],distance=Math.hypot(dx,d)
  if(!b.foot&&(distance<1||distance>12||cos(d)<.788))return tell('골대에서 1~12m 거리로 이동해 골대를 향하세요')
  if(cos(d)>Math.cos((b.foot?5:12)*Math.PI/180)){u=dx/distance;v=d/distance}
  const top=3.05+Math.max(1.2,distance*.235),rise=Math.sqrt(2*(top-Z)/9.81)
  const speed=b.foot?(fast?14.5:11.8):distance/(rise+Math.sqrt(2*(top-3.05)/9.81))
  b.pos.set(X,Y,Z-b.r);b.speed=[u*speed,v*speed,b.foot?(fast?4.6:3.22):rise*9.81];c.release()
 })
 function move(b,dt){
  const p=b.pos,r=b.r,a=b.speed,old=p.z+r,prev=p.y
  a[2]-=9.81*dt;p.z+=a[2]*dt
  if(p.z<.003){p.z=.003;a[2]=Math.abs(a[2])*(b.foot?.48:.69);if(a[2]<.32)a[2]=0
   a[0]*=Math.exp(-2*dt);a[1]*=Math.exp(-2*dt)}
  if(blocked(p.x+a[0]*dt,p.y,p.z,r))a[0]*=-.58;else p.x+=a[0]*dt
  if(blocked(p.x,p.y+a[1]*dt,p.z,r))a[1]*=-.58;else p.y+=a[1]*dt
  const goal=b.foot?Math.abs(p.x-7.86)<1.49&&p.z+2*r<2.13&&((prev>1.5&&p.y<=1.5)||(prev<20.5&&p.y>=20.5)):
    old>3.05&&p.z+r<=3.05&&[3.075,25.925].some(y=>Math.hypot(p.x-29.62,p.y-y)<.13)
  if(goal){goals[b.foot?0:1]++;score();tell(b.foot?'골!':'슛 성공!');b.delay=1.42;b.speed=null}
  else if(Math.hypot(...a)<.12)b.speed=null
 }
 score()
 return {candidate,update(dt){
  for(const b of balls){
   if(c.state.held===b.i){b.speed=null;continue}
   if(b.delay){b.delay-=dt;if(b.delay<=0)restore(b);continue}
   if(!b.speed)continue
   const n=Math.ceil(dt*180)
   for(let j=0;j<n&&b.speed;j++)move(b,dt/n)
   c.sync()
  }
 },reset(){goals.fill(0);score();balls.forEach(restore)}}
})

;async function start(){
const rooms=await (await fetch('catalog.json')).json()
const key=new URLSearchParams(location.search).get('room')
const id=Object.hasOwn(rooms,key)?key:'clinic',cls=id==='classroom',custom=!cls&&id!=='clinic'
const {width:W,depth:D,spawn}=rooms[id], other=cls?'clinic':'classroom'
const [nodes,fixed,items,featureData={}]=await (await fetch('rooms/'+id+'.json')).json(),T=THREE,$=id=>document.getElementById(id),scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.055,74),plan=new T.OrthographicCamera(-5,5,5,-5,.1,60)
if(id==='sports_courts'){
 // 실내용으로 자동 생성한 벽 4개와 천장 제거
 nodes[2][4].splice(0,5);scene.background=new T.Color(0x94d6f6);cam.far=350;cam.updateProjectionMatrix();plan.far=160;plan.updateProjectionMatrix()
}
let ren
try{ren=new T.WebGLRenderer({antialias:true})}catch(e){$('hint').textContent='WebGL을 사용할 수 없어요. 다른 브라우저에서 열어 주세요.';throw e}
document.body.append(ren.domElement)
ren.setClearColor(0x193344)
T.Object3D.DEFAULT_UP.set(0,0,1);cam.up.set(0,0,1);plan.up.set(0,1,0)
function resize(){ren.setPixelRatio(Math.min(2.25,Math.max(devicePixelRatio,1.35),Math.max(1,Math.sqrt(4100000/(innerWidth*innerHeight)))));ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<.8?78:62;cam.updateProjectionMatrix()}
onresize=resize;resize()
let sun=new T.DirectionalLight(0xfff0da,1.75);sun.position.set(3,-5,8);scene.add(sun,new T.HemisphereLight(0xfffcfa,0xc5ccde,1.94))
const groups=[],dummy=new T.Object3D(),shapes=[new T.BoxGeometry(),new T.SphereGeometry(.5,16,12)],mat=new T.MeshStandardMaterial({roughness:.84})
for(let [name,parent,pos,h,parts,tilt] of nodes){
 let g=new T.Group();groups.push(g);(groups[parent]||scene).add(g);g.position.set(...pos);g.rotation.z=h*Math.PI/180
 if(tilt){g.rotation.order="ZXY";g.rotation.x=tilt[0]*Math.PI/180;g.rotation.y=tilt[1]*Math.PI/180}
 if(cls&&name==='blade'){g.rotation.z=0;g.rotation.y=h*Math.PI/180}
 if(cls&&name==='fan'){
 g.rotation.order='ZXY';g.rotation.x=-.663
 for(let r of [.1,.16,.23]){let ring=new T.Mesh(new T.TorusGeometry(r,.004,5,32),new T.MeshStandardMaterial({color:0x8394a8}));ring.rotation.x=Math.PI/2;ring.position.y=-.064;g.add(ring)}
 }
 shapes.forEach((geo,k)=>{
 let list=parts.filter(p=>p[7]===k);if(list.length>1){const unique=new Map();for(const p of list)unique.set(p.slice(0,6).join(","),p);list=[...unique.values()]}if(!list.length)return
 let mesh=new T.InstancedMesh(geo,mat,list.length)
 list.forEach(([x,y,z,w,d,h,c],j)=>{dummy.position.set(x,y,z);dummy.scale.set(w,d,h);dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);mesh.setColorAt(j,new T.Color('#'+c))});g.add(mesh)
 })
}
if(!custom){let tex=new T.TextureLoader().load('rooms/'+id+'.png');tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy())
let floor=new T.Mesh(new T.PlaneGeometry(cls?8.1:W,D),new T.MeshBasicMaterial({map:tex}));floor.position.set(cls?4.05:W/2,D/2,0);scene.add(floor)}
let shadow=new T.Mesh(new T.CircleGeometry(.24,30),new T.MeshBasicMaterial({color:0x182636,transparent:true,opacity:.24}));scene.add(shadow)
const H=nodes.findIndex(n=>n[0]==='student'),hero=groups[H],buttons=[...document.querySelectorAll('nav button')],keys=new Set(),{sin,cos,max,min,hypot}=Math
hero.scale.setScalar(.82);const animateMascot=makeSchoolMascot(T,groups,H)
const hdHead=new T.Group()
let hdDistance=0,hdCut=true,hdView=-1,hdPos=new T.Vector3()
const hdShadow=document.createElement('canvas');hdShadow.width=hdShadow.height=128
const hdCtx=hdShadow.getContext('2d'),hdGrad=hdCtx.createRadialGradient(64,64,0,64,64,64)
hdGrad.addColorStop(0,'#fff');hdGrad.addColorStop(.44,'#ffffffae');hdGrad.addColorStop(1,'#ffffff00')
hdCtx.fillStyle=hdGrad;hdCtx.fillRect(0,0,128,128)
shadow.scale.set(1.52,1.24,1);shadow.material.map=new T.CanvasTexture(hdShadow);shadow.material.depthWrite=false
shadow.material.polygonOffset=true;shadow.material.polygonOffsetFactor=-1;shadow.material.polygonOffsetUnits=-1
let x,y,z,v,face,yaw,pitch,mode,held,walls,zoom,step=0,jx=0,jy=0,run=false,msg='',until=0
let roomFeature=null,seatFacing=0;
let seat=null,stored=false,spin=false,angle=0,rot=0
$('other').href='play.html?room='+other
$('other').textContent=rooms[other].name+' 이동 ↗'
$('extra').hidden=!cls
document.title=rooms[id].name+' · 구산고'
function small(){return cls&&held&&['Pen','Book','Tissue'].includes(nodes[held][0])}
function sit(){
 if(seat){[x,y,z]=seat;seat=null;return tell('일어났어요')}
 if(held||z||v)return tell('빈손으로 바닥에서 시도하세요')
 let d=1.03,p
 for(let [i] of items)if(label(i)==='의자'){
 let a=groups[i].position,r=hypot(a.x-x,a.y-y)
 if(r<d&&clear(a.x,a.y,i)){d=r;p=a}}
 if(!p)return tell('의자에 가까이 가세요')
 seat=[x,y,z];x=p.x;y=p.y-.065;z=-.09;yaw=face=0;tell('F · 일어나기')
}
function phone(){
 if(held||seat||hypot(x-4.05,y-7.01)>1.23)return tell('빈손으로 교탁의 검은 가방에 가까이 가세요')
 stored=!stored;tell(stored?'휴대폰을 제출했어요':'휴대폰을 돌려받았어요')
}
function fan(){spin=!spin;tell(spin?'선풍기 켜짐':'선풍기 꺼짐')}
$('sit').onclick=sit;$('phone').onclick=phone;$('fan').onclick=fan
const fixtures=nodes.map(([name],i)=>({name,g:groups[i]})).filter(o=>['sliding door','rotor','fan'].includes(o.name))
function updateClass(dt,q){
 if(spin){angle+=dt*Math.PI/4;rot+=dt*Math.PI*3}
 let j=0
 for(let {name,g} of fixtures){
 if(cls&&name==='fan'){g.visible=mode<3;g.rotation.z=angle}
 else if(name==='rotor')g.rotation.y=rot
 else{let b=j<2?1.35:6.75;g.position.y=b+(j%2?1:-1)*.4125;g.visible=mode<3&&!(Math.abs(x-8.1)<1.25&&Math.abs(y-b)<1.57);j++}}
 groups[H+3].rotation.x=groups[H+6].rotation.x=seat?-Math.PI/2:0
 if(seat){groups[H+2].rotation.x=groups[H+5].rotation.x=Math.PI/2;groups[H+1].rotation.x=groups[H+4].rotation.x=.68}
 if(small())groups[H+1].rotation.x=-q
 $('sit').textContent=seat?'F 일어나기':'F 앉기'
 $('fan').classList.toggle('on',spin);$('phone').classList.toggle('on',stored)
}

function view(i){mode=i;zoom=1;pitch=i===3?1.03:.19;if(i===4)yaw=0;groups[2].visible=i<3;groups[3].scale.z=i===4?.12:1;buttons.forEach((b,j)=>b.classList.toggle('on',j===i-1))}
function sync(){walls=fixed.slice();for(let [i,p,w,d,h] of items)if(i!==held){let {x:a,y:b,z:c}=groups[i].position;walls.push([a-w/2,a+w/2,b-d/2,b+d/2,c+h,i])}}
function reset(){roomFeature?.reset?.();[x,y]=spawn;seat=null;stored=spin=false;angle=rot=0;z=v=face=yaw=held=0;if(id==='cafeteria')face=yaw=-Math.PI/2;run=false;$('runbtn').className='';view(2);for(let [i,p] of items){scene.add(groups[i]);groups[i].position.set(...p);groups[i].rotation.z=0}sync();tell('방향키 또는 드래그로 둘러보세요')}
function tell(s){msg=s;until=performance.now()+2200}
buttons.forEach((b,i)=>b.onclick=()=>{i===4?reset():view(i+1);b.blur()})
function hit(a,b,[l,r,u,t],rad=.162){return max(l-a,0,a-r)**2+max(u-b,0,b-t)**2<rad*rad}
function ground(a,b,r=.162){if(a<r||b<r||a>W-r||b>D-r)return 3;let h=0;for(let w of walls)if(w[4]>h&&hit(a,b,w,r))h=w[4];return h}
function jump(){if(roomFeature?.busy?.())return;if(!seat&&!v&&z<.98&&Math.abs(z-ground(x,y))<.001)v=4.45}
function clear(a,b,i){for(let j=1;j<=16;j++)if(walls.some(w=>w[5]!==i&&w[4]>z+1&&hit(x+(a-x)*j/16,y+(b-y)*j/16,w,.02)))return false;return true}
function near(){if(roomFeature?.candidate)return roomFeature.candidate();let n=0,m=1.18;for(let [i] of items){let p=groups[i].position,d=hypot(p.x-x,p.y-y)+(cls&&label(i)==="의자"?.16:0);if(d<m&&Math.abs(p.z-z)<1&&clear(p.x,p.y,i)){n=i;m=d}}return n}
function label(i){if(custom)return ({Tray:'식판',Chopsticks:'젓가락',Spoon:'숟가락',Phone:'휴대폰',Chair:'의자',Seat:'의자',Stool:'의자',Book:'책',Pen:'펜'})[nodes[i][0]]||nodes[i][0];if(cls)return ({Chair:'의자',Pen:'펜',Book:'책',Bag:'가방',Tissue:'휴지'})[nodes[i][0]];return i===5?'구급가방':i===6?'책':'의자'}
function useItem(){
 if(v||seat||roomFeature?.busy?.())return
 if(!held){held=near();if(!held&&roomFeature?.use)return roomFeature.use();if(!held)return tell('옮길 물건에 가까이 가세요');sync();until=0;return}
 let [i,p,w,d]=items.find(k=>k[0]===held),ang=mode===1?yaw:face
 for(let dist of [.6,.46,.78,.93]){
 let a=x+sin(ang)*dist,b=y+cos(ang)*dist
 if(cls&&Math.abs(a-8.1)<w/2+.11||a<w/2||a>W-w/2||b<d/2||b>D-d/2||hit(x,y,[a-w/2,a+w/2,b-d/2,b+d/2])||!clear(a,b,-1))continue
 let hits=walls.filter(([l,r,u,t])=>a+w/2>l&&a-w/2<r&&b+d/2>u&&b-d/2<t)
 let h=0;if(hits.length){let [l,r,u,t,k]=hits[0];if(hits[0][5]||hits.length>1||label(i)==='의자'||k>.88||a-w/2<l||a+w/2>r||b-d/2<u||b+d/2>t)continue;h=k}
 groups[i].position.set(a,b,h);groups[i].rotation.z=0;held=0;sync();return tell('내려놓았어요')
 }tell('앞이 좁아요. 빈 곳을 향해 이동하세요')
}
onkeydown=e=>{if(e.target.matches?.('textarea,input')){if(e.code==='Escape'){roomFeature?.key?.(e.code);e.target.blur()}return}if(!document.getElementById('book-panel')?.hidden){keys.clear();if(e.code==='Escape')roomFeature?.key?.(e.code);return}if(id==="cafeteria"&&e.code==="Tab")e.preventDefault();if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.target.tagName==='BUTTON')e.target.blur();if(e.code==='Escape'){if(roomFeature?.key?.(e.code))return;location.href='./';}if(cls)({KeyF:sit,KeyP:phone,KeyG:fan})[e.code]?.();else if(roomFeature?.key?.(e.code)){keys.delete(e.code);return;}if(e.code==='Space')jump();if(e.code==='KeyE')useItem();if(e.code==='KeyR')reset();if(/^Digit[1-4]$/.test(e.code))view(+e.code[5])}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();jx=jy=0}
$('use').onclick=useItem;$('hop').onpointerdown=jump;$('runbtn').onclick=()=>{$('runbtn').classList.toggle('on',run=!run)}
function drag(el,move,end){el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);let a=e.clientX,b=e.clientY;el.onpointermove=f=>{if(f.pointerId!==e.pointerId)return;move(f.clientX-a,f.clientY-b,f);a=f.clientX;b=f.clientY};el.onlostpointercapture=()=>{el.onpointermove=null;end?.()}}}
drag(ren.domElement,(a,b)=>{if(mode!==4){yaw+=a*.007;pitch=max(mode===3?.45:-.7,min(mode===3?1.52:1.15,pitch+b*.006))}})
function stick(a,b){let k=max(1,hypot(a,b)/36);jx=a/k/36;jy=-b/k/36;$('joy').firstChild.style.transform='translate('+a/k+'px,'+b/k+'px)'}
drag($('joy'),(a,b,e)=>{let r=$('joy').getBoundingClientRect();stick(e.clientX-r.left-57,e.clientY-r.top-57)},()=>stick(0,0))
onwheel=e=>zoom=min(1.5,max(.52,zoom*Math.exp(e.deltaY*.001)))
const featureContext={
 sportMove(a,b){x=a;y=b;z=v=yaw=face=0;view(2)},
 sportAim(){return [yaw,keys.has('ShiftLeft')||keys.has('ShiftRight')||run]},
  T,scene,groups,nodes,items,fixed,featureData,id,meta:rooms[id],canvas:ren.domElement,
  hero, H, tell, label, sync, clear, take(i){held=i;sync()}, release(){held=0;sync()}, get state(){return {x,y,z,held,seat:!!seat,mode,face,v}},
  get camera(){return mode===4?plan:cam},
  position(i){return groups[i]?.getWorldPosition(new T.Vector3())},
  sitAt(p,heading=0,height=.45){
    if(seat){[x,y,z]=seat;seat=null;tell('일어났어요');return true}
    if(held||Math.abs(v)>.01||z>.1){tell('빈손으로 바닥에서 시도하세요');return false}
    if(!p||hypot(p.x-x,p.y-y)>1.45){tell('의자 가까이에서 시도하세요');return false}
    seat=[x,y,z];x=p.x;y=p.y;z=height-.54;yaw=face=seatFacing=heading;
    tell('F · 일어나기');return true
  },
  view, get group(){return groups[1]},
};
try{roomFeature=window.RoomFeatures?.attach(featureContext)||null}catch(e){console.warn('공간 기능 초기화 오류',e);tell('공간 기능을 불러오지 못했어요')}
reset()
// 탭을 유지하는 동안 각 공간의 위치와 물건을 따로 보관한다.
const slot='gusan-2-'+id+'-'+nodes.length
onpagehide=()=>{
 try{sessionStorage.setItem(slot,JSON.stringify({x,y,z,v,face,yaw,pitch,mode,held,seat,seatFacing,stored,spin,angle,rot,zoom,points:items.map(([i])=>groups[i].position.toArray())}))}catch{}
}
try{
 const old=["cafeteria","vending_room"].includes(id)?null:JSON.parse(sessionStorage.getItem(slot))
 if(old&&old.points.length===items.length){
 view(old.mode)
 ;({x,y,z,v,face,yaw,pitch,held,seat,seatFacing,stored,spin,angle,rot,zoom}=old)
 items.forEach(([i],j)=>groups[i].position.fromArray(old.points[j]))
 sync();tell('이전 위치에서 이어서 탐방해요')
 }
}catch{reset()}

let last=performance.now()
let strideBlend=0,runBlend=0
function frame(now){
 const oldX=x,oldY=y
 let dt=min(.05,(now-last)/1000);last=now
 if(mode!==4){
   yaw+=dt*2.1*(keys.has('ArrowRight')-keys.has('ArrowLeft'))
   const tilt=keys.has('ArrowDown')-keys.has('ArrowUp')
   if(tilt)pitch=max(mode===3?.45:mode===2?-.34:-.7,min(mode===3?1.52:mode===2?.45:1.15,pitch+dt*1.25*tilt))
 }
 let a=jx+keys.has('KeyD')-keys.has('KeyA'),b=jy+keys.has('KeyW')-keys.has('KeyS'),s=sin(yaw),c=cos(yaw),speed=(run||keys.has('ShiftLeft')||keys.has('ShiftRight')?4.00:2.10)/max(1,hypot(a,b)),dx=(a*c+b*s)*speed,dy=(b*c-a*s)*speed
 if(roomFeature?.busy?.()){dx=dy=0}
 if(!seat){if(mode===1)face=yaw;else if(dx||dy)face=Math.atan2(dx,dy)
 let count=max(1,Math.ceil(dt*150)),t=dt/count
 for(let j=0;j<count;j++){if(ground(x+dx*t,y)<=z+.00001)x+=dx*t;if(ground(x,y+dy*t)<=z+.00001)y+=dy*t
 let h=ground(x,y);v-=9.81*t;z+=v*t;if(z<=h){z=h;v=0}else if(z>.99){z=.99;v=0}if(cls&&Math.abs(x-8.1)<.22&&z>.71){z=.71;v=0}}
 }else {dx=dy=0;face=cls?0:seatFacing}
 // 충돌 처리 후 실제 보행 거리로 팔과 다리를 교차시킨다.
 const travelled=hypot(x-oldX,y-oldY)
 const pace=dt>0&&!seat&&!v?min(4,travelled/dt):0
 const blend=1-Math.exp(-dt*15)
 strideBlend+=(min(1,pace/1.65)-strideBlend)*blend
 runBlend+=(max(0,(pace-2.1)/1.9)-runBlend)*blend
 if(pace>0)step=(step+travelled*(4.65-1.24*max(0,(pace-2.1)/1.9)))%(2*Math.PI)
 let q=seat?0:v?.5:sin(step)*strideBlend*(.46+.16*runBlend)
 hero.position.set(x,y,z);if(held||seat||mode!==2||hdView!==mode||hdPos.distanceToSquared(hero.position)>1)hero.rotation.z=-face
 else hero.rotation.z+=Math.atan2(sin(-face-hero.rotation.z),cos(-face-hero.rotation.z))*(1-Math.exp(-19*dt));hero.visible=mode!==1
 groups[H+1].rotation.x=held?.95:-q;groups[H+4].rotation.x=held?.95:q;groups[H+2].rotation.x=q;groups[H+5].rotation.x=-q
 if(cls)updateClass(dt,q)
 else if(roomFeature){
  groups[H+3].rotation.x=groups[H+6].rotation.x=seat?-Math.PI/2:0
  if(seat){groups[H+2].rotation.x=groups[H+5].rotation.x=Math.PI/2;groups[H+1].rotation.x=groups[H+4].rotation.x=.68}
  roomFeature.update?.(dt,now)
 }
 shadow.position.set(x,y,ground(x,y)+.009)
 if(held){let g=groups[held];g.position.set(x+.34*sin(face),y+.34*cos(face),z+(label(held)==='의자'?.24:.69));g.rotation.z=-face;if(small()){g.position.x+=.19*cos(face);g.position.y-=.19*sin(face);g.position.z=z+.805}}
 roomFeature?.after?.(dt)
 let ratio=cam.aspect
 if(mode===4){let h=max(D/2+.48,(W/2+.48)/ratio)*zoom;Object.assign(plan,{left:-h*ratio,right:h*ratio,top:h,bottom:-h});plan.position.set(W/2,D/2,16);plan.updateProjectionMatrix()}
 else if(mode===3){let r=(custom?1.15*hypot(W,D):cls?13:11.6)*zoom*max(1,1/ratio);cam.position.set(W/2-s*r*cos(pitch),D/2-c*r*cos(pitch),.6+r*sin(pitch));cam.lookAt(W/2,D/2,.6)}
 else{
 let r=0,eye=z+1.04,k=Math.tan(max(-.14,min(.65,pitch+.20)))
 if(mode===2)for(let i=.04;i<=2.35*zoom;i+=.04){let h=eye+k*i;if(h>(rooms[id].height||2.8)-.21||ground(x-s*i,y-c*i,.115)>h-.12)break;r=i}
 // 장애물 접근 시 즉시 당기고 멀어질 때만 완만하게 복귀
 const snap=hdView!==mode||hdPos.distanceToSquared(hero.position)>1
 hdDistance=snap?r:Math.min(r,hdDistance+(r-hdDistance)*(1-Math.exp(-11*dt)))
 r=hdDistance;hdCut=snap?r<.55:r<(hdCut?.62:.50)
 if(hdCut){hero.visible=false;cam.position.set(x,y,z+1.30);cam.lookAt(x+s,y+c,z+1.3-Math.tan(pitch))}
 else{cam.position.set(x-s*r,y-c*r,eye+k*r);cam.lookAt(x,y,eye)}
 }
 $('area').textContent=custom?rooms[id].name:cls?(x>8.1?'복도':'2학년 1반')+(stored?' · 제출됨':''):x>6.14?(y>4.73?'휴게실 A':y>1.43?'휴게실 B':'인바디'):x<2.3&&y>5.13?'창고':x>2.51&&x<5.31&&y>5.23?'사무실':'진료 공간'
 let n=seat?0:held||near(),hint=$('hint');$('use').textContent=held?'놓기':'집기';hint.textContent=now<until?msg:n?'E · '+label(n)+(held?' 놓기':' 집기'):'';hint.style.display=hint.textContent?'flex':'none'
 hdPos.copy(hero.position);hdView=mode
 hdHead.rotation.z=seat?0:.023*Math.sin(now*.0017)
 hdHead.rotation.x=seat?-.04:.013*Math.sin(now*.0022)
 animateMascot(now,seat,held);ren.render(scene,mode===4?plan:cam);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

}
start().catch(e=>{console.error(e);document.getElementById('hint').textContent='공간을 열지 못했어요. run.bat으로 실행하고 WebGL 설정을 확인해 주세요.'})

// 구산고 공통 학생 모델. 기존 팔·다리·무릎 노드에 붙여 각 공간의 동작을 그대로 사용한다.
function gusanHD(T,groups,H){
 const hero=groups[H],V=T.Vector3,skin=0xffba88,hair=0x552e21,shirt=0x3978bd,bag=0xc84927,shorts=0xa55531,cream=0xfff4df
 for(let i=0;i<7;i++)for(const child of groups[H+i].children)if(child.isInstancedMesh)child.visible=false
 const head=new T.Group();hero.add(head);head.position.z=1.585
 const batches=new Map(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,side:T.DoubleSide})
 // 관절마다 정점과 색상을 한 덩어리로 묶어 그리기 호출을 줄인다.
 function add(p,g,col){
  if(!batches.has(p))batches.set(p,{v:[],n:[],c:[],i:[]})
  const {v,n,c,i}=batches.get(p),base=v.length/3,k=new T.Color(col)
  for(const x of g.attributes.position.array)v.push(x)
  for(const x of g.attributes.normal.array)n.push(x)
  for(let j=0;j<g.attributes.position.count;j++)c.push(k.r,k.g,k.b)
  for(const j of g.index.array)i.push(base+j)
  g.dispose()
 }
 function ball(p,k,x,y,z,a,b,d,ry=0,rx=0){
  let n=Math.max(a,b,d)>.18?40:Math.max(a,b,d)>.06?24:16
  add(p,new T.SphereGeometry(1,n,n*.65|0).scale(a,b,d).rotateY(ry).rotateX(rx).translate(x,y,z),k)
 }
 function line(p,k,r,...pts){
  add(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),16,r,9,false),k)
 }
 //  머리와 얼굴. 정면은 +Y
 const f=(...a)=>ball(head,...a)
 f(skin,0,.014,0,.281,.242,.277)
 f(hair,0,-.068,.054,.302,.242,.287)
 for(const s of [-1,1]){
  f(skin,s*.279,0,-.052,.056,.045,.079)
  f(0xe58c6a,s*.295,.035,-.055,.029,.014,.046)
  f(0xffb487,s*.117,.127,-.079,.119,.079,.10)
  f(0xff987f,s*.163,.191,-.066,.041,.009,.017,0,0)
  f(0x73382b,s*.109,.223,.029,.085,.039,.092)
  f(0xfff9f0,s*.109,.226,.024,.084,.045,.09)
  f(0x653018,s*.103,.264,.017,.049,.016,.056)
  f(0x241825,s*.102,.275,.019,.035,.011,.042)
  f(0xffffff,s*.102-.014,.286,.038,.012,.005,.013)
  f(0xffdda7,s*.102+.013,.285,.002,.005,.003,.005)
  line(head,0x50291f,.012,[s*.052,.242,.137],[s*.113,.225,.15],[s*.17,.201,.125])
 }
 f(0xff936c,0,.253,-.042,.044,.041,.032)
 // 따라 휘는 웃는 입과 치아
 function smile(w,z,bend,depth,k,offset){
  const g=new T.PlaneGeometry(1,1,32,5),v=g.attributes.position
  for(let j=0;j<v.count;j++){
   const u=v.getX(j)*2,x=u*w,h=z+bend*u*u-depth*(.5-v.getY(j))*(1-u*u)
   v.setXYZ(j,x,.014+.242*Math.sqrt(1-(x/.281)**2-(h/.277)**2)+offset,h)
  }
  g.setIndex(Array.from(g.index.array).reverse());g.computeVertexNormals();add(head,g,k)
 }
 smile(.118,-.113,.021,.072,0x592127,.006)
 smile(.105,-.115,.019,.021,cream,.009)
 smile(.061,-.165,.001,.014,0xf16b69,.01)
 // 층을 이룬 곱슬머리
 for(let j=0;j<13;j++){
  const a=j*2*Math.PI/13,b=Math.cos(a),t=Math.sin(a)
  f(j%2?hair:0x663626,.242*b,.183*t,.157+.09*t,.10,.102,.118,.42*b)
 }
 // 뒷머리 결도 3인칭에서 볼 수 있게 층을 만든다.
 for(let j=-3;j<=3;j++){
  const a=j*.36,b=Math.sin(a),t=Math.cos(a)
  f(j%2?0x5c3022:0x50291f,.23*b,-.064-.171*t,.061+.027*t,.085,.091,.17,-.34*b,.19)
  f(j%2?0x603022:0x542b20,.184*b,-.059-.144*t,.202,.092,.095,.145,-.44*b,.27)
 }
 for(let j=-2;j<=2;j++){
  const x=j*.091,z=.288-.012*j*j
  f(j%2?0x6a3927:0x5e3123,x,.103,z,.099,.144,.114,-.49,.3)
  line(head,0x784532,.005,[x-.035,.228,z-.032],[x,.245,z+.018],[x+.046,.182,z+.076])
 }
 f(0x5e3323,.065,.046,.339,.138,.083,.062,-.3)
 ball(hero,skin,0,0,1.33,.088,.086,.108)
 ball(hero,shirt,0,0,1.085,.208,.157,.292)
 ball(hero,shirt,0,0,.908,.213,.16,.097)
 ball(hero,shorts,0,0,.852,.19,.137,.102)
 ball(hero,bag,0,-.16,1.097,.222,.11,.254)
 ball(hero,0x982f20,0,-.223,1.057,.184,.067,.173)
 ball(hero,0xde5d31,0,-.232,1.037,.178,.069,.137)
 line(hero,0xffb361,.005,[-.14,-.266,1.095],[0,-.297,1.108],[.14,-.266,1.095])
 ball(hero,cream,0,-.299,1.028,.045,.008,.036)
 for(let j=0;j<3;j++)ball(hero,cream,0,.144-j*.012,1.18+j*.044,.011,.011,.011)
 for(const s of [-1,1]){
  const arm=groups[H+(s<0?1:4)],leg=groups[H+(s<0?2:5)],knee=groups[H+(s<0?3:6)]
  ball(hero,0x245490,s*.055,.106,1.297,.046,.03,.075,s*.48)
  line(hero,bag,.027,[s*.147,-.189,1.215],[s*.14,-.04,1.347],[s*.143,.087,1.291],[s*.162,.105,1.102],[s*.198,-.046,.964])
  ball(arm,skin,s*.022,0,-.273,.06,.061,.221,-s*.09)
  ball(arm,shirt,s*.01,0,-.071,.086,.094,.129,-s*.09)
  ball(arm,0x275a99,s*.018,0,-.154,.077,.084,.041)
  ball(arm,skin,s*.04,.008,-.475,.059,.065,.082)
  ball(arm,skin,s*.015,.06,-.46,.031,.031,.051)
  ball(leg,skin,0,0,-.28,.074,.076,.162)
  ball(leg,shorts,0,0,-.105,.101,.113,.19)
  ball(leg,0xc57543,0,0,-.239,.098,.106,.045)
  ball(knee,skin,0,0,-.107,.068,.069,.17)
  ball(knee,cream,0,0,-.278,.069,.07,.132)
  ball(knee,0xfdf9f1,0,0,-.191,.075,.076,.033)
  ball(knee,0x673923,0,.047,-.451,.091,.148,.029)
  ball(knee,cream,0,.047,-.433,.093,.15,.036)
  ball(knee,0xe0923e,0,.045,-.395,.09,.144,.064)
  ball(knee,0xb6652d,0,0,-.358,.085,.09,.055)
  for(let j=0;j<3;j++)ball(knee,cream,0,.058+j*.024,-.318-j*.01,.049,.007,.007)
 }
 for(const [p,{v,n,c,i}] of batches){
  const g=new T.BufferGeometry()
  for(const [a,b] of [['position',v],['normal',n],['color',c]])g.setAttribute(a,new T.Float32BufferAttribute(b,3))
  g.setIndex(i);p.add(new T.Mesh(g,mat))
 }
 return head
}

// 기존 학생의 이동, 착석, 물건 들기 상태를 작은 마스코트의 팔다리에 연결한다.
function makeSchoolMascot(T,groups,H){
 const root=groups[H],body=new T.Group(),head=new T.Group()
 for(let i=0;i<7;i++)for(const m of groups[H+i].children)if(m.isInstancedMesh)m.visible=false
 root.add(body);body.add(head);head.position.z=.645
 const ink='#42241f',white='#fffaf8',outline=new T.MeshBasicMaterial({color:ink,side:T.BackSide})
 const fur=new T.MeshStandardMaterial({color:white,emissive:0x857f7a,roughness:1})
 function oval(p,x,y,z,w,d,h,paint=fur,border=.014){
  const geo=new T.SphereGeometry(1,64,40),m=new T.Mesh(geo,paint)
  m.scale.set(w,d,h);m.position.set(x,y,z);p.add(m)
  const edge=new T.Mesh(geo,outline);edge.scale.set(w+border,d+border,h+border);edge.position.copy(m.position);p.add(edge)
  return m
 }
 // 얼굴을 정면에서 구면으로 투영. 뒷면은 흰색으로 유지한다.
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=960
 const g=canvas.getContext('2d');g.fillStyle=white;g.fillRect(0,0,1200,960)
 g.translate(600,480);g.scale(1.25,1.25);g.strokeStyle=ink;g.lineCap='round'
 function dot(x,y,w,h,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);g.fill()}
 function curve(w,x,y,a,b,u,v){g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(a,b,u,v);g.stroke()}
 for(const s of [-1,1]){
  dot(s*147,-37,61,60,ink);dot(s*147,-54,32,24,white)
  g.strokeStyle=white;curve(9,s*147-18,-10,s*147,1,s*147+18,-11);g.strokeStyle=ink
  curve(11,s*106,-167,s*142,-171,s*170,-151)
  dot(s*267,62,87,62,'#ffbdca')
  for(let i=-1.5;i<=1.5;i++)curve(13,s*267+i*39+6,41,s*267+i*39,56,s*267+i*39-5,81)
  curve(14,0,65,s*8,107,s*50,84);curve(14,s*50,84,s*58,79,s*61,68)
 }
 curve(18,0,52,0,61,0,68);curve(10,-18,121,0,129,19,120)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
 const face=oval(head,0,0,0,.48,.346,.384,new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0x888888,roughness:1}),.019)
 const {position:v,uv}=face.geometry.attributes
 for(let i=0;i<v.count;i++)uv.setXY(i,v.getY(i)>0?.5-v.getX(i)/2:.01,.5+v.getZ(i)/2)
 oval(body,0,0,.349,.345,.262,.282)
 const limbs=[]
 for(const s of [-1,1]){
  oval(head,s*.218,0,.372,.059,.057,.067,fur,.019)
  const arm=new T.Group(),leg=new T.Group()
  body.add(arm,leg);arm.position.set(s*.325,0,.407);leg.position.set(s*.18,0,.148)
  oval(arm,s*.019,.063,-.078,.05,.062,.099)
  oval(leg,0,.008,-.071,.046,.065,.067)
  limbs.push([arm,leg,H+(s<0?1:4)])
 }
 let lastPose=0
 return function(now,seat,held){
  const ease=lastPose?1-Math.exp(-Math.min(.1,(now-lastPose)/1000)*32):1
  lastPose=now
  body.position.z=seat?.55:0
  head.rotation.z=.023*Math.sin(now*.0017)
  for(const [arm,leg,i] of limbs){
   // 물건을 들면 양팔을 고정하고 착석하면 무릎 쪽으로 모은다.
   const swing=held||seat?0:groups[i].rotation.x
   const target=held?1.06:seat?.63:.12+1.3*swing
   arm.rotation.x+=(target-arm.rotation.x)*ease
   arm.rotation.y=-(arm.position.x>0?1:-1)*(.12+.22*Math.abs(swing))
   leg.rotation.x=seat?1.32:groups[i+1].rotation.x*1.45
  }
 }
}
