#!/usr/bin/env python3
"""Bake a fictional seamless spherical terrain; no NASA imagery or lunar coordinates."""
from pathlib import Path
from PIL import Image
import argparse,base64,hashlib,io,math
import numpy as np

W,H=1536,768
rng=np.random.default_rng(68411)
lon=((np.arange(W,dtype=np.float32)+.5)*np.float32(2*np.pi)/W-np.pi)[None,:]
lat=(np.pi/2-(np.arange(H,dtype=np.float32)+.5)*np.pi/H)[:,None]
X=(np.cos(lat)*np.sin(lon)).astype(np.float32)
Y=np.broadcast_to(np.sin(lat),X.shape).copy().astype(np.float32)
Z=(np.cos(lat)*np.cos(lon)).astype(np.float32)
def s(a,b,t):
    f=np.clip((t-a)/(b-a),0,1)
    return f*f*(3-2*f)
def noise(k,seed):
    x,y,z=X*k+seed*.13,Y*k+seed*.24,Z*k+seed*.36
    a,b,c=(np.floor(t).astype(np.int32) for t in (x,y,z))
    u,v,w=(s(0,1,t-base) for t,base in zip((x,y,z),(a,b,c)))
    def h(i,j,k):
        p=(i.astype(np.uint32)*np.uint32(747796405)^j.astype(np.uint32)*np.uint32(2891336453)^k.astype(np.uint32)*np.uint32(1597334677)) ^ np.uint32(seed*1949)
        p=(p^(p>>16))*np.uint32(0x7feb352d)
        return (p^(p>>15)).astype(np.float32)/np.float32(4294967295.)
    a0=h(a,b,c)*(1-u)+h(a+1,b,c)*u
    a1=h(a,b+1,c)*(1-u)+h(a+1,b+1,c)*u
    b0=h(a,b,c+1)*(1-u)+h(a+1,b,c+1)*u
    b1=h(a,b+1,c+1)*(1-u)+h(a+1,b+1,c+1)*u
    return ((a0*(1-v)+a1*v)*(1-w)+(b0*(1-v)+b1*v)*w).astype(np.float32)
print('3D seamless noise',flush=True)
n0,n1,n2,n3,n4,n5=(noise(k,i) for k,i in [(3.7,87),(9.6,31),(24,243),(55,121),(132,24),(305,59)])
upland=s(.19,.79,n0*.48+n1*.36+n2*.16)
height=.018*(n0-.5)+.010*(n1-.5)+.0070*(n2-.5)+.0041*(n3-.5)+.0017*(n4-.5)+.00063*(n5-.5)
albedo=.14+.145*upland+.032*(n2-.5)+.028*(n3-.5)+.023*(n4-.5)+.015*(n5-.5)
def gauss(x,width):return np.exp(-(x/width)**2)
def terrain_crater(latd,lond,deg,depth,fresh,seed,kind='simple'):
    a,b,t=np.deg2rad([latd,lond,deg])
    mult=3.7 if fresh>.4 and deg>6 else 1.48
    if kind=='basin':mult=1.63
    spread=t*mult
    lo=max(0,int(((np.pi/2-a-spread)/np.pi)*H)-1); hi=min(H,int(((np.pi/2-a+spread)/np.pi)*H)+2)
    bound=min(np.pi,spread/max(.105,math.cos(min(np.pi/2,max(abs(a-spread),abs(a+spread))))))
    js=np.flatnonzero(np.abs((lon[0]-b+np.pi)%(2*np.pi)-np.pi)<=bound+.006)
    ib=np.ix_(np.arange(lo,hi),js)
    if hi<=lo or not js.size:return
    xx,yy,zz=X[ib],Y[ib],Z[ib]
    center=xx*math.cos(a)*math.sin(b)+yy*math.sin(a)+zz*math.cos(a)*math.cos(b)
    D=np.arccos(np.clip(center,-1,1))/t
    tangent=xx*math.cos(b)-zz*math.sin(b)
    bitan=-xx*math.sin(a)*math.sin(b)+yy*math.cos(a)-zz*math.sin(a)*math.cos(b)
    phi=np.arctan2(bitan,tangent)
    warp=(.047 if kind!='basin' else .12)*np.sin(3*phi+seed)+.021*np.sin(7*phi-seed*2)+.013*np.sin(13*phi+seed*1.9)
    d=D/(1+warp+(.077 if kind=='basin' else .032)*(n3[ib]-.5))
    # Broad old basin and young complex crater profiles with different age, shape, wall and floor.
    floor=1-s(.38 if kind=='complex' else .19,1.02,d)
    floorW=(.15 if kind=='basin' else .34)
    rim=(gauss(d-1,(.106 if kind=='basin' else .077))*(.54+.37*n3[ib])*(.8+.2*np.sin(5*phi+seed)**2))
    add=-depth*floor + depth*.29*rim
    peak=0
    if kind=='complex':
        arc=s(.16,.71,.57*n2[ib]+.32*n3[ib]+.11*np.sin(3*phi+seed))
        step1=.75+.035*np.sin(2*phi+seed)+.025*np.sin(9*phi)
        step2=.54+.041*np.cos(3*phi-seed)+.020*np.sin(12*phi+seed)
        terrace=gauss(d-step1,.052)*(.23+.72*arc) + .61*gauss(d-step2,.050)*(.24+.76*arc)
        px,py=tangent/t,bitan/t
        peak=(.68*gauss(np.hypot(px+.09,py-.02),.12)+
              .41*gauss(np.hypot(px-.13,py+.09),.10)+
              .31*gauss(np.hypot(px-.045,py-.19),.092))
        add+=depth*(.26*terrace+.64*peak)
    if kind=='basin':
        weather=s(.30,.70,n2[ib])+s(.24,.71,n3[ib])*.68
        add=.71*add + depth*(.14*gauss(d-.69,.075)*weather+.13*gauss(d-.43,.09)*(.65+.3*np.sin(phi*5+seed)))
        # Basin fill drowns older local relief and has irregular darker margins.
        smoothfill=(1-s(.65,.86,d))*(.79+.17*n2[ib])
        albedo[ib]=albedo[ib]*(1-smoothfill)+smoothfill*(.113+.047*n3[ib]+.027*n2[ib])
        height[ib]=height[ib]*(1-.40*smoothfill)
    if kind in ('complex','simple'):
        blankets=s(.77,1.06,d)*(1-s(1.15,1.67,d))
        floorShade=(1-s(.23,.72,d))*depth*.42-(np.asarray(peak,dtype=np.float32)*depth*.32)
        albedo[ib]+=.041*fresh*blankets+.033*fresh*rim-floorShade
        if fresh>.4 and deg>6:
            path=.65*np.sin(8*phi+seed)+.24*np.sin(21*phi+1.6*seed)+.11*np.sin(47*phi-5*d)
            rays=s(.26,.74,path+.40*(n3[ib]-.5))*(.57+.43*n4[ib])*s(.84,1.21,d)*(1-s(1.28,3.65,d))
            broad=.30+.70*s(-.55,.91,np.cos(phi-seed*2))
            albedo[ib]+=.090*fresh*rays*broad
            add+=.0016*rays
    # Secondary craters and boulder-like small facets share the same displacement as main shapes.
    height[ib]+=add*(1-s(mult*.87,mult,D))

