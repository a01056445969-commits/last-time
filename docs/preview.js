/* GusanSchool local thumbnail renderer. No external network requests. */
(function (global) {
  'use strict';
  const WIDTH = 800, HEIGHT = 450, ASPECT = WIDTH / HEIGHT;
  const DEG = Math.PI / 180;
  let renderer = null, webglUnavailable = false;
  let queue = Promise.resolve();

  // Choose an interior eye-level view, using the same rectangular collision
  // information as the game. Never place the camera inside tall furniture.
  function eyeCamera(T, data, meta) {
    const W=Number(meta.width),D=Number(meta.depth),H=Number(meta.height)||2.8;
    if(!(W>0&&D>0))return null;
    if (data[3]?.auditorium) {
      const camera=new T.PerspectiveCamera(54,ASPECT,.045,60);
      camera.up.set(0,0,1);
      camera.position.set(W/2,.56,data[3].auditorium.rise+1.71);
      camera.lookAt(W/2,8.48,1.05);
      camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
      return camera;
    }
    const eye=Math.min(1.48,H-.35), margin=.32;
    const coll=(data[1]||[]).filter(v=>Array.isArray(v)&&v.length>=5);
    const movable=(data[2]||[]).map(([i,p,w,d,h])=>[p[0]-w/2,p[0]+w/2,p[1]-d/2,p[1]+d/2,p[2]+h]);
    const solids=coll.concat(movable);
    const tall=solids.filter(r=>r[4]>eye-.10);
    function clear(x,y) {
      return x>margin&&x<W-margin&&y>margin&&y<D-margin&&
        !solids.some(([l,r,b,t,h])=>h>.20&&x>l-.16&&x<r+.16&&y>b-.16&&y<t+.16);
    }
    function ray(x,y,dx,dy,blocks) {
      let tmax=Math.min(dx>0?(W-x)/dx:dx<0?-x/dx:Infinity,dy>0?(D-y)/dy:dy<0?-y/dy:Infinity);
      for(const [l,r,b,t] of blocks) {
        let lo=0,hi=tmax;
        for(const [a,v,m,n] of [[x,dx,l,r],[y,dy,b,t]]) {
          if(Math.abs(v)<1e-8){if(a<m||a>n){lo=Infinity;break;}}
          else {const p=(m-a)/v,q=(n-a)/v;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));}
        }
        if(lo<=hi&&lo>=0)tmax=Math.min(tmax,lo);
      }
      return Math.max(0,tmax);
    }
    const spawn=Array.isArray(meta.spawn)?meta.spawn:[W/2,D/2];
    const candidates=[spawn];
    for(const fx of [.10,.22,.50,.78,.90])
      for(const fy of [.10,.22,.50,.78,.90])
        if(fx<.24||fx>.76||fy<.24||fy>.76)candidates.push([fx*W,fy*D]);
    let best=null,score=-Infinity;
    for(const [x,y] of candidates) {
      if(!clear(x,y))continue;
      for(let i=0;i<16;i++) {
        const a=i*Math.PI/8,dx=Math.cos(a),dy=Math.sin(a);
        const main=ray(x,y,dx,dy,tall);
        if(main<Math.min(1.4,Math.min(W,D)*.45))continue;
        const spread=[-.45,-.22,.22,.45].map(v=>ray(x,y,Math.cos(a+v),Math.sin(a+v),tall));
        const avg=spread.reduce((s,v)=>s+v,0)/spread.length;
        const nearby=ray(x,y,dx,dy,solids.filter(r=>r[4]>.30));
        // Favour depth, a broad opening, foreground furniture and the original spawn.
        const rank=Math.min(main,10)*.65+Math.min(avg,8)*.75+
          (nearby>0.7&&nearby<4.5?.65:0)+
          (1-Math.min(1,Math.hypot(x-spawn[0],y-spawn[1])/Math.hypot(W,D)))*.6;
        if(rank>score){score=rank;best={x,y,dx,dy};}
      }
    }
    if(!best&&clear(...spawn)) {
      const dx=W/2-spawn[0],dy=D/2-spawn[1],n=Math.hypot(dx,dy)||1;
      best={x:spawn[0],y:spawn[1],dx:dx/n||0,dy:dy/n||1};
    }
    if(!best)return null;
    const camera=new T.PerspectiveCamera(48,ASPECT,.045,Math.max(60,Math.hypot(W,D)*3));
    camera.up.set(0,0,1);
    camera.position.set(best.x,best.y,eye);
    camera.lookAt(best.x+best.dx*5,best.y+best.dy*5,eye-.40);
    camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
    return camera;
  }

  function prepare(T, data, meta, overview=false) {
    if (!Array.isArray(data) || !Array.isArray(data[0])) throw Error('공간 데이터 형식 오류');
    const interiorCamera=overview?null:eyeCamera(T,data,meta);
    const scene = new T.Scene();
    scene.background = new T.Color(0xe9efeb);
    const groups = [], hidden = [], geometries = [
      new T.BoxGeometry(1,1,1),
      new T.SphereGeometry(.5, 16, 12)
    ];
    const material = new T.MeshStandardMaterial({roughness:.9});
    const dummy = new T.Object3D();
    const color = new T.Color();
    const meshes = [];
    let count = 0;
    for (const [i, node] of data[0].entries()) {
      const [name, parent, pos, heading, parts, tilt] = node;
      // Keep walls and ceiling in the interior view. Hide the player only.
      // The cutaway fallback hides the shell to show the full room.
      hidden[i] = (!interiorCamera && i === 2) || name === 'student' || !!hidden[parent];
      const g = new T.Group();
      groups.push(g);
      (groups[parent] || scene).add(g);
      g.position.set(...pos);
      g.rotation.order = 'ZXY';
      g.rotation.z = heading * DEG;
      if (tilt) { g.rotation.x = tilt[0] * DEG; g.rotation.y = tilt[1] * DEG; }
      if (hidden[i]) { g.visible = false; continue; }
      for (let k=0;k<2;k++) {
        const list = parts.filter(p => p[7] === k);
        if (!list.length) continue;
        const inst = new T.InstancedMesh(geometries[k], material, list.length);
        for (let j=0;j<list.length;j++) {
          const [x,y,z,w,d,h,c] = list[j];
          dummy.position.set(x,y,z); dummy.scale.set(w,d,h); dummy.updateMatrix();
          inst.setMatrixAt(j,dummy.matrix);
          inst.setColorAt(j,color.set('#'+c));
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        g.add(inst); meshes.push(inst); count += list.length;
      }
    }
    if (!count) { geometries.forEach(g=>g.dispose()); material.dispose(); throw Error('표시할 도형이 없습니다'); }
    const av=data[3]?.auditorium;
    let stage;
    if(av){
      const model=global.AuditoriumStage.surface(av);
      stage=global.AuditoriumStage.createMesh(T,model);
      groups[1].add(stage);
      const outline=data[0].findIndex(row=>row[0]==='av-outline');
      if(outline>=0)groups[outline].visible=!interiorCamera;
    }
    scene.updateMatrixWorld(true);
    const bounds = new T.Box3();
    for (const mesh of meshes) {
      mesh.computeBoundingBox();
      bounds.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    }
    if (bounds.isEmpty()) throw Error('공간 경계가 비어 있습니다');
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    const dist = Math.max(size.length(), 1) * 2.2;
    const camera = new T.OrthographicCamera(-1,1,1,-1,.01,dist*4);
    camera.up.set(0,0,1);
    camera.position.copy(center).add(new T.Vector3(.43,-1,1.05).normalize().multiplyScalar(dist));
    camera.lookAt(center); camera.updateMatrixWorld(true);
    let maxX=0,maxY=0;
    for (const x of [bounds.min.x,bounds.max.x])
      for (const y of [bounds.min.y,bounds.max.y])
        for (const z of [bounds.min.z,bounds.max.z]) {
          const p = new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
          maxX = Math.max(maxX,Math.abs(p.x)); maxY = Math.max(maxY,Math.abs(p.y));
        }
    const halfHeight = Math.max(maxY,maxX/ASPECT,.1)*1.13;
    camera.left=-halfHeight*ASPECT; camera.right=halfHeight*ASPECT;
    camera.top=halfHeight; camera.bottom=-halfHeight; camera.updateProjectionMatrix();
    const sun=new T.DirectionalLight(0xfff4dd,1.9);
    sun.position.set(-4,-6,10);
    scene.add(sun,new T.HemisphereLight(0xffffff,0x889b9c,1.85));
    return {scene,camera:interiorCamera||camera,meshes,stage,count,dispose(){
      if(stage){stage.geometry.dispose();stage.material.dispose();}
      meshes.forEach(m=>m.dispose());
      geometries.forEach(g=>g.dispose()); material.dispose();
    }};
  }

  function getRenderer(T) {
    if (!renderer) {
      renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setPixelRatio(1); renderer.setSize(WIDTH,HEIGHT,false);
      renderer.outputColorSpace=T.SRGBColorSpace;
    }
    return renderer;
  }

  // CPU fallback: axonometric projection of boxes using a normal 2D canvas.
  // Ellipsoids are approximated by their boxes here only.
  function fallback(T, prepared) {
    const canvas=document.createElement('canvas'); canvas.width=WIDTH; canvas.height=HEIGHT;
    const ctx=canvas.getContext('2d'); if(!ctx)throw Error('미리보기 Canvas 지원 없음');
    ctx.fillStyle='#e9efeb'; ctx.fillRect(0,0,WIDTH,HEIGHT);
    const cube=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],
      [-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
    const sides=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    const faces=[], matrix=new T.Matrix4(), world=new T.Matrix4(), c=new T.Color();
    for(const mesh of prepared.meshes) {
      for(let j=0;j<mesh.count;j++) {
        mesh.getMatrixAt(j,matrix); mesh.getColorAt(j,c);
        world.multiplyMatrices(mesh.matrixWorld,matrix);
        const p=cube.map(v=>new T.Vector3(...v).applyMatrix4(world).project(prepared.camera));
        for(let i=0;i<sides.length;i++) {
          const q=sides[i].map(k=>p[k]);
          const cross=(q[1].x-q[0].x)*(q[2].y-q[0].y)-(q[1].y-q[0].y)*(q[2].x-q[0].x);
          if(cross<=0)continue;
          const shade=[.7,1,.85,.72,.82,.76][i];
          faces.push({q,z:q.reduce((s,v)=>s+v.z,0)/4,fill:'#'+c.clone().multiplyScalar(shade).getHexString()});
        }
      }
    }
    // WebGL을 쓰지 못하는 환경에서도 곡선 상판이 남도록 삼각형을 투영한다.
    if(prepared.stage){
      const {geometry,matrixWorld}=prepared.stage, {position,color}=geometry.attributes;
      const index=geometry.index.array;
      for(let i=0;i<index.length;i+=3){
        const q=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,index[i+j])
          .applyMatrix4(matrixWorld).project(prepared.camera));
        if((q[1].x-q[0].x)*(q[2].y-q[0].y)<=(q[1].y-q[0].y)*(q[2].x-q[0].x))continue;
        faces.push({q,z:(q[0].z+q[1].z+q[2].z)/3,fill:'#'+c.fromBufferAttribute(color,index[i]).getHexString()});
      }
    }
    faces.sort((a,b)=>b.z-a.z);
    for(const {q,fill} of faces) {
      ctx.beginPath(); q.forEach((v,i)=>{const x=(v.x+1)*WIDTH/2,y=(1-v.y)*HEIGHT/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    }
    return canvas.toDataURL('image/jpeg',.88);
  }

  async function render(id, meta, tile) {
    const T = global.THREE;
    if (!T) throw Error('Three.js 로딩 실패');
    const resp=await fetch('rooms/'+encodeURIComponent(id)+'.json',{cache:'no-store'});
    if(!resp.ok)throw Error('공간 데이터 로딩 실패');
    const data=await resp.json();
    const prepared=prepare(T,data,meta,webglUnavailable);
    try {
      let url;
      if(!webglUnavailable) {
        try {
          const r=getRenderer(T);r.render(prepared.scene,prepared.camera);
          url=r.domElement.toDataURL('image/jpeg',.88);
        } catch(err) {
          console.warn('WebGL thumbnail fallback',err);
          webglUnavailable=true; if(renderer){renderer.dispose();renderer=null;}
        }
      }
      if(!url){
        if(prepared.camera.isPerspectiveCamera){
          const cutaway=prepare(T,data,meta,true);
          try{url=fallback(T,cutaway);}finally{cutaway.dispose();}
        }else url=fallback(T,prepared);
      }
      const img=document.createElement('img');
      img.alt=meta.name+' 3D 미리보기'; img.className='room-preview';
      img.src=url; img.decoding='async'; tile.replaceWith(img);
    } finally {prepared.dispose();}
  }

  function schedule(id,meta,tile) {
    const run=()=>{queue=queue.then(()=>render(id,meta,tile)).catch(err=>{
      console.warn('미리보기 생성 실패:',id,err);
      tile.textContent=meta.name;
      tile.title='미리보기를 생성하지 못했지만 공간 열기를 시도할 수 있습니다.';
    });};
    if('IntersectionObserver' in global) {
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){observer.disconnect();run();}
      },{rootMargin:'400px'});
      observer.observe(tile);
    } else run();
  }
  const api={schedule,prepare,eyeCamera};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else global.RoomPreview=api;
})(typeof window!=='undefined'?window:globalThis);
