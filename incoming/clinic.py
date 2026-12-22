"""구산고 급식실 | 단위 m. 앞쪽 왼쪽 바닥이 원점, +Y는 세면대 방향."""
import math as m
import sys
from pathlib import Path
import subprocess

def check_engine():
    try:
        import panda3d.core
        return
    except (ImportError, OSError) as exc:
        reason=str(exc)
    # VS Code에서 다른 Python을 선택한 경우 프로젝트 환경으로 한 번만 재시도한다.
    base=Path(__file__).resolve().parent
    env=base/".venv"
    exe=env/("Scripts/python.exe" if sys.platform=="win32" else "bin/python")
    if (exe.is_file() and (env/"pyvenv.cfg").is_file()
            and Path(sys.prefix).resolve()!=env.resolve()
            and "--local-retry" not in sys.argv):
        try:
            print("프로젝트 Python으로 다시 실행합니다.",flush=True)
            result=subprocess.run([str(exe),"-X","utf8",str(base/"clinic.py"),
                                   "--local-retry",*sys.argv[1:]])
            raise SystemExit(result.returncode)
        except OSError as exc:
            reason=str(exc)
    raise SystemExit(f"Panda3D 로드 실패 ({sys.executable})\n{reason}\n"
                     "압축을 모두 풀고 run.bat을 실행하세요. / Run run.bat first.")

check_engine()
from panda3d.core import (loadPrcFileData, AmbientLight, DirectionalLight, TextNode,
                          Filename, MouseButton, ClockObject)
from direct.showbase.ShowBase import ShowBase
from direct.gui.OnscreenText import OnscreenText
test = '--test' in sys.argv
loadPrcFileData('', '''window-title GUSAN   /   Cafeteria
win-size 1152 720
audio-library-name null
sync-video true
framebuffer-multisample 1
multisamples 4''')
lite='--lite' in sys.argv
if lite:
    loadPrcFileData('', 'win-size 896 560\nframebuffer-multisample 0\nmultisamples 0')
if test and sys.platform=='win32':
    loadPrcFileData('', 'window-type offscreen')
elif test:
    loadPrcFileData('', 'window-type offscreen\nload-display p3headlessgl')
app=ShowBase()
app.disableMouse()
app.setBackgroundColor(.095,.155,.20,1)
root=app.render.attachNewNode('Cafeteria')
app.camera.reparentTo(root)
overhead=root.attachNewNode('rotors')
scene=root.attachNewNode('interior')
shell=root.attachNewNode('walls and ceiling')
cut=root.attachNewNode('partitions')
cube=app.loader.loadModel('models/box')
cube.setTextureOff(100)
sphere=app.loader.loadModel('models/misc/sphere')
W,D,H=15.80,38.70,2.80
oak='c58a54'
maple='e3b67f'
white='f5f5ef'
steel='9eafbc'
ink='293544'
glass='b5d3ce'
teal='287f80'
red='b82e48'
walls=[]
from panda3d.core import PNMImage,Texture,CardMaker
import random
rng=random.Random(2026)
def surface(image):
    tex=Texture()
    tex.load(image)
    tex.setMinfilter(Texture.FTLinearMipmapLinear)
    tex.setAnisotropicDegree(1 if lite else 4)
    return tex

def grain_map():
    img=PNMImage(128,128,3)
    for j in range(128):
        for i in range(128):
            u=i+.95*m.sin(j*.049+i*.15)+2*m.sin(j*.098+i*.08)
            k=.923+.033*m.sin(u*1.57)+.018*m.cos(u*.49)+rng.uniform(-.019,.019)
            img.setXel(i,j,k+.005,k,k-.014)
    return surface(img)
wood=grain_map()

def rgb(c):
    return [v/255 for v in bytes.fromhex(c)]
def box(x,y,z,w,d,h,c,parent=scene,rounding=False):
    # x,y는 중심, z는 바닥면
    obj=(sphere if rounding else cube).copyTo(parent)
    if rounding:
        obj.setPos(x,y,z+h/2)
        obj.setScale(w*.525,d/2,h/2)
    else:
        obj.setPos(x-w/2,y-d/2,z)
        obj.setScale(w,d,h)
    if c in (oak,maple,'cf975e','d69e67','d09a67') and not rounding:
        obj.setTexture(wood,101)
    obj.setColor(*rgb(c),1)
    return obj
def oval(*args):
    return box(*args,rounding=True)
def solid(x,y,w,d,h,c,z=0,parent=scene):
    walls.append((x-w/2,x+w/2,y-d/2,y+d/2,h+z))
    box(x,y,z,w,d,h,c,parent)
def light(node,color,angles):
    node.setColor((*color,1))
    path=root.attachNewNode(node)
    path.setHpr(*angles)
    root.setLight(path)
light(AmbientLight('sky'),(.57,.6,.64),(0,0,0))
light(DirectionalLight('window'),(.51,.46,.38),(155,-52,0))
light(DirectionalLight('fill'),(.22,.20,.18),(-38,-28,0))

# 공통 부모의 로컬 좌표계. +X 오른쪽, +Y 전방, +Z 위, 바닥 z=0.
# 문 중심, 폭, 급식실 안쪽을 향하는 법선, 유리 전실의 전체 너비(m).
# 실제 복도를 추가하기 전까지 전실 바깥 끝은 공간 경계로 막는다.
DOORS = (
    dict(name='Entrance', center=(1.48,36.15), width=2.1, inward=(1,0), span=4.0),
    dict(name='Exit', center=(13.42,1.65), width=1.94, inward=(0,1), span=3.9),
)
ROWS=[5.4+2.65*i for i in range(11)]
AISLE=9.21
SPAWN=(.85,36.15)
TABLES=((2.905,5.115,7.325),(11.095,13.305))
LOCKER=(.26,33.1)
items=[]
def item(name,x,y,z,w,d,h):
    node=root.attachNewNode(name)
    items.append((node,(x,y,z),w,d,h))
    return node

def outer(*a):
    return box(*a,shell)

def glazing(x,y,w,angle=0,sill=.75):
    # 창틀은 로컬 -Y면에서 바라보는 방향으로 조립
    frame=shell.attachNewNode('window')
    frame.setPos(x,y,sill)
    frame.setH(angle)
    h=2.68-sill
    def part(u,v,z,a,b,c,color):
        return box(u,v,z,a,b,c,color,frame)
    part(0,0,0,w,.07,h,'667581')
    for s in (-1,1):
        for za,zb in [(.06,.28*h),(.28*h+.06,.74*h),(.74*h+.06,h-.055)]:
            part(s*w*.243,-.042,za,w*.468,.023,zb-za,
                 'cee8f2' if za>.4 else 'bddae4').setLightOff()
        part(s*.075,-.076,h*.43,.018,.035,.20,ink)
    part(0,-.045,-.04,w+.08,.17,.045,'bebcb6')

