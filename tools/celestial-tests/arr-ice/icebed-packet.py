"""Package genuine V5 captures after package-proof.py. All contact sheets are supplemental."""
from pathlib import Path
import sys,json,shutil,hashlib,math
from PIL import Image,ImageDraw,ImageFont
import numpy as np
run,out=map(Path,sys.argv[1:]);old=run/'oldcap/arr-ice';new=run/'finalcap/arr-ice';movie=run/'movie'
read=lambda p:json.loads(p.read_text());write=lambda p,x:p.write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
def ref(p):return dict(file=p.relative_to(out).as_posix(),sha256=hashlib.sha256(p.read_bytes()).hexdigest())
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',17,index=2)
m=read(out/'native-proof.json');report=read(out/'trial.json');t=report['trial'];q=report['measurements'];stats=read(out/'depth.json')['stats'];legacy=read(old/'baseline.json');assert not legacy['errors'] and t['neighbor']=='arr-toxic'
for nm in ['comparison','flight']:(out/nm).mkdir(exist_ok=True)
for f in ['sequence.json','ordinary.json','flight.mp4']:shutil.copy(movie/f,out/'flight'/f)
for p,n in [(old,'v4'),(new,'v5')]:shutil.copy(p/'flight-track.json',out/'flight'/(n+'-track.json'))
sheet=Image.new('RGB',(1188,4*390+77),'#12202b');d=ImageDraw.Draw(sheet)
d.text((12,10),'原生 Explore ｜同宿主、同路线、同机位 ｜ 左 V4：色调独立的板片       右 V5：板根与冰床受光渐合',font=font,fill='white')
d.text((12,42),'近场标注：① 下层　② 中间层　③ 上覆冰板　④ 碎冰堆。取自原生可见网格三角面，仅汇总图带标注。',font=font,fill='#cbdedc')
pairs=[]
for i,frame in enumerate(t['frames']):
 ph=frame['phase'];a=frame['before']['camera'];b=legacy['views'][i]['fixed']['camera'];assert ph==legacy['views'][i]['phase'] and a[3:]==b[3:]
 dat=next(s for s in stats if abs(s['phase']-ph/100)<1e-6);lx,ly=dat['labels'][2];span=min(70,max(15,(dat['bounds'][2]-dat['bounds'][0])//4));box=[lx-span,ly-span,lx+span,ly+span]
 op=out/'comparison'/f'{ph:02}-v4.png';shutil.copy(old/f'{ph}-a.png',op);npng=out/f'{ph:02}-a.png'
 imgs=[Image.open(p).convert('RGB') for p in [op,npng]];assert all(im.size==(1280,800) for im in imgs)
 diff=np.abs(np.asarray(imgs[0].crop(box),dtype=float)-np.asarray(imgs[1].crop(box),dtype=float))
 pairs.append(dict(phase=ph,old=ref(op),new=ref(npng),oldCamera=b,newCamera=a,worldShift=math.dist(a[:3],b[:3]),capROI=box,capRgbMae=diff.mean(),pixelsOver12=int((diff.max(axis=2)>12).sum())))
 if ph in (59,86):
  f=out/'comparison'/f'contact-{ph}.json';x,y,u,v=np.array(read(f)['pairs']).T;jumps=[]
  for im in imgs:
   rgb=np.asarray(im,float);jump=np.abs(rgb[y,x]-rgb[v,u]).mean(axis=1)
   jumps.append(dict(meanRGBJump=float(jump.mean()),medianRGBJump=float(np.median(jump)),p90=float(np.percentile(jump,90))))
  pairs[-1].update(contactPairs=ref(f),count=len(x),v4Jump=jumps[0],v5Jump=jumps[1])
 for col,im in enumerate(imgs):
  x=594*col;y=77+i*390;sheet.paste(im.resize((592,370),Image.Resampling.LANCZOS),(x,y));d.text((x+8,y+2),f'{ph}% · '+('V5' if col else 'V4'),font=font,fill='white',stroke_fill='#192127',stroke_width=2)
  if col and ph>=59:
   for j,point in enumerate(dat['labels']):
    xx=x+point[0]*592/1280;yy=y+point[1]*370/800;ox=xx+[-30,30,-28,30][j];oy=yy+[-12,-8,-20,11][j];color=['#ffd47a','#9fffea','#ffe8ad','#ffabb5'][j];d.line((xx,yy,ox,oy),fill=color,width=2);d.ellipse((ox-10,oy-10,ox+10,oy+10),fill='#17242b',outline=color,width=2);d.text((ox,oy),str(j+1),font=font,fill=color,anchor='mm')
sheet.save(out/'comparison/old-new.jpg',quality=92)
def timing(folder):
 track=read(folder/'flight-track.json');dt=np.diff([x[0] for x in track['rows']]);return dict(preset=track['preset'],intervals=len(dt),medianMs=np.median(dt),p95Ms=np.percentile(dt,95))
ta,tb=timing(old),timing(new);assert ta['preset']==tb['preset']
seq=read(movie/'sequence.json');film=dict(seconds=seq['rows'][-1]['t']-seq['rows'][0]['t'],frames=len(seq['rows']),autoExit=not seq['trace'][-1]['active'],noHUD=not any(z['open'] for z in seq['trace'] if z['active']));assert film['autoExit'] and film['noHUD']
c=dict(v4='e9e7955fd0a5c9c13ff9b3da93719eba955109d4499fed7b97678c2ce00b3fa0',host='08f7e4d6abbb940791de9918ec9b167d4281fa9134572dcd223a593295a1f98f',v4Products={k:hashlib.sha256((run/'old/dist'/k).read_bytes()).hexdigest() for k in m['products']},pairs=pairs,film=film,v4Timing=ta,v5Timing=tb);write(out/'comparison.json',c)
base={k:m['frames'][0][k] for k in ['origin','route','build','captureScope','viewport']}
for folder,file,caption in [(new,'default-entry.png','选中目标后直接入场，未开 G'),*[(movie,z['file'],'无操作默认巡飞，原生绘制帧 '+str(z['readout']['draws'])) for z in read(movie/'ordinary.json')]]:
 shutil.copy(folder/file,out/file);m['frames'].append(dict(**ref(out/file),**base,caption=caption))
assert len(m['frames'])==len(set(x['sha256'] for x in m['frames']))==12
board=Image.new('RGB',(1248,4*293+50),'#10212b');db=ImageDraw.Draw(board)
db.text((10,8),'阿拉基斯 · 远轨冰原结晶星 ｜原生 Explore ｜同一冻结构建的 12 帧：四组干预、默认入口与无操作巡飞',font=font,fill='white')
for i,fr in enumerate(m['frames']):
 im=Image.open(out/fr['file']);assert im.size==(1280,800);x=(i%3)*416;y=50+(i//3)*293;board.paste(im.convert('RGB').resize((416,260),Image.Resampling.LANCZOS),(x,y));db.text((x+3,y+261),fr['caption'],font=font,fill='#deefea')
board.save(out/'contact-sheet.jpg',quality=92);m['sheet']=ref(out/'contact-sheet.jpg')
report.update(realMeshDepth=ref(out/'depth.json'),commonCameraComparison=ref(out/'comparison.json'),handsOff=ref(out/'flight/sequence.json'));write(out/'trial.json',report)
rt=next(iter(m['routes'].values()));rt.update(entry='阿拉基斯星图选择 arr-ice，默认绘制飞行主景，无需 G。G 打开裸露与填霜的对照控件。',report=ref(out/'trial.json'));write(out/'native-proof.json',m)
near=stats[-1];assert near['phase']==.86
lines=['# arr-ice｜默认近掠：冰脊错台与冰床的接触过渡','','**原生 Explore 飞行主景，候选待独立复验。** [协调员对旧版的复评](https://github.com/neado/universe_remake/issues/57#issuecomment-7836577775) · [前一版原始证据](../terraces-57/README.md)。','','[四档新旧原生图及近场标注](comparison/old-new.jpg) · [12 张原生全视口及图注](contact-sheet.jpg) · [不按 G 的完整默认飞越视频](flight/flight.mp4) · [逐图哈希、原件与路线](native-proof.json)。','','保留 V4 的巡飞轨迹、真实三层板片和锋利自由边。板片和冰床共用同一原生材质、纹理坐标与霜态；按底床三角形采样法线，随露出高度渐变。受限接触暗化沿实际轮廓，两处边缘有少量同材质碎冰。G 的填霜仍更改实际原生主地表顶点、法线与材质。共享入口正式接线由协调员处理。','','V4、V5 都在同一开发宿主和相同画质下重构。固定进度的旋转和视场一致，星体公转会造成绝对世界坐标略异；每组 A→B→A 的绝对相机一致。四个旧图不计入新冻结原图。','','| 机位 | V4 裸露 / V5 裸露 / V5 填霜 | 断端区域旧新版 RGB MAE | 按键填霜同区 RGB MAE / 复原 |','|---|---|---:|---:|']
for p in pairs:
 ph=p['phase'];lines.append(f"| {ph}% | [V4](comparison/{ph:02}-v4.png) · [V5 A]({ph:02}-a.png) · [V5 B]({ph:02}-b.png) | {p['capRgbMae']:.2f} | {q[str(ph)]['rgbMae']:.2f} / {q[str(ph)]['restoredMae']:.2f} |")
lines+=['',f"86% 定格（实际 FOV 40°），上层挡住中层 {near['overlap']['2 over 1']:,} 条像素视线；中层挡住下层 {near['overlap']['1 over 0']:,} 条。碎冰在主地表前可见 {near['visible'][3]:,} 像素。按主网格和每层真实/front-facing 三角面投影后计数，消除被原床遮挡处，双层相隔至少 0.012 游戏单位；非从纹理颜色推测。见 [屏幕坐标和深度数据](depth.json)、[原图对照区、相机与画质预设](comparison.json)。",'',f"未开 G 默认巡飞 {film['seconds']:.2f} 秒、{film['frames']} 个连续帧，从选中目标至自然退出。另测实际 {t['manualKey'].upper()} 接管位移 {math.dist(t['manual0']['flight']['position'],t['manual1']['flight']['position']):.3f} 游戏单位；关闭、G 重开复位、Esc/返回按钮焦点、arr-toxic 隔离和返回本目标均走通。[输入和读数](trial.json)。",'',f"同预设无录屏 SwiftShader 单趟帧时 V4→V5：中位 {ta['medianMs']:.1f}→{tb['medianMs']:.1f}ms，P95 {ta['p95Ms']:.1f}→{tb['p95Ms']:.1f}ms。这是共享云 CPU 的软件渲染数据，不代表实机 GPU 性能。",'','### 可复建交接','',f"- 宿主 `{c['host']}`；源码 `{m['sourceCommit']}`；冻结构建 `{m['build']}`。",*[f"- [{k}]({v['file']}) SHA-256 `{v['sha256']}`。" for k,v in m['products'].items()],'- [限定目标的试接构建脚本](../../../../../tools/celestial-tests/arr-ice/icebed-build.sh)：在空目录以本源码构建，old 模式重建旧对照。实际两次独立冷构建逐字节匹配。正式登记 arr-ice defaultOnEntry、survey 和定格分支仍由协调员接入。','- 回放：目标目录下 rework-replay.mjs <含dist的构建> <输出> --terraces；default-overlap-film.mjs <含dist的构建> <输出> 记录默认整趟；terrace-depth.mjs trial.json 核前后遮挡。运行 `node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/icebed-57/native-proof.json` 后仍需在同一构建实际独立复评画质与原生功能。','- [NASA/JPL 木卫二交错冰脊](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/) 仅作形态类比。这颗虚构天体、错台尺度与相对地层关系不是观测重建；不模拟冰体破裂动力学或完整光散射。未测手机/硬件 GPU，未合入、未发布。']
lines+=['','### 接触颜色实测（不等于画质签收）','','以同一近掠机位的真实可见三角面深度选择板根：板面与底床沿同条视线相距不超过 0.16 游戏单位，距相邻裸床像素 3 px；排除 HUD、碎冰和远悬边。固定坐标对，直接读 V4／V5 裸露原图的平均跨缝绝对 RGB 差值（0–255），不按颜色选样。原始坐标在 comparison/contact-59.json、contact-86.json。']
for z in pairs[-2:]:
 lines.append(f"- {z['phase']}%：{z['count']:,} 对，{z['v4Jump']['meanRGBJump']:.2f} → {z['v5Jump']['meanRGBJump']:.2f}。")
lines+=['','这是局部接触暗化近似，不是全局动态投影。保留自由边局部棱面；未做真机或合后验收。']
(out/'README.md').write_text('\n'.join(lines)+'\n')
