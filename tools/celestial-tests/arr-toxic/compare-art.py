"""Compare real game renders from 3 identically parked passes, NOT an image generator."""
import math, json, sys, hashlib, shutil, statistics
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
old, new=map(Path,sys.argv[1:3]); a=json.loads((old/'matched.json').read_text()); b=json.loads((new/'trial.json').read_text());out=new/'old-shader-control';out.mkdir(exist_ok=True)
rows=[]
sheet=Image.new('RGB',(1152,840),(13,19,24)); dr=ImageDraw.Draw(sheet);ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for k,(aa,bb) in enumerate(zip(a['pairs'],b['pairs'])):
 assert aa['phase']==bb['phase']
 # Camera may translate with the moving parent; rotation, FOV, focal distance
 # and body-relative position follow exactly identical mathematical phase in both products.
 qdelta=max(abs(x-y) for x,y in zip(aa['A']['pose'][3:],bb['A']['pose'][3:]))
 assert qdelta<.001,(aa['phase'],qdelta)
 row={'phasePct':aa['phase'],'oldCamera':aa['A']['pose'],'newCamera':bb['A']['pose'],'maxQuaternionAndFovDifference':qdelta}
 for j,(d,p) in enumerate(((old,aa),(new,bb))):
  side=['old','new'][j];l=d/p['frames'][0];u=d/p['frames'][1];v=Image.open(l).convert('RGB');uv=Image.open(u).convert('RGB');r=p['roi'];rect=(r['left'],r['top'],r['left']+r['width'],r['top']+r['height'])
  if j==0:
   for f in [l,u]:shutil.copyfile(f,out/f.name)
  y=np.array(v.crop(rect))@np.array([.2126,.7152,.0722]);z=np.array(uv.crop(rect))@np.array([.2126,.7152,.0722]);corr=float(np.corrcoef(y.flatten(),z.flatten())[0,1])
  row[side]={'visible':l.name,'visibleSha256':sha(l),'absorption':u.name,'absorptionSha256':sha(u),'roi':r,'visibleYrange5_95':list(np.percentile(y,[5,95])),'u365Yrange5_95':list(np.percentile(z,[5,95])),'spatialCorrelationVisibleVs365':corr}
  # Full views downscaled for orientation: source PNG is not cropped.
  for m,pic in enumerate([v,uv]):
   pic.thumbnail((286,238));x=j*576+m*288; sheet.paste(pic,(x,k*280+26));dr.text((x+4,k*280+6),side+' '+['550 nm','365 nm'][m]+' / '+str(aa['phase'])+'%',fill='white',font=ft)
 rows.append(row)
shutil.copyfile(old/'matched.json',out/'matched.json');shutil.copyfile(old/'flight.json',out/'flight.json')
exp={'comparison':'same locked phase, viewport, production camera, default exposure and graphics preset, moving body-relative frame; old control is rebuilt prior shader, not historical freeze','oldSource':'2db28254de4e7532300e5eb2416b36289291858295b2bf67684ed4971d02fb20','oldExploreSha256':sha(old/'products/explore/atlas-explore.html'),'newExploreSha256':sha(new/'products/explore/atlas-explore.html'),'rows':rows,'softwareRendererFrameIntervalsMs':{k:{key:f[key] for key in ('medianMs','p90Ms')} for k,f in [('old',a['flight']),('new',b['flight'])]}}
(new/'art-comparison.json').write_text(json.dumps(exp,ensure_ascii=False,indent=2)+'\n');sheet.save(new/'old-new-sheet.png')