def envelope():
    box(W/2,D/2,-.19,W+.08,D+.08,.16,ink)
    box(W/2,D/2,-.04,W,D,.035,'aaa79e')
    for y0 in (-.05,D+.05):
        outer(W/2,y0,0,W,.1,H,'f3f1ed')
        outer(W/2,max(.01,min(D-.01,y0)),0,W,.024,.09,'888781')
    for x0 in (-.05,W+.05):
        outer(x0,D/2,0,.1,D,H,'f3f1ed')
        outer(max(.01,min(W-.01,x0)),D/2,0,.024,D,.09,'888781')
    for i in range(11):
        glazing(W,2.1+3.36*i,2.48,-90,.47)
    for x0 in (2,5.8,8.9,13.4): glazing(x0,0,2.56,180)
    for x0,w0 in [(2.9,1.65),(5.82,3.65),(8.73,1.67),(13.92,2.98)]:
        glazing(x0,D,w0,sill=1.50 if x0==5.82 else 1.01)
    # 창 사이의 시계와 스피커
    cy=10.5
    oval(W-.05,cy,1.85,.08,.46,.46,ink,shell)
    oval(W-.096,cy,1.875,.03,.41,.41,white,shell)
    for i in range(12):
        a=i*m.pi/6
        outer(W-.12,cy+.17*m.sin(a),2.07+.17*m.cos(a),.012,.017,.022,ink)
    outer(W-.13,cy,2.068,.018,.014,.155,ink)
    outer(W-.13,cy-.055,2.068,.018,.12,.015,ink)
    for yy in (7.14,17.22,27.30,34.02):
        outer(W-.067,yy,2.18,.13,.25,.175,ink)
    for spec in DOORS: doorway(**spec)
    # 출구 전실 안의 파란 휴지통과 흰 비닐 테두리
    a,b=14.91,.45
    solid(a,b,.4,.39,.54,'2c6284')
    box(a,b,.48,.424,.412,.06,'d7e1e4')
    box(a,b,.54,.367,.36,.004,ink)

def doorway(name,center,width,inward,span):
    # 열린 미닫이 유리문. 전실의 측벽과 문 옆 고정창만 충돌한다.
    x0,y0=center
    nx,ny=inward
    length=x0 if nx else y0
    def pane(u,v,w,d):
        a,b=x0+nx*v-ny*u,y0+ny*v+nx*u
        dx,dy=(d,w) if nx else (w,d)
        walls.append((a-dx/2,a+dx/2,b-dy/2,b+dy/2,H))
        # 상부 시점에서도 통과 가능한 개구부가 보이도록 문턱 옆 하부 프레임을 남김
        box(a,b,.01,dx+.01,dy+.01,.06,steel)
        glass_node=box(a,b,0,dx,dy,2.42,'b1d9e0',shell)
        glass_node.setTransparency(True)
        glass_node.setAlphaScale(.24)
        for z0,h0,c in [(.89,.13,'c2d279'),(2.36,.07,steel)]:
            outer(a,b,z0,dx+.012,dy+.012,h0,c)
        for s in (-1,1):
            outer(a+s*(dx-.07)/2,b+s*(dy-.07)/2,0,.07,.07,2.45,steel)
    for s in (-1,1):
        pane(s*(span+width)/4,0,(span-width)/2,.07)
        pane(s*(span-.07)/2,-length/2,.07,length)
        outer(x0+nx*.06-ny*s*(width/2+.08),y0+ny*.06+nx*s*(width/2+.08),
              .5,.04,.04,1.23,ink)
    dx,dy=(.14,span) if nx else (span,.14)
    outer(x0,y0,2.42,dx,dy,H-2.42,'dadcda')
    a,b=x0+nx*.09,y0+ny*.09
    outer(a,b,2.45,.05+ny*.32,.05+nx*.32,.19,teal).setLightOff()
    outer(a+.03*nx,b+.03*ny,2.531,.012+ny*.19,.012+nx*.19,.023,white)
    for i in range(4):
        outer(a+.03*nx+ny*(.1-i*.018),b+.03*ny+nx*(.1-i*.018),
              2.53-i*.016,.018,.018,.025+i*.032,white)

def columns():
    for j in (0,3,6,9):
        x0,y0=5.28,ROWS[j]+1.325
        solid(x0,y0,.635,.635,H,'f4f0e9',parent=cut)
        for z0,h0 in [(0,.09),(2.43,.045)]:
            box(x0,y0,z0,.694,.694,h0,'704331',cut)
        for s in (-1,1):
            for k in range(-5,6):
                c=['d46f28','e08134','d9782c'][k%3]
                box(x0+s*.322,y0+k*.06,.09,.04,.052,2.34,c,cut)
                box(x0+k*.06,y0+s*.322,.09,.052,.04,2.34,c,cut)
        walls[-1]=(x0-.347,x0+.347,y0-.347,y0+.347,H)

def rear_wall():
    global phone_slot
    # 영양 게시판과 안내문 6장
    cy=28.94
    outer(.035,cy,1,.07,4.86,1.32,steel)
    outer(.08,cy,1.045,.024,4.76,1.23,'206143')
    for i in range(6):
        yy=cy+(i-2.5)*.745
        outer(.10,yy,1.16,.02,.64,.91,white)
        outer(.114,yy,1.948,.01,.56,.084,['c7dc7c','edbd74',glass][i%3])
        oval(.12,yy,1.56,.01,.30,.31,[teal,maple,'f3cd55'][i%3],shell)
        for j in range(4):
            outer(.12,yy,1.24+.075*j,.01,.49-.07*(j%2),.024,'738693')
    # 게시판 끝 선반 위에 휴지 한 롤
    solid(.154,31.13,.308,.47,.045,oak,.947)
    walls[-1]=(0,.308,30.895,31.365,1.145)
    for i in range(16):
        oval(.163,31.13,.992+i*.008,.124,.13,.028,white)
    oval(.163,31.13,1.139,.042,.045,.006,'83623e')
    box(.232,31.13,.96,.003,.086,.123,white)
    # 휴대전화 보관함, 가운데 열린 칸이 수납 위치
    a,b=LOCKER
    solid(a,b,.52,1.32,1.58,oak)
    for j in range(-2,3):
        for i in range(5):
            yy=b+.254*j
            z0=.087+i*.291
            box(.525,yy,z0,.018,.247,.28,'593c30')
            if i==2 and j==0:
                box(.57,yy,z0,.104,.244,.02,maple)
                box(.57,yy,z0+.246,.104,.244,.02,maple)
                box(.572,yy,z0+.235,.08,.21,.01,teal)
                phone_slot=(.572,yy,z0+.021)
            else:
                box(.541,yy,z0+.009,.018,.233,.26,'d69e67')
                box(.56,yy-.072,z0+.112,.022,.032,.06,steel)
                box(.555,yy+.028,z0+.183,.009,.09,.033,white)
    walls[-1]=(0,.63,b-.66,b+.66,1.58)

def seating():
    for y0 in ROWS:
        for x0 in TABLES[0]+TABLES[1]:
            table(x0,y0)
            for s in (-1,1):
                for i in (-1,0,1):
                    chair(x0+.678*i,y0+s*.69,s)
    # 통로 쪽 끝자리에서 식기와 개인 물품을 집을 수 있다.
    for y0 in (ROWS[0],ROWS[5],ROWS[-1]):
        tray(8.1,y0)
        spoon(8.19,y0-.288)
        chopsticks(8.19,y0+.288)
    book(10.34,ROWS[0]+.13)
    pen(10.21,ROWS[0]-.16)
    phone(2.05,ROWS[-1]+.26)

def table(x,y):
    # 실측 상판과 검은 테두리, 사각 파이프 프레임, 다리 끝 고무발
    solid(x,y,2.09,.88,.017,'edf0f3',.813)
    box(x,y,.798,2.09,.88,.015,'242934')
    for a in (-1,1):
        box(x+a*.989,y,.744,.036,.764,.054,'899399')
        box(x,y+a*.381,.744,1.978,.036,.054,'899399')
        for b in (-1,1):
            u,v=x+a*.989,y+b*.381
            box(u,v,.018,.046,.046,.78,'a7b1b4')
            box(u,v,0,.047,.047,.02,ink)

