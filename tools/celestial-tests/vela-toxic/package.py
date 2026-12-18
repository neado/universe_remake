"""Package genuine player-route capture images and verify measurement/route agreement (not a renderer).
Use: python package.py NEW_CAPTURE BASE_CAPTURE MOVIE_CAPTURE EVIDENCE
Encode MOVIE_CAPTURE into EVIDENCE/cold-flyby.mp4 + film-time.json first.
"""
from pathlib import Path
from PIL import Image,ImageFont,ImageDraw
import numpy as np
import math,json,hashlib,shutil,sys
new,old,movie,dst=[Path(x) for x in sys.argv[1:5]]
def jpath(p):return json.loads(p.read_text())
def dump(p,o):p.write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def obj(p):return dict(file=str(p.relative_to(dst)),sha256=digest(p))
copy=shutil.copyfile
for n in ['frames','controls','baseline']:(dst/n).mkdir(parents=True,exist_ok=True)
key='deep-approach:vela-toxic'
source='cea43a566efb8bbf0032f125574911465de50a00c20769ab225cf9332179647d'
dev='dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0'
caps={
'02-cold':'01｜普通入口：无需二次 G，云墙随天体直接出现',
'03-mid':'02｜迎面飞近：星面斜向破卷波包与翡翠下层',
'04-pass':'03｜自然继续巡飞：贴近外沿、云带摄影距离缩短',
'05-front-at-zero':'04｜机位 35%：冻结模型 0 时，亮脊与背风槽',
'06-front-at-three':'05｜同机位 +3 模型时：云墙前移且卷折',
'07-front-at-zero':'06｜机位 54%：在背光侧重看较暗的云顶',
'09-default-again':'07｜关闭对照：恢复本体默认云层，继续巡飞',
'10-depart':'08｜机位 72%：出境至返航方向'}
for stem in caps:copy(new/'frames'/f'{stem}.png',dst/'frames'/f'{stem}.png')
for f in ['noise','undo']:copy(new/'controls'/f'{f}.png',dst/'controls'/f'{f}.png')
for f in ['01-guide','11-manual','12-neighbor','08-front-at-three','10a-leeward']:copy(new/'frames'/f'{f}.png',dst/'controls'/f'{f}.png')
for n in ['02-cold','03-mid','04-pass']:copy(old/'frames'/f'{n}.png',dst/'baseline'/f'{n}.png')
for tag,p in [('route-log',new),('baseline/route-log',old),('flight-log',movie)]:copy(p/'route-log.json',dst/(tag+'.json'))
def dat(p):return np.asarray(Image.open(p).convert('RGB')).astype(np.int16)
def measured(a,b,roi):
 x,y,w,h=roi;v=np.abs(dat(a)[y:y+h,x:x+w]-dat(b)[y:y+h,x:x+w]);return {'xywh':roi,'pixels':h*w,'meanAbsChannelDeltaOf255':round(float(v.mean()),6),'maxChannelOver8Pixels':int((v.max(2)>8).sum()),'maxAbs':int(v.max())}
n={e['label']:e for e in jpath(new/'route-log.json')['notes']};o={e['label']:e for e in jpath(old/'route-log.json')['notes']}
def f(s):return dst/'frames'/f'{s}.png'
a,b=f('05-front-at-zero'),f('06-front-at-three'); roi=(680,330,400,275)
ab=measured(a,b,roi);aa=measured(a,dst/'controls/noise.png',roi);ar=measured(a,dst/'controls/undo.png',roi)
assert ab['meanAbsChannelDeltaOf255']>aa['meanAbsChannelDeltaOf255']+4 and ab['maxChannelOver8Pixels']>10000 and ar['meanAbsChannelDeltaOf255']<1
assert n['A35']['pose']==n['B35']['pose']==n['Restored35']['pose']
aaR=n['A35']['readout'];bbR=n['B35']['readout'];rrR=n['Restored35']['readout'];assert aaR==rrR and aaR['geometryId']!=bbR['geometryId']
w=math.dist(n['exit']['position'],n['manual']['position']);assert w>.4
obs=jpath(movie/'route-log.json')['notes'];act=[e for e in obs if e['dive']];assert all(e['readout']['deck'] and e['readout']['mode']==0 and not e['compareVisible'] for e in act) and not obs[-1]['dive']
filmTime=jpath(dst/'film-time.json')['encoded']
cold=[]
for name,stage in [('02-cold','cold-entry'),('03-mid','cold-17'),('04-pass','cold-35')]:
 pos=math.dist(n[stage]['position'],o[stage]['position']);fov=abs(n[stage]['probe']['fov']-o[stage]['probe']['fov'])
 cold.append({'frame':name,'positionErrorWorldUnits':pos,'fovErrorDegrees':fov})
