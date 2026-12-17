"""Package successful real Explore replay. Does not alter the original images.
Usage: python3 tools/celestial-tests/arr-belt/package-proof.py STAGE_DIR RUN/arr-belt SOURCE_SHA NEW_EVIDENCE_DIRECTORY
Requires Pillow, numpy; the named build is verified independently by the stock gate.
"""
import hashlib,json,shutil,sys,re
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
stage,run,source,dest=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],Path(sys.argv[4])
assert re.fullmatch(r'(?:[a-f0-9]{40}|[a-f0-9]{64})',source)
dest.mkdir(parents=True,exist_ok=False)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def obj(name):return {'file':name,'sha256':sha(dest/name)}
def copy(p,n):
    out=dest/n;out.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,out);return obj(n)
def data(n,x):
    (dest/n).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n');return obj(n)
products={n:copy(stage/'dist'/n,'frozen/'+n) for n in ['atlas-drift.html','explore/atlas-explore.html']}
build=hashlib.sha256(''.join(f"{n} {v['sha256']}\n" for n,v in products.items()).encode()).hexdigest()
route='deep-approach:arr-belt';trial=json.loads((run/'trial.json').read_text())
assert trial['id']=='arr-belt' and not trial['errors'] and trial['neighbor']=='arr-desert'
assert trial['railDelta']>1 and trial['reset']['measured']['exposedFaces']==0 and trial['returned']['measured']['exposedFaces']==0
assert trial['buttonExit']['active']==trial['exit']['active']=='explore-canvas'
x,y,w,h=135,170,64,64
boxes=[];frames=[];ctrl=[];summ=[];font=ImageFont.truetype('DejaVuSans.ttf',16);head=ImageFont.truetype('DejaVuSans-Bold.ttf',19)
sheet=Image.new('RGB',(960,4*344+47),'#10151c');d=ImageDraw.Draw(sheet);d.text((10,12),'OCHRE QUARRY / native flight  |  left: intact rind   /   right: exposed breccia',font=head,fill='white')
for i,row in enumerate(trial['frames']):
    phase=row['phase'];assert phase==[8,29,56,83][i];a,b,c=row['before'],row['after'],row['restore']
    assert a['camera']==b['camera']==c['camera'] and a['phase']==b['phase']==c['phase']
    assert [t['measured']['exposedFaces'] for t in (a,b,c)]==[0,10,0]
    pair=[];imgs=[]
    for j,kind in enumerate(('rind','section','restored')):
        n=f"{'controls' if j==2 else 'frames'}/{phase:02d}-{kind}.png"
        shot=copy(run/row[['fileA','fileB','controlFile'][j]],n)
        with Image.open(dest/n) as im:
            assert im.format=='PNG' and im.size==(1280,800)
            raw=im.convert('RGB');pair.append(np.asarray(raw.crop((x,y,x+w,y+h)),dtype=np.int16))
            if j!=2:imgs.append(raw.resize((478,299),Image.Resampling.LANCZOS))
        label={'rind':'intact ochre rind','section':'exposed clasts and vein','restored':'restored rind (noise control)'}[kind]
        imrec=dict(**shot,caption=f"Rail {phase}%: {label}",origin='game-capture',captureScope='viewport',route=route,build=build,viewport=[1280,800])
        (frames if j<2 else ctrl).append(imrec)
    p,q,r=pair; mae=float(abs(p-q).mean());noise=float(abs(p-r).mean());delta=abs(p-q).max(axis=2)
    assert mae>20 and noise<3 and (delta>=12).sum()>2000
    lum=np.array([.2126,.7152,.0722]);Y0=float((p@lum).mean());Y1=float((q@lum).mean())
    rec={'phase':phase,'roi_xywh':[x,y,w,h],'pixels':4096,'rind_mean_Y_code':round(Y0,6),'section_mean_Y_code':round(Y1,6),'Y_difference':round(Y1-Y0,6),'RGB_MAE':round(mae,6),'pixels_channel_delta_ge12':int((delta>=12).sum()),'restored_RGB_MAE':round(noise,6),'restored_max_channel_difference':int(abs(p-r).max()),'held_camera':a['camera'],'raw_before':frames[-2]['file'],'raw_after':frames[-1]['file'],'raw_restored':ctrl[-1]['file'],'visible_cap_counts':[0,10,0]}
    boxes.append(rec)
    for j,im in enumerate(imgs):
        ox,oy=j*480,47+i*344;sheet.paste(im,(ox,oy));d.rectangle((ox+int(x*478/1280),oy+int(y*299/800),ox+int((x+w)*478/1280),oy+int((y+h)*299/800)),outline='#f4c65c',width=2)
        d.text((ox+8,oy+306),f"Rail {phase:02}% | {['rind','section'][j]} | ROI Y': {[Y0,Y1][j]:.2f} / 255",font=font,fill='white')