def chair_model():
    # 수백 개의 의자가 같은 메시를 공유한다. 등판 손잡이와 통풍구는 실제 빈틈이다.
    model=scene.attachNewNode('seat')
    for a in (-1,1):
        box(a*.181,0,.378,.023,.324,.037,steel,model)
        for b in (-1,1):
            leg=model.attachNewNode('leg')
            leg.setPos(a*.181,b*.198,.00153)
            leg.setP(b*7)
            box(0,0,.028,.023,.023,.397,steel,leg)
            box(0,0,0,.025,.025,.046,'232936',leg)
    box(0,0,.415,.414,.385,.045,'262333',model)
    back=model.attachNewNode('backrest')
    back.setPos(0,.156,.4579)
    back.setP(-7.5)
    orange='ef792d'
    for a in (-1,1):
        wing=back.attachNewNode('wing')
        wing.setX(.11*a)
        wing.setH(-10*a)
        box(.053*a,0,0,.106,.026,.433,orange,wing)
        box(.048*a,0,.433,.096,.026,.009,orange,wing)
    base=0
    for level,gap,width,count in [(.104,.01,.061,2),(.15,.01,.061,2),(.344,.04,.118,1)]:
        box(0,0,base,.22,.026,level-base,orange,back)
        edge=(.22-width*count-(.022 if count==2 else 0))/2
        for a in (-1,1): box(a*(.11-edge/2),0,level,edge,.026,gap,orange,back)
        if count==2: box(0,0,level,.022,.026,gap,orange,back)
        base=level+gap
    box(0,0,base,.22,.026,.442-base,orange,back)
    model.clearModelNodes()
    model.flattenStrong()
    model.detachNode()
    return model

seat_model=chair_model()
def chair(x,y,sign=1):
    n=item('Chair',x,y,0,.44,.465,.90)
    n.setPythonTag('back_sign',sign)
    seat_model.copyTo(n).setH(0 if sign==1 else 180)
    return n

def tray(x,y):
    # 스테인리스 식판의 두 큰 칸과 세 반찬 칸
    n=item('Tray',x,y,.83,.40,.29,.025)
    for a in (-1,1):
        box(0,a*.139,.019,.40,.012,.006,'c2ced3',n)
        box(a*.194,0,.019,.012,.266,.006,'c2ced3',n)
    box(0,.03,.004,.376,.012,.021,'c2ced3',n)
    for count,v,d in [(2,-.0545,.157),(3,.0845,.097)]:
        for i in range(count):
            w=.376/count
            u=(i-(count-1)/2)*w
            box(u,v,0,w,d,.005,steel,n)
            if i: box(u-w/2,v,.005,.012,d,.020,'c2ced3',n)
    for a in (-1,1):
        box(0,a*.130,.005,.376,.006,.014,'8f9da7',n)
        box(a*.185,0,.005,.006,.254,.014,'8f9da7',n)
    return n

def spoon(x,y):
    n=item('Spoon',x,y,.83,.046,.22,.012)
    box(0,-.03,.004,.012,.16,.005,'8294a2',n)
    box(0,-.08,.009,.008,.05,.001,'cfdbde',n)
    oval(0,.075,0,.043,.07,.011,'8599a8',n)
    oval(0,.075,.009,.035,.061,.003,'cbd7dc',n)
    return n

def chopsticks(x,y):
    n=item('Chopsticks',x,y,.83,.034,.22,.009)
    for a in (-.012,.012):
        box(a,-.045,0,.009,.13,.007,'718798',n)
        box(a,.065,.001,.006,.09,.005,'8599a8',n)
        for v in (-.10,-.09,-.08):
            box(a,v,.007,.009,.004,.002,'c9d9df',n)
    return n

def book(x,y):
    n=item('Book',x,y,.83,.19,.25,.032)
    box(0,0,.003,.183,.24,.024,white,n)
    for z0 in (0,.027): box(0,0,z0,.19,.25,.003,'22539b',n)
    box(-.09,0,.003,.01,.25,.024,'163b67',n)
    box(0,.046,.03,.12,.044,.002,white,n)
    box(0,-.071,.03,.16,.012,.002,teal,n)
    return n

def pen(x,y):
    n=item('Pen',x,y,.83,.018,.15,.014)
    box(0,0,0,.012,.125,.012,'255886',n)
    box(0,-.068,.003,.006,.014,.006,ink,n)
    box(0,.056,0,.015,.038,.014,red,n)
    box(.007,.033,.009,.004,.046,.004,steel,n)
    return n

def phone(x,y):
    n=item('Phone',x,y,.83,.08,.15,.012)
    box(0,0,0,.08,.15,.009,ink,n)
    box(0,0,.009,.072,.141,.002,'296693',n)
    box(0,.065,.011,.02,.006,.001,'172836',n)
    for i,c in enumerate([teal,white,red,'f7c753']):
        box((i-1.5)*.016,-.053,.011,.011,.011,.001,c,n)
    return n


