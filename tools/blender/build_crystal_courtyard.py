"""Author the ATLAS ground habitat from an existing courtyard in a separate Blender process.

blender -b assets/combat/future-courtyard.blend --python-exit-code 17 \
    --python tools/blender/build_crystal_courtyard.py -- OUTPUT_DIR [preview|final]
Front = -Y. The exported foundation is 34 m wide. The lobby anchor maps to +Z in Three.
"""
import bpy
import bmesh
import sys
import json
import math
import random
import subprocess
from bisect import bisect_left
import time
from math import pi, sin, cos, sqrt, exp
from pathlib import Path
from mathutils import Vector

start = time.time()
args = sys.argv[sys.argv.index('--')+1:]
out = Path(args[0]).resolve()
out.mkdir(parents=True, exist_ok=True)
final = 'final' in args
scene = bpy.context.scene
assert bpy.app.background and scene.get("asset_id") == "future-courtyard"
assert Path(bpy.data.filepath).resolve() != out / 'future-courtyard.blend'
# Only the in-memory staging copy of the authored base is cleared.
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for col in list(scene.collection.children):
    scene.collection.children.unlink(col)
# Release unused material names on a repeat build from the previous terrace.
bpy.data.orphans_purge(do_recursive=True)
scene.name = 'ELYSANTHEM | Floating Crystal'
scene['design'] = 'A cut crystal lantern with an open filigree waist and levitating crown'
scene['revision'] = 39
scene['scale_anchor_m'] = 1.8
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
rng = random.Random(721)
tau = 2*pi

def collection(name):
    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col

shell = collection('01   Pearl shell')
facade = collection('02   Crystal envelope')
filigree = collection('03   Perforated petals')
lobby = collection('04   Airlock & private rooms')
site = collection('05   Water terraces')
crown = collection('06   Stellar oculus')
stage = collection('90   Landscape | presentation only')
rig = collection('91   Lighting & views')
export_groups = (shell, facade, filigree, lobby, site, crown)

def material(name, color, metallic=0, rough=.37, emit=0, **inputs):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color,1)
    if not m.node_tree:
        m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    assert any(l.to_node.type == 'OUTPUT_MATERIAL' for l in p.outputs[0].links)
    for key,val in {'Base Color':(*color,1),'Metallic':metallic,'Roughness':rough,
                    'Emission Color':(*color,1),'Emission Strength':emit,**inputs}.items():
        p.inputs[key].default_value = val
    return m

pearl = material('AD Pearl Silk',(.79,.863,.96),.29,.255,**{'Coat Weight':.36})
silver = material('AD Moon silver',(.37,.474,.60),.64,.30)
gold = material('AD Champagne',(.95,.56,.205),.8,.235)
keel = material('AD Midnight',(.012,.026,.061),.51,.27)
satin = material('AD Satin',(.064,.106,.155),.42,.30)
seal = material('AD Gaskets',(.007,.019,.034),.32,.36)
azure = material('AD Crystal Azure',(.32,.667,.84),.04,.061,**{
    'Transmission Weight':.94,'IOR':1.48,'Coat Weight':.28,'Coat Roughness':.076,
    'Thin Film Thickness':430,'Thin Film IOR':1.39})
filigreeGlass = material('AD Crystal Filigree Brilliant',(.42,.78,1),.08,.045,.02,**{
    'Transmission Weight':.94,'IOR':1.51,'Coat Weight':.34,'Coat Roughness':.032,
    'Thin Film Thickness':390,'Thin Film IOR':1.48})
crownShell = filigreeGlass
frost = material('AD Crystal Ice',(.46,.84,.92),.04,.072,**{
    'Transmission Weight':.91,'IOR':1.51,'Coat Weight':.28,'Thin Film Thickness':300})
aqua = material('AD Ion',(.10,.76,1),.08,.25,3)
warm = material('AD Lantern',(1,.59,.245),.08,.33,3.6)
milk = material('AD Milk glass',(1,.84,.63),.06,.3,2.9)
wood = material('AD Honey oak',(.49,.24,.103),.13,.44)
linen = material('AD Linen',(.76,.64,.44),0,.65)
teal = material('AD Lagoon',(.018,.17,.23),.08,.56)
leaf = material('AD Laurel',(.065,.27,.116),.04,.49)
pool = material('AD Still water',(.016,.145,.20),.47,.095,**{'Coat Weight':.7})
stone = material('AD Limestone',(.445,.505,.56),.08,.52)
tile = material('AD Basalt',(.087,.13,.17),.17,.38)

def mesh(col,name,vs,fs,mat,smooth=False,bevel=0,closed=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vs,[],fs)
    data.update()
    if closed:
        bm=bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(data)
        bm.free()
    o=bpy.data.objects.new(name,data)
    col.objects.link(o)
    data.materials.append(mat)
    if smooth:
        data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
    if bevel:
        mod=o.modifiers.new('Edge polish','BEVEL')
        mod.width=bevel
        mod.segments=3
        mod.harden_normals=True
        mod.limit_method='ANGLE'
        o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
    return o

