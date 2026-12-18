"""Usage: python3 package-v3.py RUN_ROOT SOURCE_SHA NEW_EVIDENCE_DIR. Images are always raw viewport files."""
from pathlib import Path
import hashlib,json,shutil,sys,subprocess
import numpy as np
from PIL import Image,ImageDraw,ImageFont
root,src,out=Path(sys.argv[1]),sys.argv[2],Path(sys.argv[3]);out.mkdir(exist_ok=False,parents=True)
route='deep-approach:arr-belt';keys=['atlas-drift.html','explore/atlas-explore.html']
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def entry(file):return {'file':file,'sha256':sha(out/file)}
def cp(p,f):
 q=out/f;q.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(p,q);return entry(f)
def read(p):return json.loads(p.read_text())
def write(f,v):(out/f).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n');return entry(f)
prods={k:cp(root/'new/dist'/k,'frozen/'+k) for k in keys}
def bh(p):return hashlib.sha256(''.join(k+' '+p[k]['sha256']+'\n' for k in keys).encode()).hexdigest()
build=bh(prods)
oldprods={k:{'sha256':sha(root/'control/dist'/k)} for k in keys};oldbuild=bh(oldprods)
def run(k):return root/k/'arr-belt'
t=read(run('pairs-new')/'trial.json');o=read(run('pairs-old')/'pairs.json');assert not t['errors'] and not o['errors'];assert t['manualKey']=='w'
assert o['inspection']['exposure']==t['inspection']['exposure']==1
spinDelta=abs(t['inspection']['rotationY']-o['inspection']['rotationY']);assert spinDelta<.004,spinDelta
def image(file):return Image.open(out/file).convert('RGB')
def ar(file,box):return np.array(image(file).crop(box),dtype=np.int16)
def cool(a):return (a[:,:,2]-a[:,:,0]>=6)&(a[:,:,1]-a[:,:,0]>=2)&(a.max(axis=2)<104)
def measured(a,b):return round(float(abs(a-b).mean()),4)
hero=(610,366,674,430);shadow=(505,313,756,477)
font=ImageFont.truetype('DejaVuSans.ttf',17);bold=ImageFont.truetype('DejaVuSans-Bold.ttf',22)
sheet=Image.new('RGB',(1350,1580),'#11161b');d=ImageDraw.Draw(sheet)
d.text((14,8),'OCHRE QUARRY  /  same natural survey camera, exposure 1.0',font=bold,fill='white')
for j,label in enumerate(['v2  |  old foreground rock','v3  |  weathered rind','v3  |  same sample, opened face']):d.text((12+j*450,44),label,font=font,fill='#f1c79a')
frames=[];pairs=[]
for i,(rn,ro) in enumerate(zip(t['frames'],o['frames'],strict=True)):
 n=rn['phase'];assert n==ro['phase'];cam=rn['before']['camera']
 assert all(cam==row[x]['camera'] for row in [rn,ro] for x in ['before','after','restore'])
 assert [rn[x]['measured']['exposedFaces'] for x in ['before','after','restore']]==[0,10,0]
 refs={};
 for prefix,rr,dd in [('new',rn,'pairs-new'),('v2',ro,'pairs-old')]:
  for key,suf in [('fileA','rind'),('fileB','cut')]+([('controlFile','restore')] if prefix=='new' else []):
   dest=('frames' if prefix=='new' and suf!='restore' else 'restored' if suf=='restore' else 'v2-controls')+f'/{n:02}-{suf}.png'
   refs[prefix+'-'+suf]=cp(run(dd)/rr[key],dest)
   assert image(dest).size==(1280,800)
   if prefix=='new' and suf!='restore':
    frames.append(dict(**entry(dest),caption=f'{n}% native survey: '+('weathered exterior of fixed sample 17' if suf=='rind' else 'same camera, real shell lifted and breccia exposed'),origin='game-capture',captureScope='viewport',route=route,build=build,viewport=[1280,800]))
 def patch(key,box):return ar(refs[key]['file'],box)
 a,b,r=[patch('new-'+k,hero) for k in ['rind','cut','restore']]
 u,v=patch('v2-rind',shadow),patch('new-rind',shadow)
 m=dict(phase=n,camera=cam,exposure=1,capCount=[0,10,0],hero_xyxy=hero,hero_AB_MAE=measured(a,b),hero_AB_ge8=int((abs(a-b).max(axis=2)>=8).sum()),hero_restore_MAE=measured(a,r),debris_xyxy=shadow,foreground_pixels_v2=int(cool(u).sum()),foreground_pixels_v3=int(cool(v).sum()),v2_v3_RGB_MAE=measured(u,v),refs=refs)
 assert m['hero_AB_MAE']>5 and m['hero_restore_MAE']<3
 pairs.append(m)
 for j,key in enumerate(['v2-rind','new-rind','new-cut']):
  im=image(refs[key]['file']);sheet.paste(im.resize((433,270),Image.Resampling.LANCZOS),(j*450+9,72+i*297))
 d.text((15,343+i*297),f"{n:02}%  /  blue-shadow pixels {m['foreground_pixels_v2']} -> {m['foreground_pixels_v3']}    |   shell / section RGB MAE {m['hero_AB_MAE']}",font=font,fill='#dfc6a9')
