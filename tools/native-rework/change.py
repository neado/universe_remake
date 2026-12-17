from PIL import Image, ImageChops, ImageStat
import json, sys
a,b=[Image.open(x).convert('RGB') for x in sys.argv[1:]]
w,h=a.size
box=(w//8,h//5,w*3//4,h*4//5)
diff=ImageChops.difference(a.crop(box),b.crop(box))
r,g,bl=diff.split()
over=ImageChops.lighter(ImageChops.lighter(r,g),bl)
hist=over.histogram()
print(json.dumps({'viewport':[w,h],'region':box,'meanChannelDiff':ImageStat.Stat(diff).mean,
 'pixelsOver16':sum(hist[17:]),'samplePixels':over.width*over.height}))