def slab(col,name,x,y,z,w,d,h,m,r=.02,angle=0):
    vs=[(a*w/2,b*d/2,c*h/2) for c in (-1,1) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
    fs=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    obj=mesh(col,name,vs,fs,m,bevel=min(r,w*.48,d*.48,h*.48))
    obj.location=(x,y,z)
    obj.rotation_euler.z=angle
    return obj

def loft(col,name,rows,mat,loop=True,wrap=True,caps=False,bevel=0,smooth=True):
    n,k=len(rows),len(rows[0])
    faces=[]
    for i in range(n if loop else n-1):
        for j in range(k if wrap else k-1):
            a,b=i*k,((i+1)%n)*k
            l=(j+1)%k
            faces.append((a+j,b+j,b+l,a+l))
    if caps:
        if loop:
            faces.extend([tuple(i*k for i in reversed(range(n))),tuple(i*k+k-1 for i in range(n))])
        else:
            faces.extend([tuple(range(k)),tuple(range((n-1)*k,n*k))])
    return mesh(col,name,[v for row in rows for v in row],faces,mat,smooth,bevel,closed=wrap or caps)

def stroke(col,name,pts,rad,mat,loop=False,sides=6):
    rows=[]
    prev=Vector((0,0,1))
    for i,p in enumerate(pts):
        u=Vector(pts[(i+1)%len(pts) if loop else min(i+1,len(pts)-1)])
        v=Vector(pts[i-1 if i or loop else 0])
        axis=(u-v).normalized()
        if abs(prev.dot(axis))>.999:
            prev=Vector((0,1,0))
        a=axis.cross(prev).normalized()
        prev=a.cross(axis).normalized()
        rows.append([Vector(p)+rad*(cos(tau*j/sides)*a+sin(tau*j/sides)*prev) for j in range(sides)])
    return loft(col,name,rows,mat,loop=loop,caps=not loop)

def seq(n,b=0,e=tau,include=False):
    return [b+(e-b)*i/n for i in range(n+int(include))]

def contour(t,w,d,z):
    # A three-lobed faceted lantern replaces the old ellipse. The front lobe
    # carries the airlock, while the two side lobes make the glazing read like
    # a suspended crystal core from the approach and from above.
    x,y=sin(t),-cos(t)
    k=(abs(x)**1.84+abs(y)**1.84)**(-1/1.84)
    lobe=.965+.045*cos(3*t)+.012*cos(6*t)
    facet=.985+.015*cos(12*t)
    return (w*x*k*lobe*facet,d*y*k*lobe*facet,z)

def crystal_xy(t,r):
    lobe=.965+.045*cos(3*t)+.012*cos(6*t)
    facet=.985+.015*cos(12*t)
    return (r*sin(t)*lobe*facet,-r*cos(t)*lobe*facet)

def floor(col,name,w,d,z,h,mat,r=.04,cy=0,cx=0):
    rows=[]
    for t in seq(128):
        x,y,_=contour(t,w,d,z)
        rows.append([(cx+x,cy+y,z-h),(cx+x,cy+y,z)])
    return loft(col,name,rows,mat,wrap=False,caps=True,bevel=r,smooth=False)

def wave(t,level):
    # The roof and gallery have opposite curvatures, so they converge along the swept flanks.
    if level==0: return .4
    if level==1: return 4.25+.63*cos(2*t)+.15*cos(4*t)
    return 7.62+.27*cos(2*t)+.12*cos(4*t)

def edge(t,level,e=0,dz=0):
    w,d=[(14.15,6.36),(14.78,6.68),(11.62,5.38)][level]
    return contour(t,w+e,d+e,wave(t,level)+dz)

def band(level,name,profile,mat,col=shell):
    return loft(col,name,[[edge(t,level,e,h) for e,h in profile] for t in seq(192)],mat)

def lip(level,name,d,z,r,mat):
    stroke(shell,name,[edge(t,level,d,z) for t in seq(192)],r,mat,True)

floor(site,'Quay / cut stone',17,9.9,.12,.46,tile,.085)
floor(site,'Quay / silver line',16.85,9.78,.175,.08,silver,.024)
floor(site,'Quay / deck',16.78,9.7,.225,.08,stone,.024)
floor(shell,'Recessed keel',13.8,6.1,.39,.14,keel,.047)
floor(shell,'Thermal sill',14.54,6.76,.395,.082,keel,.034)
lip(0,'Waterline',.38,-.076,.022,aqua)
for lv in (1,2):
    k='Gallery' if lv==1 else 'Crown'
    band(lv,k+' / shadow reveal',[(-.75,-.36),(.20,-.355),(.51,-.264),(.49,-.15),(-.7,-.16)],keel)
    band(lv,k+' / lower return',[(-.4,-.165),(.50,-.183),(.67,-.131),(.68,-.095),(-.35,-.1)],silver)
    profile=[(-.7,-.12),(.47,-.13),(.68,-.09),(.79,-.035),(.83,.012),(.82,.065),
             (.74,.116),(.51,.184),(.07,.267),(-.48,.307),(-.82,.31)]
    band(lv,k+' / pearl airfoil',profile,filigreeGlass)
    lip(lv,k+' / gilding',.792,-.038,.026,gold)
    lip(lv,k+' / illuminated soffit',.414,-.294,.018,aqua if lv==2 else milk)
    for offset in (-.095,.335):
        lip(lv,k+' / relief',offset,.200 if offset>0 else .283,.012,silver)
    # A solid inner soffit joins the changing edge height to the flat occupied floor.
    rows=[]
    for t in seq(192):
        x,y,z=edge(t,lv,-.52,.29)
        mid=(4.08 if lv==1 else 8.25)
        rows.append([(x,y,z),(.83*x,.82*y,mid),(.01*x,.01*y,mid),
                     (.01*x,.01*y,mid-.24),(.83*x,.82*y,mid-.24),edge(t,lv,-.51,-.31)])
    loft(shell,k+' / interior liner',rows,crownShell if lv==2 else silver)
floor(shell,'Skylight bezel',5.95,2.62,8.38,.24,keel,.08)
floor(shell,'Skylight lens',5.72,2.46,8.43,.13,azure,.046)
stroke(shell,'Skylight gilt',[contour(t,5.77,2.51,8.388) for t in seq(128)],.027,gold,True)

# Fully curved glass with bonded seams. No mullions or freestanding supports.
def pane_pt(t,lv,f,bias=0):
    lo=Vector(edge(t,lv,bias,.24 if lv else -.02))
    hi=Vector(edge(t,lv+1,bias,-.25))
    return lo.lerp(hi,f)

gap=.166
for lv in (0,1):
    lo,hi=(gap,tau-gap) if not lv else (0,tau)
    rows=[]
    for t in seq(192,lo,hi,True):
        rows.append([pane_pt(t,lv,0),pane_pt(t,lv,1),pane_pt(t,lv,1,-.044),pane_pt(t,lv,0,-.044)])
    win=loft(facade,'Crystal / '+('lounge' if lv==0 else 'observatory'),rows,filigreeGlass,loop=False,caps=True,smooth=False)
    for i,p in enumerate(win.data.polygons):
        p.use_smooth=i%2==0 and i<768
    for t in seq(32):
        if not lv and min(t,tau-t)<gap: continue
        stroke(facade,'Bond / glass fin',[pane_pt(t,lv,f,.004) for f in (0,1)],.013,satin)
    for f in (.036,.961):
        stroke(facade,'Glazing / rebate',[pane_pt(t,lv,f,.005) for t in seq(160,lo,hi,True)],.021,gold)

# Faceted inlays reuse the emergent diamond language visible on the right wing
# of the reference frame. They sit on the glass envelope as shallow crystal
# facets, leaving the centre door clear while giving the side bays a changing
# prism pattern under the same light as the ring bands.
for side in (-1,1):
    for lv in (0,1):
        for row in range(2):
            for col in range(3):
                t0=side*(.38+col*.255)
                t1=side*(.58+col*.255)
                tm=(t0+t1)*.5
                f0=.16+row*.39
                f1=f0+.31
                a=pane_pt(t0,lv,f0,.032)
                b=pane_pt(tm,lv,max(0,f0-.075),.032)
                c=pane_pt(t1,lv,f0,.032)
                d=pane_pt(tm,lv,min(1,f1+.075),.032)
                mesh(facade,'Crystal / emergent facade facet',
                     [a,b,c,d],[(0,1,3),(1,2,3)],filigreeGlass,closed=False)
                stroke(facade,'Facet / champagne edge',[a,b,c,d],.014,gold,loop=True,sides=5)

# Cut deep, opposing kite facets into the returns. The longer edges converge
# at the gallery like the valleys between the primary points of the star.
# Clear centre panes retain a continuous view through the occupied rooms.
cut=filigreeGlass
def cut_returns():
    verts,faces=[],[]
    for side in (-1,1):
        for lv in (0,1):
            def vertex(t,h,depth=.034):
                return pane_pt(side*t,lv,h if lv else 1-h,depth)
            stations=(.245,.465,.70,.90,1.12,1.405,1.75,2.04,2.27,2.53,2.87)
            for i,(a,b) in enumerate(zip(stations,stations[1:])):
                t=(a+b)/2
                rise=(.29,.82,.988,.75,.99,.84,.99,.72,.97,.62)[i]
                # Paired tetrahedral prisms share a diagonal at the ridge.
                left,right=vertex(a,.02),vertex(b,.02)
                apex=vertex(t,rise)
                ridge=vertex(t,.28*rise,.09+.33*rise)
                pts=[left,right,apex,ridge]
                index=len(verts)
                verts.extend(pts)
                faces.extend(tuple(index+k for k in f) for f in [(0,1,2),(0,3,1),(0,2,3),(1,3,2)])
                if i in (0,1,2,7,8,9):
                    for path in ([left,ridge,right],[ridge,apex],[left,apex,right]):
                        stroke(facade,'Gilt / star valley',path,.012,gold)
    mesh(facade,'Crystal / diamond returns',verts,faces,cut,closed=True)
# Keep the first reference's smooth rounded glass envelope. The local facet
# inlays below provide the requested crystal-cut accents without turning the
# whole house into a sharp diamond shell.

# A continuous, tapering cutwork screen around each return. Every cell has
# an aperture with a recessed gold inner edge. Edges share a common grid.
# Arc-length parametrisation avoids shrinking the apertures on the tight bends.
arc_t=seq(640,.39,2.56,True)
arc_s=[0.]
for t0,t1 in zip(arc_t,arc_t[1:]):
    arc_s.append(arc_s[-1]+(Vector(contour(t0,15.76,7.54,0))-Vector(contour(t1,15.76,7.54,0))).length)

def angle_at(u):
    dist=max(0,min(1,u))*arc_s[-1]
    i=max(1,bisect_left(arc_s,dist))
    return arc_t[i-1]+(arc_t[i]-arc_t[i-1])*(dist-arc_s[i-1])/(arc_s[i]-arc_s[i-1])

def pierced_panel(side):
    nx,ny=12,3
    verts,faces,edging=[],[],[]
    def point(u,v,h):
        t=angle_at(.095+.81*u+.168*(v-.5))
        if side<0: t=-t
        mid=.68*cos(pi*u)
        z=4.12+mid+(v-.5)*(.76+5.24*sin(pi*u)**1.45)
        recess=.18*(1-sin(pi*u))
        return contour(t,15.87+h-recess,7.76+h-recess,z)
    def add(pts,gilt=False):
        base=len(verts)
        verts.extend(pts)
        faces.append(tuple(range(base,base+len(pts))))
        if gilt: edging.append(len(faces)-1)
    for i in range(nx):
        for j in range(ny):
            u,v=(i+.5)/nx,(j+.5)/ny
            a=.94-.46*abs(2*u-1)**2-.149*abs(2*v-1)
            def ring(front,outer=False):
                path=[]
                for t in seq(32,-pi/4,7*pi/4):
                    c,s=cos(t),sin(t)
                    # Crystal-cut apertures use four long facets and four
                    # short chamfers. This keeps the sunshade readable as a
                    # single lattice with the wall behind it.
                    k=1/max(abs(c),abs(s))
                    if outer:
                        dx,dy=c*k,s*k
                    else:
                        cut=.86+.14*max(abs(c),abs(s))
                        dx,dy=c*k*a*cut,s*k*a*(.94-.12*c*c)*cut
                    path.append(point(u+dx/(2*nx),v+dy/(2*ny),front))
                return path
            front,hole,back,inner=ring(.086,True),ring(.086),ring(0,True),ring(0)
            for n in range(32):
                k=(n+1)%32
                add([front[n],front[k],hole[k],hole[n]])
                add([hole[n],hole[k],inner[k],inner[n]],True)
                add([inner[n],inner[k],back[k],back[n]])
                if ((i==nx-1 and n<8) or (j==ny-1 and 8<=n<16) or
                    (i==0 and 16<=n<24) or (j==0 and 24<=n<32)):
                    add([back[n],back[k],front[k],front[n]])
    obj=mesh(filigree,'Petal screen / '+('east' if side>0 else 'west'),verts,faces,filigreeGlass)
    obj.data.materials.append(gold)
    for f in edging: obj.data.polygons[f].material_index=1
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0001)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    assert all(e.is_manifold for e in bm.edges)
    for f in bm.faces: f.smooth=True
    for e in bm.edges: e.smooth=e.calc_face_angle()<.55
    bm.to_mesh(obj.data)
    bm.free()
    for v in (0,1):
        stroke(filigree,'Petal / outline',[point(u,v,.054) for u in seq(80,0,1,True)],.042,gold)
    # The central slot keys the screen into the projecting edge of the gallery.
    loft(filigree,'Screen / fixing flange',[
        [point(u,.48,.016),point(u,.52,.016),edge(side*angle_at(.095+.81*u),1,.12,.07),
         edge(side*angle_at(.095+.81*u),1,.12,-.07)] for u in seq(50,0,1,True)
    ],silver,loop=False,caps=True)
    return obj

