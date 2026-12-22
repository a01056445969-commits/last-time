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
    fixed=[]; items=[]; features={'lamps':[], 'seats':[], 'fans':[], 'doors':[], 'fixtures':[]}; bulbs={}; shared=[]; omitted={'text':0,'pointLight':0,'hidden':0}
    def branch(n,parent,depth=0,force=False):
        need(isinstance(n,dict) and depth<60 and len(nodes)<30000,'장면 구조가 너무 깊거나 큽니다')
        if n.get('visible') is False:
            omitted['hidden']+=1
            return
        typ=n.get('type')
        if typ in ('text','pointLight'):
            if typ=='pointLight' and n.get('name')=='reading':
                features['lamps'].append({'position':vector(n['position'],3,'lamp position'),'on':bool(n.get('on',True)),'bulb':str(n.get('bulb',''))})
            omitted[typ]+=1
            return
        need(typ in (None,'box','ellipsoid'),'지원하지 않는 도형: '+str(typ))
        pos=vector(n.get('position',[0,0,0]),3,'position')
        heading=angle(n.get('heading',0),'heading')
        roll=angle(n.get('roll',0),'roll')
        pitch=angle(n.get('pitch',0),'pitch')
        label=str(n.get('name','shape'))[:99]
        object_id=str(n.get('id',''))
        is_bulb=object_id.startswith('bulb-')
        # The three common desks have a large uninterrupted wood tabletop.
        is_shared=('자습실' in name or '스터디카페' in name or d.get('id')=='studyroom') and typ=='box' and n.get('texture')=='wood' and n.get('color','').lower()=='#ae7852' and len(n.get('size',[]))==3 and n['size'][0]>2 and .8<n['size'][1]<1.5 and .02<n['size'][2]<.08 and parent==1
        is_fixture=bool(re.search(r'(sink|faucet|tap|cord|cable|socket|싱크|수도|전선|콘센트)',label+' '+object_id,re.I))
        if force or any(pos) or heading or roll or pitch or is_bulb or is_fixture or is_shared:
            parent0=parent; parent=len(nodes)
            nodes.append([label,parent0,pos,heading,[],[pitch,roll]])
            if is_bulb: bulbs[object_id]=parent
            if is_shared:
                center=vector(n['center'],3,'shared tabletop center')
                size=vector(n['size'],3,'shared tabletop size')
                shared.append({'kind':'shared','node':parent,'position':[center[0]+pos[0],center[1]+pos[1],center[2]+pos[2]+.85], 'size':size, 'seatSpots':[],'on':False})
            if label=='rotor':
                features['fans'].append({'node':parent,'position':pos,'on':bool(n.get('on',False))})
            if label=='sliding glass' and 'closedPosition' in n:
                features['doors'].append({'node':parent,'open':pos,'closed':vector(n['closedPosition'],3,'closedPosition')})
            if is_fixture: features['fixtures'].append({'node':parent,'name':label+' '+object_id})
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
        if re.search(r'chair|seat|stool|의자',obj['name'],re.I):
            features['seats'].append({'node':index,'heading':angle(obj.get('seatHeading',0),'seatHeading'),'height':min(.50,h*.52)})
        if obj.get('movable',True): items.append([index,p,w,dep,h])
        else: fixed.append([p[0]-w/2,p[0]+w/2,p[1]-dep/2,p[1]+dep/2,p[2]+h])
    obstacles=fixed+[[p[0]-w/2,p[0]+w/2,p[1]-dep/2,p[1]+dep/2,p[2]+h] for _,p,w,dep,h in items]
    for l,r,u,t,h in obstacles:
        need(math.hypot(max(l-x,0,x-r),max(u-y,0,y-t))>.162,'시작 위치가 물체와 겹칩니다')
    need(sum(len(n[4]) for n in nodes)<=50000,'도형이 너무 많습니다')
    for lamp in features['lamps']:
        lamp['node']=bulbs.get(lamp.pop('bulb'),-1)
        lamp.update(kind='personal',seatSpots=[],on=False)
    features['lamps'].extend(shared)
    # Assign each chair to the table in front of it; no nearest-lamp
    # shortcut from standing positions and no cross-table switching.
    for seat in features['seats']:
        p=nodes[seat['node']][2]
        candidates=[]
        for l in features['lamps']:
            lx,ly,_=l['position']
            if l['kind']=='shared':
                w,dep,_=l['size']
                distance=math.hypot(max(0,abs(p[0]-lx)-w/2),max(0,abs(p[1]-ly)-dep/2))
            else: distance=math.hypot(p[0]-lx,p[1]-ly)
            if distance<.8:candidates.append((distance,l))
        if candidates:
            l=min(candidates,key=lambda x:x[0])[1]
            l['seatSpots'].append(p[:2])
    for l in shared:l.pop('size')
    meta=dict(name=name,width=W,depth=D,height=H,spawn=[x,y],floor=floor,description=desc)
    print('  변환 알림: 장면형 JSON, 글자/조명 원형/숨김 노드 렌더링 제외:',omitted,'지원 기능 메타데이터 저장; 나머지 특수 재질/투명도는 근사')
    return [nodes,fixed,items,features],meta
