"""Create and pack original prop meshes in Blender. Run via npm run models.
Mesh coordinates are converted from Blender Z-up to Three.js Y-up at export.
All dimensions are metres. +Z in the game is the front of a piece of furniture.
"""
import bpy, os, math, random, sys, struct, gzip, hashlib, json
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin,cos,pi,sqrt
from contextlib import contextmanager
root=Path(__file__).resolve().parents[2]
dest=root/'public'/'geometry'
dest.mkdir(parents=True,exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
# Material slots match src/engine/models.ts, including a tintable finish.
INK,RUBBER,BLACK,IVORY,WHITE,GREY,CHROME,STEEL,BRASS,WOOD,WALNUT,OAK,PLY,RED,TEAL,NAVY,AMBER,OLIVE,TAN,LEATHER,CLOTH,BLUE,GREEN,SAGE,LEAF,SOIL,CLAY,CARD,FOAM,LABEL,GLASS,SCREEN,LED,TUBE,STOP,RUST,TINT,MATTE,LINEN,SKY,ORANGE,DUST,EMERALD,ASPHALT,GLINT=range(45)
PAINT=[TEAL,RED,AMBER,OLIVE,NAVY,BLUE,IVORY,GREY]
FAB=[CLOTH,LEATHER,LINEN,RED,TEAL,NAVY,TAN,OLIVE]
WOODS=[WOOD,WALNUT,OAK,PLY]
METALS=[INK,BLACK,STEEL,CHROME,GREY]
R=random.Random()
def pick(a): return R.choice(a)
def span(a,b): return R.uniform(a,b)
def v(x,y,z):return Vector((x,y,z))
def xyz(p):return Vector(p)
def unit(p):return p.normalized()
def trans(p):return Matrix.Translation(p)
def rx(t):return Matrix.Rotation(t,4,'X')
def ry(t):return Matrix.Rotation(t,4,'Y')
def rz(t):return Matrix.Rotation(t,4,'Z')
def scale(a,b,c):return Matrix.Diagonal((a,b,c,1))
def add(p):
    q=T@Vector(p)
    verts.append((q.x,-q.z,q.y))
    return len(verts)-1
def face(ids,m,smooth=False):
    faces.append(ids)
    materials.append(m)
    smoothing.append(smooth)
@contextmanager
def local(transform):
    global T
    old=T
    T=T@transform
    yield
    T=old
def box(x,y,z,w,h,d,m,b=0):
    # Horizontal edges can have a chamfer. The slim vertical band catches reflections.
    w=w*.5; h=h*.5; d=d*.5
    b=min(b,w*.76,h*.76,d*.76)
    rings=[(-h,0),(h,0)] if b<.0001 else [(-h,b),(-h+b,0),(h-b,0),(h,b)]
    prev=[]
    for t,k in rings:
        a=w-k; c=d-k
        ids=[add((x+sx*a,y+t,z+sz*c)) for sx,sz in [(-1,-1),(-1,1),(1,1),(1,-1)]]
        if not prev:face(ids[::-1],m)
        else:
            for i in range(4):face([prev[i-1],prev[i],ids[i],ids[i-1]],m)
        prev=ids
    face(prev,m)
def pipe(start,end,r,m,n=8,r1=None,caps=True):
    a=xyz(start);b=xyz(end);axis=unit(b-a)
    tangent=unit(axis.cross(v(0,1,0) if abs(axis.y)<.9 else v(0,0,1)))
    normal=axis.cross(tangent)
    loops=[]
    for p,rad in [(a,r),(b,r if r1==None else r1)]:
        loops.append([add(p+(tangent*cos(i*2*pi/n)+normal*sin(i*2*pi/n))*rad) for i in range(n)])
    low,high=loops
    for i in range(n):face([low[i-1],low[i],high[i],high[i-1]],m,True)
    if caps:face(low[::-1],m);face(high,m)
def spindle(x,y,z,r,h,m,n=12,r2=None):
    pipe((x,y,z),(x,y+h,z),r,m,n,r2)
def cable(pts,r,m,n=7):
    for a,b in zip(pts,pts[1:]):pipe(a,b,r,m,n,caps=False)
def ring(x,y,z,r,minor,m,n=16,sides=6):
    loops=[]
    for i in range(n):
        u=i*2*pi/n
        loops.append([add((x+cos(u)*(r+minor*cos(2*pi*j/sides)), y+minor*sin(2*pi*j/sides),z+sin(u)*(r+minor*cos(2*pi*j/sides)))) for j in range(sides)])
    for i in range(n):
        for j in range(sides):face([loops[i-1][j-1],loops[i-1][j],loops[i][j],loops[i][j-1]],m,True)
def oval(x,y,z,w,h,d,m,n=10,rings=5,power=1):
    def f(t):return math.copysign(abs(t)**power,t)
    rows=[]
    for j in range(rings+1):
        a=pi*(j/rings-.5)
        k=f(cos(a))
        rows.append([add((x+w*k*f(cos(i*2*pi/n)),y+h*f(sin(a)),z+d*k*f(sin(i*2*pi/n)))) for i in range(n)])
    for j in range(rings):
        for i in range(n):
            ids=[rows[j][i-1],rows[j+1][i-1],rows[j+1][i],rows[j][i]]
            if j==0:ids.pop()
            if j==rings-1:ids.pop(1)
            face(ids,m,True)
def roller(x,y,z,r=.045,w=.04,mat=RUBBER):
    pipe((x-w*.5,y,z),(x+w*.5,y,z),r,mat,10)
    pipe((x-w*.56,y,z),(x+w*.56,y,z),r*.41,STEEL,8)
def keepLegs(w,d,h,m,slant=.02,thick=.018,round=True):
    for sx in (-1,1):
        for sz in (-1,1):
            x=w*.5*sx; z=d*.5*sz
            if round:
                p=(x+sx*slant,0,z+sz*slant)
                pipe(p,(x,h,z),thick,m)
                spindle(*p,thick*1.22,.035,RUBBER,7)
            else:box(x,h*.5,z,thick*2,h,thick*2,m)
def handle(x,y,z,w=.132,m=CHROME):
    for s in [-1,1]:pipe((x+s*w*.44,y,z),(x+s*w*.44,y,z+.035),.007,m,6)
    pipe((x-w*.52,y,z+.035),(x+w*.52,y,z+.035),.009,m,7)
def labels(x,y,z,w=.117,h=.04):
    box(x,y,z,w+.014,h+.014,.008,BRASS)
    box(x,y,z+.007,w,h,.004,LABEL)
    for i in range(2):box(x,y+h*(.14-i*.27),z+.01,w*span(.43,.81),.002,.002,INK)
def slats(x,y,z,w,n=4,dy=.014):
    for i in range(n):box(x,y+i*dy,z,w,dy*.38,.004,INK)
def spines(x,y,z,w,h,d,amt):
    step=w/amt
    for i in range(amt):
        if R.random()<.11:continue
        ww=span(.73,.97)*step;hh=h*span(.66,1.03);xx=x+(i-(amt-1)*.5)*step
        col=pick(PAINT+[TAN,TAN,BLACK,LINEN])
        box(xx,y+hh/2,z,ww,hh,d,col)
        box(xx,y+hh*.74,z+d*.503,ww*.84,hh*.14,.003,IVORY if col!=IVORY else INK)
        if R.random()<.3:box(xx,y+hh*.2,z+d*.503,ww*.92,.006,.003,BRASS)

def chair(k):
    w=span(.388,.468);d=span(.37,.443);h=span(.421,.474);m=pick(WOODS if k<32 else WOODS+PAINT); tube=pick([INK,INK,CHROME,STEEL])
    if k<8:m=pick([WOOD,OAK,PLY]);tube=INK
    # A bent plywood shell with a convex front lip and curved backrest.
    def strip(w,d,thick,m,curve,bend):
        rows=[]
        for i in range(7):
            t=(i-3)/3
            x=t*w/2
            half=d*(.5-.054*abs(t)**6)
            rows.append([add((x,dy*thick+curve*t*t+bend*sz,sz*half)) for dy,sz in [(0,-1),(0,1),(1,1),(1,-1)]])
        for i in range(1,7):
            for j in range(4):face([rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1]],m,True)
        face(rows[0][::-1],m);face(rows[-1],m)
    with local(trans((0,h,0))):strip(w,d,.02,m,.017,-.006)
    if k<39 or k%3:
        sl=span(.016,.047)
        keepLegs(w*.81,d*.79,h+.004,tube,sl,.012)
        for s in [-1,1]:pipe((s*w*.403,h-.026,-d*.43),(s*w*.403,h-.026,d*.41),.013,tube)
        pipe((-w*.41,h-.06,-d*.28),(w*.41,h-.06,-d*.28),.011,tube)
    else:
        for s in [-1,1]:
            x=s*w*.415
            cable([(x,h,-.16),(x,h,.139),(x,.03,.193),(x,.014,-.21)],.016,tube)
        pipe((-w*.415,.014,-.21),(w*.415,.014,-.21),.016,tube)
    ht=span(.333,.46);incl=span(.092,.203)
    for s in [-1,1]:
        xx=s*w*.36
        pipe((xx,h-.03,-d*.29),(xx,h+ht-.024,-d*.48-incl*.29),.012,tube)
    if k>=38 and k%4==1:
        for i in range(3):box(0,h+.15+.09*i,-d*.49,w,.053,.021,m,.006)
    else:
        with local(trans((0,h+ht*.705,-d*.49))@rx(-pi/2-incl)):
            strip(w,ht*.52,.019,m,-.033,0)
        for s in [-1,1]:
            for j in [-1,1]:pipe((s*w*.36,h+ht*(.7+j*.12),-d*.41),(s*w*.36,h+ht*(.7+j*.12),-d*.36),.0065,CHROME,6)
    if k>=48:
        oval(0,h+.035,0,w*.47,.036,d*.47,pick(FAB),12,6,.46)
        if k%2:
            for s in [-1,1]:
                pipe((s*w*.51,h,.12),(s*w*.51,h+.181,.11),.014,tube)
                box(s*w*.51,h+.186,-.009,.049,.034,.29,m,.009)

