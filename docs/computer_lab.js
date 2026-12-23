RoomFeatures.register(c=>c.id==='computer_lab',(c,ui)=>{
const {T,tell}=c
const stations=[[0.9199999999999999,9.15,1,1.375],[2.02,9.15,1,1.565],[3.5,9.15,1,3.9549999999999996],[4.6,9.15,1,4.145],[6.08,9.15,1,6.535],[7.18,9.15,1,6.725],[0.9199999999999999,7.59,1,1.375],[2.02,7.59,1,1.565],[3.5,7.59,1,3.9549999999999996],[4.6,7.59,1,4.145],[6.08,7.59,1,6.535],[7.18,7.59,1,6.725],[0.9199999999999999,6.03,1,1.375],[2.02,6.03,1,1.565],[3.5,6.03,1,3.9549999999999996],[4.6,6.03,1,4.145],[6.08,6.03,1,6.535],[7.18,6.03,1,6.725],[0.9199999999999999,4.470000000000001,1,1.375],[2.02,4.470000000000001,1,1.565],[3.5,4.470000000000001,1,3.9549999999999996],[4.6,4.470000000000001,1,4.145],[6.08,4.470000000000001,1,6.535],[7.18,4.470000000000001,1,6.725],[0.9199999999999999,2.91,1,1.375],[2.02,2.91,1,1.565],[3.5,2.91,1,3.9549999999999996],[4.6,2.91,1,4.145],[6.08,2.91,1,6.535],[7.18,2.91,1,6.725],[0.9199999999999999,1.3499999999999996,1,1.375],[2.02,1.3499999999999996,1,1.565],[3.5,1.3499999999999996,1,3.9549999999999996],[4.6,1.3499999999999996,1,4.145],[6.08,1.3499999999999996,1,6.535],[7.18,1.3499999999999996,1,6.725],[1.56,10.59,-1,2.23]], on=new Set(), notes={}
// 화면은 실제 모니터 전면에 배치하고 TV는 같은 텍스처를 공유한다.
function screen(x,y,z,w,h,d,parent){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0xffffff}))
 m.rotation.order='ZXY';m.rotation.x=Math.PI/2;m.rotation.z=d<0?Math.PI:0
 m.position.set(x,y,z);parent.add(m);m.visible=false;return m
}
const pcs=stations.map(([x,y,d])=>screen(x,y+.108*d,1.118,.557,.312,d,c.group))
const tv=[[.92,11.279],[1.39,6.809],[6.64,6.809]].map(([x,y])=>screen(x,y,2.135,1.18,.63,1,c.groups[2]))
const name=i=>i===36?'교사용 PC':'PC '+String(i+1).padStart(2,'0')
let id=36,source=36,enabled=[false,false,false],idx=0,start=0,tab=0
function mirror(){
 tv.forEach((m,i)=>{
  m.visible=enabled[i]&&on.has(source)
  m.material.map=pcs[source].material.map;m.material.needsUpdate=true
 })
}
function paintRemote(i){
 const m=pcs[i];
 m.visible=on.has(i);

 if(m.visible&&!m.material.map){
  const a=document.createElement('canvas');
  a.width=960;
  a.height=540;
  const g=a.getContext('2d');

  g.fillStyle='#102338';
  g.fillRect(0,0,960,540);
  g.fillStyle='#61e4c4';
  g.font='bold 48px sans-serif';
  g.fillText(name(i)+' · ON',32,80);
  
  const t=new T.CanvasTexture(a);
  t.colorSpace=T.SRGBColorSpace;
  m.material.map=t;
  m.material.needsUpdate=true;
 }
 if(i===source)mirror();
}
 function paint(){
 const m=pcs[id];m.visible=on.has(id)
 if(m.visible){
  if(!m.material.map){
   const a=document.createElement('canvas');a.width=960;a.height=540
   const t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace
   m.material.map=t;m.material.needsUpdate=true
  }
  const t=m.material.map,g=t.image.getContext('2d')
  g.fillStyle='#102338';g.fillRect(0,0,960,540)
  g.fillStyle='#61e4c4';g.fillRect(0,0,960,75)
  g.fillStyle='#102338';g.font='bold 35px sans-serif'
  g.fillText(name(id)+'    /    '+['실습 노트','계산기','타자 연습'][tab],32,50)
  let text=tab===1?$('out').textContent:tab===2?$('typing').value:notes[id]
  g.fillStyle='#f1f8ff';g.font='bold 48px sans-serif'
  let lines=['']
  for(const ch of text||'입력을 기다리는 중…'){
   if(ch==='\n'||g.measureText(lines.at(-1)+ch).width>890)lines.push('')
   if(ch!=='\n')lines[lines.length-1]+=ch
  }
  lines.slice(-7).forEach((v,i)=>g.fillText(v,32,137+i*61))
  t.needsUpdate=true
 }
 if(id===source)mirror()
}
const panel=document.createElement('dialog')
panel.id='labDesk'
panel.innerHTML=`<style>
#labDesk{background:#102338;color:#e4f2ff;border:1px solid #48617a;border-radius:20px;width:min(690px,95vw);max-height:90dvh;padding:20px;overflow:auto;font:15px system-ui}
#labDesk::backdrop{background:#09182ca6}
#labDesk *{touch-action:auto}
#labDesk [hidden]{display:none!important}
#labDesk button,#labDesk select{border:0;border-radius:9px;color:white;background:#29445d;padding:10px 13px;cursor:pointer;font:600 14px system-ui}
#labDesk button:hover,#labDesk button.active,#labDesk button.go{background:#61e4c4;color:#102338}
#labDesk .line,#labDesk .bar,#labDesk #tabs{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:10px 0}
#labDesk .line,#labDesk .bar{justify-content:space-between}
#labDesk input,#labDesk textarea{width:100%;user-select:text;touch-action:auto;font:18px/1.5 system-ui;padding:14px;border:0;border-radius:10px;background:#f6faff;color:#122b43}
#labDesk textarea{height:min(33vh,280px);resize:vertical}
#labDesk #calc{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
#labDesk #out{grid-column:span 4;text-align:right;font-size:28px}
#labDesk #off{text-align:center;padding:26px}
#labDesk small{color:#b6d2e2}
</style>
<div class=bar><select id=station aria-label="컴퓨터 선택"></select><small id=clock></small><button id=power>전원 끄기</button><button id=done class=go>화면 닫기</button></div>
<section id=off><p>전원이 꺼져 있어요</p><button id=boot class=go>전원 켜기</button></section>
<div id=desktop><div id=tabs><button>메모장</button><button>계산기</button><button>타자 연습</button></div>
<div class=paper id=note><div class=line><b>실습 노트</b><small id=len></small></div><textarea id=memo placeholder="여기에 내용을 입력해 봐."></textarea><div class=line><small id=save></small><button id=download>TXT 저장</button></div></div>
<div class=paper id=mathbox><div id=calc><output id=out>0</output></div></div>
<div class=paper id=practice><b>아래 문장을 따라 입력해 봐.</b><h3 id=target></h3><input id=typing autocomplete=off placeholder="입력하면 시간이 시작돼"><p id=result></p><button id=next>다음 문장</button></div>
</div><div class=bar><button id=share>이 PC를 TV에 표시</button><span id=signal></span></div>
<div class=bar><button id=all>TV 전체</button><button id=t0></button><button id=t1></button><button id=t2></button></div>
<div class=bar><select id=minutes aria-label="집중 시간"><option value=5>5분</option><option value=15>15분</option><option value=25 selected>25분</option><option value=45>45분</option></select><button id=timer>집중 시작</button><button id=restart>시간 초기화</button><output id=left>25:00</output></div>
<small>입력한 내용은 3D 화면에 바로 표시됩니다. 메모는 이 탭에서만 유지됩니다.</small>`
document.body.append(panel)
const $=s=>panel.querySelector('#'+s)
stations.forEach((_,i)=>$('station').add(new Option(name(i),i)))
function controls(){
 $('signal').textContent=name(source)+(on.has(source)?' 연결':' 신호 없음')
 enabled.forEach((v,i)=>{$('t'+i).textContent=['앞쪽','왼쪽','오른쪽'][i]+' TV '+(v?'ON':'OFF');$('t'+i).classList.toggle('active',v)})
 $('all').textContent=enabled.some(Boolean)?'전체 끄기':'전체 켜기'
 mirror()
}
function app(n){
 tab=n;['note','mathbox','practice'].forEach((s,i)=>{$(s).hidden=i!==n;$('tabs').children[i].classList.toggle('active',n===i)})
 paint();if(n===0)$('memo').focus();if(n===2)$('typing').focus()
}
function refresh(){
 $('station').value=id
 $('desktop').hidden=$('power').hidden=!on.has(id);$('off').hidden=on.has(id)
 $('memo').value=notes[id]||'';$('len').textContent=$('memo').value.length+'자'
 clearCalc();nextLine();app(0);controls()
}
function saveMemo(){notes[id]=$('memo').value;$('len').textContent=notes[id].length+'자';paint()}
$('memo').oninput=saveMemo
function downloadNote(){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['﻿',notes[id]||''],{type:'text/plain;charset=utf-8'}));link.download='memo_'+(id+1)+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
function tick(){$('clock').textContent=new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})}tick();setInterval(tick,10000)
let val,op,fresh
function clearCalc(){val=null;op='';fresh=true;$('out').textContent='0'}
function press(k){
 let o=$('out'),t=o.textContent
 if(k==='C'||t==='오류')return clearCalc()
 if('0123456789.'.includes(k)){if(fresh)t='0';fresh=false;if(k==='.'&&t.includes('.'))return;o.textContent=(t==='0'&&k!=='.'?'':t)+k;return}
 if(k==='⌫'){o.textContent=t.slice(0,-1)||'0';return}
 if(k==='±'){o.textContent=String(-Number(t));return}
 let n=Number(t)
 if(op&&!fresh){n=op==='+'?val+n:op==='−'?val-n:op==='×'?val*n:val/n}
 val=n;o.textContent=Number.isFinite(n)?String(+n.toPrecision(12)):'오류';fresh=true;op=k==='='?'':k
}
for(const key of 'C⌫±÷789×456−123+0.='){let btn=document.createElement('button');btn.textContent=key;btn.onclick=()=>press(key);if(key==='0')btn.style.gridColumn='span 2';$('calc').append(btn)}
function nextLine(){$('typing').value='';$('result').textContent='';start=0;$('target').textContent=['구산고 컴퓨터실','Hello, world!','전류는 전하의 흐름이다.','print(3 + 5)'][idx++%4]}
$('typing').oninput=()=>{let v=$('typing').value,t=$('target').textContent;if(!start)start=performance.now();$('result').textContent=v===t?'완료! '+((performance.now()-start)/1000).toFixed(1)+'초':v.length+' / '+t.length+'자 · '+(t.startsWith(v)?'계속 입력해 봐.':'입력한 글자를 확인해 봐.')}
$('typing').addEventListener('input',paint)
$('calc').onclick=paint
$('done').onclick=()=>panel.close()
$('next').onclick=()=>{nextLine();paint()}
$('download').onclick=downloadNote
$('station').onchange=()=>{id=+$('station').value;refresh()}
function setPower(i,v){
 const changed=on.has(i)!==v;

 if(v)on.add(i);
 else on.delete(i);

 if(!changed)return;

 paintRemote(i);

 if(i===id&&panel.open){
  $('desktop').hidden=$('power').hidden=!v;
  $('off').hidden=v;
  paint();
  controls();
 }
}

