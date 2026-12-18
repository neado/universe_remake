"""Project identical 3D eye points using the actual recorded model/view quaternion
and camera position. Sample the original held native viewport (never generated pixels).
"""
import numpy as np,json,math,sys
from PIL import Image
from pathlib import Path
p=Path(sys.argv[1]);t=json.loads((p/'trial.json').read_text());rows=[]
axis=np.array([.64,.195,.743]);axis/=np.linalg.norm(axis);east=np.cross(axis,[0,1,0]);east/=np.linalg.norm(east);north=np.cross(east,axis)
for row in t['pairs']:
 A=row['A'];g=A['geometry'];c=np.array(g['localCameraInRadii']);q=np.array(g['renderQuaternion']);s=q[:3];w=q[3];W,H=t['environment']['viewport'].values()
 def proj(u):
  v=1.024*u-c; x,y,z=v+2*w*np.cross(s,v)+2*np.cross(s,np.cross(s,v));k=.5*H/math.tan(math.radians(A['pose'][7]/2));return [W/2-k*x/z,H/2+k*y/z]
 def point(r,a):
  x=r*np.cos(a)/1.02;y=r*np.sin(a)/1.54;return axis*np.sqrt(1-x*x-y*y)+east*x+north*y
 line={'phase':row['phase'],'eyePixelXY':proj(axis),'frames':[]}
 for fname in row['frames']:
  im=np.asarray(Image.open(p/fname).convert('RGB'))@np.array([.2126,.7152,.0722])
  def val(r):
   z=[]
   for i in range(36):
    v=point(r,2*np.pi*i/36);x,y=map(round,proj(v))
    if v@(c-1.024*v)>0 and 6<x<W-7 and 6<y<H-15 and not(x>805 and y<265):z.append(np.median(im[y-2:y+3,x-2:x+3]))
   return float(np.median(z)),len(z)
  eye,ne=val(.025);wall,nw=val(.23);assert ne>25 and nw>25 and eye<wall
  line['frames'].append({'file':fname,'eyeMedianY':eye,'comparisonWallMedianY':wall,'eyeSamples':ne,'comparisonWallSamples':nw})
 rows.append(line)
print(json.dumps({'method':'Recorded local camera and model-view rotation, actual FOV, actual full viewport; project same physical points on 1.024R sphere into both actual band captures. On two local elliptical rings (.025 and .23) take 36 projected 5x5 pixel medians, then median across angles; mask invisible and HUD. Not atmospheric measurements.','rows':rows},indent=2))
