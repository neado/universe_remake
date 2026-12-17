from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,hashlib,math,shutil,sys,subprocess
import numpy as np
W=Path('work');root=W/'docs/celestial/vela-belt/evidence/fracture-v2';root.mkdir(parents=True,exist_ok=True)
old=W/'docs/celestial/vela-belt/evidence/native';rawDir=Path('final/vela-belt'); cdir=Path('clip/vela-belt');raw=json.loads((rawDir/'trial.json').read_text());oldRaw=json.loads((old/'trial.json').read_text());oldProof=json.loads((old/'native-proof.json').read_text());source=sys.argv[1];baseline='4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303'
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def artifact(n):return {'file':n,'sha256':h(root/n)}
def dump(n,x):(root/n).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
products={};stats={};edits={};frames=[]
for n in ['atlas-drift.html','explore/atlas-explore.html']:
 dest=root/'products'/n;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(W/'dist'/n,dest);products[n]=artifact('products/'+n)
build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in products.items()).encode()).hexdigest()
route='deep-approach:vela-belt';font=lambda sz:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',sz)
def board(title,sub):
 im=Image.new('RGB',(1280,4*382+95),'#0b141c');dr=ImageDraw.Draw(im)
 dr.text((16,9),title,font=font(31),fill='#e7ebed');dr.text((17,57),sub,font=font(19),fill='#9ab4bf');return im
ab=board('船帆座残骸内带 / 发射前缘的两种形态','左：Hα 氢丝与结团     右：[O III] 稀疏的外侧薄弧      每行仅切换游戏主景的谱线显示')
cmp=board('同一条巡飞航线 / 旧版与新版','左：旧版连续褶面     右：新版断裂激波      配对视口、相机四元数、视场和巡飞相位相同')
def cell(sheet,i,j,file,label):
 im=Image.open(file).convert('RGB').resize((620,349),Image.Resampling.LANCZOS);x=14+j*634;y=91+i*382;sheet.paste(im,(x,y));ImageDraw.Draw(sheet).text((x+2,y+350),label,font=font(18),fill='#cedde3')
def pixels(p):
 im=Image.open(p);assert im.size==(1600,900);return np.asarray(im.convert('RGB')).astype('int16')
def measurement(a,b,box):
 l,t,r,d=box;A=a[t:d,l:r,:];B=b[t:d,l:r,:];delta=abs(A-B).max(axis=2)
 return dict(box=box,pixels=int(delta.size),over12=int((delta>12).sum()),maxDelta=int(delta.max()),meanRGB_A=A.mean((0,1)).round(3).tolist(),meanRGB_B=B.mean((0,1)).round(3).tolist())
def frame(n,file,caption):
 shutil.copyfile(file,root/n);frames.append({**artifact(n),'caption':caption,'route':route,'build':build,'origin':'game-capture','captureScope':'viewport','viewport':[1600,900]})
frame('00-arrival.png',rawDir/'arrival.png','目录默认进场 · 未打开主景对照时的氢发射前缘')
for i,(f,g) in enumerate(zip(raw['frames'],oldRaw['frames'])):
 phase=f['phase'];a=rawDir/f'{phase}-a.png';b=rawDir/f'{phase}-b.png';c=rawDir/f'{phase}-restored.png';on=f'{i+1:02}-hydrogen.png';op=old/on
 assert f['before']['camera']==g['before']['camera'] and len(f['before']['camera'])==8,(phase,f['before']['camera'],g['before']['camera'])
 assert h(op)==next(o['sha256'] for o in oldProof['frames'] if o['file']==on)
 aa,bb,cc,oo=map(pixels,[a,b,c,op]);box=(175,280,630,570)
 pair=measurement(aa,bb,box);restore=measurement(aa,cc,box);assert pair['over12']>150 and restore['over12']==0,(phase,pair,restore)
 stats[str(phase)]={'pair':pair,'restored':restore}
 edits[str(phase)]={**measurement(oo,aa,box),'oldFile':'../native/'+on,'oldSHA256':h(op),'newFile':on,'camera':f['before']['camera'],'oldCamera':g['before']['camera']}
 assert edits[str(phase)]['over12']>100
 for j,(img,species) in enumerate([(a,'hydrogen'),(b,'oxygen')]):
  n=f'{i+1:02}-{species}.png';label=f'巡飞 {phase}% / '+('氢丝与亮结' if not j else '氧线断弧与暗隙');frame(n,img,label);cell(ab,i,j,img,label)
 cell(cmp,i,0,op,f'{phase}% · 旧褶面');cell(cmp,i,1,a,f'{phase}% · 新氢丝')
 f.update(pathA=on,pathB=f'{i+1:02}-oxygen.png',control='same-camera restore; not counted',comparison=stats[str(phase)])
