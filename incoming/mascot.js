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
 return function(now,seat,held){
  body.position.z=seat?.55:0
  head.rotation.z=.023*Math.sin(now*.0017)
  for(const [arm,leg,i] of limbs){
   arm.rotation.x=held?1.06:groups[i].rotation.x+.18
   leg.rotation.x=seat?1.32:groups[i+1].rotation.x*1.45
  }
 }
}
