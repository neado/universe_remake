"""Pack unmodified full Explore frames and a same-camera change measurement."""
import hashlib,json,sys,shutil,struct
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
src,trial,raw,video,out=map(Path,sys.argv[1:6]);commit=sys.argv[6];roi=list(map(int,sys.argv[7:11]));out=out.resolve();raw,trial,video=raw.resolve(),trial.resolve(),video.resolve()
def read(p):return json.loads(p.read_text())
def save(p,v):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def evidence(p):return {'file':p.relative_to(out).as_posix(),'sha256':sha(p)}
def cp(path,name):
 d=out/name;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(path,d);return evidence(d)
repo='https://github.com/neado/universe_remake'
ps={k:cp(trial/'dist'/k,'build/'+k) for k in ['atlas-drift.html','explore/atlas-explore.html']}
build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in ps.items()).encode()).hexdigest();r=read(raw/'replay.json');assert r['productSha']==ps['explore/atlas-explore.html']['sha256']
route='deep-approach:bet-belt';mov=float(np.linalg.norm(np.array(r['moved']['flight']['position'])-r['exit']['flight']['position']))
assert mov>.01 and r['neighbor']['route']!=route and r['entry']['reading']['mode']==0 and not r['entry']['comparisonOpen']
before=next(f for f in r['frames'] if f['file'].startswith('03-'));after=next(f for f in r['frames'] if f['file'].startswith('04-'));assert before['camera']==after['camera']==r['matched']['restored']['camera']
def im(file):return np.asarray(Image.open(raw/file).convert('RGB').crop(roi),dtype=np.int16)
a=im(before['file']);b=im(after['file']);c=im('control-restored.png');delta=lambda x:{'averageRGB':round(float(x.mean()),6),'changedOver8':int((x.max(axis=2)>8).sum()),'totalPixels':x.shape[0]*x.shape[1],'maxChannel':int(x.max())}
ab=delta(np.abs(a-b));aa=delta(np.abs(a-c));assert ab['changedOver8']>=100 and aa['averageRGB']<ab['averageRGB']*.1,(ab,aa)
frames=[];font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',19);board=Image.new('RGB',(1120,72+len(r['frames'][::2])*425),'#101922');draw=ImageDraw.Draw(board);draw.text((14,13),'参宿四 · 红巨星抛射尘岩带　|　原生飞行全视口　|　相机盘旋经过同一族碎岩',font=font,fill='white')
for i,f in enumerate(r['frames']):
 rec=cp(raw/f['file'],'frames/'+f['file']);pic=Image.open(raw/f['file']);rec.update(origin='game-capture',captureScope='viewport',route=route,build=build,viewport=list(pic.size),caption=f['caption']);frames.append(rec)
 pic.thumbnail((540,355));x=12+560*(i%2);y=65+425*(i//2);board.paste(pic,(x,y));caption=str(i+1)+'. '+f['caption'];lines=['']
 for char in caption:
  if draw.textlength(lines[-1]+char,font=font)>535:lines.append('')
  lines[-1]+=char
 draw.multiline_text((x,y+356),'\n'.join(lines),fill='#d2dbe2',font=font,spacing=0)
board.save(out/'contact-sheet.jpg',quality=92);re=cp(raw/'replay.json','report/replay.json');restored=cp(raw/'control-restored.png','control/restored.png');vc=read(video/'capture.json');vid=cp(video/'flythrough.mp4','cold-flythrough.mp4');assert vc['productSha']==ps['explore/atlas-explore.html']['sha256'] and vid['sha256']==vc['videoSha'];vr=cp(video/'capture.json','report/continuous.json')
assert vc['frameCount']>=25 and vc['travelUnits']>3 and all(not x['open'] for x in vc['telemetry'])
# Control on the stationary rock face; same exposure and camera as the dust ROI.
face=[354,329,504,407]
fac=lambda name:np.asarray(Image.open(raw/name).convert('RGB').crop(face),dtype=np.int16)
control=delta(np.abs(fac(before['file'])-fac(after['file'])));assert control['averageRGB']<ab['averageRGB']*.1
rep={'unaffectedRockFace':{'xyxy':face,**control},'route':route,'source':commit,'build':build,'displayUnitsNotPhysical':True,'regionXYXY':roi,'pairedCamera':before['camera'],'phase':before['phase'],'baseline':before['reading'],'fine':after['reading'],'restored':r['matched']['restored']['reading'],'A/B':ab,'A/A-restored':aa,'WDisplacement':mov,'replay':re,'restoredControl':restored,'coldVideo':vid,'coldLog':vr,'productionState':'candidate integration only; independent coordinator rerun pending'}
save(out/'report/measurements.json',rep)
record={'kind':'flight-scene','entry':'从参宿四 Explore 按 G 进入普通天体导览，全部 → 红巨星抛射尘岩带；不用再按 G 即挂载 101 个局部岩块和 57 股尘带。','exit':'返回飞行按钮与 Esc 都从实景回到自由飞行；W 位移 %.3f 展示单位。'%mov,'reset':'G 重开时 40 μm；关闭细尘模式恢复默认并保留岩族，重新进入亦复位。','neighbor':'同星系 bet-carbon 进入自己的登记航线，无 bet-belt 粒径读值。','focus':'实景对照打开时焦点在切换按钮；两种离场路径后在游戏画布。','change':{'channel':'main-renderer','action':'保持飞行机位，在 G 对照面板中切换粒径，尘带顶点移动，岩面不换图。','before':before['reading']['fanTipX'],'after':after['reading']['fanTipX']},'report':evidence(out/'report/measurements.json')}
man={'schema':'ATLAS-NATIVE-PROOF v1','id':'bet-belt','sourceCommit':commit,'build':build,'products':ps,'routes':{route:record},'frames':frames,'sheet':evidence(out/'contact-sheet.jpg')};save(out/'native-proof.json',man)
txt='# 红巨星抛射尘岩带：碎岩的剖面与粒径分选\n\n**原生游戏实拍 · Explore 飞行主景 · 候选隔离接线，未计协调员独立复验。** 普通玩家从参宿四导览点选天体，第一次飞近就可见主岩、剥落片和薄尘幕。不需第二次 G。切换改变主渲染器内真实空间顶点，不是读取科学仪器或更换图片。\n\n[全视口汇总图](contact-sheet.jpg) · [连续不按 G 的整段飞行](cold-flythrough.mp4) · [同机位像素和顶点变化](report/measurements.json) · [路线原始键鼠记录](report/replay.json) · [原版核验清单](native-proof.json)\n\n'
txt+=f"同年龄、密度和光压效率模型：40 → 10 → 40 μm，末端漂移 18 → 72 → 18 展示单位；同一尘带网格的末端 x 为 {before['reading']['fanTipX']} → {after['reading']['fanTipX']} → {before['reading']['fanTipX']}。固定 {roi} 区域，A/B 共 {ab['changedOver8']:,}/{ab['totalPixels']:,} 像素变化超过 8，平均 {ab['averageRGB']} /255；A/A 恢复平均 {aa['averageRGB']} /255。原生返回、关闭、重开、焦点、邻体和 W 接管均按键鼠重测；W 位移 {mov:.3f}。连续片段 {vc['frameCount']} 帧，实际采样累计位移 {vc['travelUnits']:.3f}，软件渲染速度不是设备性能测试。\n\n"
txt+=f"守恒对照：不在尘幕上的岩面 {face}，切换前后平均差 {control['averageRGB']} /255。航道内 {before['reading']['refinedStock']} 块原有碎岩沿用原实例位置、旋转和尺度重新着色，其余保留原始远景；离场恢复原表。中文导览和面板在全视口原图中可辨。\n\n"
txt+='\n'.join(f"{n}. [{f['caption']}]({f['file']})" for n,f in enumerate(frames,1))
txt+=f"\n\n## 源和冻结产物\n开发基线 dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0；[候选源码]({repo}/commit/{commit}) 与[目标内接线补丁](../integration.patch)。只注册 deep-approach:bet-belt；没有另一个可验收的 atlas-orbit 或望远镜入口。\\n".replace('\\n','\n')
for k,p in ps.items():txt+=f"- [{k}]({p['file']})：\x60{p['sha256']}\x60\n"
txt+='\n协调员在该候选的独立工作树应用目标目录内的 integration.patch，再用原版 build-html.mjs 与 tools/build-explore.mjs 构建。运行 tools/celestial-tests/bet-belt/native.test.mjs、replay.mjs 和 cold-flight.mjs，最后运行 node tools/celestial-native-proof.mjs docs/celestial/bet-belt/evidence/native-proof.json。未测：生产合线、物理 GPU 帧率、移动真机、全游戏回归。科学模型与虚构边界见[说明](../README.md)。\n'
(out/'README.md').write_text(txt)
print(ab,aa,build)
