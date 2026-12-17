"""Make/check a native proof from unedited full viewport PNGs; dependencies: Pillow, numpy.
python package-proof.py CAPTURE_DIRECTORY SOURCE_COMMIT FROZEN_DIST EVIDENCE_DIRECTORY
ROIs are specified in roi.json in the evidence directory; floats are 8-bit code values, not radiances.
"""
import hashlib, json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
capture,source,dist,evidence=Path(sys.argv[1]),sys.argv[2],Path(sys.argv[3]),Path(sys.argv[4])
evidence.mkdir(exist_ok=True,parents=True)
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def entry(rel): return dict(file=rel,sha256=digest(evidence/rel))
def copy(src,rel):
 dst=evidence/rel;dst.parent.mkdir(exist_ok=True,parents=True)
 if src.resolve()!=dst.resolve(): shutil.copyfile(src,dst)
 return entry(rel)
def dump(file,obj): (evidence/file).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
route='deep-approach:vela-lava'
products={n:copy(dist/n,'products/'+n) for n in ['atlas-drift.html','explore/atlas-explore.html']}
build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in products.items()).encode()).hexdigest()
trial=json.loads((capture/'trial.json').read_text())
rois=json.loads((evidence/'roi.json').read_text())
frames=[]; measurements=[]; details=trial['frames']
sheet=Image.new('RGB',(812,92+len(details)*299),'#0a1020'); draw=ImageDraw.Draw(sheet)
fontpath='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
title=ImageFont.truetype(fontpath,25); font=ImageFont.truetype(fontpath,14)
draw.text((14,10),'VELA / LAVA   •   NATIVE FLIGHT',font=title,fill='#ffbb83')
draw.text((15,48),'Left: fresh 1 h    |    Right: quenched 16 h    |    frozen camera in each row',font=font,fill='white')
for row,f in enumerate(details):
 phase=f['phase']; roi=tuple(rois[str(phase)]); x,y,w,h=roi; arrays=[]; frameinfo=[]
 assert f['before']['camera']==f['after']['camera']==f['restore']['camera']
 for mode,tag,key,t in [(0,'fresh','pathA',1),(1,'quenched','pathB',16)]:
  src=capture/Path(f[key]).name; meta=copy(src,'frames/'+src.name); im=Image.open(src).convert('RGB'); assert im.size==(1200,760)
  arrays.append(np.array(im.crop((x,y,x+w,y+h))).astype('float64'))
  label=f'{phase:02}% approach | {tag} {t} h | fissure aperture {100 if mode==0 else 21}%'
  frames.append(meta|dict(caption=label,route=route,build=build,origin='game-capture',captureScope='viewport',viewport=list(im.size)))
  frameinfo.append(meta)
  thumb=im.resize((390,247),Image.Resampling.LANCZOS); left=10+402*mode;top=86+299*row
  sheet.paste(thumb,(left,top));draw.rectangle((left+x*.325,top+y*.325,left+(x+w)*.325,top+(y+h)*.325),outline='#00eebb',width=1)
  draw.text((left,top+249),f'{phase:02}%   |   {tag}   |   {t} h',font=font,fill='#ffeacf')
 a,b=arrays; restored=capture/Path(f['control']).name
 # Control originals are separately labeled, not counted as 8 distinct native frames.
 control=copy(restored,'controls/'+restored.name); c=np.array(Image.open(restored).convert('RGB').crop((x,y,x+w,y+h))).astype('float64')
 yprime=lambda v:float((v@np.array([.2126,.7152,.0722])).mean())
 diff=np.abs(a-b); mae=float(diff.mean()); ar=float(np.abs(a-c).mean())
 assert mae>=3 and mae>ar*3,(phase,mae,ar)
 m=dict(phase=phase,roiXYWH=roi,unit='8-bit framebuffer code values; RGB MAE is per channel; luma is Rec.709 weighting on sRGB bytes (not physical flux)',fresh=frameinfo[0],quenched=frameinfo[1],restoredControl=control,mae=mae,restoreMAE=ar,yFresh=yprime(a),yQuenched=yprime(b),pixelsChangedAtLeast8=int((diff.max(axis=2)>=8).sum()),pixels=w*h)
 measurements.append(m)
 draw.text((10,86+row*299+271),f'ROI ({x},{y},{w},{h}): RGB MAE {mae:.3f} / 255; restoration MAE {ar:.3f}',font=font,fill='#83dec9')