# The first facade's curved sunshade positions are retained. Their old white
# cutwork is replaced with the ring material, so both side wings read as one
# continuous ice-blue/champagne external language without covering the entry.
for side in (-1,1):
    pierced_panel(side)

# Inset foyer with an open 2.4 m centre and two frameless sliding leaves.
floor(lobby,'Arrival',3.35,2.07,.41,.19,pearl,.04,-6.35)
for s in (-1,1):
    slab(lobby,'Slide / ice',1.88*s,-6.43,1.97,1.36,.069,3.15,frost,.023)
    slab(lobby,'Slide / etched',1.88*s,-6.477,1.27,1.36,.018,.027,gold,.008)
    slab(lobby,'Lock / blue',1.21*s,-6.474,1.68,.034,.022,.52,aqua,.008)
    slab(lobby,'Airlock / lining',s*2.41,-5.45,1.98,.15,2.04,3.23,wood,.055)
    for i in range(4):
        slab(lobby,'Door / grip',s*(1.42+i*.072),-6.477,1.355,.025,.02,.086,milk,.008)
slab(lobby,'Airlock / lintel',0,-6.462,4.34,3.45,.18,.28,keel,.035)
slab(lobby,'Airlock / courtesy',0,-6.61,3.58,.02,.02,.02,milk,.002)
for i in range(0):
    slab(lobby,'Airlock / tracery',0,-4.85+i*.67,3.47,4.6,.042,.052,milk,.01)
