// 음악실 · m, +Y가 합주실, +Z가 위
;(function(){
'use strict'
const {min,max,hypot,abs,sin,cos,PI}=Math
const {ceil,tables}={"ceil":[[6.985,7.575,9.42,11.06,2.72,2.1],[0.55,6.98,12.7675,12.9525,2.72,2.36],[0.29,0.55,12.4175,12.6725,2.72,2.359],[6.98,7.24,12.4175,12.6725,2.72,2.359],[0.345,7.185,1.0225,1.1375,2.72,2.652],[0.345,7.185,3.4825,3.5975,2.72,2.652],[0.345,7.185,5.6725,5.7875,2.72,2.652],[0.345,7.185,7.7725,7.8875,2.72,2.652],[0.345,7.185,9.8125,9.9275,2.72,2.652],[0.345,7.185,11.9225,12.0375,2.72,2.652],[5.2,6.1,1.865,2.755,2.72,2.613],[1.49,2.39,10.395,11.285,2.72,2.613],[3.23,4.13,13.775,14.665,2.72,2.613],[3.584,3.946,8.65,8.97,2.72,2.375],[0.068,0.312,3.03,3.37,2.72,2.17],[7.218,7.462,3.03,3.37,2.72,2.17],[2.145,2.995,4.195,5.045,2.72,2.41],[4.535,5.385,6.345,7.195,2.72,2.41]],"tables":[[0.615,2.225,2.03,2.73,0.8],[2.96,4.57,2.03,2.73,0.8],[5.305,6.915,2.03,2.73,0.8],[0.615,2.225,3.67,4.37,0.8],[2.96,4.57,3.67,4.37,0.8],[5.305,6.915,3.67,4.37,0.8],[0.615,2.225,5.31,6.01,0.8],[2.96,4.57,5.31,6.01,0.8],[5.305,6.915,5.31,6.01,0.8],[0.615,2.225,6.95,7.65,0.8],[2.96,4.57,6.95,7.65,0.8],[5.305,6.915,6.95,7.65,0.8],[0.615,2.225,8.59,9.29,0.8],[2.96,4.57,8.59,9.29,0.8],[5.305,6.915,8.59,9.29,0.8],[0.071,0.801,9.543,11.017,0.765]]}
const stage=11.46,lift=.24
// 공통 보행 코드가 24cm 단차를 지날 때 양발이 차례로 올라가도록 처리한다.
const floor=(x,y)=>lift*min(1,max(0,(y-stage+.064)/.128))
const inside=(rect,x,y,r)=>max(rect[0]-x,0,x-rect[1])**2+max(rect[2]-y,0,y-rect[3])**2<r*r
function ceiling(x,y){
  let low=2.72
  for(const rect of ceil)if(inside(rect,x,y,.162))low=min(low,rect[5])
  return low
}
// 드럼 테두리와 의자 다리처럼 기울어진 작은 부품도 변환 행렬은 유지하고 함께 그린다.
function batch(T,root,moving){
  root.updateWorldMatrix(true,true)
  const inv=new T.Matrix4().copy(root.matrixWorld).invert(),byType=new Map()
  function visit(node){
    if(moving.has(node))return
    if(node.isInstancedMesh){
      if(!byType.has(node.geometry))byType.set(node.geometry,[])
      byType.get(node.geometry).push(node)
    }else node.children.forEach(visit)
  }
  visit(root)
  const matrix=new T.Matrix4(),local=new T.Matrix4(),color=new T.Color()
  for(const [geometry,meshes] of byType){
    if(meshes.length<2)continue
    const combined=new T.InstancedMesh(geometry,meshes[0].material,meshes.reduce((s,o)=>s+o.count,0))
    let j=0
    for(const obj of meshes){
      local.multiplyMatrices(inv,obj.matrixWorld)
      for(let i=0;i<obj.count;i++){
        obj.getMatrixAt(i,matrix);obj.getColorAt(i,color)
        combined.setMatrixAt(j,matrix.premultiply(local));combined.setColorAt(j++,color)
      }
      obj.removeFromParent();obj.dispose()
    }
    root.add(combined)
  }
}
// 제공 도면의 판재 폭, 길이, 두 색상과 가구 배치로 마루를 만든다.
function wood(c,start,end,z){
  const {T,meta,fixed}=c, canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=Math.round(768*(end-start)/meta.width)
  const g=canvas.getContext('2d')
  if(!g?.setTransform)return
  let seed=2026
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  g.setTransform(canvas.width/meta.width,0,0,-canvas.height/(end-start),0,canvas.height)
  g.fillStyle='#b28560';g.fillRect(0,0,meta.width,end-start)
  for(let i=0;i*.124<meta.width;i++){
    const x=i*.124
    for(let b=-(i*7%13)/13*1.126;b<end-start;b+=1.126){
      const k=Math.round(205+24*(start+b)/meta.depth+rand()*10-5)
      g.fillStyle='rgb('+(z?k:1.045*k)+','+k*(z?.784:.868)+','+k*(z?.534:.662)+')'
      g.fillRect(x,b,.122,1.121)
      for(let j=0;j<7;j++){
        g.fillStyle=j%2?'#7237140f':'#ffefdb23'
        g.fillRect(x+rand()*.12,b+rand()*.31,.002+rand()*.008,.21+.61*rand())
      }
    }
  }
  for(const [l,r,b,t,h] of fixed){
    if(b>end||t<start)continue
    for(let j=9;j>0;j--){
      const d=.03*j
      g.fillStyle='rgba(71,39,19,'+(10-j)*(h>1?.006:.0035)+')'
      g.fillRect(l-d,b-start-d,r-l+2*d,t-b+2*d)
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  const plane=new T.Mesh(new T.PlaneGeometry(meta.width,end-start,16,26),new T.MeshBasicMaterial({map:texture}))
  plane.position.set(meta.width/2,(start+end)/2,z+.001)
  c.groups[1].add(plane)
}
// 수업 공간과 합주실에 같은 흡음판을 사용한다.
function acousticPanels(c){
  const {T,meta:{width:w,depth:d,height:h}}=c
  function panel(width,height,n,m){
    const canvas=document.createElement('canvas'),u=80
    canvas.width=u*n;canvas.height=u*m
    const ctx=canvas.getContext('2d')
    if(!ctx?.setTransform)return
    ctx.fillStyle='#dfdcd6';ctx.fillRect(0,0,canvas.width,canvas.height)
    for(let y=0;y<m;y++)for(let x=0;x<n;x++){
      ctx.fillStyle='#f5f2eb';ctx.fillRect(x*u+.6,y*u+.6,u-1.2,u-1.2)
      ctx.fillStyle='#a9a5a0'
      for(let j=5;j<u-4;j+=4)for(let i=5;i<u-4;i+=4)ctx.fillRect(x*u+i,y*u+j,1,1)
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const plane=new T.Mesh(new T.PlaneGeometry(width,height,n*2,m*2),new T.MeshStandardMaterial({map,roughness:1}))
    c.groups[2].add(plane)
    return plane
  }
  const left=panel(d,h,14,3)
  if(!left)return
  left.rotation.order='ZXY';left.rotation.x=PI/2;left.rotation.z=PI/2;left.position.set(.0015,d/2,h/2)
  const right=left.clone();right.rotation.z=-PI/2;right.position.x=w-.0015
  const far=panel(w,h,7,3);far.rotation.x=PI/2;far.position.set(w/2,d-.0015,h/2)
  const back=far.clone();back.rotation.order='ZXY';back.rotation.z=PI;back.position.y=.0015
  const sky=panel(w,d,13,26);sky.rotation.x=PI;sky.position.set(w/2,d/2,h-.0015)
  c.groups[2].add(right,back)
}
RoomFeatures.register(c=>c.id==='music_room',(c,ui)=>{
  const {groups,T,featureData:fd,items,nodes,fixed,tell}=c
  const fans=fd.fans.map(f=>groups[f.node]),doors=[]
  nodes.forEach(([name,_,p],i)=>{if(name==='slider')doors.push({obj:groups[i],y:p[1],sign:Math.sign(p[1]-10.24)})})
  const moving=new Set([...fans,...doors.map(d=>d.obj)])
  for(const i of [1,2,3,...items.map(o=>o[0])])batch(T,groups[i],moving)
  acousticPanels(c)
  wood(c,0,stage,0);wood(c,stage,c.meta.depth,lift)
  const seats=new Map(fd.seats.map(a=>[a.node,a]))
  const closeRect=(p,w,d,h)=>[p.x-w/2,p.x+w/2,p.y-d/2,p.y+d/2,p.z+h]
  const occupied=()=>fixed.concat(items.filter(([i])=>i!==c.state.held).map(([i,_,w,d,h])=>[...closeRect(groups[i].position,w,d,h),i]))
  let spin=false,opening=0,angle=0,tip=''
  ui.panel.dataset.room='music_room'
  const sitBtn=ui.add('KeyF','F 앉기',sit)
  const fanBtn=ui.add('KeyG','G 선풍기 켜기',()=>{spin=!spin;showFan();tell(spin?'선풍기를 켰어요':'선풍기를 껐어요')})
  function showFan(){
    fanBtn.textContent=spin?'G 선풍기 끄기':'G 선풍기 켜기'
    fanBtn.setAttribute('aria-pressed',String(spin))
    fanBtn.style.background=spin?'#1d7560':'#2a495f'
  }
  function nearby(chairs=false){
    const {held,x,y,z,seat}=c.state
    if(held||seat)return 0
    let best=0,limit=1.18
    const barriers=chairs?occupied():[]
    for(const [i,_,w,d,h] of items){
      if(chairs&&!seats.has(i))continue
      const p=groups[i].position,dx=p.x-x,dy=p.y-y,r=hypot(dx,dy)
      if(r>=limit||abs(p.z-z)>=1||z>=p.z+h-.001&&inside(closeRect(p,w,d,h),x,y,.162)||!c.clear(p.x,p.y,i))continue
      if(chairs&&barriers.some(b=>{
        if(b[5]===i||b[4]<=z+.34||!inside(b,p.x,p.y,1.28))return false
        for(let k=1;k<12;k++)if(inside(b,x+dx*k/12,y+dy*k/12,.089))return true
        return false
      }))continue
      best=i;limit=r
    }
    return best
  }
  function sit(){
    if(c.state.seat)return c.sitAt(null)
    if(c.state.held)return tell('먼저 손에 든 물건을 놓아 주세요')
    const i=nearby(true)
    if(!i)return tell('책상을 돌아 의자 옆으로 다가가세요')
    const p=groups[i].position
    c.sitAt(p,seats.get(i).heading*PI/180,p.z+.452)
  }
  function drop(){
    const {x,y,z,face,yaw,held:i,mode}=c.state
    const [,,w,d]=items.find(row=>row[0]===i),a=mode===1?yaw:face
    const barriers=occupied()
    for(const dist of [.60,.46,.78,.93]){
      const u=x+dist*sin(a),v=y+dist*cos(a),l=u-w/2,r=u+w/2,b=v-d/2,t=v+d/2
      if(l<.015||b<.015||r>c.meta.width-.015||t>c.meta.depth-.015||
        inside([l,r,b,t],x,y,.162)||!c.clear(u,v,i)||abs(v-stage)<d/2+.01||
        (r>6.91&&abs(v-10.24)<.82+d/2))continue
      const hits=barriers.filter(q=>q[0]<r+.002&&q[1]>l-.002&&q[2]<t+.002&&q[3]>b-.002)
      let level=v>=stage?lift:0
      if(hits.length){
        const q=hits[0]
        if(hits.length!==1||seats.has(i)||q.length!==5||!tables.some(row=>row.every((k,j)=>abs(k-q[j])<1e-5)))continue
        if(l<q[0]||r>q[1]||b<q[2]||t>q[3])continue
        level=q[4]
      }
      if(abs(level-z)>1.01)continue
      groups[i].position.set(u,v,level);groups[i].rotation.z=0;c.release()
      return tell('내려놓았어요')
    }
    tell('조금 물러서거나 빈 곳을 바라보세요')
  }
  function update(dt){
    const {x,y,held,seat}=c.state
    if(spin)angle=(angle+dt*510*PI/180)%(PI*2)
    for(const o of fans)o.rotation.z=angle
    const near=x>5.57&&abs(y-10.24)<1.41
    opening=x>6.52&&abs(y-10.24)<1.12?1:near?min(1,opening+dt*3.7):max(0,opening-dt*2.3)
    for(const d of doors)d.obj.position.y=d.y+d.sign*.82*opening
    const msg=seat?'F 또는 일어나기를 누르세요':held?c.label(held)+' · 놓기(E)':near?'가까이 다가가면 문이 열려요':y>=stage?'합주실 · 피아노와 드럼을 둘러보세요':'의자 옆에서 앉기(F) · 악보와 연필은 집기(E)'
    if(msg!==tip){
      ui.help.textContent=tip=msg
      sitBtn.textContent=seat?'F 일어나기':'F 앉기'
    }
  }
  function after(){
    const {held:i,x,y,z,face}=c.state
    if(!i)return
    const [,,w,d,h]=items.find(row=>row[0]===i),s=sin(face),a=cos(face)
    const width=abs(w*a)+abs(d*s),depth=abs(d*a)+abs(w*s)
    const barriers=occupied()
    for(const [forward,side,up] of [[.415,0,seats.has(i)?.32:.52],[.39,0,.85],[.24,.26,.86],[.24,-.26,.86],[.22,0,1.08]]){
      const u=x+forward*s+side*a,v=y+forward*a-side*s
      if(u<width/2||u>c.meta.width-width/2||v<depth/2||v>c.meta.depth-depth/2||z+up+h>ceiling(u,v))continue
      if(barriers.some(([l,r,b,t,k])=>k>z+up&&u+width/2>l&&u-width/2<r&&v+depth/2>b&&v-depth/2<t))continue
      groups[i].position.set(u,v,z+up);return
    }
    groups[i].position.set(x,y,z+max(.36,min(1.04,ceiling(x,y)-z-h-.02)))
  }
  return {layoutKey:'music_v1',floor,elevation:floor,ceiling,candidate:nearby,drop,update,after,
    step:(x,y,h)=>abs(h-floor(x,y))<.00001,
    jumpLimit:(x,y)=>min(floor(x,y)+.99,ceiling(x,y)-1.42),
    reset(){opening=angle=0;spin=false;tip='';showFan()
      for(const o of fans)o.rotation.z=0
      for(const d of doors)d.obj.position.y=d.y
    }
  }
})
})()