sheet.save(out/'comparison.jpg',quality=94)
assert max(m['foreground_pixels_v2']-m['foreground_pixels_v3'] for m in pairs if 30<m['phase']<40)>4000
def clip(runname,filename):
 dd=run(runname);p=read(dd/'default-route.json');assert p['trace']['naturallyExited'] and not p['errors']
 fs=sorted((dd/'continuous').glob('*.jpg'));ts=p['stamps'];assert len(ts)==len(fs)>15;ls=[]
 for i,f in enumerate(fs):ls.extend(["file '"+str(f.resolve())+"'","duration %.6f"%max(.01,ts[i+1]-ts[i] if i+1<len(ts) else .05)])
 ls.append("file '"+str(fs[-1].resolve())+"'");li=dd/'native-frames.ffconcat';li.write_text('\n'.join(ls)+'\n')
 subprocess.run(['ffmpeg','-nostdin','-v','error','-f','concat','-safe','0','-i',str(li),'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-fps_mode','vfr','-movflags','+faststart',str(out/filename)],check=True)
 records=p['trace']['rec'];site=[e['site'] for e in records if e['site']];dt=[e['dt'] for e in records[1:] if e['dt']>0];assert len(site)>20
 # Relative cool-shadow screen coverage in a central sub-area, directly from raw screencast frames, not the video codec.
 per=[]
 for j,f in enumerate(fs):
  im=Image.open(f).convert('RGB');w,h=im.size;roi=tuple(int(q*fct) for q,fct in zip(shadow,(w/1280,h/800,w/1280,h/800)))
  ar_=np.array(im.crop(roi),dtype=np.int16);per.append([round(ts[j]-ts[0],3),round(float(cool(ar_).mean()),5)])
 return dict(clip=entry(filename),default_trace=cp(dd/'default-route.json',runname+'.json'),seconds=round(records[-1]['t']/1000,2),samples=len(records),video_frames=len(fs),interval_median_p95_ms=[round(float(np.percentile(dt,v)),2) for v in [50,95]],projected_range=[[min(s[i] for s in site),max(s[i] for s in site)]for i in [0,1]],shadow_fraction_time=per)
geometry=json.loads(subprocess.check_output(['node','tools/celestial-tests/arr-belt/mesh-coverage.mjs',str(run('pairs-new')/'pairs.json'),str(run('pairs-old')/'pairs.json')],text=True));write('ray-coverage.json',geometry)
default={k:clip('default-'+z,'continuous-'+k+'.mp4') for k,z in [('v2','old'),('v3','new')]}
movement=float(np.linalg.norm(np.array(t['manual1']['flight']['position'])-np.array(t['manual0']['flight']['position'])))
drive=read(run('drive')/'takeover.json');assert drive['keyDelta']>drive['zeroDelta']+.1;cp(run('drive')/'takeover.json','W-takeover.json')
metrics=write('measurements.json',dict(oldBuild=oldbuild,oldProducts=oldprods,spinNew=t['inspection']['rotationY'],spinOld=o['inspection']['rotationY'],spinMismatchRad=spinDelta,pairs=pairs,default=default,exit_to_manual_displacement=movement,W_strict_idle=drive['zeroDelta'],W_strict_held=drive['keyDelta']))
cp(run('pairs-new')/'trial.json','player-trial.json');cp(run('pairs-old')/'pairs.json','old-pairs.json')
doc=f'''# 赭石采矿带 · 第 12 号近掠碎岩修订（待协调员复验）
[三列原图对照板](comparison.jpg) · [v3 不按 G 的完整默认巡飞](continuous-v3.mp4) · [v2 同基准连续对照](continuous-v2.mp4) · [逐图清单](native-proof.json) · [实测数据](measurements.json) · [按键与焦点记录](player-trial.json)

**交付范围：原生 Explore 飞行主景，不是仪器、组件或正式发布。** 开发基线 `89036fcbe1287395f5b59ea7dabc79109275122c960807d393eb37254de6c379`；源码 `{src}`；冻结构建 `{build}`。进阿拉基斯 → 玩家 G 打开星体目录，点赭石采矿带即进入默认巡飞。两段连续录像入场后均无 G、无定格、无跳转，至游戏自然退出。完整录像含远端至近端再拉开的运动，不按视频的同一秒数假定两次运行的机位一致。

**实际修了什么。** 原带第 12 号碎岩（局部坐标约 1636.58, 26.84, 440.28）在近掠时从相机与 17 号样岩之间穿过。保留其原先公转半径、经度和尺寸量级，局部高度降低 46 个游戏单位、调整朝向，从原单色尖折面改为带风化缺口的立体岩面。它仍随原带一起运动，不跟随相机、不会在截面开关时消失。13 颗就在样岩周边的小碎屑同用这套材质与主样同向的光，位置不动。其余 459 块原带碎岩、112 颗其他小碎屑、10 个样岩截面、船和镜头轨迹未改。原始实例矩阵在退出时逐字节复原。几何和颜色均为虚构美术模型，不是实测地质。

**固定区域怎么量。** 新旧使用同开发宿主、相同设置、同一相机八元组（位置、四元数、FOV）及曝光 1。先通过玩家原生定格按钮停在同一小段自然公转，再用原生滑块取样，未写入相机或时钟。两次岩带自转角残差 {spinDelta:.7f} rad，故不把整幅像素差归因于美术。冷色遮挡代理取固定画面 [505,313)→[756,477)，条件 B−R≥6、G−R≥2、RGB 最大值<104；不是所有矿物或遮挡的分割。壳/截面对照另取 [610,366)→[674,430)，排除控件；看同一块岩样而非换目标。亮度、MAE 都是 8 位截图值，不是物理量。

| 原生机位 | v2 壳面 | v3 壳面 | v3 切面 | 冷暗像素 v2→v3 / 41164 | 新版壳/切 MAE /255 | 回切残差 |
|---|---|---|---|---:|---:|---:|
'''
for m in pairs:
 n=m['phase'];doc+=f"| {n}% | [旧](v2-controls/{n:02}-rind.png) | [新](frames/{n:02}-rind.png) | [新](frames/{n:02}-cut.png) | {m['foreground_pixels_v2']}→{m['foreground_pixels_v3']} | {m['hero_AB_MAE']} | {m['hero_restore_MAE']} |\n"
