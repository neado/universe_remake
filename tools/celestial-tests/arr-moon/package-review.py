"""Run from the replay workspace, with game/, final/, new-art/, old-art/, clip/, and bench-{old,new}/."""
from pathlib import Path
import hashlib,json,shutil,sys,subprocess
from PIL import Image,ImageDraw,ImageFont
import numpy as np
run=Path(sys.argv[1]).resolve(); src=sys.argv[2]; game=run/'game'; dest=game/'docs/celestial/arr-moon/evidence/terraces-r2';dest.mkdir(parents=True,exist_ok=True)
raw=run/'final/arr-moon'; route='deep-approach:arr-moon'; SHA=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def read(f):return json.loads(f.read_text())
def save(f,v):f.parent.mkdir(parents=True,exist_ok=True);f.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def cp(a,b):b.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(a,b);return b
def ref(p):return {'file':p.relative_to(dest).as_posix(),'sha256':SHA(p)}
def sheet(p,rows,title,subtitle):
    w,h=1280,395; im=Image.new('RGB',(w,81+h*len(rows)),(22,21,23));d=ImageDraw.Draw(im);font=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
    d.text((18,12),title,font=font(26),fill='#e5d3bb');d.text((18,50),subtitle,font=font(15),fill='#d5c6b8')
    for i,row in enumerate(rows):
        for j,(f,caption) in enumerate(row):
            with Image.open(f) as fr:tile=fr.convert('RGB').resize((614,345),Image.Resampling.LANCZOS)
            x,y=18+633*j,85+h*i;im.paste(tile,(x,y));d.text((x,y+352),caption,font=font(16),fill='#eee2ce')
    im.save(p,quality=92,optimize=True)
prod={}
for key in ('atlas-drift.html','explore/atlas-explore.html'):prod[key]=ref(cp(run/'freeze/dist'/key,dest/'products'/key))
build=hashlib.sha256(''.join(f'{k} {v["sha256"]}\n' for k,v in prod.items()).encode()).hexdigest();frames=[]
def add(f,name,caption):
    out=cp(f,dest/name)
    with Image.open(out) as im: assert im.size==(1600,900)
    frames.append(dict(**ref(out),caption=caption,route=route,build=build,origin='game-capture',captureScope='viewport',viewport=[1600,900]));return out
trial=read(raw/'trial.json');assert trial['productSHA']==prod['explore/atlas-explore.html']['sha256']; pairs=[];stats={}
entry=add(raw/'default-arrival.png','00-default-arrival.png','默认进入：G 对照还没打开，主坑地形及新鲜射纹已挂载。')
rois=read(run/'measurement-boxes.json')
for i,k in enumerate([5,13,22,30,66]):
    box=rois[str(k)];r=[]
    for j,v in enumerate(['a','b']):
        f=add(raw/f'{k}-{v}.png',f'{k:02}-'+('fresh' if not j else 'weathered')+'.png',f'巡飞 {k}%：'+('新鲜纹跨越坡面' if not j else '风化后碎屑反照降低，坑形保留'))
        r.append((f,f'{k}%  /  '+('Fresh ejecta' if not j else 'Weathered end member')))
    pairs.append(r)
    def px(k0):return np.array(Image.open(raw/f'{k}-{k0}.png').convert('RGB').crop(tuple(box)),dtype=np.int16)
    a,b,c=[px(v) for v in ('a','b','restored')];d=np.abs(a-b).max(2);restore=np.abs(a-c).max(2);y=lambda m:float((m@np.array([.2126,.7152,.0722])).mean())
    stats[k]=dict(roi=box,pixels=int(d.size),maxChannelAbove10=int((d>10).sum()),beforeMeanY=round(y(a),4),afterMeanY=round(y(b),4),restorationMaxError=int(restore.max()),restorationAbove10=int((restore>10).sum()))
    assert stats[k]['maxChannelAbove10']>70 and stats[k]['restorationAbove10']==0,stats[k]
for f in trial['frames']:
    for k in ('pathA','pathB','control'):f[k]=Path(f[k]).name
trial.update(roiStats=stats,sourceCommit=src,build=build)
save(dest/'native-trial.json',trial)
sheet(dest/'contact-sheet.jpg',pairs,'ARRAKIS / A sparse crater basin and its ejecta rays','10 matched native views.  Eleventh original is the uncued default arrival.  All 1600 x 900; left fresh / right weathered.')
matched=[];mates={}
for version in ('old','new'):
    folder=run/('old-art' if version=='old' else 'final-matched')/'arr-moon'; states=read(folder/'matched-old.json');mates[version]={s['phase']:s for s in states};assert len(states)==4
    for k in (5,13,22,30):cp(folder/f'old-{k}.png',dest/'matching'/f'{version}-{k}.png')
for k in (5,13,22,30):
    old,new=[mates[v][k] for v in ('old','new')]; assert old['camera']==new['camera'] and old['quality']==new['quality'] and old['timeScale']==new['timeScale']==0,(k,old,new)
    matched.append([(dest/'matching'/f'old-{k}.png',f'{k}%   /   First candidate in development'),(dest/'matching'/f'new-{k}.png',f'{k}%   /   Terraced basin candidate')])
assert all(s['productSHA']==prod['explore/atlas-explore.html']['sha256'] for s in mates['new'].values())
sheet(dest/'old-new.jpg',matched,'Same flight, before and after / Arrakis rock moon','Exact camera xyz, quaternion, FOV, 1600 x 900, native options and paused orbit epoch. Both sides show fresh ejecta.')
save(dest/'matching/poses.json',mates)
for v in ('old','new'):
    for folder,leaf,dst in [(run/('bench-old' if v=='old' else 'bench-final'),'timings.json','frame-times'),(run/('gl-'+v),'gl.json','first-draw')]:
        cp(folder/leaf,dest/'performance'/f'{dst}-{v}.json')
    cp(run/('cpu-'+v+'.json'),dest/'performance'/f'cpu-{v}.json')
for leaf in ['approach.webm','continuous.json']:cp(run/'clip/arr-moon'/leaf,dest/leaf)
data=stats[13]
rec=dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-moon',sourceCommit=src,build=build,products=prod,routes={route:dict(kind='flight-scene',entry='阿拉基斯星系目录点赤岩陨坑卫星，默认主景立即挂载；G 开对照。',exit='Esc 停止巡飞并手动 W 移动。',reset='风化模式按 G 关闭即恢复新鲜模式而保留地形，G 再开和离开后重入均回默认。',neighbor='相邻 arr-desert 玩家入口没有本目标渲染和面板。',focus='观测起始焦点 compare；Esc 返回 explore-canvas。',report=ref(dest/'native-trial.json'),change=dict(action='13% 固定 HUD 外框按对照键：平均 8 位加权亮度码值。',channel='main-renderer',before=data['beforeMeanY'],after=data['afterMeanY']))},frames=frames,sheet=ref(dest/'contact-sheet.jpg'))
save(dest/'native-proof.json',rec);print(json.dumps(stats,indent=2))
