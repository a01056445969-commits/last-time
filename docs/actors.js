// 좌표는 +Y 정면, +Z 위. 동작은 student 아래의 그래픽에만 적용한다.
(function(global){
'use strict'
const {ink,blue,orange,salmon}=global.Friends
const {PI,sin,cos,abs,min,max}=Math
function skin(T,person,active=false){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=person.fur;ctx.fillRect(0,0,1024,512)
  // 좌우 반구가 만나는 곳에는 얼굴이 반복되지 않도록 뒤쪽 무늬를 따로 칠한다.
  const cap={hachiware:[blue,31],kani:[salmon,36],kuri:['#a36c52',20]}[person.id]
  if(cap){ctx.fillStyle=cap[0];ctx.fillRect(0,0,512,512*cap[1]/120)}
  ctx.translate(512,0);ctx.scale(512/148,512/120);ctx.translate(-26,-48)
  ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=ink
  for(const [color,width,shape] of Friends.face(person.id,active)){
    if(typeof shape==='string'){
      if(typeof Path2D==='undefined')continue
      const p=new Path2D(shape)
      if(color!=='none'){ctx.fillStyle=color;ctx.fill(p)}
      if(width){ctx.lineWidth=width;ctx.stroke(p)}
    }else{
      ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(...shape,0,0,2*PI);ctx.fill()
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  return tex
}
function model(T,groups,H,person){
  const root=groups[H],{id,fur}=person
  for(let i=0;i<7;i++)for(const m of groups[H+i].children)if(m.isInstancedMesh)m.visible=false
  const piece=(parent,x=0,y=0,z=0)=>{
    const part=new T.Group();part.position.set(x,y,z);parent.add(part);return part
  }
  const body=piece(root),head=piece(body,0,0,.645),tail=piece(body,0,-.19,.26)
  const globe=new T.SphereGeometry(1,32,20)
  const edge=new T.MeshBasicMaterial({color:ink,side:T.BackSide})
  const colors=new Map()
  function paint(color){
    if(!colors.has(color))colors.set(color,new T.MeshStandardMaterial({color,emissive:new T.Color(color).multiplyScalar(.26),roughness:1}))
    return colors.get(color)
  }
  function oval(p,x,y,z,w,d,h,color=fur,line=.012,tilt=0,geometry=globe){
    const part=piece(p,x,y,z);part.rotation.y=tilt
    const mesh=new T.Mesh(geometry,color.isMaterial?color:paint(color))
    mesh.scale.set(w,d,h);part.add(mesh)
    if(line){const outline=new T.Mesh(geometry,edge);outline.scale.set(w+line,d+line,h+line);part.add(outline)}
    return mesh
  }
  const cat=id==='hachiware',bun=id==='usagi',fly=id==='momonga',crab=id==='kani'
  const nut=id==='kuri',lion=id==='shisa',otter=id==='rakko'
  const front=skin(T,person),sour=nut?skin(T,person,true):null
  const face=new T.MeshStandardMaterial({map:front,emissiveMap:front,emissive:0x898989,roughness:1})
  const geo=new T.SphereGeometry(1,48,32).rotateX(PI/2).toNonIndexed()
  const {position:v,uv}=geo.attributes
  for(let i=0;i<v.count;i+=3){
    const mid=(v.getY(i)+v.getY(i+1)+v.getY(i+2)>0)?.75:.25
    for(let j=i;j<i+3;j++)uv.setXY(j,mid-.249*v.getX(j),.5+.498*v.getZ(j))
  }
  oval(head,0,0,0,.48,.346,.384,face,.017,0,geo)
  oval(body,0,0,.349,.345,.262,.282)
  const limbs=[],ears=[]
  for(const s of [-1,1]){
    const ear=piece(head,s*(bun?.104:cat?.256:.28),0,cat?.290:bun?.332:.285)
    ears.push(ear)
    if(cat){
      const tip=new T.Mesh(new T.ConeGeometry(.144,.345,32),paint(blue))
      const line=new T.Mesh(tip.geometry,edge);line.scale.set(1.12,1.13,1.12)
      tip.rotation.x=line.rotation.x=PI/2;ear.add(tip,line)
    }else if(bun){
      oval(ear,0,0,.154,.085,.073,.226,fur,.015)
      oval(ear,0,.061,.17,.047,.016,.161,'#ffb6c5',0)
    }else if(fly){
      oval(ear,0,0,.017,.132,.091,.147)
      oval(ear,0,.079,.017,.082,.016,.095,'#c0e7f3',0)
      for(let k=-1;k<=1;k++)oval(head,s*.464,.011,-.065+k*.068,.095,.015,.014,fur,.007,-s*k*.24)
    }else if(crab){
      for(const a of [-1,1])oval(ear,.047*a,0,.115,.056,.063,.124,salmon,.011,a*.32)
      oval(ear,0,0,.069,.104,.073,.099,salmon,.01)
      oval(head,s*.04,0,.394,.011,.012,.076,ink,0,s*.50)
    }else if(lion){
      oval(ear,0,0,.019,.086,.07,.082)
      for(const a of [-.65,-.06,.54]){
        const x=s*.465*cos(a),z=.40*sin(a)
        oval(head,x,-.064,z,.115,.12,.126,orange,.014)
        oval(head,x,-.176,z,.048,.011,.009,ink,0,s*a)
      }
    }else if(nut)oval(ear,s*.048,0,-.057,.081,.052,.038,fur,.01,-s*.27)
    else if(otter)oval(head,s*.452,.01,.096,.052,.04,.05,ink,0)
    const arm=piece(body,s*.325,0,.407),leg=piece(body,s*.18,0,.148)
    oval(arm,s*.019,.063,-.078,.052,.062,.099,otter?ink:fur)
    oval(leg,0,.008,-.071,.046,.065,.067,otter?ink:fur)
    limbs.push([arm,leg,H+(s<0?1:4)])
  }
  if(otter){
    oval(body,0,.003,.434,.447,.347,.083,'#fffdf9',.014)
    oval(body,0,.35,.408,.078,.028,.038,ink,0)
    oval(tail,-.14,-.075,.052,.195,.05,.116,'#fffdf9',.012,.45)
    for(let j=-3;j<=3;j++)oval(head,.448*sin(j*.32),-.03,.377*cos(j*.32),.009,.015,.039,ink,0,j*.32)
  }
  if(fly){
    oval(tail,0,-.151,.426,.354,.186,.457,'#a9dff5',.014)
    for(let j=-2;j<=2;j++)oval(tail,j*.088,-.30,.612-j*j*.02,.012,.012,.073,'#579ab5',0,j*.24)
  }
  if(cat||lion){
    oval(tail,-.108,-.09,.033,.155,.055,.053,cat?blue:orange,.011,.33)
    oval(tail,-.262,-.103,.128,.061,.062,.116,cat?blue:orange,.011,-.30)
  }
  if(bun)oval(tail,0,-.077,.012,.089,.081,.09,'#fffdf7')
  return {body,head,limbs,ears,tail,face,front,sour}
}
function create(T,groups,H,person,original){
  const {id}=person,hero=groups[H]
  const rig=id==='chiikawa'?original(T,groups,H):model(T,groups,H,person)
  const {body,head,limbs,ears=[],tail}=rig
  hero.userData.avatar=id;body.name='friend-body';head.name='friend-head'
  let lastPose=0,start=null
  function update(now,seat,held,yaw,mode){
    const ease=lastPose?1-Math.exp(-min(.1,(now-lastPose)/1000)*32):1
    lastPose=now
    if(start===null)start=now
    const t=min(1,max(0,(now-start)/1850))
    const u=min(1,max(0,(t-.12)/.76)),wave=t===1?0:sin(PI*u),beat=sin(6*PI*u)
    const power=wave*wave,free=!seat&&!held,walk=free?abs(groups[H+1].rotation.x):0
    const bounce=abs(sin(PI*2*u))
    let lift=0,tilt=0,turn=0,nod=0,arms=0,open=0,lean=0,ear=0,spread=0
    // 인사할 때 카메라를 보되 충돌체와 소품의 방향은 유지한다.
    const show=free&&mode===2?min(1,t/.16,(1-t)/.16):0
    const angle=PI-yaw-hero.rotation.z
    const toward=angle-2*PI*Math.round((angle-PI)/(2*PI))
    switch(id){
      case 'chiikawa':tilt=.13*power;nod=.055*beat*power;break
      case 'hachiware':
        turn=u===1?0:2*PI*u*u*(3-2*u);open=1.1*wave;lift=.11*wave;tilt=.14*wave;break
      case 'usagi':
        lift=.34*bounce;ear=.37*sin(PI*4*u);open=bounce;spread=.57*bounce;break
      case 'momonga':
        lift=.26*wave+.045*wave*beat;tilt=.29*sin(4*PI*u)*wave;open=1.53*wave;lean=-.30*wave;break
      case 'kuri':{
        const map=power>.23?rig.sour:rig.front
        if(rig.face.map!==map){rig.face.map=map;rig.face.emissiveMap=map}
        nod=-.28*power;tilt=.09*sin(PI*14*u)*power;arms=.82*power;break
      }
      case 'shisa':
        tilt=.30*beat*wave;lift=.12*abs(beat)*wave;open=.8*wave;break
      case 'rakko':
        lean=.29*wave;nod=.19*wave;arms=1.6*wave;spread=.6*wave;turn=.42*beat*power;break
      case 'kani':
        ear=.44*beat*wave;tilt=.21*sin(PI*4*u)*wave;open=1.44*wave;break
    }
    body.position.z=seat?.55:free?lift+.038*walk:0
    body.rotation.z=show*toward+(free?turn:0)
    body.rotation.x=free?lean:0
    body.rotation.y=free?tilt*.56:0
    head.rotation.y=tilt*.65;head.rotation.x=nod
    head.rotation.z=.023*sin(now*.0017)
    if(tail)tail.rotation.y=(id==='momonga'?.24:.11)*sin(now*.003)+.48*beat*power
    for(let j=0;j<limbs.length;j++){
      const [arm,leg,i]=limbs[j],s=j?1:-1
      const swing=held||seat?0:groups[i].rotation.x
      const target=held?1.06:seat?.63:.12+1.3*swing
      arm.rotation.x+=(target+(held?0:arms)-arm.rotation.x)*ease
      let raise=open
      if(id==='chiikawa'&&s===1)raise=(1.76+.36*beat)*wave
      if(id==='shisa'||id==='kani')raise+=s*.76*beat*wave
      arm.rotation.y=-s*(.12+.22*abs(swing)+(held?0:raise))
      arm.position.y=held?0:(id==='chiikawa'&&s===1?.19*wave:id==='rakko'?.23*wave:0)
      leg.rotation.x=seat?1.32:groups[i+1].rotation.x*1.45
      leg.rotation.y=free?-s*spread:0
      if(ears[j]){
        const rest=id==='kani'?.48:id==='hachiware'?.17:id==='usagi'?.10:0
        ears[j].rotation.y=s*rest+(id==='kani'?ear:s*ear)+s*.065*walk
      }
    }
    hero.userData.performing=t<1
    return t<1
  }
  return {update,dispose(trash){if(rig.sour){trash.add(rig.front);trash.add(rig.sour)}},play(){start=null},reset(){start=-1e6;hero.userData.performing=false}}
}
global.TourActors={create}
})(window)
