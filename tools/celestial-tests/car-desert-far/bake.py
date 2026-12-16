"""Bake original game terrain, not NASA imagery or a reconstruction of Mars."""
from base64 import b64encode
from pathlib import Path
from io import BytesIO
import hashlib,numpy as np
from PIL import Image
W,H=1792,896
u,v=np.meshgrid((np.arange(W)+.5)/W,(np.arange(H)+.5)/H)
lon=u*2*np.pi-np.pi;lat=(.5-v)*np.pi
X=np.cos(lon)*np.cos(lat);Y=np.sin(lat);Z=np.sin(lon)*np.cos(lat)
U=(lon-np.pi/2+np.pi)%(2*np.pi)-np.pi
RNG=np.random.default_rng(75309)
def S(a,b,x):
 p=np.clip((x-a)/(b-a),0,1);return p*p*(3-2*p)
def N(freq):
 a=[X*freq+14.3,Y*freq-8.6,Z*freq+37.1]
 i=[np.floor(t).astype(np.int32) for t in a]
 r=[S(0,1,t-n) for t,n in zip(a,i)]
 out=np.zeros((H,W))
 with np.errstate(over='ignore'):
  for x in (0,1):
   for y in (0,1):
    for z in (0,1):
     k=((i[0]+x)*92837111+(i[1]+y)*689287499+(i[2]+z)*283923481).astype(np.uint32)
     k=(k^(k>>13))*np.uint32(1274126177);k=(k^(k>>16))&65535
     out+=k/65535*(r[0] if x else 1-r[0])*(r[1] if y else 1-r[1])*(r[2] if z else 1-r[2])
 return out
a,b,c,d,e,g=map(N,[2.45,5.6,13.5,29.4,69.,167.])
x=U+.024*(b-.5)+.026*(c-.5)
y=lat+.035*(b-.5)+.018*(d-.5)
tw=1-S(-.11,.12,-Z)
# Long basin not simply a round uniformly stroked impact decal.
rx=(x+.10+.11*np.sin(y*6.7))/(.73+.06*np.cos(8*y))
ry=(y+.062-.12*x-.07*np.cos(x*3.6))/(.52+.06*np.sin(4*x))
bowlR=np.sqrt(rx*rx+ry*ry)
mask=S(-.08,.38,Z)
floor=(1-S(.47,1.04,bowlR))*mask
# Broken curved bench, a broader exterior rim and asymmetric tilted floor.
shelf=(.0072*np.exp(-((bowlR-.83)/.080)**2)+.0092*np.exp(-((bowlR-1.065)/.109)**2))*mask
shelf*=.31+.69*S(.20,.65,.67*c+.33*d)
h=(a-.5)*.0049+(b-.5)*.0039+(c-.5)*.0021+(d-.5)*.0018+(e-.5)*.00086+(g-.5)*.00073
h+=floor*(-.028+.010*x+.006*y)+shelf
# One branching feature: pale fan bank on a coal-toned basin floor.
t=(x+.52)/1.05
tc=np.clip(t,0,1)
center=.243-.49*tc+.052*np.sin(2*tc*np.pi+.29)+.017*np.sin(7.0*tc*np.pi+.10)
rel=(y-center)/(.061+.33*tc)
fan=(1-S(.47,1.12,abs(rel)))*S(-.045,.12,t)*(1-S(.77,.989,t))*mask
fan*=.7+.3*S(.23,.65,.6*c+.4*e)
h+=fan*(.0051-.0023*tc)
# Shared registered branch footprint. Abandonments/pinches make no repeated contour lines.
def stream(offset,t0,t1,w,phase):
 p0=np.maximum(0,tc-t0)
 s=center+p0**1.08*offset+.029*np.sin((1.6+phase)*np.pi*p0+.25)*(1-np.exp(-p0*13))
 s+=.010*nclip*(1+phase*.15)
 width=w*(.86+.18*np.sin(5*tc+phase))*(1-.48*tc)
 active=S(t0-.024,t0+.101,t)*(1-S(t1-.15,t1,t))*mask
 return (1-S(.13,1.06,abs((y-s)/(width+1e-6))))*active
nclip=(d-.5)+.31*(e-.5)
parts=[stream(0,-.022,.77,.030,0),stream(.333,.30,.605,.025,.9),
       stream(-.382,.30,.935,.027,1.44),stream(.490,.469,.936,.022,2.27),
       stream(.154,.464,1.02,.023,1.24),stream(-.761,.465,.75,.015,1.6),
       stream(-.104,.674,1.025,.017,1.89),stream(.654,.641,.976,.020,1.96),
       stream(-.544,.629,.842,.013,1.8)]
groove=np.maximum.reduce(parts)
# A uniform crater field would turn it into another moon. Scars are subdued beyond the rim.
for i in range(26):
 l=RNG.uniform(-np.pi,np.pi);k=RNG.uniform(-1.15,1.15)
 r=RNG.uniform(.022,.126 if i>6 else .19)
 z=np.sqrt(np.maximum(0,2.-2*(np.cos(l)*np.cos(k)*X+np.sin(k)*Y+np.sin(l)*np.cos(k)*Z)))/r
 h+=(-(.0054)*np.maximum(0,1-z*z)+.0018*np.exp(-(z-.99)**2/.037))*(1-.91*floor)
# Copper charcoal lowlands and sand-toned rock vary independently of the channel relief switch.
gran=.48*a+.29*b+.13*c+.10*d
dry=S(.25,.72,gran)
rgb=np.array([87.,60.,58.])+dry[...,None]*np.array([88.,60.,44.])
t0=(.20+.38*S(.27,.65,.56*c+.44*d))*floor
rgb=rgb*(1-t0[...,None])+np.array([87.,74.,74.])*t0[...,None]
t1=fan*.60
rgb=rgb*(1-t1[...,None])+np.array([174.,132.,99.])*t1[...,None]
t2=np.clip((shelf/.011)*.54,0,.54)
rgb=rgb*(1-t2[...,None])+np.array([186.,143.,117.])*t2[...,None]
rgb+=groove[...,None]*np.array([14.,12.,9.])
rgb+=((.12*(c-.5)+.22*(d-.5)+.33*(e-.5)+.33*(g-.5))*55)[...,None]*np.array([1.,.85,.74])
def data(im,f,**kw):
 out=BytesIO(); im.save(out,format=f,**kw); buf=out.getvalue()
 print(f,len(buf),hashlib.sha256(buf).hexdigest(),flush=True)
 return b64encode(buf).decode()
q=np.uint16(np.clip((h+.039)/.061,0,1)*65535+.5)
hm=np.zeros((H,W,3),dtype=np.uint8);hm[:,:,0]=(q>>8)&255;hm[:,:,1]=q&255;hm[:,:,2]=np.uint8(np.clip(groove,0,1)*255+.5)
color=data(Image.fromarray(np.uint8(np.clip(rgb,0,255))),'JPEG',quality=91,subsampling=0,optimize=True)
height=data(Image.fromarray(hm),'WEBP',lossless=True,method=5)
dst=Path(__file__).resolve().parents[3]/'src/celestial-observers/car-desert-far/maps.mjs'
dst.write_text("// Deterministic original game terrain; not a space-probe raster.\n"
               f"export const IRON_TONE='data:image/jpeg;base64,{color}';\n"
               f"export const IRON_RELIEF='data:image/webp;base64,{height}';\n")
