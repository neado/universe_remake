"""Package real browser outputs only; do not synthesize a viewport.
python package-proof.py <evidence root with frozen files> <replay-out> <captured video dir>.
"""
from pathlib import Path
import sys,hashlib,json,shutil,math,textwrap
from PIL import Image,ImageDraw,ImageFont
import numpy as np
e,r,v=map(lambda x:Path(x).resolve(),sys.argv[1:])
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
write=lambda path,data: path.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
def entry(s):return {'file':s,'sha256':sha(e/s)}
data=json.loads((r/'replay.json').read_text()); video=json.loads((v/'capture.json').read_text())
route='deep-approach:tr1-comet'; src='ec2e6afccb9f86708110dc7c48bb6037e48bb50dbe27925f5a7d88044460e373'
products={n:entry('frozen/'+n) for n in ('atlas-drift.html','explore/atlas-explore.html')}
build=hashlib.sha256(''.join(k+' '+val['sha256']+'\n' for k,val in products.items()).encode()).hexdigest()
assert data['productSha']==video['productSha']==products['explore/atlas-explore.html']['sha256']
assert data['route']==video['route']==route and not data['errors']
for directory in ('frames','control'): (e/directory).mkdir(exist_ok=True)
frames=[]; canvas=Image.new('RGB',(1040,1980),'#101821'); draw=ImageDraw.Draw(canvas)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',17,index=2); title=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',27,index=2)
draw.text((24,15),'TRAPPIST-1 外缘冰彗星 | 恒星风与断尾',font=title,fill='#e0eeff')
draw.text((24,56),'原生飞行主景 · 同一冻结构建 · 星系真实 / 目标与两个时刻为教学设定',font=font,fill='#95bade')
for i,f in enumerate(data['frames']):
 fname='frames/'+f['file'];shutil.copyfile(r/f['file'],e/fname)
 with Image.open(e/fname) as im:
  assert im.size==(1060,696);vp=list(im.size); mini=im.convert('RGB').resize((494,324),Image.Resampling.LANCZOS)
 x,y=16+(i%2)*514,97+(i//2)*375;canvas.paste(mini,(x,y));line='';rows=[]
 for char in str(i+1).zfill(2)+'  '+f['caption']:
  if line and draw.textlength(line+char,font=font)>490: rows.append(line);line=''
  line+=char
 rows.append(line)
 for n,part in enumerate(rows):draw.text((x,y+325+n*22),part,font=font,fill='#e6e9e3')
 frames.append({**entry(fname),'caption':f['caption'],'route':route,'build':build,'origin':'game-capture','captureScope':'viewport','viewport':vp})
canvas.save(e/'contact-sheet.jpg',quality=91)
shutil.copyfile(r/'replay.json',e/'replay.json')
shutil.copyfile(r/'control-restored.png',e/'control/restored.png')
shutil.copyfile(v/'capture.json',e/'capture.json'); shutil.copyfile(v/'flythrough.mp4',e/'flythrough.mp4')
assert sha(e/'flythrough.mp4')==video['videoSha']
assert data['matched']['before']['camera']==data['matched']['after']['camera']==data['matched']['restored']['camera']
# Fixed ROI across both states AND the restoration. Center-right, beneath G HUD, only tail/dust direction.
box=(620,260,1045,352)
def crop(path):return np.asarray(Image.open(path).convert('RGB').crop(box),dtype=np.float32)
a,b,c=crop(r/'03-narrow.png'),crop(r/'04-wide.png'),crop(r/'control-restored.png')
def diff(a,b):
 t=np.abs(a-b);return dict(meanAbsRGB=round(float(t.mean()),6),changedPixelsGt8=int((t.max(axis=2)>8).sum()),area=int(t.shape[0]*t.shape[1]))
ab,ac=diff(a,b),diff(a,c)
assert ab['changedPixelsGt8']>1000 and ab['meanAbsRGB']>ac['meanAbsRGB']+1
m=data['matched']; edge=lambda k:m[k]['reading']['detachedEdgeR']; travel=math.dist(data['exit']['flight']['position'],data['moved']['flight']['position'])
roi={'boxXYXYExclusive':box,'reason':'Main canvas center-right downstream plume, below controls and above caption. Same frozen 49% pose/time; excludes the HUD. Control is the same region after toggling back.','pixelRule':'max |R,G,B difference| > 8 on 8-bit game pixels','AB':ab,'AArestored':ac,'edgeR':[edge(k) for k in ('before','after','restored')],'phase':m['before']['phase'],'camera':m['before']['camera'],'WtravelUnits':travel,'freeFlightPathLengthUnits':video['travelUnits'],'freezeBuild':build}

# Supplemental matched pair; annotated thumbnails, never counted among originals.
pair=Image.new('RGB',(1280,481),'#101821'); dd=ImageDraw.Draw(pair)
for j,(name,legend) in enumerate([('03-narrow.png','A · 连续等离子体'),('04-wide.png','B · 风暴后断离')]):
 srcim=Image.open(r/name).convert('RGB').resize((632,415),Image.Resampling.LANCZOS)
 x=4+j*640
 pair.paste(srcim,(x,5)); x1,y1,x2,y2=box; dd.rectangle((x+x1*632/1060,5+y1*415/696,x+x2*632/1060,5+y2*415/696),outline='#f4dd67',width=2)
 dd.text((x+9,428),legend+'  |  黄色为同一画面测量区',font=font,fill='#f1edde')
pair.save(e/'matched-pair.jpg',quality=93)

write(e/'measurements.json',roi)
report={'entry':'G star-system guide > 全部 > 水瓶座外缘冰彗星; enhanced nucleus/dust/plasma drawn immediately, no second G.', 'exit':'Exit and resume flight button and Escape (both open and closed panel) terminate the approach, detach mounted effect and restore CANVAS. W travels '+str(round(travel,5))+' game units.', 'reset':'Compare 0→1→0 at frozen pose. Close G from mode 1 restores mode 0 on the same live comet; G reopens with mode 0 and intact geometry. Re-entry also begins with mode 0.', 'neighbor':'Navigate to tr1-h in the same TRAPPIST system. Its native flight is active without this target route, control or renderer state. Escape returns.', 'focus':'G focuses compare. Button exit and Escape return focus to the flight canvas.', 'kind':'flight-scene','report':entry('replay.json'),'change':{'action':'Use the compare button at 49% frozen pose; it moves downstream plasma vertices, leaving the dust fixed. First detached particle anti-stellar coordinate, in nucleus radii (R).','channel':'main-renderer','before':edge('before'),'after':edge('after')}}
write(e/'native-proof.json',{'schema':'ATLAS-NATIVE-PROOF v1','id':'tr1-comet','sourceCommit':src,'build':build,'products':products,'routes':{route:report},'frames':frames,'sheet':entry('contact-sheet.jpg')})
dur=video['lastFrameTimestamp']-video['firstFrameTimestamp']
(e/'README.md').write_text(f"""# TRAPPIST-1 外缘冰彗星：风暴过境后的离子尾断连

**隔离原生飞行主景实拍，不是观测仪或组件帧。** 开发线基准 `dcb5dcc1`。待协调员将 [两处目标接线](coordination.patch) 合入开发线，并用同一冻结版本独立复跑。此候选没有推开发线或 main。

[A/B 同机位与测量区](matched-pair.jpg) · [10 张同构建原图汇总](contact-sheet.jpg) · [持续真实飞行 MP4](flythrough.mp4) · [逐图尺寸、SHA、路线](native-proof.json) · [区域差值](measurements.json) · [原始回放遥测](replay.json) · [连续飞行遥测](capture.json)

### 玩家怎么复现
在 [冻结 Explore](frozen/explore/atlas-explore.html) 本地附 `?system=trappist-seven` 打开，按 G → 全部 → 水瓶座外缘冰彗星。普通导览即出现有层理的非球形彗核、冷色等离子细丝和偏向一侧的暖尘扇。无需再次按 G；[不打开对照到自然结束的视频](flythrough.mp4) 连续 {dur:.1f}s，{video['frameCount']} 帧，飞船轨迹 {video['travelUnits']:.2f} 游戏单位。软件渲染录制，非真机帧率证明。

G 打开对照，拖动进度到 49% 并切换：近核段保留，远段断开并上移，**尘扇不变**。程序移动实际上传的粒子几何，首个远段顶点背星坐标 **{edge('before'):.5f} → {edge('after'):.5f} → {edge('restored'):.5f} 核半径**。比较[原图 A](frames/03-narrow.png) / [原图 B](frames/04-wide.png) / [恢复图，不作独立场景计数](control/restored.png)。同相位、同一持相相机、同一原图矩形 `{box}`（右/下不含，避开 HUD）：{ab['changedPixelsGt8']:,}/{ab['area']:,} 像素任一通道差 >8，RGB 平均绝对差 {ab['meanAbsRGB']:.3f}/255；回到原状态残差 {ac['meanAbsRGB']:.3f}/255。

已测唯一登记路线 `{route}`：普通首次入场、G 对照、关闭保留主景并恢复默认、G 重开、按钮/Esc（开闭面板）退出、焦点回 CANVAS、W 实际位移 {travel:.3f} 游戏单位、同系统 tr1-h 不串线、离开后重进。无额外观测仪路线。**未测**：协调员独立重放与开发线重建、移动真机/不同 GPU、全游戏回归。

### 来源边界
TRAPPIST-1 与七颗行星是真实系统，彗星不是已发现天体。[NASA/Webb](https://science.nasa.gov/universe/exoplanets/webb-measures-the-temperature-of-a-trappist-1-exoplanet/)；[NASA/STEREO 的恩克彗星尾断离观测](https://science.nasa.gov/svs/comet-vs-sun/)是原理类比，不是此处图像。双状态、材质、颜色、风暴、断口大小均为推演/虚构；不模拟真实 MHD，也不作定量预测。素材均为程序几何渲染。

### 复验
[源码与隔离接线重建](SOURCE.txt)；冻结构建 `{build}`。Atlas `{products['atlas-drift.html']['sha256']}`；Explore `{products['explore/atlas-explore.html']['sha256']}`。在目标分支运行：

```sh
node --test tools/celestial-tests/tr1-comet/native.test.mjs
node tools/celestial-native-proof.mjs docs/celestial/tr1-comet/evidence/native-proof.json
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 6 --id tr1-comet
```

浏览器实测驱动在 `tools/celestial-tests/tr1-comet/replay.mjs`、`fly.mjs`：参数均为冻结 Explore HTML 和私有空输出目录。指定可用独立 Chromium，安装 Playwright，并在独占浏览器许可内启动；不要复用输出目录。脚本只用真实按键和控件更改游戏，遥测只读。
""")
print(json.dumps(roi,ensure_ascii=False),dur,video['frameCount'])