sheet.save(dest/'contact-sheet.jpg',quality=91)
samples=data('trial.json',trial); metrics=data('paired-pixels.json',{'metric':'Absolute difference in encoded, uncalibrated 8-bit RGB. Y code is dot([R,G,B],[.2126,.7152,.0722]), not physical luminance. x,y from upper left. Controls are extra originals, not counted as new observation scenarios.','roi':[x,y,w,h],'pairs':boxes,'controls':ctrl})
original_note=("证据沿用同一冻结构建前轮捕获的原始 PNG；完整复跑时从新帧缓冲区读取每一图的固定 ROI，逐字节与保留原图核对，未换图。" if trial.get("retainedOriginalsVerified") else "画面直接来自本轮冻结构建运行。")
report=f'''# 实测：赭石小行星采矿带（飞行主景）

实际入口：Explore 正式单文件游戏，以 ?system=arrakis-dune 选择星系，G 打开天体目录，点击赭石小行星采矿带，再按 G 打开实景观测。唯一登记路线：`{route}`。无组件页、参考图、调试路由或仪器帧。玩家拖动「巡飞机位」定格，再点击「切换实景对照」。观测器未暴露；可见改变来自渲染岩体的真实网格，不是 HUD 文字。

- {original_note}
- 同机位测量：每组 A→B→A 的相机 3 坐标、4 元数、FOV 和时间轴位置不变；真实绘制网格换成剖面，启用面数 0→10→0（全景模型总数，不代表十个同时在视口内）。岩体 ROI 原图左上角起 (135,170)，64×64 像素，避开按钮、星光、飞船；下表对照真实原图，黄色框仅叠在汇总图上。
- 重开与焦点：每组结束连按 G 关闭再打开，实际回到风化壳。进入焦点 compare；Esc 离开并将焦点交回 explore-canvas。之后进入同星系 arr-desert，观察 HUD 已隐藏且无目标路由；先关目录，以无遮挡邻居飞行场景核对；再点「天体导览」返回 arr-belt 重开为 0 个外露面，点击原生退出按钮再次回到游戏画布。
- 运动：在 29% 机位释放定格后随原生轨迹前进，再定格比较真实相机；位置移动 {trial['railDelta']:.4f} 游戏单位（不是静止飞船的 getFlightVector）。Esc 后实按 {trial['manualKey'].upper()}，两次读取自由飞行位移 {np.linalg.norm(np.array(trial['manual1']['flight']['position'])-np.array(trial['manual0']['flight']['position'])):.4f} 游戏单位。浏览器 {trial['browser']}，记录到的页面异常：{len(trial['errors'])}。
- 每行屏幕亮度表示编码后 Y' (0–255)，不是辐亮度或成分观测。MAE 为每像素每通道绝对差的均值。「变化」为至少一通道绝对变化 ≥12 的像素数。

| 轨迹机位 | A 原图 | B 原图 | A→B 平均 Y' | ΔY' | RGB MAE | 变化/4096 | 回切 A 的 RGB MAE |
|---:|---|---|---:|---:|---:|---:|---:|
'''
for b in boxes:
    report+=f"| {b['phase']}% | [风化壳]({b['raw_before']}) | [角砾剖面]({b['raw_after']}) | {b['rind_mean_Y_code']:.3f} → {b['section_mean_Y_code']:.3f} | {b['Y_difference']:+.3f} | {b['RGB_MAE']:.3f} | {b['pixels_channel_delta_ge12']} | {b['restored_RGB_MAE']:.3f} |\n"
report+='\n[原始运行记录](trial.json) · [固定 ROI 重算结果及四张回切控制图的哈希](paired-pixels.json) · [图注板](contact-sheet.jpg)\n'
(dest/'report.md').write_text(report)
routes={route:{'kind':'flight-scene','entry':'Native Explore Arrakis system → G catalog → exact arr-belt item → G → focus compare.','exit':'Esc ended dive, hid HUD, returned to canvas; also repeated using native exit button.','reset':'G close/reopen after each held pair reset mode to 0 and reactivated surface geometry.','neighbor':'Esc → G → arr-desert: HUD hidden and route empty. After closing the catalog verified hidden target HUD; reopened catalog via native guide button → arr-belt: exact route and 0 exposed faces.','focus':'Native compare on entry and reopen; explore-canvas after Escape and exit button.','report':obj('report.md'),'change':{'channel':'main-renderer','action':'Hold four actual native rail cameras; toggle the quarry button to swap surface mesh ends for modeled breccia caps.','before':0,'after':10,'unit':'visible section meshes across the field; per-camera RGB deltas in report.'}}}
manifest=dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-belt',sourceCommit=source,build=build,products=products,routes=routes,frames=frames,sheet=obj('contact-sheet.jpg'),trial=samples,metrics=metrics)
data('native-proof.json',manifest)
idx=f'''# 赭石小行星采矿带：原生游戏实拍（飞行主景）

**待协调员正式接线与同构建独立验收。** 8 张原生全视口 PNG（4 个不同真实机位、每机位一对），另 4 张回切控制原图单列，不计为新场景。没有使用组件图或参考图。

[带图注的对照板](contact-sheet.jpg) · [逐机位测量和操作记录](report.md) · [可复核清单](native-proof.json) · [含控制图的数值和哈希](paired-pixels.json) · [源码与重放说明](../../README.md)

候选源码 `{source}` + [唯一共享注册表补丁](../../coordinator-wiring.patch)。冻结构建 `{build}`。以下八图均为 **{route} / 此构建 / 1280×800**。逐图完整元数据同时在 native-proof.json。

- [Atlas 冻结产物](frozen/atlas-drift.html) SHA-256 `{products['atlas-drift.html']['sha256']}`
- [Explore 冻结产物](frozen/explore/atlas-explore.html) SHA-256 `{products['explore/atlas-explore.html']['sha256']}`

| 原始全视口图 | SHA-256 |
|---|---|
'''
for f in frames:idx+=f"| [{f['caption']}]({f['file']}) | `{f['sha256']}` |\n"
idx+='\n![原生游戏四组岩面/剖面对照](contact-sheet.jpg)\n';(dest/'README.md').write_text(idx)
print(build);[print(b['phase'],b['RGB_MAE'],b['restored_RGB_MAE']) for b in boxes]
