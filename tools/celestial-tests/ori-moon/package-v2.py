"""Build #55 handoff, from raw native frames and capture reports. Do not retouch or crop captures."""
import argparse,json,hashlib
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('--source',required=True);a=p.parse_args();e=a.evidence
def read(f):return json.loads((e/f).read_text())
def digest(f):return hashlib.sha256((e/f).read_bytes()).hexdigest()
def art(f):return dict(file=f,sha256=digest(f))
def dump(f,obj):(e/f).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
r=read('capture-report.json');old=read('comparison/capture-report.json');video=read('video-report.json')
for run in [r,old,video]:
 assert run.get('ok') and not run['glErrors'] and not run['pageErrors'],run.get('error')
assert len(r['frames'])==10 and len({f['sha256'] for f in r['frames']})==10
assert video['build']==r['build'] and video['checks']['continuousFlythrough']['sha256']==digest('flythrough.mp4')
before='06-basin-east.png';after='07-basin-west.png'
def luma(f):return np.asarray(Image.open(e/f).convert('RGB'),dtype=float)@np.array([.2126,.7152,.0722])
left,right=luma(before),luma(after)
def stats(box):
 x0,y0,x1,y1=box;aa,bb=left[y0:y1,x0:x1],right[y0:y1,x0:x1]
 return dict(xyxy=box,pixels=aa.size,before=round(float(aa.mean()),4),after=round(float(bb.mean()),4),signedDelta=round(float((bb-aa).mean()),4),meanAbsoluteDelta=round(float(np.abs(bb-aa).mean()),4))
inner=stats([448,310,474,384]);outer=stats([369,310,395,384]);control=stats([7,58,72,95])
assert inner['signedDelta']< -15 and outer['signedDelta']>30 and control['meanAbsoluteDelta']<3
q=r['checks']['fixedComparison'];assert q['cameraBefore']==q['cameraAfter'] and q['before']['opticalCamera']['pose']==q['after']['opticalCamera']['pose']
assert q['before']['westWallDirect']-q['after']['westWallDirect']>.35
def count(f):
 s=luma(f)[295:423,340:715];return dict(xyxy=[340,295,715,423],sampleCount=s.size,p99=round(float(np.percentile(s,99)),3),over245Pct=round(float(np.mean(s>=245)*100),4))
report={'build':r['build'],'sourceCommit':a.source,'route':r['route'],'kind':'flight-scene','units':'8-bit display-code luminance (.2126R+.7152G+.0722B); half-open bounds on original 1120×704 viewport, no scientific radiance claim','frames':[art(before),art(after)],'action':'19° east lamp to 19° west via player compare button, held native 39% camera; same mesh, albedo and renderer ACES exposure 1.0.','innerScarp':inner,'outerFaceOfSameWall':outer,'skyControl':control,'fixedComparison':q,'basinRange':{f:count(f) for f in [before,after]},'interactions':r['checks']}
dump('measurements.json',report)
# The movie run records the boot/setup PNGs in a scratch directory, not in the scientific frame set.
# Keep all continuous video timestamps/poses but do not leave dangling scratch-frame references.
if 'frames' in video:
 video.pop('frames');video['file']='flythrough.mp4';video['scope']='Uncut native compositor stream only; setup navigation was not included in the requested flight segment.';dump('video-report.json',video)
pairs=[]
for key in ['03-entrance.png','04-mid.png','05-close.png']:
 x=next(f for f in old['frames'] if f['file']==key);y=next(f for f in r['frames'] if f['file']==key)
 oc,nc=[v['state']['optics'] for v in [x,y]];assert oc['phase']==nc['phase'] and oc['rangeR']==nc['rangeR'] and oc['pose'][-1]==nc['pose'][-1]==39 and x['state']['lamp']==y['state']['lamp'] and x['viewport']==y['viewport']
 def targetpos(cam):
  # Camera-space centre from the actual inverse camera quaternion.
  t=np.array(cam['center'])-np.array(cam['pose'][:3]);axis=-np.array(cam['pose'][3:6]);q=cam['pose'][6]
  return t+2*np.cross(axis,np.cross(axis,t)+q*t)
 u,v=targetpos(oc),targetpos(nc);err=float(np.linalg.norm(v-u));assert err<.001,(err,key)
 pairs.append({'old':art('comparison/'+key),'new':art(key),'oldBuild':old['build'],'newBuild':r['build'],'route':r['route'],'mode':'E, 19°','preset':'perf, device scale 1, 1120×704, FOV 39°, ACESFilmicToneMapping exposure=1.0, unmodified local survey optics','phase':oc['phase'],'rangeMoonRadii':oc['rangeR'],'oldOptics':oc,'newOptics':nc,'actualCentreInCameraSpaceOld':u.tolist(),'actualCentreInCameraSpaceNew':v.tolist(),'cameraRelativeCentreDifferenceWorldUnits':err})