def facilities():
    # 사진 속 스테인리스 시설. 테두리, 홈, 손잡이는 같은 재질의 다른 명도로 구분한다.
    rim,metal,dark='d6dfe1','aab4b9','596873'
    def bounds(x,y,w,d,h):
        walls.append((x-w/2,x+w/2,y-d/2,y+d/2,h))

    # 왼쪽 긴 벽의 배식창과 온장고. 배식대의 오목한 음식통과 앞쪽 식판 레일
    for y in (8.75,15.25):
        bounds(.41,y,.82,3.3,.948)
        bounds(.27,y,.54,3.3,2.3)
        box(.07,y,.88,.12,3.3,1.42,metal,shell)
        box(.135,y,1.0,.01,3.14,.93,'51626a',shell)
        box(.146,y,1.29,.012,3.02,.53,'c3e1e8',shell)
        for k in (-1,0,1):
            b=y+k*1.03
            box(.16,b,1.29,.018,.035,.53,steel,shell)
            box(.26,b,1.92,.48,1.025,.36,steel,shell)
            box(.51,b,1.94,.022,.975,.31,rim,shell)
            box(.49,b,1.902,.04,.78,.018,white,shell).setLightOff()
            box(.35,b,.08,.63,1.02,.785,metal)
            box(.68,b,.11,.03,.99,.69,steel)
            box(.71,b,.71,.03,.35,.035,dark)
            for v in (-.245,.245):
                box(.4,b+v,.9,.43,.46,.034,rim)
                box(.4,b+v,.93,.376,.41,.01,dark)
                box(.4,b+v,.94,.32,.36,.008,'87979f')
        box(.393,y,.86,.76,3.3,.045,rim)
        for v in (-1.56,0,1.56):
            box(.785,y+v,.76,.07,.035,.05,metal)
        box(.797,y,.8,.04,3.26,.035,rim)
    for y in (12,18.5):
        bounds(.41,y,.82,2.74,2.02)
        box(.39,y,.08,.73,2.74,1.94,metal)
        for k in range(4):
            b=y+(k-1.5)*.68
            box(.763,b,.17,.024,.66,1.55,dark)
            box(.778,b,.18,.02,.635,1.52,steel)
            box(.792,b,.59,.014,.45,.91,ink)
            box(.801,b,.63,.009,.39,.83,'465761')
            for i in range(4):
                box(.81,b,.68+i*.2,.01,.37,.03,metal)
            box(.8,b+(-1)**k*.263,.73,.04,.035,.49,ink)
            box(.768,b,1.78,.03,.4,.132,dark)
            for i,c in enumerate((red,'74c999',white)):
                box(.793,b-.12+.12*i,1.832,.02,.045,.037,c)

    # 배식구 옆 벽화와 컵 수납대
    bounds(.065,22.64,.13,4.32,2.34)
    box(.045,22.64,1.08,.05,4.32,1.26,ink,shell)
    box(.077,22.64,1.103,.02,4.27,1.215,white,shell)
    for i,c in enumerate(('a33b3b','439365','ecbd38','46588e')):
        b=21.1+i*1.02
        oval(.11,b,1.94,.034,.22,.22,c,shell)
        box(.102,b,1.45,.032,.25,.47,c,shell)
        for s in (-1,1):
            for j in range(2):
                box(.105,b+s*(.19+.121*j),1.76+j*.151,.033,.17,.19,c,shell)
        box(.105,b,1.24,.031,.67,.067,c,shell)
    bounds(.31,22.64,.62,2.72,1.03)
    for b in (21.97,23.31):
        box(.313,b,.09,.59,1.32,.795,metal)
        box(.609,b,.14,.02,1.22,.68,steel)
        box(.31,b,.885,.62,1.34,.035,rim)
        for i in range(10):
            box(.435,b-.54+i*.12,.92,.095,.094,.11,rim)

    # 출구 쪽 퇴식 카트 세 대. 네 바퀴, 하부 받침과 고정 손잡이
    for x,w in ((2.73,1.42),(4.21,1.42),(5.98,1.98)):
        bounds(x,.43,w,.82,.945)
        for s in (-1,1):
            a=x+s*(w/2-.065)
            for y in (.12,.74):
                oval(a,y,0,.12,.067,.125,dark)
                oval(a,y,.032,.056,.077,.06,steel)
                box(a,y,.105,.044,.045,.83,steel)
            box(a,.43,.908,.05,.72,.037,rim)
        box(x,.43,.14,w,.79,.052,metal)
        if x<3:
            # 앞이 열린 식판 적재함
            box(x,.054,.19,w,.046,.68,steel)
            for s in (-1,1):
                box(x+s*(w/2-.02),.43,.19,.04,.79,.68,metal)
            for i in range(6):
                box(x,.44,.193+i*.028,.58,.42,.023,rim if i%2 else steel)
        else:
            box(x,.43,.793,w,.81,.085,metal)
            for s in (-1,1):
                a=x+s*w*.24
                box(a,.43,.878,w*.44,.72,.034,rim)
                if x<5:
                    box(a,.43,.912,.52,.633,.012,dark)
                    box(a,.837,.798,.446,.006,.071,'e1a441' if s<0 else '74a35c')
                else:
                    # 잔반통과 원형 투입구
                    oval(a,.43,.192,.58,.58,.62,steel)
                    oval(a,.43,.91,.56,.57,.027,dark)
                    oval(a,.43,.929,.4,.41,.014,ink)

    # 안쪽 벽의 긴 손 씻는 곳과 음수대
    for x,w,count,water in ((5.8,3.6,6,False),(11.25,2.5,4,True)):
        bounds(x,D-.32,w,.64,1.14)
        bounds(x,D-.06,w,.12,1.65)
        box(x,D-.28,.035,w-.09,.45,.08,dark)
        box(x,D-.31,.1,w-.04,.53,.68,metal)
        for i in range(4):
            a=x+(i-1.5)*w/4
            box(a,D-.59,.116,w/4-.012,.024,.64,white if water else metal)
            box(a+(-1)**i*(w/8-.06),D-.62,.46,.02,.034,.163,dark)
        box(x,D-.32,.78,w,.64,.072,rim)
        box(x,D-.35,.852,w-.09,.39,.005,dark)
        box(x,D-.35,.858,w-.18,.3,.004,'82939c')
        box(x,D-.065,.846,w,.089,.804,white if water else metal)
        for i in range(count):
            a=x+((i+.5)/count-.5)*w
            box(a,D-.194,.852,.055,.053,.284,steel)
            box(a,D-.256,1.07,.04,.192,.043,rim)
            box(a,D-.344,1.025,.04,.035,.05,metal)
            box(a+.058,D-.195,1.11,.101,.031,.023,dark)
            oval(a,D-.34,.86,.066,.065,.007,ink)
            # 손 씻기 안내 그림과 음수대 표시
            box(a,D-.117,1.326,.36,.016,.277,'67b2d4' if not water else glass,shell)
            box(a,D-.13,1.34,.317,.014,.193,white,shell)
            oval(a,D-.146,1.369,.125,.022,.13,'eab77c' if not water else teal,shell)

# 조명과 통풍구는 외벽과 함께 병합하고 선풍기 날개만 별도로 회전한다.
fans=[]
blades_list=[]
orange_fan='f27523'
def ceiling():
    outer(W/2,D/2,H,W,D,.06,'eeeae1')
    dx,dy=W/8,D/19
    for i in range(1,24):
        outer(i*dx/3,D/2,H-.003,.009,D,.003,'d4d1c8')
    for j in range(1,57):
        outer(W/2,j*dy/3,H-.003,W,.009,.003,'d4d1c8')
    for i in range(8):
        for j in range(19):
            x,y=(i+.5)*dx,(j+.5)*dy
            outer(x,y,H-.03,.62,.62,.03,steel)
            outer(x,y,H-.038,.57,.57,.01,'f5fbff').setLightOff()
            if i%2 and j%3==1:
                outer(i*dx,y,H-.005,dx/3-.018,dy/3-.018,.005,'d7dadd')
    for x in (2*dx,6*dx):
        for j in (3,7,11,15,18):
            y=j*dy
            outer(x,y,H-.062,.93,.93,.062,white)
            outer(x,y,H-.065,.58,.58,.005,'ced4d6')
            for i in range(11):
                outer(x,y+(i-5)*.05,H-.071,.53,.016,.008,steel)
            for s in (-.37,.37):
                outer(x+s,y,H-.067,.063,.71,.006,'737f85')
                outer(x,y+s,H-.067,.71,.063,.006,'737f85')
    for i in (1,3,5,7):
        for j in range(2,18,3):
            x,y=i*dx,j*dy
            outer(x,y,H-.08,.15,.15,.08,white)
            outer(x,y,H-.25,.047,.047,.18,steel)
            oval(x,y,H-.30,.16,.16,.13,'7c888e',shell)
            rotor=overhead.attachNewNode('fan')
            rotor.setPos(x,y,H-.315)
            fans.append(rotor)
            # 본체는 8초에 한 바퀴, 날개는 초당 한 바퀴 회전
            head=rotor.attachNewNode("tilted head")
            head.setP(-18)
            blades=head.attachNewNode("blades")
            blades_list.append(blades)
            box(0,-.165,-.065,.066,.06,.045,orange_fan,head)
            for a in (0,120,240):
                blade=blades.attachNewNode('blade')
                blade.setH(a)
                oval(0,.112,-.014,.086,.197,.028,'415865',blade)
            blades.flattenStrong()
            # 보호망의 살과 바깥 테두리
            for a in range(12):
                grille=head.attachNewNode('grille')
                grille.setPos(0,0,-.055)
                grille.setH(a*30)
                box(0,.11,0,.008,.22,.009,steel,grille)
                box(0,.22,0,.12,.012,.016,steel,grille)
                if a%3==0:
                    box(0,.22,0,.012,.012,.11,steel,grille)
                    box(0,.11,.106,.012,.23,.012,steel,grille)
            oval(0,0,-.075,.10,.10,.072,white,head)

def build_cafeteria():
    envelope()
    ceiling()
    columns()
    rear_wall()
    facilities()
    seating()