slab(lobby,'Foyer / inner glass',0,-4.41,1.93,4.72,.066,3.1,azure)
slab(lobby,'Foyer / inner lining',0,-4.26,1.94,4.76,.064,3.12,satin)
for s in (-1,1):
    pts=[(s*(.064+1.65*sin(t)**1.4),-4.34,.41+3.02*t/pi) for t in seq(48,0,pi,True)]
    stroke(lobby,'Foyer / etched iris',pts,.018,warm)
    slab(lobby,'Foyer / seal',s*.027,-4.329,1.95,.021,.02,3.11,aqua,.003)
slab(lobby,'Foyer / shade',0,-5.57,3.54,3.72,1.34,.10,filigreeGlass)
for k in range(3):
    pts=[]
    for t in seq(40):
        a=tau*k/3
        x,y=.095*sin(t)*(.78-.22*cos(t)),.126*(1-cos(t))
        pts.append((x*cos(a)-y*sin(a),-6.606,4.155+x*sin(a)+y*cos(a)))
    stroke(lobby,'Three petals',pts,.013,warm,True)
font=bpy.data.curves.new('ELYSANTHEM','FONT')
font.body='ELYSANTHEM'
font.align_x='CENTER'
font.align_y='CENTER'
font.size=.17
font.space_character=1.19
font.extrude=.005
font.materials.append(gold)
sign=bpy.data.objects.new('Arrival / inscription',font)
lobby.objects.link(sign)
sign.rotation_euler.x=pi/2
sign.location=(0,-7.69,4.52)

