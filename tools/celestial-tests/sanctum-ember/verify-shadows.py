"""Measure synthetic blockers in the exact encoded terrain used by WebGL."""
from pathlib import Path
from base64 import b64decode
from io import BytesIO
import numpy as np
from PIL import Image
import re
root=Path(__file__).resolve().parents[3]
s=(root/'src/celestial-observers/sanctum-ember/terrain-map.mjs').read_text()
asset=re.search(r"'data:image/webp;base64,([^']+)'",s)[1]
pix=np.array(Image.open(BytesIO(b64decode(asset))).convert('RGB'),dtype=float)
h=(pix[...,0]*256+pix[...,1])/65535*.04-.025
H,W=h.shape
def model(n):
  x=((np.arctan2(n[...,2],n[...,0])/(2*np.pi)+.5)*W-.5)%W
  y=np.clip((.5-np.arcsin(np.clip(n[...,1],-1,1))/np.pi)*H-.5,0,H-1)
  i=x.astype(int);j=y.astype(int);u=x-i;v=y-j
  return (h[j,i]*(1-u)+h[j,(i+1)%W]*u)*(1-v)+(h[np.minimum(j+1,H-1),i]*(1-u)+h[np.minimum(j+1,H-1),(i+1)%W]*u)*v
lon,lat=np.meshgrid(np.linspace(.56,2.13,118),np.linspace(-.17,.52,76))
n=np.stack([np.cos(lon)*np.cos(lat),np.sin(lat),np.sin(lon)*np.cos(lat)],axis=-1)
p=n*(1+model(n))[...,None]
def ray(direction):
  v=np.array(direction);v/=np.linalg.norm(v)
  hidden=np.zeros(n.shape[:2]);valid=n@v>.015
  for i in range(13):
    q=p+v*.0031*1.31**i; d=np.linalg.norm(q,axis=-1)
    hidden=np.maximum(hidden,1+model(q/d[...,None])-d)
  return valid,hidden>.00088
yaw=1.28-np.pi/2; pitch=.18; roll=-.19
cx,sx=np.cos(pitch),np.sin(pitch);cy,sy=np.cos(yaw),np.sin(yaw);cz,sz=np.cos(roll),np.sin(roll)
mx=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
my=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
mz=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
inverse=(mz@mx@my).T
a,la=ray(inverse@[-.987,.067,.151]);b,rb=ray(inverse@[.978,.117,.163])
common=a&b
assert common.any()
left=common&la;right=common&rb;swap=common&(la!=rb)
print(f'Encoded model canyon: {common.sum()} jointly lit samples, {left.sum()} left-occluded, {right.sum()} right-occluded, {swap.sum()} change.')
assert left.sum()>18 and right.sum()>18 and swap.sum()>45
