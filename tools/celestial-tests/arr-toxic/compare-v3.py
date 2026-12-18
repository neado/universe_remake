"""Compare genuine frozen Explore renders. No frame compositing except labeled index."""
import json,sys,shutil,math,hashlib
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
old,route,new=map(Path,sys.argv[1:4])
def load(d,f):return json.loads((d/f).read_text())
def write(d,f,v):(d/f).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
newtrial=load(new,'trial.json'); olds=[load(x,'matched.json') for x in [old,route]]
out=new/'controls';out.mkdir(exist_ok=True)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
w,h=372,245;sheet=Image.new('RGB',(3*w,4*(h+48)),'#111825');dr=ImageDraw.Draw(sheet)
rows=[]
for i,b in enumerate(newtrial['pairs']):
  ps=[olds[1]['pairs'][i],olds[0]['pairs'][i],b]; ds=[route,old,new];detail={}
  for j,(p,d,kind) in enumerate(zip(ps,ds,['V2 default route','V2 cloud, V3 camera','V3 cloud + route'])):
    assert p['phase']==b['phase']
    f=p['frames'][0]; fp=d/f;im=Image.open(fp).convert('RGB');im.thumbnail((w,h));x=j*w;y=i*(h+48)
    sheet.paste(im,(x,y));dr.text((x+6,y+h+4),kind+' / '+str(p['phase'])+'%',font=font,fill='white')
    geom=p['A']['geometry'];dr.text((x+6,y+h+24),'eye incidence %.2f deg | 550 nm'%geom['eyeIncidenceDeg'],font=font,fill='#c8a875')
    files={};dd=out/('v2-own-route' if j==0 else 'v2-material-v3-route')
    if j<2:
      dd.mkdir(exist_ok=True)
      for f in p['frames']:
        shutil.copyfile(d/f,dd/f);files[f]=sha(dd/f)
    roi=p['roi'];xy=(roi['left'],roi['top'],roi['left']+roi['width'],roi['top']+roi['height'])
    YY=[np.array(Image.open(d/f).convert('RGB').crop(xy))@np.array([.2126,.7152,.0722]) for f in p['frames']]
    detail[kind]={'nativePose':p['A']['pose'],'drawMeasure':geom,'files':files or {f:sha(d/f) for f in p['frames']},'bandLuminanceCorrelation':float(np.corrcoef(YY[0].flatten(),YY[1].flatten())[0,1])}
  matched=ps[1]['A']; A=b['A'];m=matched['geometry'];n=A['geometry']
  dx=max(abs(q-v) for q,v in zip(m['localCameraInRadii'],n['localCameraInRadii']))
  dq=max(abs(q-v) for q,v in zip(m['renderQuaternion'],n['renderQuaternion']))
  df=abs(matched['pose'][7]-A['pose'][7]);assert dx<.0001 and dq<.0001 and df==0,(dx,dq,df)
  assert m['exposure']==n['exposure'] and m['toneMapping']==n['toneMapping'] and m['exposure'] is not None
  aa=np.array(Image.open(old/ps[1]['frames'][0]).convert('RGB').crop(xy)).astype(float);bb=np.array(Image.open(new/b['frames'][0]).convert('RGB').crop(xy)).astype(float)
  rows.append({'phase':b['phase'],'matchedCameraMaxCoordErrorInRadii':dx,'matchedRenderQuaternionMaxError':dq,'matchedFovError':df,'roi':b['roi'],'matchedMaterialChangeRGBmae':np.abs(aa-bb).mean(),'variants':detail})
for d,dd in [(old,out/'v2-material-v3-route'),(route,out/'v2-own-route')]:
 shutil.copyfile(d/'matched.json',dd/'matched.json')
sheet.save(new/'old-new-sheet.jpg',quality=91)
res={'rows':rows,'controls':'V2 = ccb8ed2d cloud/native; two V2 builds use existing V2 path vs V3 path. All on 7d226dbd host. Frame pairs held using real production slider. Same exposure and renderer preset. Per-camera comparison uses body-local draw matrix.','timings':{k:{'medianMs':v['flight']['medianMs'],'p90Ms':v['flight']['p90Ms']} for k,v in zip(['V2 material/V3 route','V2 native','V3 native'],olds+[newtrial])}}
write(new,'art-comparison.json',res)
