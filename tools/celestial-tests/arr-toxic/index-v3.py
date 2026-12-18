"""Write human-readable evidence index from measured files in the proof directory."""
from pathlib import Path
import sys,json,hashlib,math
p=Path(sys.argv[1]);read=lambda f:json.loads((p/f).read_text());q=read('native-proof.json');t=read('trial.json');arts=read('art-comparison.json');f=read('continuous.json');layers=read('layers.json');film=read('default-flyby-comparison.json');m=t['movement']
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def speed(v):return math.sqrt(sum(x*x for x in v['velocity']))
lines=['# arr-toxic / #57 第三版：从侧面穿过破碎眼墙','',
'**制作方冻结版已自测，等待协调员分别复验画质和原生功能。不是已合入、已发布或已放槽。**','',
'[10 张原生全视口图注汇总](sheet.png) · [三版本同进度/同机位对照](old-new-sheet.jpg) · [新旧默认无 G 巡飞对照](default-flyby-comparison.jpg) · [新版连续游戏录像](continuous-flight.webm) · [旧版默认录像](controls/v2-own-route/continuous-flight.webm) · [独立复跑步骤](../../REPLAY-v3.md)','',
'## 核查截图里的效果','',
'旧版不是功能失效：双波段本已可逆；未通过的是原生飞行中近似等宽、几乎闭合的双臂。新版不更换曝光或套一层全局色调。目标原生材质从同一暗眼的剪切场产生四块不同角宽、方向和厚度的高层云砧；顶点有真实高度，弧端与间隙露出褐色剪切低云。高层采用透空处丢弃、透射和局部侧光，在低层留下向背光侧错位的阴影。默认巡飞中段由正看圆盘改为沿同一眼墙侧掠，近侧与远侧的高低云分离；不按 G 即可见。太阳照明和夜侧低信号仍保留。此为**虚构天体的程序化气象模型**，不是天文观测。','',
'**两种相互独立的对照。** 在同一锁定的返工宿主基线，分别重建 V2 整体、V2 材质+V3 路线、V3 整体。三种都先从真实导览进入，再用原生滑块定格；同一进度比较两条**不同**默认航迹，并用完全相同的 V3 航迹比较新旧材质，不能把轨迹造成的角度变化归功于材质。另附完全不按 G 的两次自然飞行视频，配对板按实测相机拟合进度选最邻近原生视频帧，单列采样时差，不当精确同帧。','',
'|原生机位|V2 原轨迹角度|V3 轨迹角度|同机位旧→新，550 nm ROI RGB MAE|同机位、同材质 550→365 RGB MAE|550→365→550 恢复误差|','|---:|---:|---:|---:|---:|---:|']
for art,pair in zip(arts['rows'],t['pairs']):
 vr=art['variants'];lines.append('|%d%%|%.2f°|%.2f°|%.3f|%.3f|%.3f|'%(pair['phase'],vr['V2 default route']['drawMeasure']['eyeIncidenceDeg'],pair['A']['geometry']['eyeIncidenceDeg'],art['matchedMaterialChangeRGBmae'],pair['rgbMAE'],pair['restoreMAE']))
