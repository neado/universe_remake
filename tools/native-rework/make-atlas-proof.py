import hashlib, json, pathlib, shutil, sys
from PIL import Image, ImageDraw, ImageFont
if len(sys.argv)!=6:
    raise SystemExit('Usage: make-atlas-proof.py DIST SOURCE-COMMIT DEVELOPMENT-BASE TRIAL EVIDENCE')
dist,source,base,trial,dest=sys.argv[1:]
dist,trial,dest=map(lambda x:pathlib.Path(x).resolve(),[dist,trial,dest])
dest.mkdir(parents=True,exist_ok=True)
r=json.loads((trial/'trial.json').read_text())
id=r['id'];route='atlas-orbit:'+id
assert r['route']==route and r['kind']=='native-instrument'
assert len(r['frames'])==4 and not r['errors'] and r['initial']==r['reset'] and r['focus']==id and r['neighbor']!=id
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def ref(path):return dict(file=path.relative_to(dest).as_posix(),sha256=sha(path))
products={}
for k in ('atlas-drift.html','explore/atlas-explore.html'):
    f=dest/'products'/k;f.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(dist/k,f);products[k]=ref(f)
build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in products.items()).encode()).hexdigest()
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',18)
s=Image.new('RGB',(1300,1550),'#071427');d=ImageDraw.Draw(s)
d.text((20,16),id+' · Atlas 原生观测仪 · '+build[:12],font=font,fill='#fff')
frames=[]
for i,pair in enumerate(r['frames']):
    assert pair['before']!=pair['after'] and pair['diff']['pixelsOver16']>250
    if 'pose' in pair['before']: assert pair['before']['pose']==pair['after']['pose']
    if 'longitude' in pair['before']: assert pair['before']['longitude']==pair['after']['longitude']
    for j,suffix in enumerate(('reference','comparison')):
        name=f'{i+1}-{suffix}.png';p=dest/name
        shutil.copyfile(trial/name,p)
        im=Image.open(p).convert('RGB');assert im.size==(1600,900)
        caption=pair['description']+(' · 操作前' if j==0 else ' · 操作后')
        frames.append(dict(**ref(p),caption=caption,route=route,channel='instrument-renderer',
            build=build,origin='game-capture',captureScope='viewport',viewport=list(im.size)))
        x=20+640*j;y=55+370*i
        s.paste(im.resize((620,349),Image.Resampling.LANCZOS),(x,y))
        d.rectangle((x,y+316,x+620,y+349),fill='#10223d')
        d.text((x+9,y+320),caption,font=font,fill='#fff')
sheet=dest/'contact-sheet.jpg';s.save(sheet,quality=92,subsampling=0)
r['reviewedAgainstDevelopment']=base
report=dest/'trial.json';report.write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
f=max(r['frames'],key=lambda x:x['diff']['pixelsOver16'])
value=lambda x:json.dumps(f[x],ensure_ascii=False,sort_keys=True,separators=(',',':'))
rec=dict(schema='ATLAS-NATIVE-PROOF v1',id=id,sourceCommit=source,reviewedAgainstDevelopment=base,
 build=build,products=products,frames=frames,sheet=ref(sheet),routes={route:dict(
 kind='native-instrument',entry=r['entry'],exit='Escape 与观测窗口「返回近轨」按钮均返回原来的轨道正文',
 reset='退出后焦点回正式按钮，用 G 重开恢复原观测模式',
 neighbor='另入同系统 '+r['neighbor']+' 的实际轨道，目标按钮不存在',
 focus='Escape 后 DOM 焦点实为该目标原生发射按钮',report=ref(report),change=dict(
 action=f['description']+'；玩家使用实际按钮或滑杆，同机位像素差和原图见报告',
 channel='instrument-renderer',before=value('before'),after=value('after')) )})
out=dest/'native-proof.json';out.write_text(json.dumps(rec,ensure_ascii=False,indent=2)+'\n')
print(out)
