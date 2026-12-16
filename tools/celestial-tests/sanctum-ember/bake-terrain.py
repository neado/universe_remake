"""Offline original game textures; no observed images or downloaded pixels."""
from pathlib import Path
from base64 import b64encode
from io import BytesIO
import numpy as np
from PIL import Image
import hashlib
W,H=2048,1024
RNG=np.random.default_rng(291815)
xx,yy=np.meshgrid((np.arange(W)+.5)/W,(np.arange(H)+.5)/H)
lon=xx*2*np.pi-np.pi; lat=(.5-yy)*np.pi
px=np.cos(lon)*np.cos(lat); py=np.sin(lat); pz=np.sin(lon)*np.cos(lat)
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
masks={}
def noise(freq):
 p=[px*freq+51.3,py*freq-12.8,pz*freq+6.1]
 f=[np.floor(v).astype('int32') for v in p]; u=[v-i for v,i in zip(p,f)]
 w=[s*s*(3.-2.*s) for s in u]
 result=np.zeros((H,W),np.float64)
 with np.errstate(over='ignore'):
  for x in (0,1):
   for y in (0,1):
    for z in (0,1):
     h=((f[0]+x)*92837111+(f[1]+y)*689287499+(f[2]+z)*283923481).astype('uint32')
     h=(h^(h>>np.uint32(13)))*np.uint32(1274126177)
     h=(h^(h>>np.uint32(16))) & np.uint32(0xffff)
     result+=h/65535. * (w[0] if x else 1-w[0]) * (w[1] if y else 1-w[1]) * (w[2] if z else 1-w[2])
 return result
b,n,c,d,e,g,s=[noise(f) for f in (2.9,6.7,14.8,30.5,68.,153.,334.)]
ang=lambda x: (x+np.pi)%(2*np.pi)-np.pi
x=ang(lon-1.38)+.068*(c-.5)+.04*(d-.5); y=lat+.047*(c-.5)+.059*(n-.5)
# The projected canyons are deliberately noncollinear and terminate beneath separate aprons.
def trough(line,half_width,length,loc=0):
 ratio=abs(y-line)/half_width
 mask=(1-smooth(length*.68,length,abs(x-loc)))*smooth(-.22,.26,pz)
 return ratio,mask
a,m=trough(.18+.085*np.sin(4*x+.5)+.21*x,.16+.037*np.cos(4*x+.3),1.03)
j,k=trough(.18+.37*x+.15*np.sin(3.5*x),.098+.028*np.sin(3*x+1),.59,.27)
u,v=trough(.17-.44*x+.095*np.sin(6*x+1),.067+.016*d,.48,-.34)
p,q=trough(-.088-1.16*x+.13*np.sin(4*x),.064+.015*d,.35,-.25)
cav=lambda f,mask:mask*(1-smooth(.33,1.23,f))
val=np.maximum.reduce([cav(a,m),.82*cav(j,k),.75*cav(u,v),.69*cav(p,q)])
wall=np.maximum.reduce([m*(1-smooth(.07,.27,abs(a-.82))),k*(1-smooth(.09,.29,abs(j-.88))),v*(1-smooth(.16,.39,abs(u-.9))),q*(1-smooth(.16,.38,abs(p-.85)))])
bedding=val+.095*(c-.5)+.052*(d-.5)
terr=(.88*np.exp(-((bedding-.55)/.083)**2)
      +.38*np.exp(-((bedding-.29)/.044)**2)
      +.43*np.exp(-((bedding-.79)/.061)**2))*wall
terr*=smooth(.20,.64,.56*c+.29*d+.15*e)

