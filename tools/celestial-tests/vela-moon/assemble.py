from pathlib import Path
import textwrap
from PIL import Image,ImageDraw,ImageFont
import argparse,json,shutil,hashlib
import numpy as np
p=argparse.ArgumentParser();p.add_argument('trial');p.add_argument('movie');p.add_argument('out');p.add_argument('--roi',default='300,120,800,480');a=p.parse_args()
r=Path(a.trial);m=Path(a.movie);e=Path(a.out);e.mkdir(exist_ok=True);roi=tuple(map(int,a.roi.split(',')));t=e/'frames';t.mkdir(exist_ok=True);ctrl=e/'controls';ctrl.mkdir(exist_ok=True)
def dump(name,val):(e/name).write_text(json.dumps(val,ensure_ascii=False,indent=2)+'\n')
def ref(f):return dict(file=str(f.relative_to(e)),sha256=hashlib.sha256(f.read_bytes()).hexdigest())
def get(f):return np.asarray(Image.open(f).convert('RGB').crop(roi),dtype='int16')
def diff(f,g):
 d=np.abs(get(f)-get(g));return dict(meanAbsoluteRGB=float(d.mean()),pixelsOver8=int((d.max(axis=-1)>8).sum()),pixels=int(d.shape[0]*d.shape[1]),maxRGB=int(d.max()))
