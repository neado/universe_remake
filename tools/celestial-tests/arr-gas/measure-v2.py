"""Read original PNGs; report all RGB changes in fixed main-renderer sample boxes."""
from pathlib import Path
from PIL import Image
import numpy as np, hashlib,sys,json
BOX={12:(600,320,782,450),35:(590,315,841,475),62:(570,310,850,473),85:(553,320,817,487)}
def measure(path,restore=False):
    path=Path(path); result={}
    for t,coords in BOX.items():
        def raster(s):
            p=path/(str(t)+'-'+s+'.png')
            with Image.open(p) as img:
                assert img.format=='PNG' and img.size==(1320,820)
                return np.array(img.convert('RGB').crop(coords))
        a=raster('a'); b=raster('b')
        def calc(x,y):
            d=np.abs(x.astype('int16')-y.astype('int16'))
            return {'meanYA':round(float(np.mean(x@[.2126,.7152,.0722])),5),'meanYB':round(float(np.mean(y@[.2126,.7152,.0722])),5),'MAE':round(float(d.mean()),5),'pixelsMaxDeltaAtLeast8':int((d.max(axis=2)>=8).sum()),'pixels':x.shape[0]*x.shape[1],'roiA':hashlib.sha256(x.tobytes()).hexdigest(),'roiB':hashlib.sha256(y.tobytes()).hexdigest()}
        result[t]={'roiXYXY':coords,**calc(a,b)}
        if restore:result[t]['restore']=calc(a,raster('restored'))
    return result
if __name__=='__main__':print(json.dumps(measure(sys.argv[1],len(sys.argv)>2),indent=2))