build_cafeteria()
# 타일, 창가의 밝기 변화와 가구 주변 음영을 시작할 때 한 번 계산
NX,NY=1024,2048
def generate_floor():
    img=PNMImage(NX,NY,3)
    shade=bytearray(NX*NY)
    for l,r,b,t,h in walls:
        strength=54 if h>1 else 34
        for j in range(max(0,int((b-.33)*NY/D)),min(NY,int((t+.33)*NY/D))):
            y=(j+.5)*D/NY
            dy=max(b-y,0,y-t)
            for i in range(max(0,int((l-.33)*NX/W)),min(NX,int((r+.33)*NX/W))):
                x=(i+.5)*W/NX
                dx=max(l-x,0,x-r)
                idx=j*NX+i
                shade[idx]=max(shade[idx],int(strength*m.exp(-9*m.hypot(dx,dy))))
    # 약 50 cm 정방 타일. 출입구 쪽 통로에는 짙은 2×2 타일을 반복한다.
    xs=[]
    for i in range(NX):
        u=(i+.5)*32/NX
        xs.append((abs(u-round(u)),int(u),205+24*i/NX))
    for j in range(NY):
        v=(j+.5)*78/NY
        gy=abs(v-round(v))
        for i,(gx,col,lightness) in enumerate(xs):
            seam=max(0,1-min(gx,gy)*52)
            accent=(col%6<2 and int(v)%6 in (4,5) and (v>66 or v<9 or col<4))
            k=(lightness-27*seam-shade[j*NX+i]+rng.uniform(-5,5)+2*m.sin(i*.28+j*.15))/255
            if accent: img.setXel(i,NY-1-j,k*.61,k*.61,k*.63)
            else: img.setXel(i,NY-1-j,k,k-.008,k-.023)
    return img

def arrows():
    for y0 in ROWS[::2]:
        box(8.96,y0,.001,.15,.87,.002,'993e49')
        for j in range(9):
            box(8.96,y0+.435+.02*j,.001,.21-.023*j,.02,.002,'993e49')
    for x0 in (3,6,9,12):
        box(x0,2.1,.001,1,.17,.002,'de9a39')
        for j in range(10):
            box(x0+.5+.02*j,2.1,.001,.02,.22-.022*j,.002,'de9a39')

arrows()

def floor_map():
    from pathlib import Path
    from hashlib import sha256
    from time import perf_counter
    started=perf_counter()
    # 도면이 바뀌면 이전 그림자를 재사용하지 않는다.
    key=sha256(repr((W,D,walls,NX,NY,2)).encode()).hexdigest()[:16]
    path=Path(__file__).resolve().with_name("floor-"+key+".png")
    file=Filename.fromOsSpecific(str(path))
    img=PNMImage()
    cached=('--bake' not in sys.argv and path.is_file() and img.read(file)
            and img.getXSize()==NX and img.getYSize()==NY and img.getNumChannels()==3)
    if not cached:
        img=generate_floor()
        if '--bake' in sys.argv and not img.write(file):
            raise OSError(path)
    if test:
        print('Floor', 'loaded' if cached else 'generated', round(1000*(perf_counter()-started),2),'ms')
    card=CardMaker('floor')
    card.setFrame(0,W,0,D)
    floor=scene.attachNewNode(card.generate())
    floor.setP(-90)
    assert abs(floor.getTightBounds()[0].y)<.001
    floor.setTexture(surface(img))
    floor.setLightOff()
floor_map()
for group in (scene,shell,cut):
    group.clearModelNodes()
    group.flattenStrong()
# 관절과 보행
hero=root.attachNewNode('student')
hero.setScale(.82)
skin='edb58d'
blue='2468a4'
oval(0,0,.78,.4,.27,.66,blue,hero)
box(0,0,.86,.35,.23,.35,blue,hero)
oval(0,-.132,.94,.32,.17,.42,ink,hero)
box(0,-.211,1.04,.16,.015,.034,'f6ba49',hero)
oval(0,0,1.36,.32,.305,.365,skin,hero)
oval(0,-.023,1.52,.345,.33,.245,'282631',hero)
oval(0,-.1,1.415,.301,.197,.28,'282631',hero)
# 배낭의 앞주머니와 어깨끈
oval(0,-.192,.947,.266,.092,.177,'415571',hero)
box(0,-.24,1.054,.172,.012,.014,'efb746',hero)
for side in (-1,1):
    oval(side*.135,.012,1.23,.056,.239,.157,ink,hero)
    oval(side*.152,.003,1.465,.049,.065,.078,skin,hero)
limbs=[]
for s in [-1,1]:
    oval(.06*s,.14,1.515,.024,.025,.035,ink,hero)
    arm=hero.attachNewNode('arm')
    arm.setPos(.215*s,0,1.29)
    oval(0,0,-.54,.135,.155,.615,blue,arm)
    oval(0,0,-.615,.106,.114,.157,skin,arm)
    leg=hero.attachNewNode('leg')
    leg.setPos(.098*s,0,.86)
    oval(0,0,-.46,.184,.218,.53,ink,leg)
    knee=leg.attachNewNode('knee')
    knee.setZ(-.38)
    oval(0,0,-.41,.15,.17,.485,ink,knee)
    oval(0,.042,-.48,.159,.275,.125,white,knee)
    limbs.append((s,arm,leg,knee))
shadow=oval(0,0,.007,.59,.45,.009,'aaa499',root)
hud=OnscreenText(parent=app.a2dTopLeft,pos=(.065,-.095),scale=.048,
                 align=TextNode.ALeft,fg=(1,1,1,1),bg=(.04,.11,.15,.92),mayChange=True)
tips=OnscreenText(parent=app.a2dBottomCenter,pos=(0,.057),scale=.041,
 text='  WASD  Move  /  Shift  Run  /  Space  Jump  /  E  Pick or place  /  F  Sit  /  P  Phone  /  V  Fans  /  1-4  View  /  R  Reset  ',
 fg=(1,1,1,1),bg=(.04,.11,.15,.92))
app.camLens.setNearFar(.035,100)
from panda3d.core import OrthographicLens, KeyboardButton
plan=OrthographicLens()
plan.setNearFar(.035,100)
keys=set()
buttons={name: KeyboardButton.asciiKey(name) if len(name)==1
         else getattr(KeyboardButton,name.replace('arrow_',''))()
         for name in 'w a s d shift arrow_left arrow_right arrow_up arrow_down'.split()}
def view(n):
    global mode,boom,close_view
    boom=None
    close_view=False
    app.cam.node().setLens(plan if n==4 else app.camLens)
    mode=n
    (shell.hide if n>=3 else shell.show)()
    (overhead.hide if n>=3 else overhead.show)()
    cut.setSz(.12 if n==4 else 1)

# ── 캐릭터와 상호작용 ──
fixed=walls.copy()
R=.162
sizes={n:(w,d,h) for n,_,w,d,h in items}
mobile=next(n for n in sizes if n.getName()=='Phone')
buckets={}
locations={}

def cells(l,r,b,t):
    for i in range(m.floor(l),m.floor(r)+1):
        for j in range(m.floor(b),m.floor(t)+1):
            yield i,j

def around(a,b,r):
    # 1 m 격자에서 필요한 충돌체만 확인한다. 의자 이동 시 sync로 갱신.
    ids=set()
    for key in cells(a-r,a+r,b-r,b+r):
        ids.update(buckets.get(key,()))
    return ids

def sync():
    walls[:]=fixed
    locations.clear()
    buckets.clear()
    for n,_,w,d,h in items:
        if n!=held and not (stored and n==mobile):
            a,b,c=n.getPos()
            locations[len(walls)]=n
            walls.append((a-w/2,a+w/2,b-d/2,b+d/2,c+h))
    for idx,rect in enumerate(walls):
        for key in cells(*rect[:4]):
            buckets.setdefault(key,[]).append(idx)

def reset():
    global held,z,vz,notice,timer,seated,stored,spinning,selection,fan_angle
    global x,y,yaw,pitch,az,elev,zoom,dist,step,prev
    held=seated=None
    stored=False
    spinning=True
    selection=0
    z=vz=timer=fan_angle=0.
    notice=''
    keys.clear()
    for rotor in fans+blades_list: rotor.setH(0)
    for n,pos,*_ in items:
        n.reparentTo(root)
        n.show()
        n.setPos(*pos)
        n.setScale(1)
        n.setHpr(0,0,0)
    sync()
    x,y=SPAWN
    yaw,pitch,az,elev,zoom,dist,step,prev=90,8,16,58,1,2.35,0,None
    hero.setH(-90)
    view(2)
