"""Package finished native captures. Args: NEW_STAGE NEW_RUN CONTROL_STAGE CONTROL_RUN SOURCE NEW_DEST
Runs from the candidate checkout. Raw frame bytes are copied, never composited or synthesized.
"""
from pathlib import Path
import json,shutil,hashlib,sys,subprocess as sp
import numpy as np
from PIL import Image,ImageDraw,ImageFont
stage,run,ctrlstage,control=map(Path,sys.argv[1:5]);source=sys.argv[5];dest=Path(sys.argv[6]);dest.mkdir(parents=True,exist_ok=False)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def rec(n):return dict(file=n,sha256=sha(dest/n))
def copy(p,n):
    d=dest/n;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);return rec(n)
def dump(n,x):(dest/n).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n');return rec(n)
products={p:copy(stage/'dist'/p,'frozen/'+p) for p in ['atlas-drift.html','explore/atlas-explore.html']};build=hashlib.sha256(''.join(p+' '+v['sha256']+'\n' for p,v in products.items()).encode()).hexdigest()
trial=json.loads((run/'trial.json').read_text());old=json.loads((control/'control-trial.json').read_text());assert not trial['errors'] and not old['errors'];route='deep-approach:arr-belt'
def img(n):return Image.open(dest/n).convert('RGB')
def raw(q):return np.array(q,dtype=np.int16)
def L(r):return round(float((r@np.array([.2126,.7152,.0722])).mean()),3)
F=ImageFont.truetype('DejaVuSans.ttf',15);H=ImageFont.truetype('DejaVuSans-Bold.ttf',19)
sheet=Image.new('RGB',(1280,4*245+120),'#11171e');d=ImageDraw.Draw(sheet);d.text((12,6),'OCHRE QUARRY / one fixed sample, four distances',font=H,fill='white')
d.text((12,38),'OLD section (matched camera)',font=F,fill='#ffc88f');d.text((432,38),'NEW default weathered rind',font=F,fill='#ffc88f');d.text((854,38),'NEW chipped cut and dark matrix',font=F,fill='#ffc88f')
frames=[];metrics=[];ctl=[];controlMeta=[];roi=(610,366,674,430)
def frame(r,caption):return dict(**r,caption=caption,origin='game-capture',captureScope='viewport',route=route,build=build,viewport=[1280,800])
entry=copy(run/'default-entry.png','frames/default-entry.png');frames.append(frame(entry,'Default approach before G: sample in the undisturbed native flight'))
for i,(row,other) in enumerate(zip(trial['frames'],old['frames'],strict=True)):
    n=row['phase'];assert n==other['phase'];cam=row['before']['camera']
    for f in [row['after'],row['restore'],other['before'],other['after'],other['restore']]:assert np.allclose(cam,f['camera'],atol=1e-5,rtol=0),(cam,f['camera'])
    assert [row[x]['measured']['exposedFaces'] for x in ['before','after','restore']]==[0,10,0]
    p=copy(run/row['fileA'],f'frames/{n:02}-rind.png');q=copy(run/row['fileB'],f'frames/{n:02}-section.png');r=copy(run/row['controlFile'],f'controls/{n:02}-restored.png');ctl.append(r)
    o=copy(control/other['fileB'],f'matched-old/{n:02}-section.png');oo=copy(control/other['fileA'],f'matched-old/{n:02}-rind.png');controlMeta.append(dict(phase=n,camera=cam,old_rind=oo,old_section=o))
    frames += [frame(p,f'{n}%: native default rind, same tracked site 17'),frame(q,f'{n}%: cap withdrawn, raised clasts in exposed matrix')]
    imgs=[img(x['file']) for x in [o,p,q,r,oo]];assert all(x.size==(1280,800) for x in imgs)
    a,b,c=[raw(im.crop(roi)) for im in imgs[1:4]];assert abs(a-b).mean()>7 and abs(a-c).mean()<2
    metrics.append(dict(phase=n,roi_xyxy=roi,cam=cam,rind_Y=L(a),section_Y=L(b),MAE=round(float(abs(a-b).mean()),4),changed_ge8=int((abs(a-b).max(axis=2)>=8).sum()),restore_MAE=round(float(abs(a-c).mean()),4),old_new_section_MAE=round(float(abs(raw(imgs[0].crop(roi))-b).mean()),4),old_new_rind_MAE=round(float(abs(raw(imgs[4].crop(roi))-a).mean()),4)))
    for j,im in enumerate(imgs[:3]):
        sheet.paste(im.resize((400,210),Image.Resampling.LANCZOS),(j*425+12,64+i*245))
    d.text((16,276+i*245),f'{n:02}%  /  ROI 64 x 64     rind -> section RGB MAE {metrics[-1]["MAE"]:.2f} / 255',font=F,fill='#f2dcc5')
sheet.save(dest/'contact-sheet.jpg',quality=94)
def perf(t):
    dt=[s['dt'] for s in t['sweep'] if s['dt']>0];valid=[s['site'] for s in t['sweep'] if s['site']]
    return dict(samples=len(dt),first_phase=t['sweep'][0]['u'],last_phase=t['sweep'][-1]['u'],median_raf_ms=round(float(np.median(dt)),2),p95_raf_ms=round(float(np.percentile(dt,95)),2),range_xy_NDC=[[min(v[i] for v in valid),max(v[i] for v in valid)] for i in [0,1]],camera_travel=t['railDelta'])
