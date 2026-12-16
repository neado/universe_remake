from base64 import b64decode
from io import BytesIO
from pathlib import Path
import numpy as np,re
from PIL import Image
root=Path(__file__).resolve().parents[3]
s=(root/'src/celestial-observers/car-desert-far/maps.mjs').read_text()
a=np.array(Image.open(BytesIO(b64decode(re.search(r'data:image/webp;base64,([^\x27]+)',s)[1]))),dtype=float)
h=(a[:,:,0]*256+a[:,:,1])/65535*.061-.039
foot=a[:,:,2]/255.
lo=h-.015*foot; hi=h+.019*foot
inside=foot>.50; outside=foot==0
print("Core and exterior counts:",inside.sum(),outside.sum())
assert inside.sum()>600 and outside.sum()>300000
assert np.array_equal(lo[outside],hi[outside])
assert np.all(lo[inside]<h[inside]) and np.all(hi[inside]>h[inside])
print('Synthetic signed-relief samples:',inside.sum(),'mask cores reverse sign;',outside.sum(),'non-branch pixels unchanged.')