def officechair(k):
    m=pick(FAB);base=pick([BLACK,STEEL,INK]);h=span(.414,.497)
    for j in range(5):
        with local(ry(2*pi*j/5)):
            pipe((0,.154,0),(0,.074,.286),.028,base,7,.016)
            roller(0,.037,.283,.035,.06)
    spindle(0,.101,0,.046,h-.11,base,10,.029)
    spindle(0,.253,0,.022,h-.19,CHROME)
    box(0,h-.037,0,.454,.059,.452,base,.021)
    oval(0,h+.016,.018,.274,.064,.262,m,14,6,.45)
    b=span(.35,.72)
    with local(trans((0,h,-.229))@rx(-span(.04,.21))):
        box(0,b*.41,-.02,.068,b*.87,.043,base,.013)
        oval(0,b*.62,.026,.237,b*.45,.068,m,14,8,.55)
        for j in range(k%4):box(0,b*(.45+.1*j),.093,.342,.007,.004,base)
    if k%4:
        for s in [-1,1]:
            x=s*.282
            pipe((x*.81,h-.04,-.055),(x,h+.197,-.082),.022,base)
            box(x,h+.21,-.02,.061,.046,.283,base,.015)
    pipe((.03,h-.07,0),(.32,h-.105,.02),.008,CHROME)
    box(.334,h-.108,.02,.059,.02,.03,base)
