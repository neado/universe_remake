"""Recompute held-camera comet ROIs from unaltered native viewport frames. Needs Pillow."""
import argparse, json
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

# Manually chosen on the shell/space, not in the planet, ship, or controls.
# Origin is the top-left pixel. Identical region for A, B and optional restored A.
REGIONS={26:(445,242,102,99),39:(175,228,170,96),52:(115,155,105,120),65:(115,155,105,120),78:(76,136,101,95)}

def measure(root, controls=None):
    out=[]
    for phase,(x,y,w,h) in REGIONS.items():
        def roi(path):
            with Image.open(path) as im:
                assert im.size==(1200,760)
                return im.convert('RGB').crop((x,y,x+w,y+h))
        def mean(im):
            return sum(ImageStat.Stat(im).mean)/3
        a,b=(roi(root/f'{phase}-{suffix}.png') for suffix in ('a','b'))
        diff=ImageChops.difference(a,b)
        r,g,bl=diff.split()
        peak=ImageChops.lighter(ImageChops.lighter(r,g),bl)
        d={'phasePercent':phase,'roiXYWH':[x,y,w,h],'rgbMeanA':round(mean(a),6),'rgbMeanB':round(mean(b),6),
           'signedBMinusA':round(mean(b)-mean(a),6),'rgbMAE':round(mean(diff),6),
           'pixelsWithMaxChannelDeltaAtLeast8':sum(peak.histogram()[8:]),'pixelCount':w*h}
        if controls:
            d['restoredMAE']=round(mean(ImageChops.difference(a,roi(controls/f'{phase}-restored.png'))),6)
        out.append(d)
    return out

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('frames',type=Path);p.add_argument('--controls',type=Path)
    args=p.parse_args();print(json.dumps(measure(args.frames,args.controls),indent=2))
