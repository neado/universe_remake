"""Analyze registered full PNGs (only derived sheet is resized)."""
import argparse,json,hashlib,math
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('--trial',required=True);p.add_argument('--roi',required=True,help='left,top,right,bottom; coordinates measured against original view');p.add_argument('--control',default='6,46,108,105');a=p.parse_args();e=a.evidence
H=lambda f:hashlib.sha256((e/f).read_bytes()).hexdigest()
def art(f):return {'file':f,'sha256':H(f)}
def emit(f,v):(e/f).write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
r=json.loads((e/'capture-report.json').read_text());assert r['ok'] and not r['pageErrors'] and not r['glErrors']
before='04-basin-east.png';after='05-basin-west.png'
def stats(s):
 box=[int(x) for x in s.split(',')];assert len(box)==4 and box[2]>box[0] and box[3]>box[1]
 rgb=[np.asarray(Image.open(e/f).convert('RGB').crop(box),dtype=float) for f in (before,after)]
 # 8-bit display-code luma, not calibrated radiance.
 Y=[v@np.array([.2126,.7152,.0722]) for v in rgb];delta=Y[1]-Y[0];ma=np.mean(np.abs(delta))
 return {'xyxy':box,'pixels':int(delta.size),'meanBefore':round(float(np.mean(Y[0])),4),'meanAfter':round(float(np.mean(Y[1])),4),'signedChange':round(float(np.mean(delta)),4),'meanAbsoluteChange':round(float(ma),4),'changedByAtLeast12CodesPercent':round(float(100*np.mean(abs(delta)>=12)),3)}
roi=stats(a.roi);control=stats(a.control);assert roi['meanAbsoluteChange']>6 and control['meanAbsoluteChange']<roi['meanAbsoluteChange']*.15,(roi,control)
q=r['checks']['fixedComparison'];assert q['cameraBefore']==q['cameraAfter'] and q['before']['opticalCamera']['pose']==q['after']['opticalCamera']['pose']
emit('photometry.json',{'sourceCommit':a.trial,'build':r['build'],'route':r['route'],'action':'按「切换实景对照」；固定原生巡飞进度 39%、机身、实际渲染光学机位与 FOV。只切换 19° 东/西局部灯光。','frames':[art(before),art(after)],'units':'8-bit display-code luma Y = .2126R + .7152G + .0722B; no linearization; not a radiometric measurement. Pixel bounds half-open from top left.','moon':roi,'skyControl':control,'readback':q,'replay':'capture-report.json'})
caps=['G 导览 · 选择卫星','进入 · 尚未开启斜照','进场 · 东灯','固定机位 · 东灯','同一机位 · 西灯','掠过盆地 · 西灯','远侧掠影 · 东灯','出场 · 回望月面','退出 · W 接管']
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
paper=Image.new('RGB',(1230,1000),(13,24,35));g=ImageDraw.Draw(paper);F=lambda n:ImageFont.truetype(font,n,index=2);g.text((26,12),'霜晶伴行卫星   /   两束斜光下的同一座陨坑',font=F(35),fill=(240,241,236));g.text((29,67),'ORI-MOON     |     原生飞行主景 · 隔离试接     |     19° 双向斜照     |     游戏内全视口原图缩略',font=F(18),fill=(145,192,198))
for i,(frame,cap) in enumerate(zip(r['frames'],caps,strict=True)):
 im=Image.open(e/frame['file']).convert('RGB');assert list(im.size)==frame['viewport'] and H(frame['file'])==frame['sha256']
 x=22+398*(i%3);y=111+290*(i//3);paper.paste(im.resize((388,244),Image.Resampling.LANCZOS),(x,y));g.text((x,y+248),f'{i+1:02d}    {cap}',font=F(18),fill=(232,231,222))
paper.save(e/'index.jpg',quality=88)
rec={'schema':'ATLAS-NATIVE-PROOF v1','id':'ori-moon','sourceCommit':a.trial,'build':r['build'],'products':{k:art('frozen/'+k) for k in r['products']},'routes':{r['route']:{'kind':'flight-scene','entry':'Explore → ancient-gate → G 天体导览 → 霜晶伴行卫星 → 开始实景观测，原生星体网格达到 25,425 顶点。','exit':'返回飞行并接管按钮、另一次 Escape 均结束巡飞，回到原星系 chase；W 由玩家推进。','reset':'先切至西灯，G 关闭再 G 重开，回东灯；离开路线、进入邻居、再走该路线，亦恢复东灯。','neighbor':'同星系母体 ori-ice 实际进入导览巡飞，未出现 ori-moon 控件/路线。','focus':'开始/重开后 compare 获取焦点，G 关闭回 launch；接管返回 explore-canvas。','change':{'channel':'main-renderer','action':'固定机位/同区域，玩家点击实景对照；下值是月面 ROI 平均亮度（8 位显示码）。','before':roi['meanBefore'],'after':roi['meanAfter']},'report':art('photometry.json')}},'frames':[{k:v for k,v in f.items() if k!='state'} for f in r['frames']],'sheet':art('index.jpg')}
emit('native-proof.json',rec);print(json.dumps({'roi':roi,'control':control,'build':r['build']},indent=2))