def seat(k,bed=False):
    w=span(1.74,1.96);d=span(.73,.86) if not bed else 2.04
    m=pick(FAB);frame=pick(WOODS);n=2+k%2
    keepLegs(w-.23,d-.2,.17,frame,0,.041,False)
    box(0,.245,0,w,.282,d,frame if bed else m,.037)
    if bed:
        box(0,.634,-1,w+.03,1.04,.104,frame,.034)
        box(0,.477,0,w,.201,d*.968,LINEN,.057)
        for x in [-.425,.425]:oval(x,.647,-.691,.392,.091,.204,IVORY,14,6,.55)
        box(0,.58,.283,w+.032,.125,1.36,m,.037)
        box(0,.664,-.343,w-.09,.05,.16,TAN,.013)
        for i in range(k%7):box(0,.646,.47+i*.054,w-.015,.005,.023,IVORY)
        return
    for s in [-1,1]:
        oval(s*(w/2-.09),.442,0,.107,.231,d*.497,m,12,6,.43)
    width=(w-.37)/n
    for j in range(n):
        x=(j-(n-1)*.5)*width
        oval(x,.433,.064,width*.489,.098,d*.442,m,12,6,.45)
        with local(trans((x,.637,-d*.325))@rx(-.153)):
            oval(0,0,0,width*.507,.319,.127,m,12,8,.47)
            for s in [-1,1]:oval(s*width*.224,.037,.126,.016,.016,.009,frame,6,3)
    if k%3: 
        with local(trans((-.51,.63,.067))@rx(-.28)@rz(span(-.45,.45))):oval(0,0,0,.188,.183,.066,pick(FAB),12,6,.47)
def bench(k):
    w=span(1.73,2.06);m=pick(WOODS+PAINT)
    n=3+k%4
    keepLegs(w*.7,.366,.427,pick(METALS),.016,.023,False)
    for i in range(n):box(0,.438,(i-(n-1)*.5)*.46/n,w,.049,.42/n,m,.007)
    for s in [-1,1]:pipe((s*w*.353,.32,-.14),(s*w*.353,.85,-.27),.02,INK)
    if k%5:
        for j in range(3):box(0,.592+.093*j,-.197-.025*j,w,.081,.036,m,.01)

def table(k,desk=False):
    w=span(1.34,1.62) if desk else span(1.13,1.33)
    m=pick(WOODS+[IVORY,TEAL]); metal=pick(METALS);d=.733 if desk else .828;h=.77 if desk else .74
    if not desk and k%4==0:
        spindle(0,h-.055,0,.58,.055,m,24)
        spindle(0,.015,0,.31,.076,metal,14,.055)
        spindle(0,.025,0,.052,h-.031,metal,12)
        return
    box(0,h-.029,0,w,.058,d,m,.009)
    box(0,h-.11,-d*.386,w*.91,.143,.037,metal)
    keepLegs(w-.118,d-.125,h-.044,metal,.009,.023,k%3==1)
    if desk:
        side=1 if k%2 else -1
        x=side*(w*.5-.318)
        box(x,.411,0,.424,.616,d-.099,metal)
        for j in range(3):
            box(x,.212+.193*j,d/2-.04,.407,.183,.034,m,.011)
            handle(x,.236+.193*j,d/2-.023)
        if k%3:box(0,.56,-d*.388,w*.89,.295,.027,m)
def cabinet(k,kind):
    w,h,d={'file':(.53,1.43,.62),'locker':(.56,1.94,.54),'cabinet':(1.41,.96,.54),'tvstand':(1.2,.56,.57)}[kind]
    m=pick([GREY,TEAL,OLIVE,NAVY,TAN,IVORY]) if kind in ['file','locker'] else pick(WOODS)
    trim=pick([STEEL,INK,BRASS])
    box(0,h*.49,0,w*.992,h*.98,d-.057,m,.013)
    box(0,h-.018,0,w,.036,d,m,.006)
    box(0,.038,0,w*.95,.071,d*.91,trim)
    n=(k%3)+3 if kind=='file' else (k%2)+2 if kind=='cabinet' else 1
    for j in range(n):
        if kind=='file':
            hh=(h-.13)/n;y=.076+hh*(j+.5);z=d/2+(span(.05,.198) if j==n-2 and k%3==2 else 0)
            if z>d/2:box(0,y-.037,z-.17,w-.094,hh-.116,.32,INK)
            box(0,y,z-.013,w-.029,hh-.012,.036,m,.008);handle(0,y-.038,z+.007,.193,trim);labels(0,y+.045,z+.007)
        elif kind=='locker':
            box(0,h*.5,d/2-.015,w-.034,h-.128,.037,m,.005)
            for y in [.17,h-.282]:slats(0,y,d/2+.007,w*.64,6,.026)
            box(w*.316,.98,d*.5+.019,.068,.169,.033,trim,.008)
            handle(w*.31,1.01,d*.5+.042,.034)
            labels(0,h-.402,d*.5+.011)
        elif kind=='tvstand':
            box(0,h*.51,d*.5-.019,w-.105,h*.645,.034,INK)
            box(0,h*.49,d*.5,w-.079,.031,.046,m)
            spines(-.322,.115,d*.5-.048,.391,.146,.162,9)
            box(.214,.36,d*.5,.451,.078,.093,BLACK)
            slats(.2,.35,d*.5+.05,.235,2)
        else:
            ww=(w-.048)/n;x=(j-(n-1)*.5)*ww
            box(x,h*.51,d/2-.011,ww-.009,h-.16,.035,m,.008)
            handle(x,h-.204,d/2+.009,.149,trim)
