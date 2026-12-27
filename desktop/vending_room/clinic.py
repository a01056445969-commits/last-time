"""구산고 자판기 공간 | 단위 m. 입구 쪽 왼쪽 모서리가 원점, +Y는 자판기."""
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
loadPrcFileData('', '''window-title GUSAN   /   Vending Room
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
root=app.render.attachNewNode('VendingRoom')
app.camera.reparentTo(root)
scene=root.attachNewNode('interior')
shell=root.attachNewNode('walls and ceiling')
cut=root.attachNewNode('partitions')
cube=app.loader.loadModel('models/box')
cube.setTextureOff(100)
sphere=app.loader.loadModel('models/misc/sphere')
W,D,H=5.23,5.26,2.625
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
box(W/2,D/2,-.19,W+.08,D+.08,.16,ink)
box(W/2,D/2,-.04,W,D,.035,'aaa79e')
def outer(*a):
    return box(*a,shell)
# 움직이는 물체는 고정 장면과 분리해 매번 충돌 범위를 갱신한다.
items=[]
def item(name,x,y,z,w,d,h):
    node=root.attachNewNode(name)
    items.append((node,(x,y,z),w,d,h))
    return node

# 왼쪽 문 밖은 통과 확인용 공간으로 한정
DOORS=[dict(center=(0,1.17,0),normal=(-1,0,0),width=.94,height=2.12)]
xs=[.845+i*1.1 for i in range(4)]
bins=[1.92+i*.48 for i in range(4)]
phone=(4.95,4.76)
dark='162231'
def label(parent,x,y,z,t,size,c=white):
    a=TextNode('sign')
    a.setText(t)
    a.setAlign(TextNode.ACenter)
    a.setTextColor(*rgb(c),1)
    p=parent.attachNewNode(a)
    p.setPos(x,y,z)
    p.setScale(size)
    p.setLightOff()
    return p

def room():
    for b in (-.05,D+.05):
        outer(W/2,b,0,W,.1,H,white)
        outer(W/2,b,.001,W,.116,1.12,'dedbd6')
    outer(W+.05,D/2,0,.1,D,H,white)
    for l,r in [(0,.70),(1.64,D)]:
        outer(-.05,(l+r)/2,0,.10,r-l,H,white)
        outer(-.045,(l+r)/2,0,.11,r-l,1.17,'dad9d7')
        outer(-.04,(l+r)/2,0,.12,r-l,.09,'858585')
    outer(-.05,1.17,2.12,.1,.94,H-2.12,white)
    box(-.5,1.17,-.04,1,.94,.04,'ccc7bb')
    outer(-1.05,1.17,0,.1,.94,H,white)
    for b in (.65,1.69):
        outer(-.5,b,0,1,.1,H,white)
        outer(0,b,0,.12,.09,2.17,oak)
    outer(0,1.17,2.12,.12,1.05,.055,oak)
    outer(.02,2.96,1.15,.04,1.48,.99,'667484')
    for b in (2.61,3.31):
        outer(.046,b,1.22,.02,.65,.86,'acc8c4')
        outer(.06,b,1.24,.02,.64,.11,steel)
    outer(W/2,D/2,H,W,D,.06,white)
    for a in (1.25,3.98):
        for b in (1,2.65,4.3):
            outer(a,b,H-.04,1.15,.34,.04,steel)
            outer(a,b,H-.045,1.1,.3,.01,white).setLightOff()
    box(3.74,3.23,.002,.76,.76,.002,'797b79')
room()
door=root.attachNewNode('Door')
box(0,1.17,0,.06,.94,2.12,'955833',door)
for b,h in ((.09,.7),(.88,.28),(1.25,.76)):
    box(.035,1.17,b,.02,.8,h,oak,door)
box(.05,1.17,1.46,.02,.32,.34,dark,door)
oval(.088,1.53,.98,.08,.07,.07,steel,door)
# 분리함, 전화대, 수화기
for b,name,c in zip(bins,['PET','WASTE','FILM','CAN'],['51479c',red,'df9e37',teal]):
    solid(.25,b,.46,.46,.57,'114895')
    walls[-1]=(*walls[-1][:4],.75)
    box(.25,b,.57,.46,.46,.01,dark)
    for s in (-1,1):
        box(.25+s*.22,b,.57,.02,.46,.18,'185cb2')
        box(.25,b+s*.22,.57,.43,.02,.18,'185cb2')
    box(.49,b,.632,.018,.32,.094,c)
    label(scene,.503,b,.65,name,.052).setH(90)
    for i in range(5):
        for j in range(8): box(.481,b+.056*(i-2),.09+j*.059,.008,.017,.021,'103969')
solid(.145,4.84,.27,.72,1.51,dark)
for i in range(10):box(.145,4.474,i*.15,.27,.02,.015,ink)
solid(4.95,4.91,.5,.64,.81,'915838')
box(4.95,4.91,.81,.53,.66,.026,oak)
box(*phone,.836,.32,.24,.11,white)
box(5,4.83,.947,.13,.06,.01,ink)
for i in range(12):box(4.96+.04*(i%3),4.68+.032*(i//3),.95,.03,.022,.014,steel)
receiver=root.attachNewNode('Receiver')
box(0,0,0,.059,.235,.056,white,receiver)
for s in (-1,1):oval(0,s*.096,-.024,.085,.082,.083,white,receiver)

names=['Chips','Cookie','Wafer','Cracker','Popcorn','Pretzel','Water','Lemon','Peach','Cola','Grape','Apple']
colors=['ee9c24','995439','da4356','41ac9b','faca45','8d5380','50beef','fbd043','fc827e','bd303a','865cc1','5cbc73']
def product(p,k,a,b,z0):
    c=colors[k]
    if k<6:
        box(a,b,z0,.118,.062,.154,c,p)
        for h in (0,.144):box(a,b,z0+h,.13,.045,.01,white,p)
        oval(a,b-.032,z0+.047,.09,.01,.064,'ffdf90',p)
    else:
        box(a,b,z0,.075,.074,.135,c,p)
        oval(a,b,z0+.107,.072,.072,.051,c,p)
        box(a,b,z0+.152,.042,.043,.02,white,p)
        box(a,b,z0+.048,.077,.076,.049,white,p)
    label(p,a,b-.041,z0+.062,str(k%6+1),.043,dark)

def machine(i,a):
    drink=i>=2
    c='008459' if drink else 'eeeef1'
    solid(a,4.815,1.09,.83,1.93,c,.04)
    for s in (-1,1):box(a+s*.45,4.55,0,.06,.08,.045,ink)
    low=1.02 if drink else .61
    u=a if drink else a-.13
    w=.98 if drink else .72
    box(u,4.39,low,w,.03,1.3 if not drink else .89,'cce4fa' if drink else dark)
    for j in range(3 if drink else 6):
        h=low+.027+j*(.288 if drink else .21)
        box(u,4.33,h,w,.115,.015,steel)
        for q in range(6 if drink else 5):
            k=(q+j)%6+6*drink
            v=u+(q-(2.5 if drink else 2))*(.153 if drink else .139)
            product(scene,k,v,4.33,h+.018)
            oval(v,4.27,h-.005,.048,.013,.018,teal if drink else white)
    for s in (-1,1):box(u+s*w/2,4.29,low,.013,.02,1.91-low,'ceeaff').setLightOff()
    v=a+.373
    h=.47 if drink else .72
    box(v,4.372,h,.235,.06,.51,ink)
    box(v,4.326,h+.353,.18,.034,.104,'17558e')
    label(scene,v,4.305,h+.385,'PAY',.046)
    for j in range(12):box(v-.052+.052*(j%3),4.328,h+.12+.052*(j//3),.038,.031,.031,steel)
    box(v,4.33,h+.045,.136,.04,.027,'ff9433')
    box(a-.106,4.367,.159,.692,.07,.314,dark)
    box(a-.106,4.269,.145,.694,.261,.029,steel)
    label(scene,a-.106,4.32,.49,'COLLECT',.041)
    if drink:
        box(a-.19,4.375,.557,.53,.06,.375,'05ac87')
        label(scene,a-.19,4.33,.712,'FRESH',.101)
    box(a-.485,4.25,1.829,.104,.021,.13,white)
    label(scene,a-.485,4.23,1.85,str(i+1),.114,dark)
    walls.append((a-.545,a+.545,4.13,4.4,1.97))
for i,a in enumerate(xs):machine(i,a)
# 타일, 자판기의 밝기 변화와 가구 주변 음영을 시작할 때 한 번 계산
def generate_floor():
    n=512
    img=PNMImage(n,n,3)
    shade=bytearray(n*n)
    for l,r,b,t,h in walls:
        strength=54 if h>1 else 34
        for j in range(max(0,int((b-.33)*n/D)),min(n,int((t+.33)*n/D))):
            y=(j+.5)*D/n
            dy=max(b-y,0,y-t)
            for i in range(max(0,int((l-.33)*n/W)),min(n,int((r+.33)*n/W))):
                x=(i+.5)*W/n
                dx=max(l-x,0,x-r)
                idx=j*n+i
                shade[idx]=max(shade[idx],int(strength*m.exp(-9*m.hypot(dx,dy))))
    for j in range(n):
        lightness=205+24*j/n
        gy=abs((j+.5)*14/n-round((j+.5)*14/n))
        for i in range(n):
            gx=abs((i+.5)*14/n-round((i+.5)*14/n))
            seam=max(0,1-min(gx,gy)*52)
            k=(lightness-27*seam-shade[j*n+i]+rng.uniform(-3,3)+2*m.sin(i*.28+j*.15))/255
            img.setXel(i,n-1-j,k,k-.017,k-.048)
    return img

def floor_map():
    from pathlib import Path
    from hashlib import sha256
    from time import perf_counter
    started=perf_counter()
    # 도면이 바뀌면 이전 그림자를 재사용하지 않는다.
    key=sha256(repr((W,D,walls,1)).encode()).hexdigest()[:16]
    path=Path(__file__).resolve().with_name("floor-"+key+".png")
    file=Filename.fromOsSpecific(str(path))
    img=PNMImage()
    cached=('--bake' not in sys.argv and path.is_file() and img.read(file)
            and img.getXSize()==img.getYSize()==512 and img.getNumChannels()==3)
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
for group in (scene,shell,cut): group.flattenStrong()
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
 text='  WASD  Move   /   Shift  Run   /   Space  Jump   /   F  Shop / Phone   /   E  Pick or place   /   C  Eat or bin   /   Drag  Look   /   1-4  View   /   R  Reset  ',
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
    cut.setSz(.12 if n==4 else 1)
fixed=walls.copy()
held=None
R=.162
def sync():
    walls[:]=fixed
    for n,_,w,d,h in items:
        if n!=held:
            a,b,c=n.getPos()
            walls.append((a-w/2,a+w/2,b-d/2,b+d/2,c+h))
from direct.gui.DirectGui import DirectButton, DirectFrame
panel=None
pending={}
used=set()
motion=None
def say(t):
    global notice,timer
    notice,timer=t,1.65

def close():
    global panel,prev
    if panel is not None:panel.destroy()
    panel=prev=None
    receiver.reparentTo(root)
    receiver.setPos(4.85,4.76,.964)
    receiver.setHpr(0,0,0)

def button(t,a,b,w,fn):
    DirectButton(parent=panel,text=t,text_scale=.052,text_pos=(0,-.016),
        text_fg=(1,1,1,1),frameSize=(-w,w,-.069,.069),pos=(a,0,b),
        frameColor=(.035,.47,.45,1) if w>.25 else (.16,.28,.38,1),
        relief=1,command=fn)

def menu(i):
    global panel,station,entry,status,connected
    station=i
    entry=''
    connected=False
    panel=DirectFrame(frameColor=(.026,.083,.132,.98),frameSize=(-.63,.63,-.84,.84))
    title='PHONE   /   SIMULATION' if i==4 else ('SNACK' if i<2 else 'DRINK')+'    /    0'+str(i+1)
    OnscreenText(parent=panel,text=title,pos=(0,.706),scale=.062,fg=(.65,1,.92,1))
    status=OnscreenText(parent=panel,text='Enter number or M1' if i==4 else 'Choose a product',pos=(0,.523),scale=.056,fg=(1,1,1,1),mayChange=True)
    if i==4:
        receiver.reparentTo(hero)
        receiver.setPos(.207,.04,1.49)
        receiver.setP(80)
        limbs[1][1].setP(155)
        for j,s in enumerate('123456789*0#'):
            button(s,(j%3-1)*.265,.329-.174*(j//3),.115,lambda s=s:number(s))
        button('M1',-.28,-.39,.124,connect_m1)
        button('DEL',0,-.39,.124,erase)
        button('CALL',.28,-.39,.124,connect)
    else:
        for j in range(6):
            button(str(j+1)+'   '+names[j+6*(i>=2)],(j%2-.5)*.56,.29-.206*(j//2),.257,lambda j=j:number(str(j+1)))
        button('PAY  /  ENTER   (demo)',0,-.39,.48,pay)
    button('Hang up   /   F' if i==4 else 'Cancel   /   F',0,-.655,.39,close)

def number(s):
    global entry
    if panel is None:
        if s in '1234':view(int(s))
    elif station==4:
        if not connected:
            entry=(entry+s)[:15]
            status.setText(entry)
    elif s in '123456':
        entry=s
        status.setText(names[int(s)-1+6*(station>=2)]+'   /   '+str(900+100*int(s))+' KRW')
def erase():
    global entry
    if panel is not None and station==4 and not connected:
        entry=entry[:-1]
        status.setText(entry or 'Enter number')
def connect_m1():
    global entry
    if panel is not None and station==4 and not connected:
        entry='M1'
        connect()
def connect():
    global connected,call_time
    call_time=0.
    if not entry:return
    connected=True
    status.setText('CONNECTED   /   '+entry)

# 결제 및 통화는 로컬 상태 변화만 수행한다.
def pay():
    global motion
    if panel is None:return
    if station==4:return connect()
    if not entry or station in pending:return
    k=int(entry)-1+6*(station>=2)
    n=item(names[k],xs[station]-.106,4.22,.175,.14,.092,.174)
    product(n,k,0,0,0)
    pending[station]=n
    close()
    motion=['vend',0,n]
    animate(0)
    say('Paid  /  '+names[k])
def station_at():
    if abs(x-phone[0])<.44 and abs(y-phone[1])<1.12:return 4
    i=min(range(4),key=lambda j:abs(xs[j]-x))
    if abs(xs[i]-x)<.64 and 3.05<y<4.14:return i
def use():
    if panel is not None:return close()
    if motion or vz or held:return
    i=station_at()
    if i is None:return say('Move closer')
    if i in pending:return say('E  Collect first')
    hero.setH(0)
    menu(i)
def consume():
    global motion
    if panel is not None or motion or not held or vz:return
    if held in used:
        b=min(bins,key=lambda v:abs(v-y))
        if m.hypot(x-.25,y-b)>1.15:return say('Move closer to a blue bin')
        hero.setH(90)
        held.wrtReparentTo(root)
        motion=['throw',0,held,held.getPos(),b]
    else:motion=['eat',0,held]

def animate(dt):
    global motion,held
    if not motion:return
    typ,_,n=motion[:3]
    motion[1]+=dt
    t=min(1,motion[1]/dict(eat=1.25,throw=.64,vend=.48)[typ])
    u=m.sin(m.pi*t)
    if typ=='vend':
        a,b,c=items[-1][1]
        n.setPos(a,b+.08*(1-t),c+.107*(1-t*t))
    elif typ=='eat':
        n.setPos(0,.39-.135*u,.91+.54*u)
        n.setP(55*u)
        for _,arm,*_ in limbs:arm.setP(54+53*u)
    else:
        start,b=motion[3:]
        n.setPos(start.x*(1-t)+.25*t,start.y*(1-t)+b*t,start.z*(1-t)+.59*t+.62*u)
        n.setP(360*t)
        limbs[1][1].setP(54+62*u)
    if t<1:return
    if typ=='eat':
        used.add(n)
        n.setScale(1,.68,.47)
        n.setColorScale(.66,.67,.69,1)
        n.setName('Empty '+n.getName())
        say('Empty  /  C near a blue bin')
    elif typ=='throw':
        items[:]=[it for it in items if it[0]!=n]
        used.remove(n)
        n.removeNode()
        held=None
        say('Disposed')
    motion=None
    sync()
for digit in '0123456789':app.accept(digit,number,[digit])
for key,fn in [('enter',pay),('backspace',erase),('m',connect_m1),('f',use),('c',consume)]:
    app.accept(key,fn)
def reset():
    global held,z,vz,notice,timer
    global motion
    close()
    motion=None
    for n,*_ in items:n.removeNode()
    items.clear()
    pending.clear()
    used.clear()
    held=None
    z=vz=timer=0.
    notice=''
    for n,pos,*_ in items:
        n.reparentTo(root)
        n.setPos(*pos)
        n.setScale(1)
        n.setHpr(0,0,0)
    sync()
    global x,y,yaw,pitch,az,elev,zoom,dist,step,prev
    x,y,yaw,pitch,az,elev,zoom,dist,step,prev=2.615,1.65,0,8,16,58,1,2.35,0,None
    hero.setH(0)
    view(2)
reset()
def wheel(k):
    global zoom,dist
    if mode>=3: zoom=max(.48,min(1.6,zoom*k))
    else: dist=max(.74,min(3.8,dist*k))
app.accept('wheel_up',wheel,[.91])
app.accept('wheel_down',wheel,[1/.91])
app.accept('r',reset)
app.accept('escape',app.userExit)
def free(a,b,r=R,z=0):
    if not ((r<a<W-r and r<b<D-r) or (-1+r<a<=r and .7+r<b<1.64-r)): return False
    return all(z>h or max(l-a,0,a-u)**2+max(v-b,0,b-t)**2>=r*r
               for l,u,v,t,h in walls)
def overlap(a,b,rect,r=R):
    l,u,v,t,_=rect
    return max(l-a,0,a-u)**2+max(v-b,0,b-t)**2<r*r
def ground(a,b):
    return max((rect[4] for rect in walls if overlap(a,b,rect)),default=0.)
def jump():
    global vz
    if panel is not None or motion:return
    if vz==0 and abs(z-ground(x,y))<.0001 and z<.98:
        vz=4.45

def reachable(a,b,skip=None):
    for i in range(1,21):
        if any(j!=skip and rect[4]>=z+1.01 and overlap(x+(a-x)*i/20,y+(b-y)*i/20,rect,.02) for j,rect in enumerate(walls)): return False
    return True

def nearby():
    choices=[]
    for index,(n,*_) in enumerate(items):
        a,b,c=n.getPos()
        dist0=m.hypot(a-x,b-y)
        if dist0<1.18 and abs(z-c)<1 and (n in pending.values() or reachable(a,b,len(fixed)+index)):
            choices.append((dist0,n))
    return min(choices,key=lambda pair:pair[0])[1] if choices else None

def interact():
    global held,notice,timer
    if vz or motion or panel is not None: return
    timer=0
    if held is None:
        held=nearby()
        if held is None:
            use()
            return
        for i,n in list(pending.items()):
            if n==held:del pending[i]
        held.reparentTo(hero)
        held.setScale(1,.68,.47) if held in used else held.setScale(1/.82)
        held.setPos(0,.39,.91)
        sync()
        return
    _,_,w,d,h=next(it for it in items if it[0]==held)
    angle=m.radians(yaw if mode==1 or close_view else -hero.getH())
    for dist0 in (.60,.46,.78,.93):
        a,b=x+dist0*m.sin(angle),y+dist0*m.cos(angle)
        if not (w/2<a<W-w/2 and d/2<b<D-d/2 and reachable(a,b)): continue
        if overlap(x,y,(a-w/2,a+w/2,b-d/2,b+d/2,0)): continue
        hits=[rect for rect in walls if rect[0]<a+w/2 and rect[1]>a-w/2
              and rect[2]<b+d/2 and rect[3]>b-d/2]
        height=0
        if hits:
            continue
        held.reparentTo(root)
        held.setScale(.82,.56,.39) if held in used else held.setScale(1)
        held.setPos(a,b,height)
        held=None
        sync()
        return
    notice,timer='No space - turn or step back',1.4

for prefix in ('','shift-'):
    app.accept(prefix+'space',jump)
    app.accept(prefix+'e',interact)

def clearance(sn,cs,slope):
    # 카메라 경로와 여유 폭을 더한 장애물의 교차 구간을 직접 계산한다.
    limit=dist
    if slope>0: limit=min(limit,(H-.15-eye)/slope)
    if x<.17:return 0
    for origin,velocity,size in ((x,-sn,W),(y,-cs,D)):
        if abs(velocity)>1e-9:
            edge=size-.16 if velocity>0 else .16
            limit=min(limit,(edge-origin)/velocity)
    for left,right,bottom,top,h in walls:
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
    return limit

def tick(task):
    global boom,close_view,prev,z,vz,eye,timer,call_time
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
    if panel is not None:
        if station==4 and connected:
            call_time+=dt
            status.setText('CONNECTED  /  '+entry+'  %02d:%02d'%divmod(int(call_time),60))
        prev=None
        return task.cont if task else None
    if motion:keys.clear()
    (door.hide if mode>=3 or (x<1.12 and abs(y-1.17)<.94) else door.show)()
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
    for _ in range(parts):
        if free(x+u/parts,y,R,z+.00001): x+=u/parts
        if free(x,y+v/parts,R,z+.00001): y+=v/parts
        floor_z=ground(x,y)
        vz-=9.81*delta
        z+=vz*delta
        if z<=floor_z: z,vz=floor_z,0
        elif z>=.99: z,vz=.99,0
    eye=1.04+z
    moved=m.dist(old,(x,y))
    if moved:
        step+=moved*5.7
        target=-m.degrees(m.atan2(x-old[0],y-old[1]))
        hero.setH(hero.getH()+((target-hero.getH()+180)%360-180)*min(1,dt*17))
    swing=m.sin(step) if moved else 0
    for s,arm,leg,knee in limbs:
        arm.setP(54 if held else -25*s*swing)
        leg.setP(30*s if vz else 26*s*swing)
        knee.setP(-max(0,25*s*m.cos(step)) if moved else 0)
    hero.setPos(x,y,z+.024*abs(swing))
    animate(dt)
    shadow.setPos(x,y,ground(x,y)+.011)
    shadow.setScale(.24,.18,.004)
    hero.show()
    aspect=app.getAspectRatio()
    cam=app.camera
    if mode==4:
        span=max(D+.98,(W+1.5)/aspect)*zoom
        plan.setFilmSize(span*aspect,span)
        def follow(pos,size,field):
            margin=min(size/2,field*.46)
            return max(margin,min(size-margin,pos))
        cam.setPos(follow(x+1,W+1,span*aspect)-1,follow(y,D,span),15)
        cam.setHpr(0,-90,0)
    elif mode==3:
        angle=m.radians(elev if mode==3 else 89.99)
        app.camLens.setFov(m.degrees(2*m.atan(.32*aspect)),35.49)
        radius=(1.75*m.hypot(W+1,D))*zoom*max(1,1/aspect)
        r=radius*m.cos(angle)
        cam.setPos((W-1)/2-r*sn,D/2-r*cs,.61+radius*m.sin(angle))
        cam.lookAt((W-1)/2,D/2,.61)
    else:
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
            cam.setPos(x,y,z+1.30)
            cam.setHpr(-yaw,-pitch,0)
        else:
            cam.setPos(x-r*sn,y-r*cs,eye+r*slope)
            cam.lookAt(x,y,eye)
    area='VENDING'
    timer-=dt
    candidate=held or nearby()
    i=station_at()
    action='F  Phone' if i==4 else ('F  Machine '+str(i+1) if i!=None else '')
    if candidate:action=('E  Place  ' if held else 'E  Pick up  ')+candidate.getName()
    if held:action+='   C  '+('Bin' if held in used else 'Consume')
    if timer>0:action=notice
    hud.setText('  GUSAN   +   '+area+'     /     '+['EYE','FOLLOW','OVERVIEW','PLAN'][mode-1]+
                '     /     %.2f , %.2f m  '%(x,y)+action+"  ")
    return task.cont if task else None
if test:
    def frames(n=1):
        for _ in range(n):tick(None)
    def shot(name):
        for _ in range(3):app.graphicsEngine.renderFrame()
        assert app.win.saveScreenshot(Filename.fromOsSpecific(name+'.png'))
    assert free(x,y) and not free(.1,2) and not free(.25,2.4)
    x,y=.56,1.17
    keys.add('a')
    frames(100)
    assert -.85<x<-.78
    keys.clear()
    keys.add('d')
    frames(72)
    assert x>.7
    keys.clear()
    x,y=.83,bins[0]
    jump()
    keys.add('a')
    frames(26)
    keys.clear()
    frames(40)
    assert z==.75
    reset()
    for i,a in enumerate(xs):
        x,y=a,2.4
        keys.add('w')
        frames(95)
        keys.clear()
        assert 3.9<y<4 and station_at()==i
        y=3.45
        for j in range(6):
            frames()
            use()
            assert panel is not None
            number(str(j+1))
            if i==0 and j==0:shot('pay')
            pay()
            pay()
            frames(35)
            assert len(items)==1 and pending[i].getName()==names[j+6*(i>=2)]
            interact()
            assert held
            hero.setH(180)
            interact()
            assert held is None
            interact()
            consume()
            frames(80)
            assert held in used
            x,y=.94,bins[j%4]
            frames()
            consume()
            frames(45)
            assert not items and held is None
            x,y=a,3.45
    x,y=4.92,4.12
    frames()
    interact()
    assert station==4 and panel is not None
    number('2')
    erase()
    connect_m1()
    assert connected and entry=='M1'
    frames(65)
    assert call_time>1
    shot('phone')
    close()
    reset()
    x,y=xs[2],3.52
    use()
    number('3')
    pay()
    frames(32)
    interact()
    frames(1)
    consume()
    frames(37)
    shot('sip')
    frames(50)
    x,y=.97,2.4
    frames(2)
    consume()
    frames(18)
    shot('toss')
    reset()
    assert not items and not motion and not pending
    for n in [3,1,2,4]:
        view(n)
        tick(None)
        for _ in range(3): app.graphicsEngine.renderFrame()
        target=Path("checks") if "--diagnose" in sys.argv else Path(".")
        target.mkdir(exist_ok=True)
        if not app.win.saveScreenshot(Filename.fromOsSpecific(str(target/("view%d.png"%n)))):
            raise RuntimeError("화면 저장 실패")
    print('PASS',"Vending")
else:
    app.taskMgr.add(tick,'walk')
    app.run()
