"""Review the long-axis direction from exact encoded ridge height, not colors."""
from io import BytesIO
from pathlib import Path
from base64 import b64decode
import re,numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[3]
a=Path(root,'src/celestial-observers/imp-desert/maps.mjs').read_text()
vectors=[]
for source in re.findall(r"data:image/webp;base64,([^']+)'",a):
 im=np.asarray(Image.open(BytesIO(b64decode(source))),dtype=np.float64)
 d=im[...,2]/255*.040
 d=d[300:494,1025:1303]
 dy,dx=np.gradient(d);dy=-dy # northern latitude increases upwards, unlike image rows
 w=(d>.0025)
 z=np.vstack((dx[w],dy[w]))
 _,vectors0=np.linalg.eigh(z@z.T)
 angle=np.arctan2(vectors0[1,0],vectors0[0,0])*180/np.pi
 vectors.append(angle%180)
d=abs(vectors[0]-vectors[1]);d=min(d,180-d)
assert 30<d<65,(vectors,d)
print('Decoded terrain longitudinal directions:',*(round(x,3) for x in vectors),'degrees; rotated',round(d,3),'degrees.')
