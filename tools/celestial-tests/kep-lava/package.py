"""Package staged stock references, candidate A/B/A, continuous compositor recording and cold-built game products."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys,shutil,hashlib,math,subprocess
run=Path(sys.argv[1]).resolve();src=sys.argv[2];work=run/'work'
ev=work/'docs/celestial/kep-lava/evidence/native';ev.mkdir(parents=True,exist_ok=True)
raw=run/'final/kep-lava';old=run/'old/kep-lava';clip=run/'clip/kep-lava'
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def dump(p,obj):p.write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
load=lambda p:json.loads(p.read_text())
rec=lambda p:{'file':str(p.relative_to(ev)),'sha256':h(p)}
def font(n):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
def sheet(rows,title,subtitle,name):
 w=1240;st=372;can=Image.new('RGB',(w,78+st*len(rows)),'#19141a');d=ImageDraw.Draw(can);d.text((18,11),title,font=font(22),fill='#f2d5ad');d.text((18,44),subtitle,font=font(15),fill='#c2b7ab')
 for i,row in enumerate(rows):
  for j,(p,cap) in enumerate(row):
   with Image.open(p) as im:assert im.size==(1600,900);tile=im.convert('RGB').resize((598,336),Image.Resampling.LANCZOS)
   x=17+614*j;y=75+st*i;can.paste(tile,(x,y));d.text((x,y+340),cap,font=font(16),fill='#ebd3bb')
 can.save(ev/name,quality=91,optimize=True)
trial=load(raw/'trial.json');measure=json.loads(subprocess.check_output([sys.executable,str(work/'tools/celestial-tests/kep-lava/measure.py'),str(raw)]));trial['measurements']=measure
products={}
for k in ['atlas-drift.html','explore/atlas-explore.html']:
 dst=ev/'products'/k;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(work/'dist'/k,dst)
 assert h(dst)==h(run/'cold/dist'/k);products[k]=rec(dst)
build=hashlib.sha256(''.join(f"{k} {v['sha256']}\n" for k,v in products.items()).encode()).hexdigest();route='deep-approach:kep-lava'
assert trial['productSHA']==products['explore/atlas-explore.html']['sha256']
phases=[8,32,59,86];captions=['远距离全貌，熔管链横跨半球','越过第一段完整岩桥与分离的天窗','掠过中央坑壁，边缘遮挡熔面','退出时沿弧形塌陷链回望岸阶'];modes=['高熔位','回落熔位']
frames=[];rows=[]
for i,(ph,frm) in enumerate(zip(phases,trial['frames'])):
 assert ph==frm['phase'] and frm['before']['camera']==frm['after']['camera']==frm['restore']['camera'];assert frm['closed']['measured']['mode']==0
 row=[]
 for j,k in enumerate('ab'):
  dst=ev/f'{i+1:02d}-{["high","low"][j]}.png';shutil.copy2(raw/f'{ph}-{k}.png',dst)
  frames.append(dict(**rec(dst),caption=f'{ph}% · {captions[i]} · {modes[j]}',route=route,build=build,origin='game-capture',captureScope='viewport',viewport=[1600,900]));row.append((dst,f'{ph}%  /  '+['High stand  /  submerged shelf','Withdrawn pool  /  exposed shelf'][j]))
  frm['pathA' if j==0 else 'pathB']=dst.name
 frm['control']=f'{ph}-restored.png (replay output, not part of original 8)';rows.append(row)
sheet(rows,'KEPLER OCEANICA    /    LAVA TUBE SKYLIGHTS','Full native viewports • four held cameras • high lava at left, drained lava at right','contact-sheet.jpg')
o=load(old/'matched-old.json');rows=[];report=[];(ev/'stock').mkdir(exist_ok=True)
for i,ph in enumerate(phases[:3]):
 f=trial['frames'][i];assert o[i]['camera']==f['before']['camera'] and o[i]['phase']==ph and o[i]['timeScale']==0
 before=ev/'stock'/f'{ph}.png';shutil.copy2(old/f'old-{ph}.png',before);after=ev/f'{i+1:02d}-high.png'
 report.append(dict(phase=ph,camera=o[i]['camera'],route=route,viewport=[1600,900],stock=rec(before),candidate=rec(after)))
 rows.append([(before,f'{ph}%  /  Stock globe'),(after,f'{ph}%  /  Collapsed tube chain')])
sheet(rows,'SAME CAMERA, EPOCH & EXPOSURE    /    STOCK vs CANDIDATE','Stock world on the candidate survey track • open the originals to inspect without resizing','matched-sheet.jpg')
dump(ev/'matched.json',dict(base='dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0',source=src,stockExplore=o[0]['productSHA'],candidateExplore=trial['productSHA'],timeScale=0,method='Common native survey route and diagnostics. Only the stock-reference build leaves the stock mesh and plumes undisturbed. The old photos are not the historical catalog camera.',comparisons=report))
flight=load(clip/'continuous.json');assert not flight['errors'] and flight['productSHA']==trial['productSHA']
out=ev/'skylight-flight.webm'
subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-f','concat','-safe','0','-i',str(clip/'concat.txt'),'-fps_mode','vfr','-c:v','libvpx-vp9','-crf','35','-b:v','0','-threads','2','-row-mt','1','-deadline','realtime','-cpu-used','6','-pix_fmt','yuv420p',str(out)],check=True)
ff=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=width,height,codec_name:format=duration','-of','json',str(out)]))
ts=[z['t'] for z in flight.pop('samples')];flight['frameWallSeconds']=[round(t-ts[0],6) for t in ts];flight['displacement']=math.dist(flight['v0']['flight']['position'],flight['v1']['flight']['position'])
flight['movie']=dict(**rec(out),**ff,framesCaptured=len(ts),timebase='Native browser compositor timestamps, no interpolation, no splice');dump(ev/'flight.json',flight)
dump(ev/'trial.json',trial);a=measure['8'];rr=dict(kind='flight-scene',entry='Kepler Oceanica 目录选择灼壳超级水星，按 G 前已加载三维地壳与熔池。',exit='Esc 结束巡飞回驾驶，实际键入 '+trial['manualKey'].upper()+' 后舰船位移。',reset='各定格位 A/B/A；再次切到 B 后关闭 G 恢复默认高位仍有 10 个天窗。从邻居返回目录重入仍高位。',focus='G 开面板后焦点在 compare；Esc 离开后焦点回 explore-canvas。',neighbor='转向 '+trial['neighbor']+'，原路线与控件隐藏；返回目标重新装载。',change=dict(action='8% 机位固定：对照高位与低位同一个 HUD 外主景测区，8-bit 显示亮度均值',channel='main-renderer',before=a['beforeMeanY'],after=a['afterMeanY']),report=rec(ev/'trial.json'))
dump(ev/'native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='kep-lava',sourceCommit=src,build=build,products=products,routes={route:rr},frames=frames,sheet=rec(ev/'contact-sheet.jpg')))
lines=['# 熔管天窗｜原生飞行验收候选','[四机位高／低熔位总览](contact-sheet.jpg) · [库存／新版同机位对比](matched-sheet.jpg) · [连续原生飞行](skylight-flight.webm?raw=true)','', '天窗内不是贴图切换：熔面从 0.979R 降至 0.896R，岸阶和 184 块局部崩落岩块不动；越过岩桥时熔面被遮。这里的 R 是程序星体半径，不是真实水星半径。','', '|机位|高位原图|回落原图|测区亮度 A→B|最大通道变化 >12 的像素|恢复最大误差|','|---:|---|---|---:|---:|---:|']
for i,ph in enumerate(phases):
 m=measure[str(ph)];lines.append(f"|{ph}%|[1600×900]({i+1:02d}-high.png)|[1600×900]({i+1:02d}-low.png)|{m['beforeMeanY']:.2f} → {m['afterMeanY']:.2f}|{m['maxChannelDeltaAbove12']:,}/{m['pixels']:,}|{m['restoredMaxError']}|")
lines.extend(['','[相机、操作、HUD 外矩形坐标与结果](trial.json)；[旧版原图和相机参数](matched.json)；[逐张原始 PNG 哈希、双产品哈希与源码](native-proof.json)。旧图来自库存世界，在新版同一条航线与相同历元拍摄，不计入八图。恢复帧不计入八图。','',f"正常目录进场（G 之前已有可见地貌），关闭对照恢复高熔位，不卸载特效；Esc 焦点 {trial['exit']['active']}；{trial['manualKey'].upper()} 接管位移 {trial['manualDisplacement']:.2f} U；进入 {trial['neighbor']} 不串线，返回原星体默认态。浏览器错误 {len(trial['errors'])}。", '',f"录像来自另一次正常时间流速的实机目录飞行（SwiftShader 软件 WebGL，不是真机 GPU 测评）。从 {100*float(flight['first']['phase']):.1f}% 至 {100*float(flight['last']['phase']):.1f}%，舰船世界位移 {flight['displacement']:.2f} U；连续 {len(ts)} 帧，按浏览器原始间隔编码为 {float(ff['format']['duration']):.2f} 秒，无插帧、剪接和人为加速。[时间戳和起终点](flight.json)。", '',f"候选源码 `{src}`，双冷构建组合 `{build}`。原版 proof 是结构／哈希检查，不代替协调者独立冷构建、效果和美术验收。共享入口只在隔离构建接线，工作分支未合入、未部署。原版 guard 因 CLI 未有完整私库 Git 检出而未通过；连接器范围校验不等于 guard。手机及硬件 GPU 未测。构建／复现见[说明](../../README.md)。"])
(ev/'README.md').write_text('\n'.join(lines)+'\n');print(build,trial['manualDisplacement'],flight['displacement'],len(ts))
