// 무대의 평면 윤곽, 두 계단, 충돌 판정과 미리보기에 같은 원호를 쓴다.
(function (global) {
  'use strict'
  function surface(profile) {
    const {rearY, frontY, rise, stage} = profile
    const {left, right, tip, shoulder, back, height, stairs, stairWidth, tread} = stage
    const middle = (left+right)/2, half = (right-left)/2, sag = shoulder-tip
    const radius = (half*half+sag*sag)/(2*sag)
    const clamp = (x, a, b) => Math.max(a, Math.min(b,x))
    const grade = rise/(frontY-rearY)
    const floor = (x,y) => clamp((frontY-y)*grade, 0, rise)
    const tilt = y => y>rearY && y<frontY ? -Math.atan(grade) : 0
    // R - sqrt(R^2 - dx^2)와 같고, 얕은 원호에서도 정밀도를 유지한다.
    function edge(x) {
      const d2 = (x-middle)**2
      return tip + d2/(radius+Math.sqrt(Math.max(0,radius*radius-d2)))
    }
    // 위에서부터 차례대로 검사한다. 단의 뒷부분은 더 높은 단 아래로 이어진다.
    const layers = [{l:left,r:right,offset:0,z:height}]
    for (const x of stairs) {
      for (const i of [1,2]) layers.push({
        l:x-stairWidth/2, r:x+stairWidth/2, offset:i*tread, z:(3-i)*height/3
      })
    }
    function elevation(x,y,r=0) {
      if (y+r<tip-2*tread || x+r<left || x-r>right || y-r>back) return floor(x,y)
      for (const layer of layers) {
        const {l,r:rightX,offset,z} = layer
        if (x+r<l || x-r>rightX || y+r<tip-offset) continue
        // 원의 중심에서 플레이어를 향한 반직선이 가리키는 최근접 원호 점.
        // 옆면에 가까우면 범위를 해당 단의 양끝으로 제한한다.
        let u = clamp(x,l,rightX)
        if (y<edge(u)-offset) {
          const dy = tip+radius-offset-y
          u = clamp(middle+radius*(x-middle)/Math.hypot(x-middle,dy),l,rightX)
        }
        if ((x-u)**2+Math.max(0,edge(u)-offset-y,y-back)**2<=r*r+1e-12) return z
      }
      return floor(x,y)
    }
    // 소품의 바닥 전체가 놓이는 단의 높이. 경계에 걸치면 놓지 않는다.
    function support(x,y,w,d) {
      const l=x-w/2, r=x+w/2, lo=y-d/2, hi=y+d/2
      for (const layer of layers) {
        const a=Math.max(l,layer.l), b=Math.min(r,layer.r)
        if (a>b || hi<edge(clamp(middle,a,b))-layer.offset || lo>back) continue
        const all = l>=layer.l && r<=layer.r && hi<=back &&
          lo>=Math.max(edge(l),edge(r))-layer.offset
        return all ? layer.z : null
      }
      if ((lo<rearY && hi>rearY) || (lo<frontY && hi>frontY)) return null
      return floor(x,y)
    }
    function step(x,y,h) {
      if (Math.abs(h-floor(x,y))<1e-6) return true
      return h<=height && y>tip-2*tread-.19 && y<shoulder+.2 &&
        stairs.some(u=>Math.abs(x-u)<stairWidth/2+.17) && Math.abs(h-elevation(x,y,.162))<1e-6
    }
    return {floor, tilt, elevation, support, step, edge, layers, stage, middle, grade, profile}
  }

  // 한 개의 정점 색상 메시로 상판, 목재 마감, 코너와 계단을 함께 그린다.
  function createMesh(T, model) {
    const {stage,edge,layers} = model
    const {left,right,back,height,tread} = stage
    const xyz=[], rgb=[], indices=[], color=new T.Color()
    function quad(a,b,c,d,tint) {
      const n=xyz.length/3
      xyz.push(...a,...b,...c,...d)
      color.setHex(tint)
      for (let i=0;i<4;i++) rgb.push(color.r,color.g,color.b)
      indices.push(n,n+1,n+2,n,n+2,n+3)
    }
    // 수평면은 항상 +Z, 앞판은 -Y를 향한다.
    function strip(x,u,y,v,dy,dv,z,tint) {
      quad([x,y,z],[u,v,z],[u,v+dv,z],[x,y+dy,z],tint)
    }
    function fascia(x,u,y,v,z,h,tint) {
      quad([x,y,z],[u,v,z],[u,v,h],[x,y,h],tint)
    }
    function sides(l,r,offset,top,depth) {
      const a=edge(l)-offset,b=edge(r)-offset
      const endL=depth ? a+depth : back, endR=depth ? b+depth : back
      quad([l,endL,0],[l,a,0],[l,a,top],[l,endL,top],0x8d5032)
      quad([r,b,0],[r,endR,0],[r,endR,top],[r,b,top],0x8d5032)
    }
    const boards=[0xdba16b,0xe1ae78,0xd8a16b,0xe2b17d,0xdca774,0xe6b681,0xd49d69]
    const slats=[0xc88856,0xd89d64,0xcf8d57,0xd09863,0xc28254]
    const steps=180, span=(right-left)/steps
    for (let i=0;i<steps;i++) {
      const a=left+span*i, b=left+span*(i+1), y=edge(a), v=edge(b)
      fascia(a,b,y,v,0,.055,0x71412c)
      fascia(a,b,y,v,.055,height-.068,slats[i%slats.length])
      const s=.052
      fascia(a,a+span*s,y-.0005,y+(v-y)*s-.0005,.055,height-.068,0x935932)
      fascia(a,b,y,v,height-.068,height-.022,0x86452b)
      fascia(a,b,y,v,height-.022,height-.008,0xe8b978)
      fascia(a,b,y,v,height-.008,height,0x713e2a)
      strip(a,b,y,v,.068,.068,height,0x7d442b)
      strip(a,b,y+.068,v+.068,.014,.014,height,0xffd595)
      strip(a,b,y+.082,v+.082,.026,.026,height,0xa46136)
      // 상판 앞쪽 판재는 곡선을 따르고 뒤로 갈수록 직선으로 이어진다.
      const rows=15, da=(back-y-.108)/rows, db=(back-v-.108)/rows
      for (let j=0;j<rows;j++) {
        const startA=y+.108+j*da, startB=v+.108+j*db
        const end=(i+11*j)%52===0
        const col=boards[(j*3+Math.floor((i+11*j)/52))%boards.length]
        strip(a,b,startA,startB,da-.002,db-.002,height,col)
        strip(a,b,startA+da-.002,startB+db-.002,.002,.002,height,0xb07a4d)
        if (end) strip(a,a+.002,startA,startA+(startB-startA)*.002/span,da,da,height+.0003,0xaa764f)
      }
    }
    sides(left,right,0,height,0)
    fascia(right,left,back,back,0,height,0x955939)
    for (const {l,r,offset,z} of layers.slice(1)) {
      const count=24
      for(let j=0;j<count;j++) {
        const a=l+(r-l)*j/count,b=l+(r-l)*(j+1)/count
        const y=edge(a)-offset,v=edge(b)-offset
        fascia(a,b,y,v,0,z-.031,0x9e5d39)
        fascia(a,b,y,v,z-.031,z,0xe0a66e)
        strip(a,b,y,v,.026,.026,z,0xf2c78d)
        strip(a,b,y+.026,v+.026,.026,.026,z,0x584231)
        strip(a,b,y+.052,v+.052,tread-.052,tread-.052,z,0xd8a36b)
      }
      sides(l,r,offset,z,tread)
    }
    // 경사판 아래 쐐기의 밑면은 앞뒤 수평부와 같은 높이에서 끝난다.
    const {width:W, rearY:y0, frontY:y1, rise:h} = model.profile
    const z0=-.115
    quad([-.001,y1,z0],[-.001,y0,z0],[-.001,y0,h],[-.001,y1,0],0xb3ab9a)
    quad([W+.001,y0,z0],[W+.001,y1,z0],[W+.001,y1,0],[W+.001,y0,h],0xb3ab9a)
    quad([0,y0,z0],[0,y1,z0],[W,y1,z0],[W,y0,z0],0x988e7d)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.73}))
    mesh.name='av-curved-stage'
    return mesh
  }
  global.AuditoriumStage = {surface, createMesh}
})(window)