dump('comparison.json',{'pairs':pairs,'registration':'Same target-fixed camera path, position, framing, FOV, slider phase, light, native renderer exposure and quality. Planet and ship are travelling, so absolute galactic translations are reported, not treated as invariant. No image registration, resizing, cropping or post-processing on originals.'})
F='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';font=lambda n:ImageFont.truetype(F,n,index=2)
def sheet(name,title,subtitle,rows,cols):
 w=360;h=226;margin=22;gap=14;rh=275
 canvas=Image.new('RGB',(2*margin+cols*w+(cols-1)*gap,110+rh*((len(rows)+cols-1)//cols)),(18,26,33));d=ImageDraw.Draw(canvas)
 d.text((margin,12),title,font=font(31),fill=(241,236,222));d.text((margin,59),subtitle,font=font(16),fill=(153,193,205))
 for i,(name_,label) in enumerate(rows):
  im=Image.open(e/name_).convert('RGB');assert im.size==(1120,704)
  x=margin+(i%cols)*(w+gap);y=94+(i//cols)*rh;canvas.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y));d.text((x,y+h+4),label,font=font(15),fill=(224,222,212))
 canvas.save(e/name,quality=91)
caps=['G 导览 · 选择目标','入场 · 尚未开启工作灯','东灯 10% · 入口全貌','东灯 28% · 中距侧掠','东灯 50% · 最近点和中央峰','东灯 39% · 持定内坑壁','西灯 39% · 原机位阴影反向','西灯 62% · 远壁掠缘','东灯 77% · 远侧及母星','接管 · W 前进 / 追尾']
sheet('native-contact.jpg','霜晶伴行卫星  /  肘形断崖盆地','游戏原生飞行主景 · 十张完整视口缩略 · 开发版隔离试接 · 原始图与哈希见清单',[(f['file'],label) for f,label in zip(r['frames'],caps,strict=True)],3)
sheet('comparison-contact.jpg','三个机位，同一座卫星','每行左旧右新 · 实际原生飞行主景 · 同一目标系机位/距离/东灯/曝光/预设 · 无对图软件变形',[(p_[which]['file'],s+'  '+label) for p_,label in zip(pairs,['10% · 入口','28% · 中距','50% · 最近点']) for which,s in [('old','旧'),('new','新')]],2)
routes={r['route']:{'kind':'flight-scene','entry':'Explore/远古星门 → G 天体导览 → 霜晶伴行卫星 → 开始实景观测；compare 获取焦点。','exit':'「返回飞行并接管」及重进后的 Esc 都测试，回原星系 chase/canvas。','reset':'西灯下 G 关闭再 G 开启恢复东灯；离开、实际进入邻居后再进入原目标也恢复东灯。','neighbor':'进入同星系 ori-ice，各原生灯光按钮及 ori-moon 路线均消失。','focus':'开始与 G 重开分别聚焦 compare，G 关闭回 launch，退出回 explore-canvas，W 改变飞船位置。','change':{'channel':'main-renderer','action':'固定位姿，点击对照：同一西壁内坡的原图平均亮度（8 位显示码）。','before':inner['before'],'after':inner['after']},'report':art('measurements.json')}}
dump('native-proof.json',{'schema':'ATLAS-NATIVE-PROOF v1','id':'ori-moon','sourceCommit':a.source,'build':r['build'],'products':{k:art('frozen/'+k) for k in r['products']},'routes':routes,'frames':[{k:v for k,v in f.items() if k!='state'} for f in r['frames']],'sheet':art('native-contact.jpg')})
print(json.dumps({'wall':inner,'reverseFace':outer,'control':control,'cameraDiffs':[p['cameraRelativeCentreDifferenceWorldUnits'] for p in pairs]},indent=2))
