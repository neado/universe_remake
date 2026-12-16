"""Independent numerical ray/height-field probe of the actual built-in globe image."""
from pathlib import Path
from hashlib import sha256
import base64, io, re
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[3]
p=root/'src/celestial-observers/proxima-b-i/terrain-map.mjs'
raw=base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)',p.read_text()).group(1))
image=np.asarray(Image.open(io.BytesIO(raw)).convert('RGB'),dtype=np.float64)
h,w,_=image.shape
assert (w,h)==(1536,768)
terrain=(image[...,0]*256+image[...,1])/65535*.142-.083
assert float(terrain.min())<-.043 and float(terrain.max())>.017

def height(unit):
    x=(.5+np.arctan2(unit[...,0],unit[...,2])/(2*np.pi))*w-.5
    y=np.clip((.5-np.arcsin(np.clip(unit[...,1],-1,1))/np.pi)*h-.5,0,h-1)
    u=np.floor(x).astype(int);v=np.floor(y).astype(int);a=x-u;b=y-v
    u1=(u+1)%w;u=u%w;v1=np.minimum(v+1,h-1)
    return (1-b)*(terrain[v,u]*(1-a)+terrain[v,u1]*a)+b*(terrain[v1,u]*(1-a)+terrain[v1,u1]*a)

def world(lon,lat):
    lon,lat=np.deg2rad([lon,lat])
    return np.stack((np.sin(lon)*np.cos(lat),np.sin(lat),np.cos(lon)*np.cos(lat)),axis=-1)

lon,lat=np.meshgrid(np.linspace(-11,7,73),np.linspace(1,19,73))
pts=world(lon,lat);start=pts*(1+height(pts))[...,None]
east=np.stack((pts[...,2],np.zeros_like(pts[...,0]),-pts[...,0]),axis=-1)
east=east/np.linalg.norm(east,axis=-1)[...,None]
def visibility(elev):
    rad=np.deg2rad(elev)
    source=np.sin(rad)*pts-np.cos(rad)*east
    bounds=np.full(pts.shape[:2],-.18)
    t=.0021
    for _ in range(17):
        ray=start+source*t
        rr=np.linalg.norm(ray,axis=-1)
        blocker=(1+height(ray/rr[...,None])-rr-.00064)/t
        bounds=np.maximum(bounds,blocker)
        t*=1.373
    u=np.clip((bounds+.013)/(.057+.013),0,1)
    return 1-u*u*(3-2*u)
grazing,high=visibility(4),visibility(42)
was_shadow=(grazing<.20)&(high>.80)
assert int(was_shadow.sum())>=120
assert float(grazing.mean())<float(high.mean())-.15
print('PASS',sha256(raw).hexdigest(),f'{int(was_shadow.sum())}/{lon.size} same crater samples strongly shadowed in grazing but not high light')