# A single pointed entry crystal gives the front a clear centre of gravity.
# The portal stays transparent so the airlock remains visible behind it.
portalGlass=material('AD Crystal Portal Brilliant',(.46,.85,1),.05,.024,.012,**{
    'Transmission Weight':.985,'IOR':1.51,'Coat Weight':.26,'Coat Roughness':.021,
    'Thin Film Thickness':465,'Thin Film IOR':1.48})
portalFront=[(-1.82,-7.63,.72),(-2.38,-7.63,2.52),(-2.03,-7.63,6.02),
             (0,-7.63,8.52),(2.03,-7.63,6.02),(2.38,-7.63,2.52),(1.82,-7.63,.72)]
portalBack=[(x,-7.34,z) for x,_,z in portalFront]
portalVerts=portalFront+portalBack+[(0,-7.66,4.05)]
portalFaces=[]
for i in range(7): portalFaces.append((14,i,(i+1)%7))
portalFaces.append(tuple(range(13,6,-1)))
for i in range(7): portalFaces.append((i,(i+1)%7,7+(i+1)%7,7+i))
mesh(lobby,'Crystal / entry portal',portalVerts,portalFaces,portalGlass,closed=True)
stroke(lobby,'Core portal / champagne edge',portalFront+[portalFront[0]],.035,gold)
for path in [[portalFront[3],(0,-7.68,4.1),portalFront[0]],
             [portalFront[3],(0,-7.68,4.1),portalFront[6]],
             [portalFront[1],(0,-7.68,4.1),portalFront[5]]]:
    stroke(lobby,'Core portal / ice seam',path,.018,aqua)

def garden(x,y,z,r):
    floor(lobby,'Atrium / jardiniere',r,.66*r,z+.45,.45,satin,.07,y,x)
    floor(lobby,'Atrium / rim',r+.015,.66*r+.015,z+.435,.036,gold,.008,y,x)
    for i in range(32):
        a=i*2.4
        f=rng.uniform(.35,.98)*r
        length=rng.uniform(.77,1.66)*r
        rows=[]
        for t in seq(5,0,1,True):
            h=z+.40+length*(sin(t*1.75)-.16*t*t)
            rad=f*(.22+t*t)
            half=.138*r*(.03+sin(t*pi)**.82)
            rows.append([(x+cos(a)*rad+sin(a)*half*k,y+.66*sin(a)*rad-cos(a)*half*k,
                          h-abs(k)*half*.46) for k in (-1,0,1)])
        loft(lobby,'Atrium / leaf',rows,leaf,loop=False,wrap=False)

# Furnished rooms sit behind the skin; desk lighting gives the glazing depth.
for level,z in enumerate((.39,4.22)):
    floor(lobby,'Private core',8.68,2.35,z+3.45,3.45,wood,.12)
    floor(lobby,'Private upper reveal',8.73,2.4,z+3.12,.38,seal,.05)
    floor(lobby,'Private lighting',8.734,2.417,z+2.78,.041,warm,.015)
    for s in (-1,1):
        garden((4.14 if not level else 9.4)*s,-4.85,z,1.04)
        if level:
            for j in range(5):
                slab(lobby,'Library / shelving',4.88*s,-2.53,z+.56+j*.46,5.78,.42,.074,wood)
                slab(lobby,'Library / light',4.88*s,-2.681,z+.51+j*.46,5.63,.035,.021,warm,.006)
                for b in range(8):
                    if rng.random()<.24: continue
                    h=rng.uniform(.12,.356)
                    slab(lobby,'Library / volume',(2.42+.61*b)*s,-2.556,z+.59+j*.46+h*.5,
                         rng.uniform(.103,.39),.21,h,rng.choice([linen,satin,teal]),.01)
        else:
            slab(lobby,'Suite / media',6.7*s,-2.43,z+1.61,3.75,.08,1.68,seal,.034)
            slab(lobby,'Suite / display',6.7*s,-2.48,z+1.61,3.58,.034,1.51,teal,.015)
        for x in ((4.89,) if level else (6.55,11.6)):
            y=-3.93 if x<10 else -2.0
            slab(lobby,'Lounge / sofa',s*x,y,z+.31,2.77,1.07,.49,linen,.19)
            slab(lobby,'Lounge / cushion',s*x,y+.35,z+.72,2.73,.34,.70,linen,.14)
            slab(lobby,'Lounge / low plinth',s*x,y-.98,z+.217,1.23,.70,.39,keel,.12)
            slab(lobby,'Lounge / table',s*x,y-.98,z+.43,1.47,.81,.057,wood)
        if not level: garden(s*12.1,1.3,z,1.28)
        slab(lobby,'Service / counter',s*10.6,1.51,z+.54,1.23,4.63,1.09,pearl,.095)
        slab(lobby,'Service / light',s*11.22,1.51,z+.78,.04,4.5,.043,warm)
    for y in (-3.27,3.27):
        slab(lobby,'Interior / cove',0,y,z+3.02,21,.077,.063,milk)