mid=cold[0];assert mid['positionErrorWorldUnits']<1e-5 and mid['fovErrorDegrees']<1e-5
mid['region']=measured(dst/'baseline/02-cold.png',f('02-cold'),(480,246,218,150));assert mid['region']['meanAbsChannelDeltaOf255']>3
metrics={'method':'Mean absolute per-channel byte delta and count of pixels with any channel strictly >8/255. No UI, ship or stars in the measurement rectangle. Controls A/A and A/B/A from untouched full-frame PNGs. XYZ/quaternion/FOV from the held native camera.','sameCamera35':{'source':[obj(a),obj(b),obj(dst/'controls/noise.png'),obj(dst/'controls/undo.png')],'A/B':ab,'A/A noise':aa,'A/B/A return':ar,'pose':n['A35']['pose'],'before':aaR,'after':bbR,'returned':rrR},'sameCamera54':{'A/B':measured(f('07-front-at-zero'),dst/'controls/08-front-at-three.png',(780,390,280,245)),'pose':n['A54']['pose']},'coldControl':{'base':dev,'baseExplore':'279046b5abddb0489e300e8238d56c9758e4293b5743b6db01aec3d48471fba5','frames':cold},'Wtakeover':{'from':n['exit']['position'],'to':n['manual']['position'],'distanceWorldUnits':w},'coldMovie':{'duration':filmTime['duration'],'frames':filmTime['nb_read_frames'],'routeSamples':len(act),'sampledPathWorldUnits':sum(math.dist(x['position'],y['position']) for x,y in zip(act,act[1:])),'exitCamera':obs[-1]['camera']},'neighbor':n['neighbor'],'reopen':n['reopen'],'reentry':n['fresh-visit'],'escape':n['escape-from-closed']}
dump(dst/'metrics.json',metrics)
fontfile='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
def font(px):return ImageFont.truetype(fontfile,px,index=2)
def board(files,titles,pathname,heading,sub):
 W,H=500,322;nr=(len(files)+1)//2;canvas=Image.new('RGB',(2*W+36,99+nr*(H+43)),(13,22,29));draw=ImageDraw.Draw(canvas)
 draw.text((13,8),heading,font=font(27),fill='#eed297');draw.text((15,55),sub,font=font(17),fill='#bccbd4')
 for i,(p,t) in enumerate(zip(files,titles)):
  x=12+(i%2)*(W+12);y=98+(i//2)*(H+43);im=Image.open(p);im.thumbnail((W,H),Image.Resampling.LANCZOS);canvas.paste(im,(x,y));draw.text((x,y+H+3),t,font=font(17),fill='#ebf2f2')
 canvas.save(pathname,quality=89,optimize=True)
board([f(s) for s in caps],list(caps.values()),dst/'contact.jpg','VELA  /  翡翠浓雾星：云墙怎样破卷？','隔离冻结游戏实拍 · 飞行主景详见 8 张 1120×720 原图；此板仅为缩略导航。')
bs=['02-cold','03-mid','04-pass']; pairs=[p for s in bs for p in [dst/'baseline'/f'{s}.png',f(s)]]
board(pairs,[f'{i+1} / {tag}' for i,s in enumerate(bs) for tag in ('原开发基线：普通巡飞','候选主景：普通巡飞')],dst/'default-vs-base.jpg','不按第二次 G：相同普通航线的前后对照','左：原开发基线 · 右：新冻结构建 · 未裁切原图在 baseline/ 和 frames/，仅右列计入候选。')
prod={p:obj(dst/'products'/p) for p in ['atlas-drift.html','explore/atlas-explore.html']};build=hashlib.sha256(''.join(p+' '+d['sha256']+'\n' for p,d in prod.items()).encode()).hexdigest()
frames=[{**obj(f(s)),'origin':'game-capture','captureScope':'viewport','viewport':list(Image.open(f(s)).size),'caption':c,'route':key,'build':build} for s,c in caps.items()]
routes={key:{'kind':'flight-scene','entry':'Explore → Vela pulsar → G 目标菜单 → 全部 → 泰坦翡翠浓雾星；普通巡飞自动挂接默认云层；不再按 G 也可看见。','exit':'返回飞行并接管 或 Escape 退出；回到 chase/CANVAS，真实 W 推进。','reset':'G 打开对照、切换模型、关闭 G：读值回到 0 时，保留原生云层；重新开 G 和从菜单重访都为 0 时。','neighbor':'同星系选择 vela-moon：没有 breaking cloud front，也没有本天体路由；Escape 退出后复访本目标。','focus':'冷入场 CANVAS；打开 G 聚焦 compare；关闭/接管及 Escape 回 CANVAS。','change':{'channel':'main-renderer','action':'35% 原生巡飞机位，鼠标点击 切换实景对照；几何与纹理由 0 模型时切换到 +3 模型时；再次点击复位。','before':aaR['actualProbeR'],'after':bbR['actualProbeR']},'report':obj(dst/'metrics.json')}}
dump(dst/'native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='vela-toxic',sourceCommit=source,build=build,products=prod,routes=routes,frames=frames,sheet=obj(dst/'contact.jpg')))
print(json.dumps({'build':build,'matched':ab,'control':aa,'return':ar,'cold':mid,'W':w,'movie':metrics['coldMovie']},ensure_ascii=False,indent=2))
