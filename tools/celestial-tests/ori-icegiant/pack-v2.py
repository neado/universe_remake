"""Package only completed native captures; never generates or paints a qualifying frame."""
from pathlib import Path
import sys,json,hashlib,shutil
from PIL import Image,ImageDraw,ImageFont
work,ev=map(Path,sys.argv[1:]); old,new=work/'cap-old',work/'cap-final'
def out(rel): p=ev/rel;p.parent.mkdir(parents=True,exist_ok=True);return p
def cp(src,rel):shutil.copyfile(src,out(rel))
def desc(rel):
 p=ev/rel
 with p.open('rb') as f: return dict(file=rel,sha256=hashlib.file_digest(f,'sha256').hexdigest())
def save(rel,obj):out(rel).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n')
def load(p):return json.loads(p.read_text())
route='deep-approach:ori-icegiant';session=load(new/'session.json');cmp=load(ev/'pixel-deltas.json')
oldrecord=load(old/'session.json');source=(work/'new-source').read_text().strip()
fn=['atlas-drift.html','explore/atlas-explore.html']; products={}
for k in fn:cp(work/'new/products'/k,'products/'+k);products[k]=desc('products/'+k)
build=hashlib.sha256(''.join(k+' '+products[k]['sha256']+'\n' for k in fn).encode()).hexdigest()
assert products=={k:{'file':'products/'+k,'sha256':v} for k,v in session['productHashes'].items()} and build==session['build']
fr=[]; controls=[];baseline=[]
caps={8:'入口全貌与北侧风暴边界',15:'全盘中景：断开的暖色云墙与南侧冷云带',25:'斜向近掠：气旋羽流与高速云丝',37:'近掠：云层明暗与晨昏线'}
for f in session['frames']:
 ph=f['phase']
 title=caps[ph]
 for state in 'ab':
  name=f'{ph}-{state}.png'; rel='frames/'+name; cp(new/name,rel); size=Image.open(ev/rel).size; assert size==(1600,900)
  cap=('{:02d}% '.format(ph)+title+' · '+('0 h' if state=='a' else '+16 h'))
  fr.append({**desc(rel),'route':route,'build':build,'origin':'game-capture','captureScope':'viewport','viewport':size,'caption':cap})
 rel=f'controls/{ph}-restored.png';cp(new/f'{ph}-restored.png',rel);controls.append(desc(rel))
 rel=f'comparison/original-{ph}.png';cp(old/f'{ph}-a.png',rel);baseline.append(desc(rel))
F='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'; big=ImageFont.truetype(F,35);small=ImageFont.truetype(F,20)
def contact(rows,rel,title,sub):
 tw,th=640,360; w=2*tw+64;h=116+len(rows)*421
 sheet=Image.new('RGB',(w,h),'#08121c');d=ImageDraw.Draw(sheet)
 d.text((20,12),title,font=big,fill='#f1deb1');d.text((22,70),sub,font=small,fill='#b2cbd0')
 for i,row in enumerate(rows):
  for j,(file,title) in enumerate(row):
   x,y=20+j*(tw+24),116+i*421
   with Image.open(ev/file) as im:sheet.paste(im.convert('RGB').resize((tw,th),Image.Resampling.LANCZOS),(x,y))
   d.text((x,y+369),title,font=small,fill='#dce6e6')
 sheet.save(out(rel),quality=90)
contact([[(f['file'],f['caption']) for f in fr[k:k+2]] for k in range(0,len(fr),2)],'contact-sheet.jpg','猎户冰巨星 · 两纬风暴','新候选 / 原生飞行主景（隔离接线） · 左 0 h / 右 +16 h · 虚构天气')
contact([[('comparison/original-'+str(p)+'.png',f'{p}% · 原版　0 h'),('frames/'+str(p)+'-a.png',f'{p}% · 返工　0 h')] for p in caps],'comparison/old-new.jpg','同机位 / 同曝光 · 原版与返工','两边均为真实原生游戏全视口缩略图 · 无裁切、后期调色或镜头重构')
cp(work/'trial.bundle','replay-source.bundle')
cp(old/'session.json','comparison/old-native-report.json')
session.update({'sourceCommit':source,'developmentBaseline':'4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303','build':build,'products':products,'pixelMeasurements':cmp,'fullResetFrames':controls,'comparison':{'leftBuild':oldrecord.get('build','see original frozen products in ../native-proof.json'),'leftFrames':baseline,'match':'position xyz, quaternion xyzw, FOV, 1600x900 1x, phase, starting epoch, renderer exposure=1.0, 0 h','report':desc('comparison/old-native-report.json')},'uninterruptedFlythrough':desc('flight.mp4')})
save('route-report.json',session)
rt={'kind':'flight-scene','entry':'Explore 古代星门 → G 天体指南 → 深蓝带环冰巨星 → G 开始实景观测。','exit':'Esc 还原玩家飞行，W 移动验证。','focus':'G 进入对照后 compare，G 关闭、Esc 退出均回 explore-canvas。','neighbor':'实际选中同星系 ori-ice，不出现本目标路线与工具。','reset':'实测 G 关闭 +16 h 后重开回 0 h；各机位实测 0 / +16 / 0 h。','report':desc('route-report.json'),'change':{'action':'定格后玩家点击切换实景对照，北纬眼墙与南纬分岔急流采样独立移动；0/+16 h 同机位像素与验证值见报告。','channel':'main-renderer','before':session['frames'][0]['before']['measured']['shearDeg'],'after':session['frames'][0]['after']['measured']['shearDeg']}}
save('native-proof.json',{'schema':'ATLAS-NATIVE-PROOF v1','id':'ori-icegiant','sourceCommit':source,'build':build,'products':products,'routes':{route:rt},'frames':fr,'sheet':desc('contact-sheet.jpg')})