print('build basin geography',flush=True)
for x in [(-17,-26,34,.033,0,.6,'basin'),(10,151,31,.022,0,2.1,'basin'),(53,-103,23,.019,0,.4,'basin'),(-48,66,22,.023,0,3.4,'basin')]:
    terrain_crater(*x)
landmarks=[
 (10,-2,15.8,.039,.93,1.11,'complex'),
 (32,-45,12.4,.025,.44,3.9,'complex'),
 (-39,-57,9.2,.019,.48,1.5,'complex'),
 (-26,40,10.8,.024,.49,2.4,'complex'),
 (34,54,8.1,.016,.76,6.1,'complex'),
 (-11,98,13.4,.026,.76,9.8,'complex'),
 (16,134,8.3,.015,.62,5.1,'complex'),
 (-31,156,10.6,.027,.76,4.6,'complex'),
 (42,-163,11.1,.025,.64,3.2,'complex'),
 (-68,-22,7.7,.018,.72,2.1,'complex'),
 (55,5,10.2,.022,.79,6.5,'complex'),
 (72,97,7.7,.018,.44,4.7,'complex'),
 (-14,15,6.3,.015,.59,3.9,'complex'),
 (20,26,4.6,.012,.83,2.3,'simple'),
 (-7,-30,5.2,.012,.83,4.8,'simple'),
 (21,-31,5.4,.014,.71,6.3,'simple'),
 (-47,-111,8.2,.018,.46,3.8,'complex'),
]
for d in landmarks:terrain_crater(*d)

print('superpose impacts and clustered debris',flush=True)
for k in range(2670):
    la,lo=np.rad2deg(np.arcsin(rng.uniform(-1,1))),rng.uniform(-180,180)
    # More craters buried or subdued in the older smooth terrain.
    smoothFloor = (-37 < la < 1 and -52 < lo < -9)
    if smoothFloor and rng.random()>.28:continue
    rg=.42+min(5.8,rng.pareto(2.15)*.82)
    if rg>2.3:
        rg=min(rg,3.0+rng.random()*2.8)
    er=(.00172+.00154*rg)*(rng.uniform(.55,1.32))
    terrain_crater(la,lo,rg,er,rng.uniform(.18,.5),rng.uniform(0,7),'simple')
for direction in (2.40,3.53,.69,4.4,5.86):
    for k in range(12):
        radi=18+k*2.2
        la=10+radi*math.sin(direction)+rng.uniform(-1.4,1.4)
        lo=-2+radi*math.cos(direction)+rng.uniform(-1.2,1.2)
        rg=rng.uniform(.5,1.6)*(1.1-.045*k)
        terrain_crater(la,lo,rg,.0041*rg,rng.uniform(.27,.60),k,'simple')
# Regolith roughness resides in the displacement field, not fake specular dots.
height+=.00072*(n4-.5)+.00048*(n5-.5)
packed=np.rint(np.clip((height+.083)/.142,0,1)*4095).astype(np.uint16)<<4
rgb=np.dstack(((packed>>8).astype(np.uint8),packed.astype(np.uint8),
    np.rint(np.clip((albedo-.065)/.34,0,1)*255).astype(np.uint8)))
buf=io.BytesIO();Image.fromarray(rgb).save(buf,'WEBP',lossless=True,quality=100,method=6)
raw=buf.getvalue();b64=base64.b64encode(raw).decode()
path=Path(__file__).resolve().parents[3]/'src/celestial-observers/proxima-b-i/terrain-map.mjs'
prefix="/* Generated by bake-terrain.py: spherical fictional relief/albedo; no external raster. */\nexport const MAP_WIDTH=1536, MAP_HEIGHT=768;\nexport const TERRAIN_MAP='data:image/webp;base64,"
with path.open('w') as f:
    f.write(prefix+b64+"';\n")
print('Packed lossless WebP',len(raw),'SHA',hashlib.sha256(raw).hexdigest(),'relief extrema',height.min(),height.max(),flush=True)