ab.save(root/'contact-sheet.jpg',quality=91);cmp.save(root/'old-v-new.jpg',quality=91)
shutil.copyfile(cdir/'uninterrupted.webm',root/'continuous.webm')
clip=json.loads((cdir/'clip.json').read_text());clip['metadata']=json.loads(subprocess.check_output(['ffprobe','-loglevel','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames','-of','json',str(root/'continuous.webm')]))
clip['artifact']=artifact('continuous.webm');assert float(clip['metadata']['streams'][0]['nb_read_frames'])>=10
raw.update(build=build,developmentBaseline=baseline,sourceCommit=source,oldSourceCommit=oldProof['sourceCommit'],oldBuild=oldProof['build'],oldVsNew=edits,continuous=clip,width=1600,height=900);dump('trial.json',raw)
q=stats['8']['pair'];r={'kind':'flight-scene','entry':'游戏 G 目录选择船帆座残骸内带，默认出现 Hα 断裂冲击前缘；G 打开冻结/对照。','exit':'Esc 退出，原生舰船接管。','reset':'四组 A/B/A 和 G 开关重开，均恢复默认谱线。','focus':'对照获得焦点，Esc 后为 explore-canvas。','neighbor':'同系 '+raw['neighbor']+' 不挂载主景对照。','report':artifact('trial.json'),'change':{'channel':'main-renderer','action':'巡飞 8% 定格，切换谱线；固定 455×290 像素框的平均红通道（0–255）','before':q['meanRGB_A'][0],'after':q['meanRGB_B'][0]}}
dump('native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='vela-belt',sourceCommit=source,developmentBaseline=baseline,build=build,products=products,routes={route:r},frames=frames,sheet=artifact('contact-sheet.jpg')))
def dist(a,b):return math.dist(a['flight']['position'],b['flight']['position'])
(root/'README.md').write_text(f"""# 船帆座 · 断裂的激波前缘

[旧版／新版同机位](old-v-new.jpg) · [新版 Hα／氧线同机位](contact-sheet.jpg) · [连续原生飞行录像](continuous.webm) · [9 张完整原图与哈希](native-proof.json) · [相机、测量区域和逐组读数](trial.json)

**飞行主景，非观测仪或预览。** 以前是一条贯穿画面的亮带，现在默认飞入的是多组断开的氢发射丝，前后相交、局部聚成亮结，保留暗隙和 440 块原带内碎岩。切到氧线，显示独立的稀疏外侧前缘；不是氢层原地换色。两条脉冲喷流在这一目标的谱线显示中保留较低亮度，不改变视口曝光。

**对照。** 旧图来自[上版证据](../native/README.md)，新版逐组核对原图 SHA 和相机位置/四元数/FOV，对照均为同分辨率、默认质量、同一原生巡飞轨迹，汇总中旧图不计新版数量。每个谱线 A/B/A 则使用同一新版产品并冻结无关时间和视角。8% 机位的无 HUD 框 (175,280)–(630,570)，面积 131,950 像素；新版氢线→氧线平均红通道 {q['meanRGB_A'][0]}→{q['meanRGB_B'][0]}，{q['over12']:,} 像素最大通道变化 >12/255。该框旧氢线与新氢线之间 {edits['8']['over12']:,} 像素超过同阈值，旧/新差包含设计的喷流退光，不将整幅差值归给细丝。四个机位恢复氢线后的同框最大通道残差为 {[v['restored']['maxDelta'] for v in stats.values()]}。数据是游戏显示值，不是船帆座天体物理光度。

**航线。** 打开对照前已看见新结构（00-arrival）。软件渲染巡飞实测 {dist(raw['flight0'],raw['flight1']):.2f} 游戏单位，Esc 后回到飞行画布、按 {raw['manualKey'].upper()} 接管，记录位移 {dist(raw['manual0'],raw['manual1']):.2f}。G 再开复位，同系统 {raw['neighbor']} 不串线；无页面错误。录像是单次没剪断的浏览器游戏画布直录，与 1600×900 全视口原图分开：896×504，{clip['metadata']['streams'][0]['nb_read_frames']} 帧，录像前后位移 {dist(clip['clipStart'],clip['clipEnd']):.2f}；软件 GPU 的帧率不代表真机帧率。

**重放。** 源码 `{source}`；最新集成底版 `{baseline}`；见[构建步骤](../../README.md#v2--断裂激波弧与丝网旧版记录保留不计入新版)。Atlas `{products['atlas-drift.html']['sha256']}`，Explore `{products['explore/atlas-explore.html']['sha256']}`。将两个冷构建文件在证据目录的 products/ 中按键名放好，运行 `node tools/celestial-native-proof.mjs docs/celestial/vela-belt/evidence/fracture-v2/native-proof.json`。产品不重复提交。原版证据核查仅验文件；缺少有认证的完整 Git 工作树，未通过原版 guard；待协调员独立复跑及画质审看。未测真机 GPU、触屏或渲染上下文恢复。

""")
print(json.dumps({'stats':stats,'oldNew':edits,'build':build,'clip':clip['metadata']},ensure_ascii=False))