reset()
for i in range(1,5): app.accept(str(i),view,[i])

def wheel(k):
    global zoom,dist
    if mode>=3: zoom=max(.48,min(1.6,zoom*k))
    else: dist=max(.74,min(3.8,dist*k))
app.accept('wheel_up',wheel,[.91])
app.accept('wheel_down',wheel,[1/.91])
app.accept('r',reset)
app.accept('escape',app.userExit)

def overlap(a,b,rect,r=R):
    l,u,v,t,_=rect
    return max(l-a,0,a-u)**2+max(v-b,0,b-t)**2<r*r

def free(a,b,r=R,z=0):
    if not (r<a<W-r and r<b<D-r): return False
    return all(z>walls[j][4] or not overlap(a,b,walls[j],r) for j in around(a,b,r))

def ground(a,b):
    return max((walls[j][4] for j in around(a,b,R) if overlap(a,b,walls[j])),default=0.)

def jump():
    global vz
    if not seated and vz==0 and abs(z-ground(x,y))<.0001 and z<.98:
        vz=4.45

def reachable(a,b,skip=None):
    high=[walls[j] for j in around(x,y,1.23) if j!=skip and walls[j][4]>=z+1.01]
    return not any(overlap(x+(a-x)*i/32,y+(b-y)*i/32,rect,.025)
                   for rect in high for i in range(1,33))

def candidates(chairs_only=False):
    choices=[]
    for index in around(x,y,1.19):
        n=locations.get(index)
        if n is None or (chairs_only and n.getName()!='Chair'): continue
        a,b,c=n.getPos()
        d0=m.hypot(a-x,b-y)
        if d0<1.18 and abs(z-c)<1 and reachable(a,b,index):
            w,d,_=sizes[n]
            gap=m.hypot(max(0,abs(a-x)-w/2),max(0,abs(b-y)-d/2))
            choices.append((gap,index,n))
    return [n for _,_,n in sorted(choices)]

def nearby():
    choices=candidates()
    return choices[selection%len(choices)] if choices else None

def cycle():
    global selection,timer
    if not held and not seated:
        selection+=1
        timer=0

def message(text):
    global notice,timer
    notice,timer=text,1.5

def sit():
    global seated,x,y,yaw,selection,timer
    if seated:
        x,y,yaw,heading=seated
        hero.setH(heading)
        seated=None
        timer=0
        return
    if held or vz or z: return message('Stand on the floor with empty hands')
    chairs=candidates(True)
    if not chairs: return message('Move closer to a chair')
    n=nearby()
    if n not in chairs: n=chairs[0]
    seated=(x,y,yaw,hero.getH())
    x,y=n.getX(),n.getY()
    yaw=180 if n.getPythonTag('back_sign')==1 else 0
    hero.setH(-yaw)
    selection=timer=0

def toggle_fans():
    global spinning
    spinning=not spinning
    message('Fans ON' if spinning else 'Fans OFF')

def at_locker():
    return .63<x<1.78 and abs(y-LOCKER[1])<.81 and z==0

def store_phone():
    global held,stored
    if seated or vz or not at_locker(): return message('Go to the wooden locker beside the rear board')
    if held==mobile:
        held=None
        stored=True
        mobile.show()
        mobile.setPos(*phone_slot)
        message('Phone stored   /   P  Retrieve')
    elif stored and held is None:
        held=mobile
        stored=False
        message('Phone retrieved')
    else: return message('Pick up the phone first')
    sync()

def hits_at(a,b,w,d):
    return [walls[j] for j in around(a,b,max(w,d)/2)
            if walls[j][0]<a+w/2 and walls[j][1]>a-w/2
            and walls[j][2]<b+d/2 and walls[j][3]>b-d/2]

def carry_position(px,py,pz,angle):
    # 손에 든 물건도 월드 축에 평행한 채로 경계와 가구를 검사한다.
    w,d,h=sizes[held]
    chair_held=held.getName()=='Chair'
    reach=.49 if chair_held else .38
    for turn in (0,.7,-.7,1.57,-1.57,2.36,-2.36,3.14):
        a=px+reach*m.sin(angle+turn)
        b=py+reach*m.cos(angle+turn)
        if not (w/2<a<W-w/2 and d/2<b<D-d/2): continue
        level=max(pz+(.31 if chair_held else .75),
                  max((r[4]+.012 for r in hits_at(a,b,w,d)),default=0))
        if level+h<2.39 and level<pz+1.36: return a,b,level
    # 좁은 곳에서는 머리 위로 들어 올린다.
    level=pz+1.47
    if (w/2<px<W-w/2 and d/2<py<D-d/2 and level+h<2.39
            and all(level>r[4] for r in hits_at(px,py,w,d))):
        return px,py,level

def can_step(a,b):
    if not free(a,b,R,z+.00001): return False
    # 큰 의자를 옮길 때는 좁은 틈에서 물건만 원래 위치에 남지 않도록 한다.
    if held and held.getName()=='Chair':
        angle=m.radians(yaw if mode==1 or close_view else -hero.getH())
        return carry_position(a,b,z,angle) is not None
    return True

def interact():
    global held,selection,timer
    if vz or seated: return
    timer=0
    if held is None:
        held=nearby()
        selection=0
        if held is None: return message('Move closer')
        if held.getName()=='Chair' and overlap(x,y, next(walls[j] for j,n in locations.items() if n==held)):
            held=None
            return message('Step off the chair')
        sync()
        carry_angle=m.radians(yaw if mode==1 or close_view else -hero.getH())
        pose=carry_position(x,y,z,carry_angle)
        if not pose:
            held=None
            sync()
            return message('No room to lift')
        held.setPos(*pose)
        return
    if held==mobile and at_locker(): return store_phone()
    w,d,h=sizes[held]
    angle=m.radians(yaw if mode==1 or close_view else -hero.getH())
    for dist0 in (.60,.46,.78,.93,1.06):
        a,b=x+dist0*m.sin(angle),y+dist0*m.cos(angle)
        if not (w/2<a<W-w/2 and d/2<b<D-d/2 and reachable(a,b)): continue
        if overlap(x,y,(a-w/2,a+w/2,b-d/2,b+d/2,0)): continue
        hits=hits_at(a,b,w,d)
        height=0
        if hits:
            if len(hits)!=1 or held.getName()=='Chair': continue
            l,u,v,t,height=hits[0]
            if abs(height-.83)>.0001 or not (l<=a-w/2 and a+w/2<=u and v<=b-d/2 and b+d/2<=t): continue
        held.show()
        held.setPos(a,b,height)
        held=None
        sync()
        return
    message('No space - turn or step back')

for prefix in ('','shift-'):
    for key,fn in [('space',jump),('e',interact),('f',sit),('v',toggle_fans),
                   ('p',store_phone),('tab',cycle)]:
        app.accept(prefix+key,fn)

