"""팀원이 제출한 JSON만 읽는다. Python 프로그램은 실행하지 않는다."""
from pathlib import Path
import math, re, json, copy, os
from scene_import import from_scene
from science_geometry import identify, seat_info
BASE=Path(__file__).resolve().parent
OUT=BASE/'docs'
def save(path,data):
    temp=path.with_suffix(path.suffix+'.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')
    temp.replace(path)

def check(ok,why):
    if not ok: raise ValueError(why)

def num(x):
    return type(x) in (int,float) and math.isfinite(x) and abs(x)<1000

def convert(room,hero):
    W,D,H=room['size']
    x,y=room['spawn']
    check(all(map(num,[W,D,H,x,y])) and 2<=W<=100 and 2<=D<=100 and 2.5<=H<=20,'크기를 확인하세요')
    check(.17<x<W-.17 and .17<y<D-.17,'시작 위치가 벽 밖입니다')
    for name in ['name','floor','description']:
        check(isinstance(room[name],str) and 0<len(room[name])<100,'잘못된 문자 항목 '+name)
    def node(name,p=0):return [name,p,[0,0,0],0,[]]
    nodes=[node('root',-1),node('room'),node('shell'),node('cut')]
    fixed,items=[],[]
    def shape(row):
        a,b,z,w,d,h,c,r=row
        check(all(map(num,row[:6])) and min(w,d,h)>0 and re.fullmatch('[0-9a-fA-F]{6}',c) and r in (0,1),'도형 오류 '+str(row))
        return [a,b,z+h/2,w,d,h,c,r]
    for row in [[-.05,D/2,0,.1,D,H],[W+.05,D/2,0,.1,D,H],[W/2,-.05,0,W,.1,H],[W/2,D+.05,0,W,.1,H],[W/2,D/2,H,W,D,.05]]:
        nodes[2][4].append(shape(row+['efeee6',0]))
    nodes[1][4].append(shape([W/2,D/2,-.1,W,D,.1,room['floorColor'],0]))
    check(all(isinstance(room[k],list) for k in ('parts','blocks','items')),'배열 형식 오류')
    check(len(room['parts'])<=50000 and len(room['items'])<=2000,'공간 데이터가 너무 큽니다')
    sinks,cords=identify(room)
    movable_part_ids={j for c in cords for j in [c['lineIndex'],*c['plugIndices']]}
    for part_index,row in enumerate(room['parts']):
        check(row[0] in ('room','shell','cut'),'그룹 이름 오류')
        converted=shape(row[1:])
        if part_index not in movable_part_ids:
            nodes[['','room','shell','cut'].index(row[0])][4].append(converted)
    # Separate the original cord parts into two transformable groups per cord.
    # Keep all original geometry and world positions in the fully lowered state.
    cord_features=[]
    for c in cords:
        ax,ay,az=c['anchor']
        sx,sy,sz=c.get('sourceAnchor',c['anchor'])
        def local_part(j):
            q=shape(room['parts'][j][1:])
            q[:3]=[q[0]-sx,q[1]-sy,q[2]-sz]
            return q
        line_i=len(nodes)
        nodes.append(['science cord',1,[ax,ay,az],0,[local_part(c['lineIndex'])]])
        plug_i=len(nodes)
        nodes.append(['science outlet',1,[ax,ay,az],0,[local_part(j) for j in c['plugIndices']]])
        cord_features.append({'line':line_i,'plug':plug_i,'length':c['length'],'anchor':c['anchor'],'generated':c.get('generated',False)})
    for a,b,w,d,h in room['blocks']:
        check(all(map(num,[a,b,w,d,h])) and min(w,d,h)>0,'충돌 범위 오류')
        # The two narrow full-height cable collision columns incorrectly
        # block the player even when the cable retracts. Keep all other blocks.
        if any(abs(a-c['anchor'][0])<.001 and abs(b-c['anchor'][1])<.001 and w<=.11 and d<=.11 and abs(h-c['anchor'][2])<.001 for c in cords):continue
        fixed.append([a-w/2,a+w/2,b-d/2,b+d/2,h])
    obstacles=fixed.copy()
    seats=[]
    for obj in room['items']:
        a,b,z=obj['pos']
        w,d,h=obj['size']
        check(all(map(num,[a,b,z,w,d,h])) and min(w,d,h)>0 and isinstance(obj['name'],str),'소품 오류')
        if re.search(r'chair|seat|stool|의자',obj['name'],re.I):
            heading,height=seat_info(obj)
            seats.append({'node':len(nodes),'heading':heading,'height':height})
        items.append([len(nodes),[a,b,z],w,d,h])
        nodes.append([obj['name'],0,[a,b,z],0,[shape(r) for r in obj['parts']]])
        obstacles.append([a-w/2,a+w/2,b-d/2,b+d/2,z+h])
    for l,r,u,t,h in obstacles:
        check(math.hypot(max(l-x,0,x-r),max(u-y,0,y-t))>.162,'시작 위치가 물체와 겹칩니다')
    features={'seats':seats,'scienceSinks':sinks,'scienceCords':cord_features}
    if sinks or cords:print('  과학실 기능 연결: 수도',len(sinks),'코드',len(cords),'의자',len(seats))
    return [nodes,fixed,items,features],dict(name=room['name'],width=W,depth=D,height=H,spawn=[x,y],floor=room['floor'],description=room['description'])