sheet.save(evidence/'contact-sheet.jpg',quality=89)
trial['sourceCommit']=source;trial['build']=build;trial['products']=products;trial['measurements']=measurements
dump('trial.json',trial)
travel=lambda k,l:float(np.linalg.norm(np.array(trial[k]['flight']['position'])-np.array(trial[l]['flight']['position'])))
distance=travel('flight0','flight1');manual=travel('manual0','manual1')
change={'action':'Repeated at four fixed flight camera/lighting states: click the real comparison control (1 h to 16 h); click again to restore. The native fragment shader narrows emitting cracks, and the vertex shader raises insulating infill. See same-ROI measurements.','channel':'main-renderer','before':measurements[0]['yFresh'],'after':measurements[0]['yQuenched']}
routes={route:dict(kind='flight-scene',entry='Production Explore: Vela system, G catalog, select 脉冲炙烤熔岩星 (vela-lava), G open. Visible comparison control receives focus.',exit=f'Esc exits flight approach to canvas. Scripted flight traveled {distance:.4f} world units; after takeover, {trial["manualKey"].upper()} produced total displacement {manual:.4f} world units.',reset='After each fixed-phase pair G closes and G reopens; each new surface reports mode 0 (1 h). A second comparison also restores the original material before close.',neighbor=f'G catalog after takeover, select {trial["neighbor"]}; current target changed, Vela lava launcher/renderer readout absent.',focus='Entry focuses compare, live player clicks compare/scrub, exit focuses explore-canvas; no direct scene writes in the capture.',report=entry('trial.json'),change=change)}
manifest=dict(schema='ATLAS-NATIVE-PROOF v1',id='vela-lava',sourceCommit=source,build=build,products=products,routes=routes,frames=frames,sheet=entry('contact-sheet.jpg'))
dump('native-proof.json',manifest)
print(json.dumps(dict(build=build,products=products,measurements=measurements,scriptedTravel=distance,takeoverTravel=manual),indent=2))
lines=['# 裂壳回凝：原生飞行主景实测','',
'**隔离接线的候选构建；开发线待接线，协调员同构建独立复跑待验收。** 实拍来自完整 Explore 产物，玩法入口是 Vela 星系 G 菜单 → 脉冲炙烤熔岩星 → G，非独立预览。仪器效果和 Atlas 游戏内路线均未作为本目标范围。','',
'[带图注的对照总览](contact-sheet.jpg) · [逐图哈希清单](native-proof.json) · [实测原记录](trial.json) · [固定 ROI](roi.json)','',
'源码提交：`'+source+'`；冻结构建：`'+build+'`。共享文件的隔离接线重建方法见[源码说明](../../README.md)。','',
'| 冻结产物 | SHA-256 |','|---|---|']
for name,p in products.items():lines.append('| ['+name+']('+p['file']+') | `'+p['sha256']+'` |')
lines.extend(['','## 同机位操作前后','',
'左图为新鲜熔流，右图为同机位同一区域点按对照后的冷却盖层。框坐标是原始全视口 1200×760 的 (x,y,w,h)，不含 HUD 或飞船；汇总图加框，原图未加框、未裁切。Y′ 按 Rec.709 权重作用在截图编码上，RGB MAE 为每通道 0–255 编码差，不是辐射通量。','',
'| 巡飞进度 / 全视口原图 | 地表框 (x,y,w,h) | Y′ 鲜→冷 | RGB MAE | 差≥8 像素 | 恢复 MAE |','|---|---|---:|---:|---:|---:|'])
for m in measurements:
 lines.append(f'| {m["phase"]}% [鲜]({m["fresh"]["file"]}) / [冷]({m["quenched"]["file"]}) | {m["roiXYWH"]} | {m["yFresh"]:.3f} → {m["yQuenched"]:.3f} | {m["mae"]:.3f} | {m["pixelsChangedAtLeast8"]}/{m["pixels"]} | {m["restoreMAE"]:.3f} |')
lines.extend(['','每一组 A→B→A 的实际相机位置、四元数和视场一致；读回的材质模式和 Mesh.onAfterRender 已跟随切换。第三张恢复照只作技检负对照，不计入 8 张正式原图。','',
f'进入后焦点在对照按钮；4 轮 G 关闭和 G 重开，状态回到 1 h。解除定格后巡飞移动了 {distance:.4f} 世界单位；Esc 返回后焦点恢复到 explore-canvas，{trial["manualKey"].upper()} 接管测试位移 {manual:.4f}。G 选择同星系 {trial["neighbor"]} 后原路线和材质读值已消失。捕捉未发现页面脚本／已记录的控制台渲染错误；未测移动真机和独立 GPU。','',
'核验命令（仓库根目录，E 指本目录）：`python tools/celestial-tests/vela-lava/check-pixels.py "$E"`、`node tools/celestial-native-proof.mjs "$E/native-proof.json"`。结构／哈希门禁不等于协调员重放。'])
(evidence/'README.md').write_text('\n'.join(lines)+'\n')