def clearance(sn,cs,slope):
    # 카메라 경로와 여유 폭을 더한 장애물의 교차 구간을 직접 계산한다.
    limit=dist
    if slope>0: limit=min(limit,(2.62-eye)/slope)
    for origin,velocity,size in ((x,-sn,W),(y,-cs,D)):
        if abs(velocity)>1e-9:
            edge=size-.16 if velocity>0 else .16
            limit=min(limit,(edge-origin)/velocity)
    for j in around(x,y,limit+.12):
        left,right,bottom,top,h=walls[j]
        enter,leave=0.,limit
        for origin,velocity,lo,hi in ((x,-sn,left-.11,right+.11),
                                     (y,-cs,bottom-.11,top+.11),
                                     (eye,slope,-1,h+.13)):
            if abs(velocity)<1e-9:
                if not lo<=origin<=hi: break
            else:
                a,b=(lo-origin)/velocity,(hi-origin)/velocity
                enter=max(enter,min(a,b))
                leave=min(leave,max(a,b))
                if enter>leave: break
        else:
            limit=max(0,enter-.005)
    # 천장 선풍기 아래에서는 렌즈에 보호망이 걸리지 않게 한다.
    if slope>0 and eye+slope*limit>2.34:
        low=max(0,(2.34-eye)/slope)
        for rotor in fans:
            along=(x-rotor.getX())*sn+(y-rotor.getY())*cs
            t=max(low,min(limit,along))
            if m.hypot(x-sn*t-rotor.getX(),y-cs*t-rotor.getY())<.34:
                limit=low
                break
    return limit

def overview_radius(sn,cs,angle,aspect):
    # 투영 후 여덟 모서리가 모두 들어오는 거리. 방의 종횡비와 회전에 대응한다.
    radius=0.
    for a in (-W/2-.15,W/2+.15):
        for b in (-D/2-.15,D/2+.15):
            for c in (-.81,H-.61):
                along=a*sn+b*cs
                depth=along*m.cos(angle)-c*m.sin(angle)
                half=max(abs(a*cs-b*sn)/aspect,abs(along*m.sin(angle)+c*m.cos(angle)))
                radius=max(radius,half/.32-depth)
    return radius*1.085


def tick(task):
    global boom,close_view,prev,z,vz,eye,timer,fan_angle,selection
    if not test:
        # Shift 조합을 누른 순서에 관계없이 실제 키 상태를 읽는다.
        keys.clear()
        if not app.win.getProperties().getForeground():
            prev=None
            return task.cont
        for name,button in buttons.items():
            if app.mouseWatcherNode.isButtonDown(button): keys.add(name)

    global x,y,yaw,pitch,az,elev,step
    dt=1/60 if test else min(.04,ClockObject.getGlobalClock().getDt())
    if spinning:
        fan_angle=(fan_angle+dt*45)%360
        for rotor in fans: rotor.setH(fan_angle)
        for blade in blades_list: blade.setH((fan_angle*8)%360)
    dx=dt*92*(('arrow_right' in keys)-('arrow_left' in keys))
    dy=dt*65*(('arrow_down' in keys)-('arrow_up' in keys))
    mouse=app.mouseWatcherNode
    if mouse and mouse.hasMouse() and mouse.isButtonDown(MouseButton.one()):
        cur=(mouse.getMouseX(),mouse.getMouseY())
        if prev: dx+=(cur[0]-prev[0])*108; dy+=(prev[1]-cur[1])*72
        prev=cur
    else: prev=None
    if mode==3:
        az+=dx
        elev=max(32,min(87,elev+dy))
    elif mode<3:
        yaw+=dx
        pitch=max(-32,min(64,pitch+dy))
    theta=m.radians([yaw,yaw,az,0][mode-1])
    sn,cs=m.sin(theta),m.cos(theta)
    f=('w' in keys)-('s' in keys)
    a=('d' in keys)-('a' in keys)
    speed=dt*(2.75 if 'shift' in keys else 1.45)/max(1,m.hypot(a,f))
    u,v=speed*(f*sn+a*cs),speed*(f*cs-a*sn)
    old=(x,y)
    # 한 번에 최대 2cm 이동해 낮은 프레임에서도 문틀을 따라 움직인다.
    parts=max(1,m.ceil(m.hypot(u,v)/.02),m.ceil(dt*120))
    delta=dt/parts
    for _ in range(0 if seated else parts):
        if can_step(x+u/parts,y): x+=u/parts
        if can_step(x,y+v/parts): y+=v/parts
        floor_z=ground(x,y)
        vz-=9.81*delta
        z+=vz*delta
        if z<=floor_z: z,vz=floor_z,0
        elif z>=.99: z,vz=.99,0
    eye=1.04+z
    moved=m.dist(old,(x,y))
    if moved:
        selection=0
        step+=moved*5.7
        target=-m.degrees(m.atan2(x-old[0],y-old[1]))
        hero.setH(hero.getH()+((target-hero.getH()+180)%360-180)*min(1,dt*17))
    swing=m.sin(step) if moved else 0
    for s,arm,leg,knee in limbs:
        arm.setP(54 if held else -25*s*swing)
        leg.setP(30*s if vz else 26*s*swing)
        knee.setP(-max(0,25*s*m.cos(step)) if moved else 0)
        if seated:
            leg.setP(90)
            knee.setP(-90)
            arm.setP(28)
    hero.setPos(x,y,z+.024*abs(swing)-(.20 if seated else 0))
    if seated: shadow.hide()
    else: shadow.show()
    shadow.setPos(x,y,ground(x,y)+.011)
    shadow.setScale(.24,.18,.004)
    hero.show()
    aspect=app.getAspectRatio()
    cam=app.camera
    if mode==4:
        span=max(D/.86,W/(.94*aspect))*zoom
        plan.setFilmSize(span*aspect,span)
        def follow(pos,size,field):
            margin=min(size/2,field*.46)
            return max(margin,min(size-margin,pos))
        cam.setPos(follow(x,W,span*aspect),follow(y,D,span),15)
        cam.setHpr(0,-90,0)
    elif mode==3:
        angle=m.radians(elev)
        app.camLens.setFov(m.degrees(2*m.atan(.32*aspect)),35.49)
        radius=overview_radius(sn,cs,angle,aspect)*zoom
        app.camLens.setNearFar(.035,max(100,radius+25))
        r=radius*m.cos(angle)
        cam.setPos(W/2-r*sn,D/2-r*cs,.61+radius*m.sin(angle))
        cam.lookAt(W/2,D/2,.61)
    else:
        app.camLens.setNearFar(.035,100)
        app.camLens.setFov(83)
        r=0
        slope=m.tan(m.radians(max(-10,min(30,pitch+12))))
        if mode==2:
            safe=clearance(sn,cs,slope)
            # 장애물이 나타날 때 즉시 당기고, 사라지면 완만하게 복귀
            boom=safe if boom is None else min(safe,boom+(safe-boom)*(1-m.exp(-8*dt)))
            r=boom
            close_view=r<(.71 if close_view else .55)
        if mode==1 or close_view:
            hero.hide()
            cam.setPos(x,y,eye+(.06 if seated else .26))
            cam.setHpr(-yaw,-pitch,0)
        else:
            cam.setPos(x-r*sn,y-r*cs,eye+r*slope)
            cam.lookAt(x,y,eye)
    if held:
        angle=m.radians(yaw if mode==1 or close_view else -hero.getH())
        pose=carry_position(x,y,z,angle)
        if pose: held.setPos(*pose)
        if hero.isHidden() and held.getName()=='Chair': held.hide()
        else: held.show()
    area=('LOCKER' if at_locker() else 'WASH' if y>D-2 else
          'SERVING' if x<2 and 7<y<25 else 'RETURN' if y<1.8 and x<8 else 'CAFETERIA')
    timer-=dt
    if timer>0: action=notice
    elif seated: action='F  Stand'
    elif at_locker() and stored and not held: action='P  Retrieve phone'
    elif at_locker() and held==mobile: action='P  Store phone'
    elif held: action='E  Place  '+held.getName()
    else:
        candidate=nearby()
        action='E  Pick up  '+candidate.getName()+'  /  Tab  Next' if candidate else ''
    hud.setText('  GUSAN   +   '+area+'     /     '+['EYE','FOLLOW','OVERVIEW','PLAN'][mode-1]+
                '     /     %.2f , %.2f m  '%(x,y)+action+"  ")
    return task.cont if task else None