doc+='\n**独立几何核对（非截图生成）。** [固定区域像素中心稀疏射线结果](ray-coverage.json)使用实测相机/公转角、原版第 12 号几何和同一个 17 号封闭外壳，按深度判断遮挡。与上表真实 framebuffer 分开记录；另在 v3 精确公转角反算旧岩体，排除两次定格取样的微小角差。\n'
for g in geometry['rows']:
 if g['phase'] in (35,37):doc+=f"\n{g['phase']}% 机位：穿过主样的采样射线 {g['old']['raysOnHero']} 条，第 12 号碎岩在主样前的命中从 {g['old']['blockedByFragment12']} 降至 {g['new']['blockedByFragment12']}；将旧岩体放在 v3 精确公转角复算，仍命中 {g['old_at_v3_rotation']['blockedByFragment12']} 条。"
g8=next(x for x in geometry['rows'] if x['phase']==8);assert g8['new']['centreWithinViewport'];x8,y8=g8['new']['fragmentCentrePx'];doc+=f"\n[8% 原图](frames/08-rind.png)底边偏右仍看得到修过的碎岩，投影中心约 ({x8:.0f}, {y8:.0f}) 像素。它改变了近掠方位和轮廓，不是把原碎岩场关闭。\n"
for k,y in default.items():
 dt=y['interval_median_p95_ms'];peak=max(y['shadow_fraction_time'],key=lambda row:row[1]);doc+=f"\n{k} 不干预：自然段 {y['seconds']} 秒，实际观测 {y['samples']} 帧，录像 {y['video_frames']} 帧；录屏负载下 RAF 中位/P95 {dt[0]}/{dt[1]} ms。录像中央固定区域冷暗像素占比峰值 {100*peak[1]:.2f}%（此机器录像 {peak[0]:.2f}s）。"
doc+=f"""

开 G 后按钮取得焦点，五组玩家机位均实测开面 0→10→0；关闭/重开 G 复位。Esc 退出还焦点至飞行画布，[等帧 W 接管复测](W-takeover.json)：12 个原生帧不按键位移 {drive['zeroDelta']:.3f}、另 12 帧按住 W 位移 {drive['keyDelta']:.3f} 游戏单位；进邻星 arr-desert 无本目标路线，Esc 退出邻星，经目录回到本带仍是默认外壳，按钮退出也还焦点至画布。中文和路由见实际全视口原图。机型是共享 Linux 软件 WebGL；不据此推断真实 GPU/手机端性能。尚缺协调员使用同一冻结构建的独立复跑、画质签收及正式接线；保留原认领。
"""
for k,p in prods.items():doc+=f"\n- [{k}]({p['file']}) SHA-256 `{p['sha256']}`"
doc+='\n\n[复建与复跑步骤](../../CLOSEPASS.md) · [上一版及协调接线](../native-v2/README.md)\n';(out/'README.md').write_text(doc)
rr=dict(kind='flight-scene',entry='Explore → Arrakis → G catalog → arr-belt → G for comparison',exit='Esc and return-button restore flight/canvas',reset='G close/reopen restores 0 displayed cut faces',neighbor='arr-desert suppresses target HUD, physical return restores arr-belt',focus='compare on panel reopen and canvas on exit',change=dict(channel='main-renderer',action='player switches physical rind and exposed section geometry',before=0,after=10,unit='exposed caps'),report=entry('README.md'))
write('native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-belt',sourceCommit=src,build=build,products=prods,frames=frames,sheet=entry('comparison.jpg'),metrics=metrics,routes={route:rr}))