rt=arts['rows'];n=[k['observation']['eyeIncidenceDeg'] for k in f['samples'] if k['observation']];sec=(f['end']-f['start'])/1000;ann=layers['annuli'][1]
lines+=['',f"精确配对使用生产绘制矩阵：V2 材质与 V3 材质在 V3 路径上四次最大随体机位坐标误差 {max(x['matchedCameraMaxCoordErrorInRadii'] for x in rt):.3g} R；旋转四元数最大分量误差 {max(x['matchedRenderQuaternionMaxError'] for x in rt):.3g}；FOV 差均 0，曝光均 1。像素范围为原图 (535,342) 起 90×102，非 HUD。[逐图对照数据](art-comparison.json) · [相机、输入与像素测量](trial.json)。",'',
f"非录屏生成：新版游戏画布从实际默认飞掠中记录 {sec:.2f} 秒、{len(f['samples'])} 个 RAF 观测后自然退出，眼点法线夹角峰值 {max(n):.2f}°。同一真实材质的实际网格上层从 {layers['minimumUpperMeshRadiusR']:.3f} R 到 {layers['maximumUpperMeshRadiusR']:.3f} R，下面云层在 {layers['lowerRadiusR']:.3f} R。模拟眼区切平面半径 0.28 的 360 个方位，在实际纹理 mip0 有 {ann['clearSectorsBelow0035']} 个高云近空（掩码 <.035）、{ann['thickSectorsAbove065']} 个厚高云（>.65）；透空区低层示踪场覆盖 {ann['exposedLowDeckTracerRange'][0]:.3f}–{ann['exposedLowDeckTracerRange'][1]:.3f}。它们是模型采样，不是把暗色像素当云洞。[读取真实纹理/网格结果](layers.json) · [默认飞行遥测](continuous.json)。",'',
'## 真实操作与边界','',
f"默认导览即绘制，G 打开实景对照，四处固定机位操作 550→365→550，单位柱模拟透射为 83.5%→17.9%。暗眼在两波段对应，365 nm 夜侧及低信号区不应解读为清晰结构。G 关闭再开恢复 550/比较键焦点；按钮及 Esc 退出均回画布；arr-desert 邻居实入实退不串线，再回 arr-toxic 为默认波段。在生产追尾模式连续两个 12 帧窗口，无键位移 {m['noKeyDistance']:.3f}（含回程漂移）、W 位移 {m['distanceGameUnits']:.3f} 游戏单位，末速度由 {speed(m['quiet']):.3f} 增至 {speed(m['after']):.3f}，不夸作静止对照。中英文 HUD 和图注的实际字形已目视。",'',
'同宿主 1152×760、DPR 1，Chromium 138 + ANGLE SwiftShader；每版取操作窗口关闭录制后的 35 个连续帧间隔。下列为 P50/P90 毫秒，越低越快，单轮仅供定位：']
for k,h in arts['timings'].items():lines.append(f"- {k}：{h['medianMs']:.1f} / {h['p90Ms']:.1f} ms")
lines+=['','本轮新版整体 P50/P90 均慢于 V2 原路线，不能称作提速；若保留同一 V3 机位只换材质，P50 略慢、P90 较短。未测独显、手机和长时热降频；不能将软件渲染数据当硬件 FPS 或画质验收。协调员仍需使用相同冻结构建独立走默认/操作路线，检查泄漏/遮挡、W 接管与返回；共享接线合后还需统一重建。','',
'## 冻结与原件','', '返工宿主：`7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae`；原认领不变。目标源码：`'+q['sourceCommit']+'`。双产物从两个独立空目录冷构建逐字节相同；构建 ID：`'+q['build']+'`。']
for k,v in q['products'].items():lines.append(f"- [{k}]({v['file']}) SHA-256 `{v['sha256']}`")
lines+=['','[native-proof.json](native-proof.json) 逐图含正式路线、构建、1152×760 全视口尺寸和 SHA-256。[SHA256SUMS](SHA256SUMS)。[原版 guard](guard-result.json) · [官方 proof](proof-result.json) · [冷构建](cold-builds.txt)。下列十张均为同一新版真实 PNG；两个控制构建的截图、对照板与视频不混入十张原件。','']
for z in q['frames']:lines.append(f"- [{z['caption']}]({z['file']})")
eye=read('eye-pixels.json')['rows'][2];x,y=eye['eyePixelXY'];inp=eye['frames'];ii=lines.index('## 真实操作与边界');lines[ii:ii]=[f"暗眼对应并非只凭肉眼：53% 实绘矩阵把同一物理眼点投影到 ({x:.1f},{y:.1f})。以该点为心对两条实体椭圆环各取 36 个 5×5 原图像素样本，550 nm 内眼/外壁的中位亮度为 {inp[0]['eyeMedianY']:.1f}/{inp[0]['comparisonWallMedianY']:.1f}，365 nm 为 {inp[1]['eyeMedianY']:.1f}/{inp[1]['comparisonWallMedianY']:.1f}。四个机位两种波段均保持内眼更暗。[逐点规则与各图结果](eye-pixels.json)。",'']
(p/'README.md').write_text('\n'.join(lines)+'\n');(p/'SHA256SUMS').write_text(''.join(f'{sha(v)}  {v.relative_to(p)}\n' for v in sorted(p.rglob('*')) if v.is_file() and v.name!='SHA256SUMS'))
