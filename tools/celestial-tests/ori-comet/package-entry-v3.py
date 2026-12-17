from pathlib import Path
import json,shutil,hashlib,sys,subprocess
from PIL import Image,ImageDraw,ImageFont
p=Path(sys.argv[1]).resolve();c=Path(__file__).resolve().parents[3];o=c/'docs/celestial/ori-comet/evidence/default-v3';t=c/'tools/celestial-tests/ori-comet';source='87c7f26f11695a58682f99643cef5f3b75110c9bd537627ada244a082bc7fbad'
base='4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303';route='deep-approach:ori-comet'
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads(p.read_text())
def save(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def entry(f):return {'file':f.relative_to(o).as_posix(),'sha256':digest(f)}
subprocess.run([sys.executable,str(t/'package-proof.py'),str(p/'trial/dist'),str(p/'raw'),str(o),source,'110','140','640','485'],check=True)
man=load(o/'native-proof.json');r=load(o/'report/replay.json');met=load(o/'report/measurements.json');v=load(p/'video/capture.json');assert v['productSha']==r['productSha']==man['products']['explore/atlas-explore.html']['sha256'];assert v['videoSha']==digest(p/'video/flythrough.mp4')
assert v['frameCount']>=30 and not v['telemetry'][-1]['active'] and v['travelUnits']>3 and all(not x['open'] for x in v['telemetry'])
shutil.copyfile(p/'video/capture.json',o/'report/continuous-flight.json');shutil.copyfile(p/'video/flythrough.mp4',o/'cold-flythrough.mp4')
met.update(continuousFlight=entry(o/'report/continuous-flight.json'),video=entry(o/'cold-flythrough.mp4'),developmentBase=base,targetCommit=source,scope='Frozen native Explore in a separate real source integration, not yet in atlas/development. Exact registered deep-approach auto-installs the new main scene before optional G.')
comp=''
if (p/'pair/cold-controls.json').exists():
 paired=load(p/'pair/cold-controls.json');f=o/'cold-comparison';f.mkdir(exist_ok=True);assert paired['views']['v3']['productSha']==v['productSha']
 labels=['默认入场 · 喷口开始靠近','从日照一侧向核掠近','近核巡飞 · 尘粒与局部喷口']
 board=Image.new('RGB',(1200,1365),'#0c1923');draw=ImageDraw.Draw(board);font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',20)
 draw.text((15,10),'都是正常进场，无二次 G：左 V2 旧主景，右 V3 新版默认主景',font=font,fill='white')
 for k in range(3):
  for j,key in enumerate(['v2','v3']):
   rec=paired['views'][key]['shots'][k];dest=f/rec['file'];shutil.copyfile(p/'pair'/rec['file'],dest);rec.update(entry(dest),viewport=[1060,696])
   im=Image.open(dest);assert im.size==(1060,696);im.thumbnail((580,381),Image.Resampling.LANCZOS);x=12+j*600;y=54+k*435;board.paste(im,(x,y));draw.text((x,y+383),key.upper()+' '+labels[k],font=font,fill='white')
 import numpy as np
 for num in range(3):
  a,b=[np.asarray(Image.open(o/paired['views'][k]['shots'][num]['file']).convert('RGB')).astype(np.int16) for k in ['v2','v3']]
  roi=np.abs(a[215:490,280:700]-b[215:490,280:700]);paired['views']['v3']['shots'][num]['coldDeltaVsV2']={'fixedROI':[280,215,700,490],'pixels':420*275,'meanAbsRGB8bit':round(float(roi.mean()),5),'changedOver8':int((roi.max(axis=2)>8).sum())}
 board.save(f/'paired.jpg',quality=92);save(f/'controls.json',paired);met.update(coldMatchedViews=entry(f/'controls.json'));comp='- [三组 V2/V3 不按第二次 G 的同机位对照](cold-comparison/paired.jpg)（[全视口与相机矩阵](cold-comparison/controls.json)）。辅助对照，在十张新版原图之外。\n'
save(o/'report/measurements.json',met);man['routes'][route]['report']=entry(o/'report/measurements.json');save(o/'native-proof.json',man)
frames='\n'.join(str(i+1)+'. ['+f['caption']+']('+f['file']+')' for i,f in enumerate(man['frames']))
a,b=met['A']['reading'],met['B']['reading'];sec=v['lastFrameTimestamp']-v['firstFrameTimestamp']
doc=f'''# 星门掠空冰彗星：默认航线就是新版主景
**原生飞行主景 · 制作方隔离接线实测，待协调员正式接线与独立复验。** 这是正常玩家航线，不是组件预览、观测仪或特制影视页面。旧版两轮原始证据和原认领均保留。

- [十张新冻结游戏原图总览](contact-sheet.jpg) · [逐图 SHA、路线和尺寸](native-proof.json) · [同区域像素与几何实测](report/measurements.json)
- [从目录正常进入到整段飞行结束，无第二次 G 的连续录像](cold-flythrough.mp4) · [合成器时间、轨迹、产物 SHA](report/continuous-flight.json)
- [进入／切换／关闭／退出／重开／相邻航线的键鼠回放记录](report/replay.json)
{comp}
## 玩家路线和结果
进入 Explore 的星门系统，按 G 打开普通天体导览，点击“星门掠空冰彗星”名称。**不用再按 G**，初次飞近就能看到分叶的崎岖彗核、三处局部活动喷口和断续尘幕。底层场景在精确的 `ancient-gate / deep-approach:ori-comet` 上挂载。实际新核 {a['nucleusVertices']:,} 个几何顶点、{a['grains']:,} 个尘粒样本、{a['vents']} 组喷流；旧彗核和彗发隐藏，原有远场双尾保留。再按 G 仅开放对照：速度从 24 切到 42 m/s 后关闭面板，仍是同一份新版主景，喷速恢复 24 m/s。离开和切邻体才卸载；测试保留旧模型原本的可见性，及重复卸载安全性。

定格同一原生相机、同一屏幕区域 (110,140)–(640,485)，排除 HUD；24→42→24 m/s 时，同一尘幕实际绘制顶点的半径为 {a['vertexRadius']} → {b['vertexRadius']} → {a['vertexRadius']}（压缩展示单位）。A/B 有 {met['A/B']['changedOver8']:,} / {met['A/B']['pixels']:,} 像素任一通道差 >8，平均差 {met['A/B']['meanAbsRGB8bit']} /255；恢复对照有 {met['A/A-restored']['changedOver8']:,} 像素超出阈值，平均 {met['A/A-restored']['meanAbsRGB8bit']} /255。背景动态并未冻结，不能把所有差值都说成喷流变化。

连续实飞由真实 Chrome 合成器采集，保留原始呈现时间戳；一次点选后没有二次 G、暂停、拖动、跳切或相机写入。从该目标首次进入到自然结束实录 {sec:.1f} 秒，{v['frameCount']} 帧，采样位置累计位移 {v['travelUnits']:.3f} 展示单位。独立回放又用 Esc 与退出按钮接管，W 位移 {met['movementAfterControlWorldUnits']:.3f}，焦点恢复至游戏画布；重开复位，同系统相邻 `ori-belt` 无彗星的喷流读值。视频与十张原图来自同一冻结产品，独立游戏会话。软件 GPU 不代表真机帧率。

## 十张 1060 × 696 全视口原图
{frames}

## 可复现的源与双产物
- 开发基线：`{base}`；本目标源码（含宿主建议补丁）：`{source}`。新构建标识：`{man['build']}`。
'''
for k,tmp in man['products'].items():doc+=f"- [{k}]({tmp['file']})：`{tmp['sha256']}`。\n"
doc+='''- 在原候选仓库执行 `bash tools/celestial-tests/ori-comet/rebuild-entry-v3.sh <独立空目录> <匹配的 node_modules>`。脚本提取上述确切提交，把[目标接线补丁](coordination-entry.patch)施于独立源码，调用原版 Atlas 和 Explore 构建脚本。没有虚拟 loader、页面实时注入、直接发布或共享分支改动。
- 独立 Chromium 138 + Playwright 运行 `replay-entry-v3.mjs <冻结 Explore> <独立输出>` 和 `fly-entry-v3.mjs <冻结 Explore> <另一输出>`；`node --test tools/celestial-tests/ori-comet/native.test.mjs`；仓库官方 `tools/celestial-native-proof.mjs` 对本页同目录的 native-proof.json 核验。复验时区分首次默认入场和面板打开状态。
- 建议统一接线：共享宿主的可选 `{defaultOnEntry: true}` 是四项默认入场修复的同一协议，不要叠加多份宿主补丁。按精确系统和路线注册本彗星效果与相机；其余老登记不改变。待正式接线后需从开发线重建复跑；独立物理 GPU、真机手机和整个项目的性能未验。
- 科学边界：[ESA 罗塞塔的彗星活动分类](https://www.esa.int/media/guide-to-comet-activity)仅作局部喷口、细丝与弥散尘幕的形态类比。猎户星门彗星、喷口位置、喷速、展示比例与尘粒演化均为本作虚构，不是实测 67P 参数。
'''
(o/'README.md').write_text(doc)
