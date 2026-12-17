"""Package verified native V2 results. Input files must come from real replay; never invent captures."""
from pathlib import Path
import sys,json,hashlib,shutil,subprocess
from PIL import Image, ImageDraw, ImageFont
base,prod,raw,pair,video,out=map(Path,sys.argv[1:7]); commit=sys.argv[7]; parent=sys.argv[8]
run=base/'tools/celestial-tests/ori-comet'
# Old reporter verifies the new set, dual product hashes and A/B/A signal above noise.
subprocess.run([sys.executable,str(run/'package-proof.py'),str(prod),str(raw),str(out),commit,'110','140','640','485'],check=True)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def data(p):return json.loads(p.read_text())
def put(p,j):p.write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
def entry(p):return dict(file=p.relative_to(out).as_posix(),sha256=digest(p))
proof=out/'native-proof.json';m=data(proof);pr=out/'report';r=data(pr/'replay.json');measure=data(pr/'measurements.json')
v=data(video/'capture.json');pairdata=data(pair/'paired-poses.json');assert v['productSha']==r['productSha']==pairdata['views']['new']['sha256'];assert v['videoSha']==digest(video/'flythrough.mp4');assert v['frameCount']>=30
old=data(base/'docs/celestial/ori-comet/evidence/native-proof.json');assert pairdata['views']['old']['sha256']==old['products']['explore/atlas-explore.html']['sha256']
pairOut=out/'matched';pairOut.mkdir(exist_ok=True)
labels=['入场全貌 · 默认 24 m/s','结构中景 · 默认 24 m/s','近核掠过 · 默认 24 m/s']
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';ft=ImageFont.truetype(font,23);sm=ImageFont.truetype(font,16)
board=Image.new('RGB',(1220,84+3*431),'#101821');d=ImageDraw.Draw(board);d.text((15,9),'猎户彗星 | 旧 / 新同机位、同曝光 原生飞行对照',font=ft,fill='#f4eddd');d.text((15,44),'左：旧冻结游戏 · 两道规则尘环      |      右：新冻结游戏 · 局部喷口、断续尘幕与厚度',font=sm,fill='#d5e8ed')
for i,l in enumerate(labels):
 a=pairdata['views']['old']['captures'][i];b=pairdata['views']['new']['captures'][i]
 assert a['pose']==b['pose'] and a['phase']==b['phase'] and a['readout']['mode']==b['readout']['mode']==0
 for j,p in enumerate((a,b)):
  src=pair/p['file'];dest=pairOut/p['file'];shutil.copyfile(src,dest);im=Image.open(dest);assert im.size==(1060,696);im.thumbnail((590,388),Image.Resampling.LANCZOS);board.paste(im,(12+j*609,85+i*431))
  p.update(entry(dest),viewport=[1060,696]);d.text((12+j*609,475+i*431),('旧 ' if j==0 else '新 ')+l+' · 巡飞 '+p['phase'],font=sm,fill='#e6ecef')