if test:
    # 10 cm 격자로 전실 2개, 긴 통로 3개, 모든 식탁 열과 편의시설 접근성 확인
    from panda3d.core import Point2, Point3
    assert (x,y)==SPAWN and free(x,y) and ground(x,y)==0
    assert sum(n.getName()=='Chair' for n in sizes)==330
    seen={(round(x*10),round(y*10))}
    stack=list(seen)
    while stack:
        i,j=stack.pop()
        for p,q in [(i+1,j),(i-1,j),(i,j+1),(i,j-1)]:
            if (p,q) not in seen and free(p/10,q/10):
                seen.add((p,q))
                stack.append((p,q))
    for point in [(7,361),(134,6),(12,331),(10,292),(56,374),(110,374),(40,14),(14,157)]:
        assert point in seen,point
    for u in (15,92,150):
        for v in range(35,337):
            assert (u,v) in seen,(u,v)
    for yy in ROWS:
        assert (32,round((yy-1.3)*10)) in seen
        assert (118,round((yy-1.3)*10)) in seen
    print('Connected cells:',len(seen))

    def advance(frames,*buttons):
        keys.update(buttons)
        for _ in range(frames): tick(None)
        keys.clear()

    # 문과 고정 유리창을 구분하고 보행/달리기 모두 왕복
    for spec in DOORS:
        a,b=spec['center']
        nx,ny=spec['inward']
        assert free(a,b) and not free(a-ny*1.32,b+nx*1.32)
        for fast in (False,True):
            reset()
            x,y=a-nx*.61,b-ny*.61
            yaw=90 if nx else 0
            for direction in ('w','s'):
                if fast: advance(27,direction,'shift')
                else: advance(51,direction)
                delta=(x-a)*nx+(y-b)*ny
                assert free(x,y) and abs(delta-(.62 if direction=='w' else -.61))<.02
    reset()
    assert yaw==90 and len(TABLES[0])==3 and len(TABLES[1])==2
    advance(40,'w')
    assert x>1.48 and abs(y-36.15)<.01
    x,y,yaw=9.21,2.55,0
    advance(90,'shift','s')
    assert R<y<R+.02 and free(x,y)
    x,y=2.905,3.45
    advance(45,'shift','w')
    assert 4.29<y<4.32 and z==0
    y=3.45
    jump()
    advance(43,'shift','w')
    advance(4)
    assert .829<z<.831,(x,y,z)
    jump()
    advance(36,'shift','w')
    advance(30)
    assert y>6.5 and z==0,(x,y,z)
    x,y=4.2,6.725
    jump()
    advance(65,'d','shift')
    assert 4.74<x<4.78 and z==0 and free(x,y)
    print('Doors, collisions and jumps OK')

    # 7종을 실제 선택하고 이동, 내려놓기, 재배치한 충돌체와 초기화 확인
    for name,a,b in [('Chair',2.905,4.07),('Tray',8.74,5.4),('Chopsticks',8.74,5.69),
                     ('Spoon',8.74,5.11),('Book',9.75,5.53),('Pen',9.75,5.24),('Phone',1.55,32.16)]:
        reset()
        yaw=0
        x,y=a,b
        assert free(x,y),(x,y)
        for _ in range(len(candidates())):
            if nearby().getName()==name: break
            cycle()
        interact()
        assert held and held.getName()==name,name
        picked=held
        advance(14,'s')
        assert m.dist((x,y),(a,b))>.2 and picked.getZ()>.25
        px,py,pz=picked.getPos()
        pw,pd,ph=sizes[picked]
        assert all(pz>rect[4] for rect in hits_at(px,py,pw,pd)) and pz+ph<H
        x,y=9.21,2.55
        hero.setH(0)
        interact()
        assert not held and not free(x,y+.6) and picked.getZ()==0,name
        reset()
        assert free(x,y+.6)
    x,y=8.74,5.4
    interact()
    assert held and held.getName()=='Tray'
    # 1인칭으로 벽에 밀착하면 놓기 거부, 빈 식탁 중앙에는 배치 가능
    view(1)
    x,y,yaw=9,.2,180
    interact()
    assert held
    tray_node=held
    x,y,yaw=8.74,ROWS[1],-90
    interact()
    assert not held and abs(tray_node.getZ()-.83)<.001
    reset()
    yaw=0
    x,y=1.55,32.16
    interact()
    assert held==mobile
    advance(39,'w')
    store_phone()
    assert stored and not held and m.dist(mobile.getPos(),phone_slot)<.001
    store_phone()
    assert not stored and held==mobile
    reset()
    x,y=2.905,4.07
    sit()
    advance(10,'w')
    assert seated and abs(y-4.71)<.001 and limbs[0][2].getP()==90
    sit()
    assert not seated and free(x,y)
    reset()
    assert spinning
    for j in range(4):
        advance(120)
        assert all(abs(n.getH()%360-((j+1)*90)%360)<.01 for n in fans)
    advance(10)
    assert all(abs(n.getH()-60)<.02 for n in blades_list)
    assert len(fans)==24 and all(abs(n.getH())>1 for n in fans)
    toggle_fans()
    angles=[n.getH() for n in fans]
    advance(10)
    assert angles==[n.getH() for n in fans]
    print('Items, locker, sitting and fans OK')

    reset()
    for x,y in [(1.48,36.15),(13.42,1.65),(4.42,6.725),(1.42,12),(9.2,5.4),(1.2,33.1)]:
        for yaw in range(0,360,15):
            tick(None)
            cx,cy,cz=app.camera.getPos()
            assert free(cx,cy,.10,cz-.10) and cz<2.66,(x,y,yaw,cx,cy,cz)
    reset()
    x,y,yaw=9.21,.38,0
    tick(None)
    assert close_view
    y=2.55
    advance(60)
    assert not close_view and boom>2
    view(1)
    tick(None)
    assert hero.isHidden() and abs(app.camera.getZ()-1.30)<.001
    for n in (3,4):
        view(n)
        for az in range(0,360,15):
            for elev in (32,58,87):
                tick(None)
                for a in (0,W):
                    for b in (0,D):
                        for c in (0,H):
                            pt=app.cam.getRelativePoint(root,Point3(a,b,c))
                            assert app.cam.node().getLens().project(pt,Point2()),(n,az,elev,pt)
    wheel(.48)
    tick(None)
    assert abs(app.camera.getY()-y)<plan.getFilmSize().y/2
    # 통합 시 부모가 이동·회전해도 캐릭터와 카메라는 같은 로컬 좌표를 유지한다.
    reset()
    tick(None)
    position=app.camera.getPos(root)
    root.setPos(45,20,3)
    root.setH(90)
    tick(None)
    assert m.dist(position,app.camera.getPos(root))<.001
    assert m.dist(hero.getPos(app.render),(45-y,20+x,3))<.001
    root.setPos(0,0,0)
    root.setH(0)
    print('Camera clearance, framing and room transform OK')
    reset()
    for n in [3,1,2,4]:
        view(n)
        tick(None)
        for _ in range(3): app.graphicsEngine.renderFrame()
        target=Path("checks") if "--diagnose" in sys.argv else Path(".")
        target.mkdir(exist_ok=True)
        if not app.win.saveScreenshot(Filename.fromOsSpecific(str(target/("view%d.png"%n)))):
            raise RuntimeError("화면 저장 실패")
    print('PASS')
else:
    app.taskMgr.add(tick,'walk')
    app.run()