relief=.0038*(b-.5)+.0028*(n-.5)+.0016*(c-.5)+.0012*(d-.5)+.00049*(e-.5)
relief-=.0204*val; relief+=.00066*terr + wall*.0012*(e-.51)
# Discontinuous dark sand seas, not globally tiled. Modulated regional trains of ridges.
du=ang(lon-1.83); dv=lat+.40
wind=du*.72+dv*.53
cross=dv*.84-du*.41
main=(1-smooth(.32,1.42,((du+.08*np.cos(6*dv)+.18*(c-.5))/.53)**2+((dv-.10*np.sin(5*du)+.11*(d-.5))/.25)**2))
side=(1-smooth(.28,1.25,((du+.39+.06*np.sin(8*dv))/.22)**2+((dv+.17+.07*np.sin(7*du))/.17)**2))
env=np.maximum(main,.69*side)
channels=smooth(.28,.70,.36*c+.30*d+.20*n+.14*e+.115*np.sin(13*cross+4*c))
field=env*(.22+.78*channels)*smooth(.095,.66,env+.26*(c-.5))
rib=wind*163.+5.3*np.sin(10*cross)+3.4*np.sin(5*cross+.4)+2.5*(d-.5)+2.2*(e-.5)
r1=(.5+.5*np.cos(rib))**2.2
r2=(.5+.5*np.cos((wind+.21*cross)*202.+4.9*np.sin(9*cross)+2.1*(e-.5)))**2.65
swap=smooth(.40,.69,.58*c+.42*n+.065*np.sin(5*cross))
ribs=r1*(1-swap)+swap*r2
relief+=field*(ribs-.32)*.00175
# Lesser fields across lee basins retain one cohesive planetary map.
du2=ang(lon+1.85); dv2=lat-.08
farfield=(1-smooth(.55,1.28,(du2/.69)**2+(dv2/.49)**2))*smooth(.28,.52,.7*c+.3*n)
relief+=farfield*.0014*(.5+.5*np.cos(150*(du2*.61-dv2*.53)+3.8*np.sin(11*dv2)))**2
for i in range(60):
 lo=RNG.uniform(-np.pi,np.pi); la=RNG.uniform(-1.05,1.05)
 r=RNG.uniform(.022,.075)
 if i<8:r=RNG.uniform(.105,.22)
 dot=np.cos(lo)*np.cos(la)*px+np.sin(lo)*np.cos(la)*pz+np.sin(la)*py
 r2=(2-2*dot)/(r*r)
 v=np.sqrt(np.maximum(r2,0))
 f=np.clip(1-v*v,0,1); rim=np.exp(-((v-1.02)**2)/.031)
 relief+=(-.0041*f+.00165*rim)*(.58+.42*b)*(1-.8*val)
# Warm highlands with mineral colour variation, cool low-albedo dunes and exposed pale seams.
redstone=np.array([161.,105.,76.]); cream=np.array([209.,169.,117.])
high=smooth(.28,.76,.65*b+.22*n+.13*c)
rgb=redstone+(cream-redstone)*high[...,None]
red=np.array([126,68,56]); rgb=rgb*(1-.44*val[...,None])+red*.44*val[...,None]
rgb+=terr[...,None]*np.array([26.,20.,13.])
rgb+=(.23*(c-.5)+.18*(d-.5)+.28*(e-.5)+.21*(g-.5)+.1*(s-.5))[...,None]*np.array([51.,42.,34.])
dune_color=np.array([82.,79.,77.])+(ribs[...,None]-.45)*np.array([17.,15.,13.])+(g[...,None]-.5)*14
blend=np.clip(field*.99+farfield*.53,0,.96)
rgb=rgb*(1-blend[...,None])+dune_color*blend[...,None]
rgb+=np.array([.8,.59,.48])*(12*(s-.52)+8*(g-.50))[...,None]
def b64(image,fmt,**kwargs):
 out=BytesIO();image.save(out,format=fmt,**kwargs);chunk=out.getvalue()
 print(fmt,len(chunk),hashlib.sha256(chunk).hexdigest())
 return b64encode(chunk).decode()
q=np.uint16((np.clip((relief+.025)/.04,0,1)*65535+.5))
rel=np.zeros((H,W,3),dtype=np.uint8);rel[:,:,0]=(q>>8)&255;rel[:,:,1]=q&255;rel[:,:,2]=.5+255*wall
cl=b64(Image.fromarray(np.uint8(np.clip(rgb,0,255))), 'JPEG', quality=91, subsampling=0, optimize=True)
hl=b64(Image.fromarray(rel), 'WEBP', lossless=True, method=5)
p=Path(__file__).resolve().parents[3]/'src/celestial-observers/sanctum-ember/terrain-map.mjs'
p.write_text("// Original deterministic illustration; regenerate with tools/celestial-tests/sanctum-ember/bake-terrain.py.\n"
             "export const EMBER_COLOR='data:image/jpeg;base64,"+cl+"';\n"
             "export const EMBER_RELIEF='data:image/webp;base64,"+hl+"';\n")