cap=['Guide: Vela system and survey moon','First entry: radiation-excited fault frost; no compare key','Natural approach across cratered crust','Closer ordinary flyby without instrument UI','Held approach: localized emission on','Identical camera: reflected light alone','Closer fracture: localized emission on','Same close camera: reflected light alone','G closes comparison and restores excited state','Reopened control: departure-side surface','W returns to piloted flight','Neighbor route: moon surface hook absent']
frames=[];route='deep-approach:vela-moon';pr={f:ref(e/'products'/f) for f in ('atlas-drift.html','explore/atlas-explore.html')};build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in pr.items()).encode()).hexdigest()
fl=sorted((r/'frames').glob('*.png'));assert len(fl)==len(cap),(len(fl),len(cap))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16);sheet=Image.new('RGB',(1350,4*339),(13,17,26));pen=ImageDraw.Draw(sheet)
for i,(f,c) in enumerate(zip(fl,cap)):
 g=t/f.name;shutil.copyfile(f,g);im=Image.open(g);frames.append(dict(**ref(g),origin='game-capture',captureScope='viewport',build=build,route=route,caption=c,viewport=list(im.size)));x,y=(i%3)*450,(i//3)*339;im.thumbnail((442,289));sheet.paste(im,(x+4,y+3));pen.text((x+5,y+294),'\n'.join(textwrap.wrap(str(i+1).zfill(2)+'  '+c,46)),fill='white',font=font,stroke_width=0)
sheet.save(e/'contact.jpg',quality=90)
board=Image.new('RGB',(1120,816),(10,16,24));draw=ImageDraw.Draw(board)
for k,j in enumerate((4,5,6,7)):
 im=Image.open(fl[j]).convert('RGB');dr=ImageDraw.Draw(im);dr.rectangle(roi,outline='#e7c461',width=2);im=im.resize((560,360),Image.Resampling.LANCZOS);x=(k%2)*560;y=(k//2)*408;board.paste(im,(x,y));draw.text((x+11,y+367),('22% approach' if k<2 else '47% near pass')+'  |  '+('excitation ON' if k%2==0 else 'excitation OFF')+'  |  same camera, outlined ROI',font=font,fill='#e9edf0')
board.save(e/'fixed-camera.jpg',quality=93)
for f in (r/'controls').glob('*.png'):shutil.copyfile(f,ctrl/f.name)
log=json.loads((r/'route-log.json').read_text());assert not log['errors'];s={v['label']:v for v in log['notes']}; assert s['escape-from-closed']['dive']==False
for label in ('A22','A47','B22','B47','G-close','open','fresh-visit'):assert label in s
A=lambda n:fl[n-1]
metrics=dict(roi=roi,units='mean absolute RGB channel levels on an 8-bit scale; threshold uses max channel difference >8',near=diff(A(5),A(6)),close=diff(A(7),A(8)),noOp=diff(A(5),ctrl/'noise.png'),restore=diff(A(5),ctrl/'undo.png')); assert metrics['close']['pixelsOver8']>100 and metrics['near']['pixelsOver8']>100,metrics;assert metrics['close']['meanAbsoluteRGB']>metrics['noOp']['meanAbsoluteRGB'],metrics
delta=float(sum((x-y)**2 for x,y in zip(s['manual']['position'],s['exit']['position']))**.5)
report=dict(route=route,playerActions=log['notes'],errors=log['errors'],pilotDisplacement=delta,comparison=metrics,heldCameraExact=[s['A'+i]['pose']==s['B'+i]['pose'] for i in ('22','47')],limitations='Desktop software WebGL/SwiftShader only. Fictional moon; not calibrated to a measured Vela surface or radiance. A single registered deep-approach route. Atlas product frozen, not an additional Atlas route. No full-suite/device-performance claim. Coordinator independent replay pending.');dump('replay-report.json',report)
source=(e/'frozen-source.txt').read_text().strip();out=dict(schema='ATLAS-NATIVE-PROOF v1',id='vela-moon',sourceCommit=source,build=build,products=pr,routes={route:dict(kind='flight-scene',entry='Player opens the Vela guide and selects the moon. Canvas acquires focus on cold entry, geometry and excitation active before G.',exit='Actual exit button and Escape both leave the dive, clean up the readout and return focus to chase canvas; W moves '+str(round(delta,4))+' world units.',reset='G closes without leaving the dive, restores default excitation; reopening and a fresh visit are mode 0.',neighbor='Visiting vela-toxic after exiting yields a different body and no Vela-moon surface readout.',focus='Canvas on natural entry; comparison button on G open/reopen; canvas again on close and full exit.',change=dict(channel='main-renderer',action='Click native comparison while holding the same flight frame: turn off mineral excitation without changing mesh, material instance or camera.',before='unit excitation, peak '+str(s['A47']['readout']['peakEmissionWeight']),after='zero excitation, peak '+str(s['B47']['readout']['peakEmissionWeight'])+'; '+str(metrics['close']['pixelsOver8'])+' ROI pixels changed >8 RGB'),report=ref(e/'replay-report.json'))},frames=frames,sheet=ref(e/'contact.jpg'));dump('native-proof.json',out);print(build,delta,metrics)
indices='\n'.join(str(i)+'. ['+v['caption']+']('+v['file']+')' for i,v in enumerate(frames,1))
(e/'README.md').write_text(f"""# 辐射霜裂卫星 | 原生飞行主景候选
[两组同机位开关对比](fixed-camera.jpg) · [12 张原生图图注汇总](contact.jpg) · [连续普通飞越（不按第二次 G）](flyby.mp4) · [画面与路线实测](replay-report.json) · [校验清单](native-proof.json)
 
正式登记路线仅为 `{route}`。进入 Vela 系，在航行指南点选该卫星。不要打开第二次 G：普通飞越已显示错列的双断崖、带坑岩地与局部辐照霜光。G 用于保持镜头，两档对照只切换霜层辐照发光，不改换球体几何、不改变相机。退出或换天体应释放材质、几何与焦点。游戏内机位及图注详见索引。

同一画幅 1120×720，固定 ROI `{roi}`，坐标从左上计。22% 与 47% 的同位变动（每像素 RGB 最大通道差 >8）：{metrics['near']['pixelsOver8']:,} / {metrics['close']['pixelsOver8']:,} 像素；47% 平均绝对色阶差 {metrics['close']['meanAbsoluteRGB']:.3f}/255。背景粒子等仍在变化，22% 原样重复与撤销后残差均值为 {metrics['noOp']['meanAbsoluteRGB']:.3f} 和 {metrics['restore']['meanAbsoluteRGB']:.3f}/255。读取到真实 W 飞行位移 {delta:.4f} 场景单位。控制回读及两个 heldCamera 完整姿态见 JSON。画面只属于虚构的游戏月球，不是实测遥感。

冻结源码：`{source}`（[单提交 Git 包](frozen-source.bundle)，前置源码 df5c0831）。[Atlas 产物](products/atlas-drift.html) SHA-256 `{pr['atlas-drift.html']['sha256']}`；[Explore 产物](products/explore/atlas-explore.html) SHA-256 `{pr['explore/atlas-explore.html']['sha256']}`，整组 `{build}`。在相同源码安装项目依赖后用 node build-html.mjs、node tools/build-explore.mjs 构建。不需改开发分支：冻结产物可直接供 Playwright 重放。对照测试：`CHROMIUM=<chromium> node tools/celestial-tests/vela-moon/replay.mjs <Explore绝对路径> <新目录> new`；把模式改成 movie 录制自动飞越。校验：`node tools/celestial-native-proof.mjs docs/celestial/vela-moon/evidence/native-proof.json`。采集用桌面无头软件 WebGL。极近距离可见脊线三角网格采样痕迹；画面未达到无痕细分。不代表显卡帧率、移动端或全局回归；需协调员接入本附带的专用映射并在相同双构建独立复跑。不是已合并版本。

{indices}
""")