# Shallow reflecting pools flush with the promenade. Two paths meet at the airlock.
for s in (-1,1):
    floor(site,'Pool / frame',5.995,1.26,.257,.07,keel,.018,-8.13,9.01*s)
    floor(site,'Pool / reflection',5.902,1.176,.272,.036,pool,.012,-8.13,9.01*s)
    for offset in (.17,.41):
        pts=[(s*(3.26+11.45*u),-8.16+offset+.56*sin(2*pi*u-.8),.279) for u in seq(64,0,1,True)]
        stroke(site,'Pool / ripple',pts,.009,silver)
    for i in range(3):
        slab(site,'Walk / path light',s*2.22,-9.66-i*.43,.217-i*.072,.038,.318,.035,milk)
for i in range(3):
    slab(site,'Walk / floating tread',0,-9.69-i*.43,.176-i*.072,5.27+i*.72,.51,.078,pearl,.025)
    slab(site,'Walk / reveal',0,-9.944-i*.43,.15-i*.072,4.02+i*.59,.019,.023,warm,.005)
anchor=bpy.data.objects.new('AD_Lobby',None)
lobby.objects.link(anchor)
anchor.location=(0,-7.25,.405)
anchor.empty_display_size=.18

# Recessed light well and three energy wings seated directly on the skylight.
# Their upper tips enter the lower third of the floating core silhouette.
def bezel(name, profile, mat):
    loft(crown,name,[[(crystal_xy(t,r)[0],crystal_xy(t,r)[1],z) for r,z in profile] for t in seq(128)],mat)

bezel('Iris / mirror',[(.01,8.42),(3.04,8.42),(2.95,8.52),(1.69,8.63),(.01,8.59)],keel)
bezel('Iris / lens',[(.008,8.56),(1.59,8.61),(1.52,8.68),(.008,8.71)],pool)
for radius,z,r,mat in [(1.54,8.67,.032,aqua),(1.72,8.65,.027,gold),(2.93,8.54,.034,gold)]:
    stroke(crown,'Iris / reflected light',[(radius*cos(t),radius*sin(t),z) for t in seq(120)],r,mat,True)

# No blue support struts are used. The crown stays visibly suspended above the
# aperture, while the building itself carries the star geometry below.

# Collapse static detailing by material inside each collection for the game.
def consolidate(group):
    print('FACADE batch',group.name,flush=True)
    deps=bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    dest={}
    retired=[]
    for o in list(group.objects):
        if o.type not in ('MESH','FONT'): continue
        if o.name.startswith(('Petal screen','Crystal /')): continue
        ev=o.evaluated_get(deps)
        data=ev.to_mesh()
        material=o.data.materials[0]
        vs,fs=dest.setdefault(material,([],[]))
        start=len(vs)
        vs.extend(o.matrix_world@v.co for v in data.vertices)
        fs.extend(tuple(i+start for i in f.vertices) for f in data.polygons)
        ev.to_mesh_clear()
        retired.append(o)
    bpy.data.batch_remove(ids=retired)
    for m,(vs,fs) in dest.items():
        obj=mesh(group,group.name[5:]+' / '+m.name,vs,fs,m)
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        for f in bm.faces: f.smooth=True
        for e in bm.edges: e.smooth=e.is_manifold and e.calc_face_angle() < .68
        bm.to_mesh(obj.data)
        bm.free()

# Lift the two decks together. Keep the walk, reflecting pools and landing
# anchor at grade, with an illuminated stair leading to the recessed airlock.
lift=.53
for group in (shell,facade,filigree,lobby,crown):
    for obj in group.objects:
        if obj!=anchor: obj.location.z+=lift
for i in range(4):
    h=.335+(i+1)*.14
    slab(site,'Bridge / porcelain',0,-9.50+.34*i,h-.065,5.60-.16*i,.37,.13,pearl,.036)
    slab(site,'Bridge / glow',0,-9.69+.34*i,h-.054,4.90-.16*i,.018,.024,milk,.006)
for side in (-1,1):
    stroke(site,'Quay / luminous gap',[contour(side*t,13.95,6.18,.254) for t in seq(112,.202,pi,True)],.035,aqua)
for group in export_groups: consolidate(group)

# Import the same local-space geometry that frost-starship.js instantiates.
# Keep the faceted glass and filigree editable, also in standalone GLB viewers.
source=Path(__file__).with_name('ship_core_geometry.mjs')
parts=json.loads(subprocess.check_output(['node',str(source)]))
star=bpy.data.objects.new('AD_RoofCore',None)
crown.objects.link(star)
star.location=(0,0,11.62+lift)
star.scale=(3.24,)*3
star.rotation_euler.z=.205
star.empty_display_size=.2
star['source']='ELYSANTHEM / FiligreeStarCore'
prism=material('AD Star prism',(.036,.39,.91),.18,.048,.032,**{
    'Transmission Weight':.92,'IOR':1.48,'Coat Weight':.34,'Coat Roughness':.045,
    'Thin Film Thickness':485,'Thin Film IOR':1.54})