def shelf(k,books=False):
    w=span(1.14,1.28) if books else span(1.58,1.79);d=.43 if books else .671;h=1.88 if books else 1.96
    m=pick(WOODS) if books else pick([STEEL,OLIVE,NAVY,RUST])
    n=5 if books else 3+k%2
    if books:box(0,h*.5,-d*.47,w,h,.041,m)
    for s in (-1,1):
        if books:box(s*w/2,h*.5,0,.048,h,d,m)
        else:
            for t in (-1,1):box(s*w/2,h*.5,t*d*.47,.033,h,.035,m)
    for j in range(n+1):
        y=.08+j*(h-.145)/n
        box(0,y,0,w,.044,d,m)
        if j>=n:continue
        if books:
            if R.random()>.23:spines(0,y+.023,0,w-.088,.293,.256,R.randint(10,17))
        else:
            for i in range(3):
                if R.random()<.31:continue
                with local(trans(((i-1)*w*.304,y+.025,.013))@ry(span(-.09,.09))@scale(.83,.91,1)):carton(R.randrange(64))
def carton(k):
    w=span(.49,.57);d=span(.41,.49);h=.39
    m=pick([TAN,CARD,CARD,CLAY])
    box(0,h*.5,0,w,h,d,m,.005)
    box(0,h+.001,0,w*.157,.004,d+.008,DUST)
    for z in [d*.5,-d*.5]:
        box(0,h-.038,z,.156*w,.079,.006,DUST)
    if k%3:
        box(.057,h*.42,d*.5+.002,.198,.115,.005,LABEL)
        for i in range(8):box(.017+i*.012,h*.419,d*.5+.006,span(.001,.008),.047,.003,INK)
    if k%4==0:box(0,h-.046,0,w+.021,.09,d+.024,m)
def stool(k):
    m=pick(WOODS+FAB);base=pick(METALS)
    keepLegs(.206,.206,.61,base,.054,.016,k%2==0)
    spindle(0,.596,0,.19,.068,m,16,.185)
    if k%3:ring(0,.237,0,.18,.012,base,12,5)

def crt(k):
    m=pick([INK,BLACK,GREY,IVORY]) if k>=7 else [BLACK,INK,GREY,BLACK,INK,BLACK,BLACK][k]
    w=span(.523,.603);d=span(.404,.502);h=span(.433,.52)
    box(0,h*.51,-.041,w*.804,h*.855,d*.877,m,.046)
    box(0,h*.5,.12,w,h,d*.43,m,.018)
    box(0,h*.545,.215,w*.888,h*.784,.059,BLACK,.016)
    oval(-w*.023,h*.55,.237,w*.392,h*.346,.035,SCREEN if k%7!=6 else GLASS,16,10,.38)
    for j in range(6):box(w*.403,.046+j*.012,.227,.048,.004,.013,GREY)
    for j in range(4):box(.067+j*.026,.034,.233,.021,.014,.017,STEEL)
    box(-.182,.034,.233,.017,.009,.017,LED)
    box(0,.017,-.093,w*.808,.034,d*.641,BLACK)
    if k%4==0:
        for s in [-1,1]:pipe((0,h-.051,-.05),(s*.193,h+.21,-.13),.004,CHROME,5)
def vcr(k):
    m=pick([BLACK,INK,GREY,STEEL])
    box(0,.052,0,.43,.104,.314,m,.006)
    box(-.064,.062,.16,.226,.042,.009,BLACK)
    box(-.075,.06,.166,.184,.006,.002,GREY)
    box(.119,.062,.161,.113,.043,.011,GLASS)
    for i in range(5):box(.085+.015*i,.059,.168,.006,.019,.003,LED)
    for i in range(6):box(-.03+i*.031,.019,.162,.026,.012,.012,STEEL)
    for i in range(7):box(-.071,.105,-.104+.015*i,.233,.003,.0065,BLACK)
    if k%3==2:box(-.034,.119,0,.187,.03,.114,BLACK)
def register(k):
    m=pick([IVORY,GREY,TAN,BLACK])
    box(0,.081,0,.517,.161,.451,m,.014)
    box(0,.087,-.223,.448,.103,.025,INK)
    box(0,.17,.083,.469,.164,.196,m,.014)
    box(.116,.271,.136,.218,.056,.098,LINEN,.009)
    with local(trans((0,.182,-.086))@rx(-.46)):
        box(0,0,0,.438,.053,.206,BLACK)
        for i in range(9):
            for j in range(4):box((i-4)*.044,.034,(j-1.5)*.044,.038,.024,.036,RED if i==1 else IVORY)
    spindle(-.139,.213,.131,.022,.172,STEEL)
    box(-.139,.413,.133,.204,.101,.071,m,.008)
    box(-.139,.413,.17,.173,.064,.01,GLASS)
    for i in range(6):box(-.185+i*.021,.412,.179,.006,.022,.006,LED)