def attach_hero(data, hero, hero_start):
    nodes=data[0]
    gap=len(nodes)-hero_start
    for n in copy.deepcopy(hero):
        if n[1]>=hero_start: n[1]+=gap
        nodes.append(n)

def read_json(path):
    check(path.stat().st_size<=20_000_000,'파일 20MB 초과')
    def unique(pairs):
        result={}
        for k,v in pairs:
            check(k not in result,'JSON 중복 키: '+k)
            result[k]=v
        return result
    def reject(value): raise ValueError('유한하지 않은 값: '+value)
    return json.loads(path.read_text(encoding='utf-8-sig'),object_pairs_hook=unique,parse_constant=reject)

def build(rooms):
    for name in ('index.html','play.html','game.js','three.min.js','rooms/clinic.json','rooms/classroom.json','rooms/clinic.png','rooms/classroom.png','clinic.jpg','classroom.jpg'):
        check((OUT/name).is_file(),'필수 파일 없음: docs/'+name+' — ZIP 전체 압축 해제 확인')
    base=read_json(OUT/'rooms/clinic.json')[0]
    hero_start=next(i for i,n in enumerate(base) if n[0]=='student')
    hero=base[hero_start:]
    (BASE/'incoming').mkdir(exist_ok=True)
    output={}; failures=[]
    for f in sorted((BASE/'incoming').iterdir()):
        if not f.is_file() or f.suffix.lower()!='.json': continue
        try:
            key=f.stem.lower()
            check(re.fullmatch('[a-z][a-z0-9_]{0,39}',key) and key not in rooms,'파일 이름은 중복 없는 소문자 영문/숫자/밑줄 (clinic/classroom 예약)')
            raw=read_json(f)
            check(isinstance(raw,dict),'JSON 최상위는 객체여야 합니다')
            if {'size','parts','blocks','items'}<=raw.keys():
                data,meta=convert(raw,hero)
            elif {'room','scene','colliders','movableObjects'}<=raw.keys():
                profile = None
                if key == 'auditorium' and 'auditorium' in raw:
                    from auditorium_geometry import prepare_auditorium
                    profile = prepare_auditorium(raw)
                data,meta=from_scene(raw)
                if profile:
                    data[3]['auditorium'] = profile
            else: raise ValueError('지원하지 않는 JSON 규격 (기본형/장면형)')
            attach_hero(data,hero,hero_start)
            rooms[key]=meta; output[key]=data
            print('추가 성공:',f.name)
        except Exception as e:
            failures.append(f.name); print('이 파일만 제외:',f.name,str(e))
    for key,data in output.items():save(OUT/'rooms'/(key+'.json'),data)
    save(OUT/'catalog.json',rooms)
    print('사이트 준비 완료',', '.join(rooms))
    if failures: print('실패 파일:',', '.join(failures))
    return failures