arch=material('AD Star champagne',(1,.63,.225),.68,.175,.64)
lace=material('AD Star ice',(.51,.895,1),.36,.177,.66)
heart=material('AD Star heart',(1,.73,.33),0,.12,68)
halo=material('AD Star aurora',(1,.36,.063),0,.18,9,**{'Alpha':.52})

# The lower building is the same crystal language as the floating crown. A
# scaled copy of the exact 32-tip shell wraps the habitable rooms, and the
# matching arch and lattice parts become its champagne filigree and ice seams.
# This keeps the 240-facet identity continuous from roof to foundation.
habitat=bpy.data.objects.new('AD_HabitatCrystalCore',None)
facade.objects.link(habitat)
habitat.location=(0,0,4.72+lift)
habitat.scale=(10.75,8.35,6.72)
habitat.rotation_euler.z=.205
habitat['source']='ELYSANTHEM / FiligreeStarCore / habitat shell'
habitatPrism=material('AD Crystal Habitat Brilliant',(.27,.70,.98),.09,.042,.028,**{
    'Transmission Weight':.96,'IOR':1.51,'Coat Weight':.38,'Coat Roughness':.032,
    'Thin Film Thickness':500,'Thin Film IOR':1.48})
habitatArch=material('AD Crystal Habitat Champagne',(1,.63,.225),.68,.17,.52)
habitatLace=material('AD Crystal Habitat Ice',(.51,.895,1),.36,.16,.48)
for sourcePart,mat,name in ((parts[0],habitatPrism,'Crystal Habitat / 240 facet shell'),
                            (parts[1],habitatArch,'Crystal Habitat / champagne filigree'),
                            (parts[2],habitatLace,'Crystal Habitat / ice lattice')):
    obj=mesh(facade,name,sourcePart['vertices'],sourcePart['faces'],mat,smooth=mat!=habitatPrism)
    obj.parent=habitat
    if sourcePart is parts[0]:
        bm=bmesh.new(); bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=1e-6)
        assert len(bm.faces)==240 and all(e.is_manifold for e in bm.edges)
        bm.to_mesh(obj.data); bm.free()

# The flight shader returns a sliver of direct light from the central ember.
# Give Cycles the same clear path through the front facets, keeping the
# standard Principled output intact for the glTF exporter.
nt=prism.node_tree
facet=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
out_cycles=nt.nodes.new('ShaderNodeOutputMaterial')
out_cycles.target='CYCLES'
clear=nt.nodes.new('ShaderNodeBsdfTransparent')
mix=nt.nodes.new('ShaderNodeMixShader')
mix.inputs[0].default_value=.165
nt.links.new(facet.outputs[0],mix.inputs[1])
nt.links.new(clear.outputs[0],mix.inputs[2])
nt.links.new(mix.outputs[0],out_cycles.inputs['Surface'])
out_cycles.location=(560,340)
mix.location=(340,340)
clear.location=(48,500)
for part,mat in zip(parts,[prism,arch,lace,heart,halo],strict=True):
    obj=mesh(crown,part['name'],part['vertices'],part['faces'],mat,smooth=mat!=prism)
    obj.parent=star
    if mat==prism:
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=1e-6)
        assert len(bm.faces)==240 and all(e.is_manifold for e in bm.edges)
        assert sum(v.co.length>.6 for v in bm.verts)==32
        bm.to_mesh(obj.data)
        bm.free()
print('FACADE STAR',[(part['name'],len(part['faces'])) for part in parts],flush=True)