pcs.forEach((_,i)=>{
 window.GusanSocial?.bind(
  'pc_'+i,v=>setPower(i,v)
 );
});

$('power').onclick=()=>{
 setPower(id,false);
 window.GusanSocial?.publish('pc_'+id,false);
};

$('boot').onclick=()=>{
 setPower(id,true);
 window.GusanSocial?.publish('pc_'+id,true);
};
$('share').onclick=()=>{if(!on.has(id)){$('signal').textContent='먼저 PC 전원을 켜세요';return}source=id;enabled.fill(true);controls()}
$('all').onclick=()=>{enabled.fill(!enabled.some(Boolean));controls()}
tv.forEach((_,i)=>$('t'+i).onclick=()=>{enabled[i]=!enabled[i];controls()})
Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>app(i))
panel.onkeydown=e=>e.stopPropagation()
panel.onwheel=e=>e.stopPropagation()
function open(i){
 id=i;window.dispatchEvent(new Event('blur'));panel.showModal();refresh()
}
function nearest(){
 const {x,y}=c.state
 const dist=([a,b,d])=>Math.hypot(x-a,y-b+.49*d)
 return stations.map((p,i)=>[dist(p),i]).sort((a,b)=>a[0]-b[0])[0][1]
}
// 짧은 클릭만 처리하여 시야 회전과 구분
const ray=new T.Raycaster(),targets=[]
for(const [i,[x,y,d]] of stations.entries()){
 const hit=new T.Mesh(new T.BoxGeometry(.61,.64,.49),new T.MeshBasicMaterial({visible:false}))
 hit.position.set(x,y,1.06);hit.userData.pc=i;c.group.add(hit);targets.push(hit)
}
let down
c.canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY])
c.canvas.addEventListener('pointerup',e=>{
 if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
 const r=c.canvas.getBoundingClientRect()
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},c.camera)
 const hit=ray.intersectObjects(targets,false)[0]
 if(hit&&hit.distance<4.5)open(hit.object.userData.pc)
})
ui.add('KeyF','F 앉기',()=>ui.sit())
ui.add('KeyP','P 컴퓨터',()=>open(nearest()))
ui.add('KeyT','T 보조 TV',()=>open(source))
const lights=c.scene.children.filter(n=>n.isLight).map(n=>[n,n.intensity])
let bright=true
function light(v){bright=v;for(const [l,i] of lights)l.intensity=i*(v?1:.28)}
window.GusanSocial?.bind('light',light);
ui.add('KeyL','L 조명',()=>{light(!bright);window.GusanSocial?.publish('light',bright)})
let end=0,remain=1500
function timerText(){
 const seconds=end?Math.max(0,Math.ceil((end-Date.now())/1000)):remain
 const text=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
 $('left').textContent=text
 if(!seconds&&end){end=0;remain=Number($('minutes').value)*60;$('timer').textContent='집중 시작';tell('집중 시간이 끝났어요');$('left').textContent='집중 완료'}
 ui.help.textContent=end?'집중 시간 · '+text:'키보드 클릭 또는 P · TV에 화면 공유'
}
$('restart').onclick=$('minutes').onchange=()=>{end=0;remain=Number($('minutes').value)*60;$('timer').textContent='집중 시작';timerText()}
$('timer').onclick=()=>{
 if(end){remain=Math.max(1,Math.ceil((end-Date.now())/1000));end=0}
 else end=Date.now()+remain*1000
 $('timer').textContent=end?'일시 정지':'계속하기';timerText()
}
setInterval(timerText,500)
ui.help.textContent='키보드 클릭 또는 P · 화면 공유는 TV에 표시'
return {busy:()=>panel.open,reset(){$("restart").click();on.clear();enabled.fill(false);source=36;for(const m of pcs)m.visible=false;mirror();light(true);panel.close()}}
})
