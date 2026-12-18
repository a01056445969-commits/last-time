"""Convert scene-tree JSON into the local web renderer's node format."""
import math
import re

def need(ok, message):
    if not ok:
        raise ValueError(message)

def vector(v, n, label):
    need(isinstance(v,list) and len(v)==n and all(type(x) in (int,float) and math.isfinite(x) and abs(x)<1000 for x in v),f'{label}: 숫자 {n}개 필요')
    return v

def angle(v,label):
    return vector([v],1,label)[0]

def from_scene(d):
    coords=d['coordinates']
    need(d.get('units')=='m' and coords.get('up')=='Z' and coords.get('depth')=='+Y' and coords.get('angles')=='degrees' and coords.get('primitiveAnchor')=='center' and coords.get('origin')=='frontLeftFloor','지원하지 않는 좌표계')
    r=d['room']
    W,D,H=vector([r['width'],r['depth'],r['height']],3,'room')
    need(2<=W<=100 and 2<=D<=100 and 2.5<=H<=20,'공간 크기 오류')
    x,y,z=vector(d['spawn']['position'],3,'spawn')
    need(.17<x<W-.17 and .17<y<D-.17 and abs(z)<.001,'시작 위치는 실내 바닥이어야 합니다')
    name=d['name']
    need(isinstance(name,str) and 0<len(name)<100,'공간 이름 오류')
    floor=d.get('floor','미지정')
    desc=d.get('description','자습 공간' if d.get('id')=='studyroom' else '추가 공간')
    for s in (floor,desc): need(isinstance(s,str) and 0<len(s)<100,'층/설명 오류')
    nodes=[[n,p,[0,0,0],0,[]] for n,p in [('root',-1),('room',0),('shell',0),('cut',0)]]
    fixed=[]; items=[]; omitted={'text':0,'pointLight':0,'hidden':0}
    def branch(n,parent,depth=0,force=False):
        need(isinstance(n,dict) and depth<60 and len(nodes)<30000,'장면 구조가 너무 깊거나 큽니다')
        if n.get('visible') is False:
            omitted['hidden']+=1
            return
        typ=n.get('type')
        if typ in ('text','pointLight'):
            omitted[typ]+=1
            return
        need(typ in (None,'box','ellipsoid'),'지원하지 않는 도형: '+str(typ))
        pos=vector(n.get('position',[0,0,0]),3,'position')
        heading=angle(n.get('heading',0),'heading')
        roll=angle(n.get('roll',0),'roll')
        pitch=angle(n.get('pitch',0),'pitch')
        if force or any(pos) or heading or roll or pitch:
            parent0=parent; parent=len(nodes)
            nodes.append([str(n.get('name','shape'))[:99],parent0,pos,heading,[],[pitch,roll]])
        if typ:
            a,b,c=vector(n['center'],3,'center')
            w,dep,h=vector(n['size'],3,'size')
            need(min(w,dep,h)>0,'도형 크기는 양수여야 합니다')
            color=n['color']
            need(isinstance(color,str) and re.fullmatch(r'#?[0-9a-fA-F]{6}',color),'도형 색상 오류')
            nodes[parent][4].append([a,b,c,w,dep,h,color.lstrip('#'),int(typ=='ellipsoid')])
        children=n.get('children',[])
        need(isinstance(children,list),'children 배열 오류')
        for c in children: branch(c,parent,depth+1)
    # Scene already contains walls/floor. Do not generate duplicate enclosure.
    root=d['scene']
    need(isinstance(root,dict) and isinstance(root.get('children'),list),'scene.children 배열 필요')
    for n in root['children']:
        label=n.get('name','').lower()
        group=2 if label in ('walls and ceiling','corridor backdrop','sliding glass') else 3 if label=='partitions' else 1
        branch(n,group)
    need(any(n[4] for n in nodes),'공간 도형이 없습니다')
    need(isinstance(d['colliders'],list),'colliders 배열 필요')
    for c in d['colliders']:
        a,b,z0=vector(c['min'],3,'collider min'); u,v,z1=vector(c['max'],3,'collider max')
        need(a<u and b<v and z0<z1,'충돌 범위 min/max 오류')
        # Engine represents collision as solid from floor; ignore below-floor geometry.
        if z1>0: fixed.append([a,u,b,v,z1])
    need(isinstance(d['movableObjects'],list),'movableObjects 배열 필요')
    for obj in d['movableObjects']:
        need(obj.get('collisionAnchor')=='bottomCenter','소품 충돌 기준 오류')
        p=vector(obj['position'],3,'소품 position')
        w,dep,h=vector(obj['collisionSize'],3,'collisionSize')
        need(min(w,dep,h)>0,'소품 크기 오류')
        need(isinstance(obj.get('name'),str) and obj['name'],'소품 이름 오류')
        copyobj=dict(obj); copyobj['name']={'Chair':'의자','Pen':'펜','Book':'책','Bag':'가방'}.get(obj['name'],obj['name'])
        index=len(nodes)
        branch(copyobj,0,force=True)
        need(len(nodes)>index,'보이지 않는 소품은 지원하지 않습니다')
        if obj.get('movable',True): items.append([index,p,w,dep,h])
        else: fixed.append([p[0]-w/2,p[0]+w/2,p[1]-dep/2,p[1]+dep/2,p[2]+h])
    obstacles=fixed+[[p[0]-w/2,p[0]+w/2,p[1]-dep/2,p[1]+dep/2,p[2]+h] for _,p,w,dep,h in items]
    for l,r,u,t,h in obstacles:
        need(math.hypot(max(l-x,0,x-r),max(u-y,0,y-t))>.162,'시작 위치가 물체와 겹칩니다')
    need(sum(len(n[4]) for n in nodes)<=50000,'도형이 너무 많습니다')
    meta=dict(name=name,width=W,depth=D,height=H,spawn=[x,y],floor=floor,description=desc)
    print('  변환 알림: 장면형 JSON, 글자/개별 조명/숨김 노드 제외:',omitted,'문/스위치/재질/투명도는 정적 근사')
    return [nodes,fixed,items],meta