def phone(k):
    m=pick([INK,BLACK,RED,IVORY,TEAL])
    box(0,.04,0,.216,.08,.226,m,.012)
    for i in range(12):box(.021+(i%3)*.028,.085,(i//3-1.5)*.026,.022,.014,.02,IVORY if m!=IVORY else INK)
    box(-.058,.131,0,.038,.036,.201,m,.011)
    for s in [-1,1]:oval(-.058,.112,.086*s,.041,.044,.037,m,9,5,.58)
    cable([(-.079,.1,.091),(-.123,.046,.121),(-.164,.008,.113),(-.148,.009,-.111),(-.076,.038,-.098)],.006,BLACK,5)
def mug(k):
    m=pick(PAINT)
    h=span(.084,.128);r=span(.035,.049)
    spindle(0,.002,0,r*.88,h,m,12,r)
    spindle(0,h+.002,0,r*.899,.001,WALNUT)
    ring(0,h+.003,0,r*.962,.003,m,12,5)
    with local(trans((r*.98,h*.55,0))@rx(pi/2)):ring(0,0,0,r*.68,.006,m,10,5)
def clock(k):
    m=pick(PAINT+[INK])
    pipe((0,0,-.05),(0,0,0),.188,m,24)
    pipe((0,0,0),(0,0,.009),.165,IVORY,24)
    for i in range(12):
        with local(rz(i*pi/6)):box(0,.139,.011,.007,.021,.003,INK)
    for i in range(2):
        with local(rz(span(0,pi*2))):box(0,.05-i*.015,.016+.005*i,.011,.114-.027*i,.004,BLACK)
    with local(rz(span(-2,2))):box(0,.06,.023,.005,.142,.003,RED)
def lamp(k):
    base=pick([CHROME,BRASS,STEEL,WOOD,INK]);m=pick([LINEN,TAN,CLOTH,RED,OLIVE]);h=span(1.29,1.54)
    spindle(0,0,0,.192,.039,base,14,.157)
    spindle(0,.027,0,.023,h,base,10,.014)
    for i in range(k%5):spindle(0,h*.67+i*.037,0,.032,.016,base)
    spindle(0,h,0,.277,.291,m,16,.13 if k%3 else .243)
    spindle(0,h-.006,0,.248,.007,TUBE)
    spindle(0,h+.289,0,.019,.046,base)
    pipe((.085,h+.03,0),(.085,h-.188,0),.003,BRASS,5)
def plant(k):
    m=pick([CLAY,IVORY,OLIVE,INK,TAN]);h=span(.287,.407)
    spindle(0,0,0,.154,h,m,14,.224);spindle(0,h-.049,0,.232,.048,m,14)
    spindle(0,h,0,.211,.005,SOIL,12)
    for j in range(11+k%7):
        with local(ry(j*2.39+span(-.3,.3))):
            l=span(.26,.611);a=span(.215,.971);p=(0,h+a,l*.395)
            pipe((0,h,.041),p,.009,OLIVE,5,.004)
            col=pick([GREEN,SAGE,LEAF,OLIVE])
            rows=[]
            for i in range(6):
                t=i/5
                w=(sin(t*pi)*.071+.004)*(1.33 if k%2 else .8)
                z=l*(.79*t+.24);y=h+a*(.77+.39*t)-.364*t*t+.12*sin(t*pi)
                rows.append([add((s*w,y-.022*abs(s),z)) for s in [-1,0,1]])
            for i in range(1,6):
                for b in (0,1):
                    ids=[rows[i-1][b],rows[i][b],rows[i][b+1],rows[i-1][b+1]]
                    face(ids,col,True)
def binprop(k):
    m=pick([INK,GREY,NAVY,TEAL,STEEL]);r=span(.17,.232);h=span(.47,.69)
    spindle(0,0,0,r*.783,h,m,12,r)
    spindle(0,h-.047,0,r+.008,.056,RUBBER,12)
    spindle(0,h+.009,0,r*.937,.004,BLACK)
    for i in range(k%5):
        oval(span(-.11,.1),h+.013,span(-.09,.08),.068,.048,.079,pick([LABEL,IVORY,TAN]),7,4)
def vendor(k):
    m=pick(PAINT)
    box(0,.966,0,.932,1.914,.864,m,.027)
    box(-.089,1.18,.435,.704,1.281,.041,BLACK)
    for j in range(4):
        box(-.088,.64+j*.29,.459,.674,.038,.064,STEEL)
        for i in range(5):
            x=-.35+i*.131;h=span(.152,.231)
            if R.random()>.18:
                box(x,.655+j*.29+h*.5,.471,.105,h,.066,pick(PAINT),.009)
                box(x,.708+j*.29,.506,.089,.049,.005,LABEL)
    box(.342,1.18,.443,.161,.667,.074,INK)
    for i in range(12):box(.298+i%3*.044,1.28-i//3*.049,.485,.034,.03,.015,GREY)
    box(.342,1.39,.484,.113,.059,.012,LED)
    box(-.085,.321,.439,.533,.191,.06,RUBBER)
    box(-.085,.393,.476,.543,.026,.023,STEEL)
    box(-.074,1.792,.486,.658,.033,.063,TUBE)
def fan(k):
    m=pick([IVORY,TEAL,INK,GREY,STEEL]);h=span(1.09,1.339)
    spindle(0,0,0,.229,.047,m,14,.19);spindle(0,.025,0,.023,h,STEEL)
    pipe((0,h,-.132),(0,h,.015),.087,m)
    for i in range(3+k%3):
        with local(trans((0,h,0))@rz(i*2*pi/(3+k%3))@ry(.13)):oval(0,.126,.019,.075,.109,.015,m,8,4)
    for i in range(12):
        with local(trans((0,h,.02))@rz(pi*i/6)):pipe((0,0,.067),(0,.263,0),.004,STEEL,5)
    with local(trans((0,h,.03))@rx(pi/2)):
        for i in range(4):ring(0,.052-i*.014,0,.073+i*.061,.004,STEEL,16,4)
    pipe((0,h,.077),(0,h,.102),.067,m,12)
def rack(k):
    spindle(0,.02,0,.312,.035,STEEL)
    spindle(0,0,0,.03,1.42,CHROME)
    for j in range(4):
        with local(ry(j*pi/2)):
            box(0,.795,-.172,.358,1.162,.04,INK)
            for i in range(4):
                y=.246+i*.292
                box(0,y,-.213,.419,.025,.151,STEEL)
                for s in [-1,1]:
                    box(s*.091,y+.129,-.219,.166,.232,.037,pick(PAINT))
                    box(s*.091,y+.17,-.244,.128,.018,.01,IVORY)

def barrel(k,boiler=False):
    m=pick([RUST,RED,NAVY,TEAL,TAN,STEEL,INK])
    rad=.481 if boiler else .303
    h=span(1.81,2.1) if boiler else span(.857,.98)
    spindle(0,.016,0,rad,h,m,18)
    for t in [.013,.296,.713,.99]:spindle(0,h*t,0,rad+.012,.026,STEEL if k%3 else m,18)
    spindle(rad*.58,h+.024,0,.042,.016,INK)
    box(0,h*.525,rad,.23,.177,.009,LABEL)
    slats(0,h*.501,rad+.007,.158)
    if boiler:
        for s in [-1,1]:
            spindle(s*rad*.45,h,0,.05,.28,STEEL,9)
            pipe((s*rad*.45,h+.23,0),(s*rad*.45,h+.23,-.54),.052,STEEL)
        pipe((0,h*.862,rad-.027),(0,h*.862,rad+.061),.101,STEEL,12)
        pipe((0,h*.862,rad+.059),(0,h*.862,rad+.064),.081,IVORY,12)
        box(.023,h*.879,rad+.069,.008,.064,.009,RED)
        with local(trans((0,.288,rad+.11))@rx(pi/2)):ring(0,0,0,.109,.012,RED,12,5)
        pipe((0,.288,rad-.02),(0,.288,rad+.138),.019,BRASS)
def pallet(k):
    m=pick(WOODS);n=5+k%4
    for x in [-.559,0,.559]:box(x,.076,0,.096,.107,1.061,m)
    for i in range(n):
        z=(i-(n-1)/2)*1.05/n
        box(0,.137,z,span(1.237,1.304),.032,.867/n,pick(WOODS))
        if i%2:box(0,.014,z,1.26,.027,.96/n,m)
def cone(k):
    m=pick([ORANGE,AMBER,RED]);h=span(.59,.789)
    box(0,.029,0,.451,.058,.451,RUBBER,.011)
    spindle(0,.057,0,.18,h-.057,m,12,.032)
    for i in range(1+k%2):
        t=.36+.265*i
        spindle(0,.058+t*(h-.057),0,.186-.148*t,h*.125,IVORY,12,.164-.148*t)
    spindle(0,h,0,.027,.002,INK)
def dolly(k):
    m=pick(PAINT)
    box(0,.026,.075,.552,.052,.414,m)
    for s in [-1,1]:
        pipe((s*.19,.071,-.081),(s*.19,1.174,-.17),.024,m)
        pipe((s*.19,1.171,-.17),(s*.19,1.192,-.34),.026,INK)
        roller(s*.237,.121,-.158,.119,.074)
    for i in range(5):pipe((-.19,.094+i*.243,-.085-.019*i),(.19,.094+i*.243,-.085-.019*i),.017,m)
    if k%3:
        for i in range(1+k%2):
            with local(trans((0,.052+.391*i,.146))):carton(k)
def cart(k,gurney=False):
    m=pick([STEEL,GREY,TEAL,CHROME,IVORY])
    w=1.839 if gurney else 1.02;d=.68 if gurney else .59
    for s in [-1,1]:
        for t in [-1,1]:
            x=s*w*.41;z=t*d*.407
            roller(x,.062,z,.062,.052)
            spindle(x,.065,z,.019,.892,m,7)
        pipe((s*w*.41,.948,-d*.407),(s*w*.41,.948,d*.407),.021,m)
    box(0,.235,0,w*.91,.05,d*.91,m)
    if gurney:
        box(0,.719,0,w,.077,d,m,.017)
        box(0,.813,0,w,.137,d,LINEN,.027)
        oval(-.61,.909,0,.198,.056,.302,IVORY,10,6,.54)
        spindle(.71,.762,-.318,.012,.908,CHROME)
        box(.71,1.652,-.318,.193,.021,.024,STEEL)
    else:
        box(0,.677,0,w,.527,d,m,.023)
        box(0,.924,0,w-.059,.067,d-.059,BLACK)
        for i in range(3):oval(-.244+.245*i,.967,0,.176,span(.091,.192),.251,pick(FAB),8,4)
def washer(k):
    m=pick([IVORY,WHITE,TEAL,GREY,LINEN])
    box(0,.508,0,.74,1.012,.74,m,.023)
    box(0,.896,.379,.69,.159,.029,GREY)
    for i in range(3):pipe((.079+i*.091,.911,.393),(.079+i*.091,.911,.416),.032,INK,8)
    box(-.184,.9,.402,.192,.084,.024,INK)
    pipe((0,.478,.368),(0,.478,.424),.257,STEEL,20)
    pipe((0,.478,.423),(0,.478,.429),.204,INK,20)
    oval(0,.478,.424,.178,.178,.032,GLASS,14,8)
    box(.215,.478,.458,.036,.191,.058,RUBBER,.012)
def piano(k):
    m=pick([INK,WALNUT,WOOD,BLACK]);h=span(1.146,1.357)
    box(0,h*.5,-.106,1.538,h,.394,m,.018)
    box(0,h+.012,-.106,1.58,.043,.455,m,.009)
    box(0,.71,.126,1.568,.131,.409,m)
    for s in [-1,1]:
        box(s*.71,.36,.255,.078,.711,.082,m)
        box(s*.73,.828,.162,.081,.136,.33,m)
    for i in range(44):
        box(-.651+i*.03,.789,.212,.029,.029,.19,IVORY)
        if i%7 not in (2,6):box(-.639+i*.03,.817,.159,.018,.024,.114,BLACK)
    for i in range(3):box((i-1)*.088,.056,.169,.052,.03,.209,BRASS,.009)
def arcade(k):
    m=pick(PAINT);h=span(1.73,1.91)
    box(0,h*.5,-.088,.801,h,.669,m,.02)
    box(0,.437,.25,.756,.862,.29,INK)
    box(0,.916,.245,.796,.14,.41,m,.012)
    box(0,h-.125,.227,.804,.267,.32,INK)
    box(0,h-.12,.391,.74,.194,.008,TUBE)
    oval(0,1.266,.265,.313,.246,.077,SCREEN,14,8,.43)
    spindle(-.213,.98,.316,.014,.106,CHROME)
    oval(-.213,1.103,.316,.047,.047,.047,RED)
    for i in range(4):spindle(.021+i*.077,.979,.33,.025,.016,pick(PAINT),8)
    box(0,.563,.396,.151,.214,.022,STEEL)
    box(0,.608,.413,.086,.023,.016,STOP)
def tree(k):
    # Split trunk, secondary branches, twig fans and crumpled leaf clusters.
    # Canopy cards use the cutout leaf material in the forward shader.
    h=span(2.52,3.78)
    bend=(span(-.17,.17),h*.53,span(-.14,.14))
    pipe((0,0,0),bend,.167,WALNUT,8,.104)
    pipe(bend,(0,h,0),.112,WALNUT,7,.048)
    for i in range(8):
        a=i*2.399
        u=span(.67,1.43);x=cos(a)*u;z=sin(a)*u;y=h+span(-.51,1.26)
        crotch=(x*.713,y-.836,z*.693)
        pipe(bend,crotch,.068,WALNUT,5,.035)
        pipe(crotch,(x,y,z),.033,WOOD,5,.012)
        for j in range(3):
            b=a+j*2.15+span(-.66,.66)
            base=(x+.56*cos(b),y+span(-.39,.62),z+.56*sin(b))
            pipe(crotch,base,.021,WALNUT,4,.004)
            for q in range(4):
                with local(trans(base)@ry(b+q*1.72)@rx(span(-.8,.95))@rz(span(-.88,.74))):
                    w=span(.39,.68);depth=span(.34,.791)
                    c=add((0,.043,0))
                    ring=[]
                    for z0 in range(7):
                        t=z0*pi*2/7
                        ring.append(add((cos(t)*w*span(.61,1.35),span(-.412,.226),sin(t)*depth*span(.68,1.36))))
                    m=pick([45,46,47,48])
                    for z0 in range(7):face([c,ring[z0],ring[z0-1]],m)
def car(k):
    m=pick([RED,NAVY,IVORY,TEAL,STEEL,BLACK,GREY,OLIVE])
    d=span(3.87,4.41);w=span(1.693,1.819);h=span(1.343,1.583)
    box(0,.627,0,w,.581,d,m,.089)
    box(0,1.083,-.155,w-.17,.531,d*.603,GLASS,.108)
    box(0,h-.071,-.176,w-.28,.126,d*.479,m,.037)
    for s in [-1,1]:
        box(0,.47,s*d*.497,w+.06,.137,.164,BLACK,.029)
        box(0,.59,s*(d/2+.014),.386,.156,.046,LABEL)
        box(s*w*.448,1.159,-.16,.044,.516,.093,m)
        for t in [-1,1]:
            roller(s*w*.476,.33,t*d*.319,.321,.185)
            box(s*w*.338,.726,t*(d/2+.012),.316,.155,.035,IVORY if t>0 else RED,.012)
            box(s*w*.497,.862,t*.465,.031,.027,.177,STEEL)
    box(0,.773,d/2+.01,.658,.156,.042,INK)
    slats(0,.72,d/2+.036,.56,5,.023)
def hydrant(k):
    m=pick([RED,AMBER,RUST,ORANGE])
    spindle(0,0,0,.158,.725,m)
    for y in [.03,.363,.677]:spindle(0,y,0,.191,.041,INK if k%4==0 else m)
    oval(0,.707,0,.167,.145,.167,m)
    pipe((-.294,.491,0),(.294,.491,0),.103,m,10)
    for s in [-1,1]:pipe((s*.267,.491,0),(s*.312,.491,0),.12,STEEL,8)
    spindle(0,.813,0,.053,.078,BRASS,6)

def pram(k):
    # Pressed steel carriage with a folding, empty canvas hood.
    finish=pick([TEAL,RED,IVORY,NAVY,LEATHER,EMERALD,BLUE,OLIVE])
    trim=pick([BRASS,CHROME,STEEL])
    lining=pick([LINEN,IVORY,FOAM])
    wheel=span(.124,.163)
    w=span(.53,.616)
    h=span(.585,.636)
    for side in [-1,1]:
        for end in [-1,1]:
            q=end*.263
            with local(trans((q,wheel,side*.29))@rx(pi*.5)):
                ring(0,0,0,wheel-.023,.023,RUBBER,20)
                ring(0,0,0,wheel-.047,.009,trim,16,5)
                spindle(0,-.041,0,.032,.082,trim,10)
                for i in range(6):
                    a=pi*i/3+k*.19
                    pipe((0,0,0),((wheel-.045)*cos(a),0,(wheel-.045)*sin(a)),.004,STEEL,5)
            pipe((q,wheel,side*.26),(-q,h-.07,side*.27),.017,trim)
            pipe((q,wheel,-.266),(q,wheel,.266),.014,STEEL)
        x=span(-.465,-.431)
        cable([(-.144,h-.041,side*.266),(x,.798,side*.261),(-.566,.93,side*.233)],.019,trim)
    pipe((-.566,.93,-.254),(-.566,.93,.254),.026,LEATHER)
    box(0,h-.088,0,.853,.169,w,finish,.057)
    box(0,h-.018,0,.884,.068,w+.015,trim,.023)
    box(0,h+.025,0,.87,.137,w,finish,.041)
    box(0,h+.1,0,.784,.052,w-.079,lining,.022)
    box(.215,h+.146,0,.248,.061,w-.092,lining,.026)
    for side in [-1,1]:
        pipe((-.408,h+.111,side*w*.47),(.401,h+.111,side*w*.47),.019,trim,8)
    rad=span(.29,.371)
    opening=span(1.04,1.85)
    prev=[]
    for j in range(10):
        t=opening*j/9
        row=[]
        for i in range(9):
            a=(i/8-.5)*pi
            r=rad+.104*cos(a)
            row.append(add((.107+r*cos(t),h+.1+r*sin(t),.5*w*sin(a))))
            if i and prev:face([prev[i-1],prev[i],row[i],row[i-1]],finish,True)
        prev=row
        if j%3==0:
            cable([(.107+(rad+.107*cos(a))*cos(t),h+.1+(rad+.107*cos(a))*sin(t),.5*w*sin(a)) for a in [(i/6-.5)*pi for i in range(7)]],.008,trim,5)
    for s in [-1,1]:
        o=add((.107,h+.1,s*w*.5))
        row=[add((.107+rad*cos(j*opening/9),h+.1+rad*sin(j*opening/9),s*w*.5)) for j in range(10)]
        for j in range(9):face([o,row[j],row[j+1]],finish)
        pipe((.107,h+.1,s*(w*.5-.01)),(.107,h+.1,s*(w*.5+.022)),.036,trim,10)

kinds={'pram':pram,'chair':chair,'officechair':officechair,'sofa':seat,'bed':lambda k:seat(k,True),'bench':bench,'table':table,
       'desk':lambda k:table(k,True),'shelf':shelf,'bookcase':lambda k:shelf(k,True),'carton':carton,'stool':stool,
       'crt':crt,'vcr':vcr,'register':register,'phone':phone,'mug':mug,'clock':clock,'lamp':lamp,'plant':plant,
       'bin':binprop,'vendor':vendor,'fan':fan,'rack':rack,'barrel':barrel,'boiler':lambda k:barrel(k,True),
       'pallet':pallet,'cone':cone,'dolly':dolly,'cart':cart,'gurney':lambda k:cart(k,True),'washer':washer,
       'piano':piano,'arcade':arcade,'tree':tree,'car':car,'hydrant':hydrant}
for kind in ['file','locker','cabinet','tvstand']:kinds[kind]=lambda k,kind=kind:cabinet(k,kind)

def octnormal(n):
    x,z,y=n[0],-n[1],n[2]
    length=abs(x)+abs(y)+abs(z) or 1
    x/=length;y/=length
    if z<0:x,y=(1-abs(y))*(1 if x>0 else -1),(1-abs(x))*(1 if y>0 else -1)
    return round(127*x),round(127*y)
def pack(kind,k):
    global verts,faces,materials,smoothing,T
    R.seed('dead-air-'+kind+'-'+str(k))
    verts=[];faces=[];materials=[];smoothing=[]
    T=scale(span(.964,1.036),1,span(.968,1.032))
    kinds[kind](k)
    mesh=bpy.data.meshes.new(f'{kind}-{k:02}')
    mesh.from_pydata(verts,[],faces)
    mesh.polygons.foreach_set('use_smooth',smoothing)
    mesh.validate()
    mesh.update()
    mesh.calc_loop_triangles()
    corners=mesh.corner_normals
    coords=[tuple(round(v*2048) for v in (a.co[0],a.co[2],-a.co[1])) for a in mesh.vertices]
    norms=[octnormal(c.vector) for c in corners]
    vertices={};triangles=[]
    for tri in mesh.loop_triangles:
        if tri.area<.00000005:continue
        surface=materials[tri.polygon_index]
        for vi,li in zip(tri.vertices,tri.loops):
            key=(*coords[vi],*norms[li],surface)
            if key not in vertices:vertices[key]=len(vertices)
            triangles.append(vertices[key])
    if os.environ.get('BLEND_SAMPLE')=='1' and k==0:
        ob=bpy.data.objects.new(kind,mesh)
        bpy.context.collection.objects.link(ob)
        pos=list(kinds.keys()).index(kind)
        ob.location=(pos%8*3.5,pos//8*5,0)
    else:bpy.data.meshes.remove(mesh)
    data=bytearray(struct.pack('<HH',len(vertices),len(triangles)))
    for vals in vertices:data+=struct.pack('<hhhbbB',*vals)
    data+=struct.pack('<%dH'%len(triangles),*triangles)
    return data,len(triangles)//3
report={}
if (dest/'library.json').exists():report=json.loads((dest/'library.json').read_text())
for kind in args or kinds.keys():
    data=bytearray(b'DA01')
    records=[]
    for k in range(64):
        b,nt=pack(kind,k)
        records.append((hashlib.sha256(b).hexdigest(),nt));data.extend(b)
    assert len(set(a for a,n in records))==64,kind
    path=dest/(kind+'.mesh.gz')
    path.write_bytes(gzip.compress(bytes(data),compresslevel=8,mtime=0))
    report[kind]={'count':64,'triangles':sum(n for h,n in records),'bytes':path.stat().st_size}
    print(kind,report[kind],flush=True)
if os.environ.get('BLEND_SAMPLE')=='1':
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'.work/props.blend'))
(dest/'library.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