def clip():
    fs=sorted((run/'continuous').glob('*.jpg'));ts=trial['stamps'];assert len(fs)==len(ts) and len(ts)>4
    l=[];pp=run/'continuous'/'times.ffconcat'
    for i,f in enumerate(fs):l+=["file '"+str(f.resolve())+"'","duration %.6f"%max(.01,(ts[i+1]-ts[i]) if i+1<len(ts) else .15)]
    l+=["file '"+str(fs[-1].resolve())+"'"];pp.write_text('\n'.join(l)+'\n')
    sp.run(['ffmpeg','-nostdin','-v','error','-f','concat','-safe','0','-i',str(pp),'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-fps_mode','vfr','-movflags','+faststart',str(dest/'native-flight.mp4')],check=True)
clip()
dump('trial.json',trial);dump('matched-old-trial.json',old)
oldProducts={p:sha(ctrlstage/'dist'/p) for p in products}
m=dump('measurements.json',dict(pairs=metrics,restored=ctl,matched_old=controlMeta,matched_old_products=oldProducts,perf=dict(reworked=perf(trial),old=perf(old)),video=rec('native-flight.mp4')))
index=f'''# 赭石采矿带：原生飞行主景，#57 返工候选

[旧/新同机位板](contact-sheet.jpg) · [连续飞行 MP4](native-flight.mp4) · [逐图构建、尺寸和哈希](native-proof.json) · [ROI、控制图、帧耗时原数](measurements.json) · [运行日志](trial.json)

开发基线 `f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47`；本候选生产源码 `{source}`；冻结构建 `{build}`。唯一登记路线 `{route}`，非观测仪或组件。尚未正式接线、合入或由协调员签收。

远处盯住 17 号赭色岩样，不再跟着视角扫过亮星；中近距离观察损伤壳面、暗基质、明显大小不一的嵌块及少数浅亮夹杂。新剖面不是在旧整面网纹上换颜色：共享截断边界仍在，盖/剖面可逆替换，角砾具有顶面、断边、侧壁和深度遮挡。飞船沿原碎岩航线运动，460 个原生碎岩实例保留。

### 三段同机位对照和 8 位屏幕读数
新图与旧材质控制均为相同基线、同一真实轨道、1280×800、同预设和曝光、同一只读相机取样。为了避免把两种不同构图的图称为同机位，比较控制仅将 6a83c57f 的旧岩体实现装入新相机与相同宿主；不是把截图加工成旧版。旧候选原始进场/旧轨迹见[存档](../native-v1/README.md)，不计入本版原图。新图的 A/B/回切位置、姿态和 FOV 一致，测同一区域 [610,366]–[674,430]。亮度是屏幕编码值，不代表真实岩石的反射率或矿物测量。

| 巡飞 | 旧剖面 | 新壳面 | 新剖面 | A→B Y′ | RGB MAE | 变化≥8/4096 | 回切 MAE |
|--|--|--|--|--|--|--|--|
'''
for r in metrics:
 n=r['phase'];index+=f"| {n}% | [旧岩样](matched-old/{n:02}-section.png) | [新壳](frames/{n:02}-rind.png) | [新剖面](frames/{n:02}-section.png) | {r['rind_Y']}→{r['section_Y']} | {r['MAE']} | {r['changed_ge8']} | {r['restore_MAE']} |\n"
for key,t in [('旧材质控制',old),('新材质',trial)]:
 pp=perf(t);index+=f"\n{key}：SwiftShader、1280×800、未调整原版画质预设；相同原生自由巡飞片段的真实 RAF 间隔（含同样 CDP 录屏），{pp['samples']} 帧，中位 {pp['median_raf_ms']} ms，P95 {pp['p95_raf_ms']} ms。不外推手机真机/GPU 性能。\n"
index+=f"""
玩家 G 进天体目录 → 点击精确岩带 → 默认表壳已显示 → G 展开实景控制 → 真实滑块固定机位 → 点击对照换真实网格 → G 关闭恢复/重开 → Esc 还焦点到画布，实按 {trial['manualKey'].upper()} 接管位移 {np.linalg.norm(np.array(trial['manual1']['flight']['position'])-np.array(trial['manual0']['flight']['position'])):.3f}。邻居 arr-desert 原生画面无本目标 HUD，再经天体导览回本带，默认模式和焦点恢复；按钮退出也还焦点至画布。录像记录连续多帧未拖动进度条的实际巡飞，不冒充 GPU 真机或协调员验收。

"""
for p,v in products.items():index+=f"- [{p}]({v['file']}) SHA-256 `{v['sha256']}`\n"
index+='\n[默认进入原图](frames/default-entry.png) · [重建与实测方法](../../REWORK.md)\n'
(dest/'README.md').write_text(index)
routeInfo=dict(kind='flight-scene',entry='Native Explore menu → exact Arrakis belt item → default rocks → G to compare',exit='Escape and native exit button each ended dive and returned canvas focus',reset='G closed and reopened in mode zero, surface lids restored',neighbor='Dedicated guide navigated to arr-desert with empty route, then back to arr-belt',focus='compare on activation, explore-canvas after exit',report=rec('README.md'),change=dict(channel='main-renderer',action='Swap physical rind and section with non-coplanar fragment meshes at the same camera',before=0,after=10,unit='visible cap objects across modeled transect'))
dump('native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-belt',sourceCommit=source,build=build,products=products,frames=frames,sheet=rec('contact-sheet.jpg'),routes={route:routeInfo},metrics=m,video=rec('native-flight.mp4')))