board.save(pairOut/'paired-sheet.jpg',quality=92)
pairdata['oldBuild']=old['build'];pairdata['newBuild']=m['build'];pairdata['exposure']='Both untouched game renderers initialize toneMappingExposure=1.0; no session preset or exposure control touched. The fixed browser clock is for these six plates only.';put(pairOut/'comparison.json',pairdata)
shutil.copyfile(video/'flythrough.mp4',out/'flythrough.mp4');shutil.copyfile(video/'capture.json',pr/'continuous-flight.json')
key='deep-approach:ori-comet';m['routes'][key]['change']['action']='固定同一原生机位，玩家按“切换实景对照”改变喷速和真实尘幕三维顶点，并恢复；单位为彗核局部压缩场景单位。'
read=r['matched'];a,b=read['before']['reading'],read['after']['reading'];assert r['matched']['restored']['reading']==a
dist=sum((j-i)**2 for i,j in zip(r['exit']['flight']['position'],r['moved']['flight']['position']))**.5
measure['pairedViews']=entry(pairOut/'comparison.json');measure['continuousFlight']=entry(pr/'continuous-flight.json');measure['video']=entry(out/'flythrough.mp4');measure['movementAfterControlWorldUnits']=dist;measure['latestDevelopmentBase']=parent;measure['targetSourceCommit']=commit;measure['geometryRestoredExactly']=a==read['restored']['reading'];measure['scope']='Isolated integration using exact development tree '+parent+' and original-claim target source '+commit+'; not a released development feature.';put(pr/'measurements.json',measure);m['routes'][key]['report']=entry(pr/'measurements.json');put(proof,m)
rows='\n'.join(str(i+1)+'. ['+f['caption']+']('+f['file']+')' for i,f in enumerate(m['frames']))
doc='''# 猎户彗星（ori-comet）返工二版：原生飞行主景
**待协调员独立复跑、正式接线及验收，不是已合并版本。** 本页原图和视频均取自原生 Explore 单文件游戏，不是观测仪、组件、概念图或叠加后期。保留上一级旧证据、旧分支与原认领。本候选没有改共享文件。
    
- [八幅带注释原生实拍总览](contact-sheet.jpg) · [清单和所有 PNG 的 SHA-256](native-proof.json)
- [三组同机位旧/新对照](matched/paired-sheet.jpg) · [六张全视口原图、精确位姿与哈希](matched/comparison.json)
- [单段未经剪切的游戏飞行 MP4](flythrough.mp4) · [合成器时序、遥测、文件哈希](report/continuous-flight.json)
- [同区域 A/B/A、读数与还原检验](report/measurements.json) · [全流程原生键鼠回放记录](report/replay.json)

## 玩家看到了什么
原来两条连续尘环会在核外闭合。新版将喷流固定在三个分离的表面活动区，让窄而密的根部扇开、分叉；短时释放沿开放弧段形成稀疏脊线，远处变薄，不再绕核一周。三维尘粒的切向与厚度分布不同，随航线产生遮挡与视差；留用原生远场双尾。调节喷速重写局部三维顶点和尘粒位置。摄影机、视场与曝光规则未用来替代实体效果。

**观测与模型边界。** [ESA 对 67P 活动的分类](https://www.esa.int/media/guide-to-comet-activity)与[Rosetta OSIRIS 记录的细喷流](https://blogs.esa.int/rosetta/2015/01/16/fine-structure-in-the-comets-jets/)仅支持局部喷流、扇状或弥散尘埃的形态类比。星门系统、喷口分布、三维尘片曲率、展示比例、周期和两档喷速均为本作虚构；这里不是 67P 的测量或物理重建。气体、辐射压力和尘埃散射是示意，不是经标定的数值解。

## 入口与同区实测
星门系统 → G 分类天体导览 → 点击“星门掠空冰彗星”名称 → G 开启主景。按机位滑块固定视觉位置，玩家“切换实景对照” 24 → 42 → 24 m/s；图 03、04 与[恢复原件](report/control-restored.png)为完整 1060×696 原图。两次相同的主景几何得到完全一致的读数，而未冻结的背景颗粒仍可能不同，故另外测量噪声。核心 ROI 左上 (110,140) 到右下 (640,485)，右下不含，不含 HUD。
'''
doc+=f"\n|指标|24 → 42 m/s|24 → 24 m/s 恢复对照|\n|---|---:|---:|\n|任一 RGB 通道差 > 8（共 {measure['A/B']['pixels']:,} 像素）|{measure['A/B']['changedOver8']:,}|{measure['A/A-restored']['changedOver8']:,}|\n|平均通道差 / 255|{measure['A/B']['meanAbsRGB8bit']}|{measure['A/A-restored']['meanAbsRGB8bit']}|\n\n"
doc+=f"同一个实际绘制顶点 {a['sampleVertex']} 的局部半径：{a['vertexRadius']} → {b['vertexRadius']} → {a['vertexRadius']}。原生按钮与 Esc 均能退出，焦点回到画布、W 接管位移 {dist:.3f} 场景单位；重进复位，邻居 ori-belt 未串线。连续录像使用玩家“继续巡飞”，后台以原浏览器合成帧时序记录 {v['frameCount']} 帧，原生无头软件渲染持续 {v['lastFrameTimestamp']-v['firstFrameTimestamp']:.1f} 秒；这段实录约 {v['frameCount']/(v['lastFrameTimestamp']-v['firstFrameTimestamp']):.1f} fps，不代表硬件 GPU 帧率。不删帧拼贴、不加速、不更改相机。\n\n"
doc+='## 八幅同构建全视口原图\n'+rows+'\n\n## 冻结与复跑\n'
doc+=f"- 开发基准：`{parent}`；目标源码：`{commit}`；原锁与队列未改动。\n- 双产物标识：`{m['build']}`。\n"
for k,i in m['products'].items():doc+='- ['+k+']('+i['file']+')：`'+i['sha256']+'`。\n'
doc+='''- 从上述开发基准导出独立可写构建树；仅将目标源码提交中的 `src/celestial-observers/ori-comet` 和 `tools/celestial-tests/ori-comet` 放入该树，安装对应锁文件依赖。在独立树用 `node tools/celestial-tests/ori-comet/build-trial.mjs <独立目录>` 构建。该脚本先验证未改 Explore JS 与原版字节一致，仅在独立产品里模拟协调员接线，不改共享源文件。
- 原始分支使用 `node --test tools/celestial-tests/ori-comet/native.test.mjs`。对冻结产品也可用仓库目标目录内的 `bash tools/celestial-tests/ori-comet/rebuild-v2.sh <空目录> <已锁定 node_modules>` 复建。
- 用独立无头 Chromium / Playwright：`replay-v2.mjs <新版 Explore> <空输出>` 跑正式键鼠路径；`match-views.mjs <旧 Explore> <新 Explore> <空输出>` 比对带相同浏览器时钟的三个原生相机；`flythrough.mjs <新 Explore> <空输出>` 实时录制。每次为脚本指定 CHROMIUM，独立缓存、可读中文字库和浏览器限流锁。
- `node tools/celestial-native-proof.mjs docs/celestial/ori-comet/evidence/v2/native-proof.json` 核哈希、尺寸与路线。此门禁不替代协调员同构建重播。
- 协调员接线：只在 `ancient-gate/ori-comet` 的 `native-six-flight.js` 注册 `createNativeEffect`，在 `cinematic-dives.js:sampleBodyShowcase` 按该 ID 调 `cometFlight`。其他目标保留原路径。未测：正式开发线合入后回归、独立物理 GPU、真机移动端及全游戏性能。
'''
(out/'README.md').write_text(doc)
