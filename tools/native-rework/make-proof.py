import hashlib, json, pathlib, shutil, sys
from PIL import Image, ImageDraw, ImageFont

def sha(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''): h.update(chunk)
    return h.hexdigest()

def diff(a,b):
    return sum((x-y)**2 for x,y in zip(a,b))**.5

def ref(d,p):
    return dict(file=p.relative_to(d).as_posix(),sha256=sha(p))

if len(sys.argv)!=5:
    raise SystemExit('Usage: make-proof.py DIST SOURCE-COMMIT TRIAL-DIR EVIDENCE-DIR')
dist=pathlib.Path(sys.argv[1]).resolve()
commit=sys.argv[2]
trial=pathlib.Path(sys.argv[3]).resolve()
dest=pathlib.Path(sys.argv[4]).resolve()
dest.mkdir(parents=True,exist_ok=True)
report=json.loads((trial/'trial.json').read_text())
id=report['id']
route='deep-approach:'+id
assert len(report['frames'])==4 and not report['errors']
assert report['entry']['route']==route and report['entry']['active']=='compare' and report['exit']['active']=='explore-canvas'
assert report['reset']['mode']=='0' and report['nonTarget']['status']=='hidden' and not report['nonTarget']['route']
assert diff(report['manual0']['flight']['position'],report['manual1']['flight']['position'])>.03
products={}
for key in ('atlas-drift.html','explore/atlas-explore.html'):
    file=dest/'products'/key
    file.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(dist/key,file)
    products[key]=ref(dest,file)
material=''.join(k+' '+v['sha256']+'\n' for k,v in products.items())
build=hashlib.sha256(material.encode()).hexdigest()
frames=[]
sheet=Image.new('RGB',(1300,1540),'#091426')
draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',20)
large=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',24)
draw.text((24,13),id+' · Explore 原生飞行主景 · '+build[:12],font=large,fill='#e3f1ff')
for i,pair in enumerate(report['frames']):
    assert pair['before']['phase']==pair['after']['phase']
    assert len(pair['before']['camera'])==8 and pair['before']['camera']==pair['after']['camera']
    assert pair['before']['measured'] != pair['after']['measured'] and pair['before']['mode'] != pair['after']['mode']
    assert pair['diff']['pixelsOver16']>250, f'insufficient visual difference, {id} phase {pair["phase"]}'
    for j,key in enumerate(('before','after')):
        original=trial/f'{pair["phase"]}-{"a" if j==0 else "b"}.png'
        name=f'{i+1:02d}-{"reference" if j==0 else "comparison"}.png'
        copied=dest/name
        shutil.copyfile(original,copied)
        im=Image.open(copied).convert('RGB')
        assert im.size==(1600,900)
        read=pair[key]['measured']
        caption=f'机位 {pair["phase"]}% · {read.get("label",key)} · 模式 {pair[key]["mode"]}'
        frames.append({**ref(dest,copied),'caption':caption,'route':route,'build':build,'origin':'game-capture',
                       'captureScope':'viewport','viewport':list(im.size)})
        x=20+640*j; y=54+367*i
        sheet.paste(im.resize((620,349),Image.Resampling.LANCZOS),(x,y))
        draw.rectangle((x,y+316,x+620,y+349),fill='#0a192b')
        draw.text((x+8,y+321),caption,font=font,fill='#edf8ff')
for p in report['frames']:
    for k in ('pathA','pathB'):
        p[k]=pathlib.Path(p[k]).name
report_path=dest/'trial.json'
report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
s=dest/'contact-sheet.jpg';sheet.save(s,quality=94,subsampling=0)
pair=max(report['frames'],key=lambda x:x['diff']['pixelsOver16'])
prima=lambda x:hashlib.sha256(json.dumps(pair[x]['measured'],sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
record=dict(schema='ATLAS-NATIVE-PROOF v1',id=id,sourceCommit=commit,build=build,products=products,
 routes={route:dict(kind='flight-scene',entry='Explore 主画面按 G，目录天体，近轨中按 G 开原生主景操作',
 exit='按 Esc 退出巡飞回到飞船；W 接管，见 trial 的位置差',reset='G 关闭再按 G，默认模式 0',
 neighbor='同系统实际点击 '+report['neighbor']+'，没有目标主景控制或残留路线',
 focus='打开时焦点为切换实景对照，退出回到 Explore 全视口画布',
 report=ref(dest,report_path),change=dict(action='在同一停住的巡飞机位按「切换实景对照」；trial 有实际渲染状态与中心区域差值',
 channel='main-renderer',before=prima('before'),after=prima('after')))},frames=frames,sheet=ref(dest,s))
result=dest/'native-proof.json';result.write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
print(result)