# The landscape and photographic lights only belong to the .blend presentation.
def look(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def area(name,pos,target,color,watts,width,height):
    data=bpy.data.lights.new(name,'AREA')
    obj=bpy.data.objects.new(name,data)
    rig.objects.link(obj)
    obj.location=pos
    look(obj,target)
    data.color=color
    data.energy=watts
    data.shape='RECTANGLE'
    data.size=width
    data.size_y=height
    return obj

def camera(name,pos,target,lens):
    data=bpy.data.cameras.new(name)
    obj=bpy.data.objects.new(name,data)
    rig.objects.link(obj)
    obj.location=pos
    look(obj,target)
    data.lens=lens
    data.clip_end=2000
    return obj

world=bpy.data.worlds.new('Alpine dusk')
scene.world=world
if not world.node_tree: world.use_nodes=True
nodes=world.node_tree.nodes
links=world.node_tree.links
bg=next(n for n in nodes if n.type=='BACKGROUND')
tex=nodes.new('ShaderNodeTexCoord')
sep=nodes.new('ShaderNodeSeparateXYZ')
remap=nodes.new('ShaderNodeMapRange')
remap.inputs['From Min'].default_value=-.12
remap.inputs['From Max'].default_value=.36
ramp=nodes.new('ShaderNodeValToRGB')
el=ramp.color_ramp.elements
el[0].color=(.21,.36,.58,1)
el[1].color=(.035,.132,.36,1)
el.new(.244).color=(1.35,.76,.52,1)
el.new(.44).color=(.408,.615,.97,1)
ramp.color_ramp.interpolation='EASE'
for a,b in [(tex.outputs['Normal'],sep.inputs[0]),(sep.outputs['Z'],remap.inputs[0]),
            (remap.outputs[0],ramp.inputs[0]),(ramp.outputs[0],bg.inputs['Color'])]:
    links.new(a,b)
bg.inputs['Strength'].default_value=.77
area('Soft day',(-9,-7,25),(0,1,0),(.84,.935,1),4400,25,18)
area('Sky strip',(-22,-16,8),(-5,0,3),(.28,.73,1),1450,2.3,21)
area('Horizon',(18,12,13),(4,0,2),(1,.61,.35),5500,12,8)
area('Long softbox',(19,-18,9),(0,1,4),(.54,.65,1),1750,18,4)
for level in (0,1):
    for side in (-1,1):
        area('Habitat', (6.85*side,-4,3.28+level*3.84),(6.85*side,-3,1+level*3.84),(1,.48,.17),435,5,2)
        area('Glancing', (12.3*side,0,3.06+level*3.73),(16.5*side,-1,2.6+level*3.9),
             (.09,.64,1) if not level else (.38,.22,1),140,4,1.1)
area('Welcome',(0,-5.3,3.19),(0,-6.4,.2),(1,.72,.45),132,3,1.3)
area('Oculus / ice',(0,0,8.8+lift),(0,0,12),(.18,.67,1),172,1.45,1.45)
for side in (-1,1):
    area('Keel / reflected light',(side*8,-5.9,.64),(side*8,-7,.18),(.065,.59,1),54,8.6,.18)
area('Oculus / violet',(3.8,2.2,12.8),(0,0,12),(.46,.21,1),248,.64,4)

lake=material('Lake | glacial',(.035,.115,.17),.46,.116,**{'Coat Weight':.6})
floor(stage,'Lake',580,580,-.11,.4,lake,0)
nt=lake.node_tree
noise=nt.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=2.8
noise.inputs['Detail'].default_value=3
tc=nt.nodes.new('ShaderNodeTexCoord')
bump=nt.nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value=.175
bump.inputs['Distance'].default_value=.032
for a,b in [(tc.outputs['Object'],noise.inputs[0]),(noise.outputs[0],bump.inputs['Height']),
            (bump.outputs[0],next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED').inputs['Normal'])]:
    nt.links.new(a,b)
for j in range(3):
    mat=material('Haze '+str(j),(.042+.058*j,.083+.096*j,.15+.15*j),0,.89,.39+j*.24)
    rows=[]
    for t in seq(1024):
        height=(.57+.25*cos(6*t+j)+.18*sin(17*t+6*j)+.07*cos(58*t)+.03*sin(121*t)+rng.random()*.032)
        d=120+j*52
        h=(.029+.036*j)*height*d
        rows.append([(sin(t)*d,cos(t)*d,-2),(sin(t)*d*1.045,cos(t)*d*1.045,h)])
    loft(stage,'Ridge '+str(j),rows,mat,wrap=False,smooth=False)

views={
    'terrace':camera('01  Crystal Terrace',(22,-43,12.4),(0,-.3,6.72),41),
    'front':camera('02  Main entrance',(0,-48,6.35),(0,0,6.56),41),
    'crown':camera('03  Filigree star',(6.4,-11.3,16.6),(0,0,11.34),34),
    'above':camera('04  Oculus',(20,-30,32),(0,0,5.25),35),
    'petal':camera('05  Screen detail',(19.5,-17.7,4.15),(10.65,-4.7,3.96),48),
}
scene.camera=views['terrace']
scene.render.engine='CYCLES'
scene.render.image_settings.file_format='PNG'
scene.render.resolution_x=1920 if final else 960
scene.render.resolution_y=1080 if final else 540
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.cycles.samples=28 if final else 5
scene.cycles.max_bounces=8
scene.cycles.transmission_bounces=6
scene.cycles.use_denoising=True
scene.cycles.sample_clamp_indirect=7
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.055
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='CUDA'
prefs.refresh_devices()
if any(d.type=='CUDA' for d in prefs.devices):
    for d in prefs.devices: d.use=(d.type=='CUDA')
    scene.cycles.device='GPU'

# Keep a navigable, framed view when the file is opened in desktop Blender.
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            s=a.spaces.active
            s.overlay.show_overlays=False
            s.shading.type='MATERIAL'
            s.region_3d.view_perspective='CAMERA'
            s.region_3d.view_camera_zoom=10
            s.region_3d.view_distance=32
            s.region_3d.view_location=(0,0,4)
            s.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
scene.render.filepath='//crystal-terrace.png'
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for group in export_groups:
    for obj in group.objects: obj.select_set(True)
bpy.context.view_layer.objects.active=anchor
print('FACADE BUILD',len(bpy.context.selected_objects),scene.cycles.device,flush=True)
if final or 'export' in args:
    bpy.context.preferences.filepaths.file_preview_type='NONE'
    bpy.ops.export_scene.gltf(filepath=str(out/'future-courtyard.glb'),export_format='GLB',use_selection=True,
        export_apply=True, export_materials='EXPORT',export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,export_draco_position_quantization=16)
    bpy.ops.object.select_all(action='DESELECT')

    bpy.ops.wm.save_as_mainfile(filepath=str(out/'future-courtyard.blend'),compress=True)
selected=[v for v in views if v in args[1:]]
for label in selected or (list(views) if final or 'review' in args else ['terrace']):
    scene.camera=views[label]
    scene.render.filepath=str(out/(label+'.png'))
    bpy.ops.render.render(write_still=True)
    print('FACADE RENDER',label,round(time.time()-start,1),flush=True)
