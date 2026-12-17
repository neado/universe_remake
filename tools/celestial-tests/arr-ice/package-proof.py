"""Package real replay files (never creates stand-in game frames).
Usage: python package-proof.py build-root replay-result metrics.json sourceSha evidence-dir
"""
import hashlib,json,shutil,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import zipfile, io
root,capture,metrics,sha,out=Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]),sys.argv[4],Path(sys.argv[5])
out.mkdir(parents=True,exist_ok=True)
def dump(name,obj): (out/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def h(name): return hashlib.sha256((out/name).read_bytes()).hexdigest()
def ent(file):return dict(file=file,sha256=h(file))
trial=json.loads((capture/'trial.json').read_text()); ms=json.loads(metrics.read_text())
assert trial['id']=='arr-ice' and trial['sys']=='arrakis-dune' and not trial['errors']
products={}
for name in ['atlas-drift.html','explore/atlas-explore.html']:
    rel='frozen/'+name;(out/rel).parent.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(root/'dist'/name,out/rel);products[name]=ent(rel)
build=hashlib.sha256(''.join(name+' '+rec['sha256']+'\n' for name,rec in products.items()).encode()).hexdigest()
route='deep-approach:arr-ice'
base=dict(origin='game-capture',captureScope='viewport',viewport=[1280,800],route=route,build=build)
frames=[]
# Auxiliary A-after-B crop controls are not evidence frames; keep them so another
# party can check the restore measurement without recapturing the game.
controlZip=zipfile.ZipFile(out/'restore-controls.zip','w',compression=zipfile.ZIP_DEFLATED)
names={8:'进近起段',32:'巡飞前段',59:'巡飞中段',86:'巡飞后段'}
sheet=Image.new('RGB',(960,4*338+56),'#101a23');draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',17,index=2)
draw.text((18,13),'远轨冰原结晶星 · 原生 Explore 飞行截图 | 双脊裸露 ↔ 霜填低谷',font=font,fill='white')
for i,pair in enumerate(trial['frames']):
    ph=pair['phase']; mm=ms[str(ph)]; assert pair['before']['camera']==pair['after']['camera']==pair['restore']['camera']
    for key in ['pathA','pathB','control']: pair.pop(key,None)
    for label,mode in [('before',0),('after',1),('restore',0)]:
        read=pair[label]['measured'];assert read['draws']>0 and read['drawnMode']==read['mode']==mode and read['frostUniform']==mode,(ph,label,read)
    original=Image.open(capture/f'{ph}-restored.png').convert('RGB')
    assert original.size==(1280,800)
    buf=io.BytesIO();original.crop(mm['roi']).save(buf,format='PNG')
    controlZip.writestr(f'{ph:02d}-restored-roi.png',buf.getvalue())
    for j,(s,title) in enumerate([('a','裸露双脊'),('b','浅霜填沟')]):
        rec=pair['after' if j else 'before']['measured'];file=f'{ph:02d}-{s}.png'
        shutil.copyfile(capture/f'{ph}-{s}.png',out/file);im=Image.open(out/file)
        assert im.size==(1280,800)
        cap=f'{names[ph]}（{ph}%）· {title}，同区亮度 {mm["coveredY" if j else "exposedY"]:.2f}/255'
        frames.append(dict(**ent(file),caption=cap,**base))
        x=480*j;y=55+338*i
        sheet.paste(im.convert('RGB').resize((480,300),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+7,y+302),cap,font=font,fill='#d6e8f4')
controlZip.close()
sheet.save(out/'contact-sheet.jpg',quality=92)
dump('trial.json',dict(sourceCommit=sha,build=build,products=products,scope='isolated native game with exact registry overlay',trial=trial,measurements=ms,restoreControls=ent('restore-controls.zip')))
p=trial['frames'][0]; m=ms[str(p['phase'])]
routes={route:dict(kind='flight-scene',entry='Explore ?system=arrakis-dune；G 星图选远轨冰原结晶星，再按 G 挂载原生地表。',exit='Esc 离开近轨巡飞；角色仍在同星系，画布重新接收飞行输入。',reset='各次 G 关闭/再开后回到裸露双脊模式 0；见逐组实测。',neighbor='同星系 G 星图选择 '+trial['neighbor']+'，本目标 HUD/route 不再出现。',focus='G 打开后 compare 获焦；Esc 退出后 explore-canvas 获焦。',report=ent('trial.json'),change=dict(channel='main-renderer',action=f'机位 {p["phase"]}% 点击切换实景对照；冻结地表 ROI {m["roi"]} 的平均 Rec.709 编码亮度（0–255）',before=m['exposedY'],after=m['coveredY']))}
dump('native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-ice',sourceCommit=sha,build=build,products=products,routes=routes,frames=frames,sheet=ent('contact-sheet.jpg')))
