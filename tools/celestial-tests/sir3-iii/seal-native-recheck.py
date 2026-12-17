import hashlib,json,shutil,pathlib
from PIL import Image,ImageFont,ImageDraw
import numpy as np
root=pathlib.Path.cwd()
proof=root/'docs/celestial/sir3-iii/evidence/native-recheck'
report=proof/'replay.json'
r=json.loads(report.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def artifact(p):return {"file":p.relative_to(proof).as_posix(),"sha256":sha(p)}
products={}
for key in ("atlas-drift.html","explore/atlas-explore.html"):
  p=proof/'products'/key
  p.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(root/'dist'/key,p)
  products[key]=artifact(p)
build=hashlib.sha256("".join(k+" "+v["sha256"]+"\n" for k,v in products.items()).encode()).hexdigest()
rect=(650,270,1040,600)
def arr(name):return np.asarray(Image.open(proof/name).convert('RGB').crop(rect),dtype=np.int16)
a=arr('02-station.png'); b=arr('10-relief.png'); same=arr('reset-control.png'); default=arr('01-station.png'); reopened=arr('reopened-control.png')
diff=np.abs(a-b)
threshold=int(np.sum(np.max(diff,axis=2)>8))
assert threshold>1000 and np.array_equal(a,same) and np.array_equal(default,reopened), (threshold, np.sum(a!=same),np.sum(default!=reopened))
r['measurement']={"regionPx":rect,"threshold":"any RGB channel absolute change >8/255","controlBefore":"02-station.png","controlAfter":"10-relief.png","roundtrip":"reset-control.png","reopened":"reopened-control.png","changedPixelsAfter":threshold,"totalPixels":a.shape[0]*a.shape[1],"averageAbsoluteRGBChange":float(np.mean(diff)),"revertedDifferentPixels":int(np.sum(np.max(np.abs(a-same),axis=2)>0)),"reopenedDifferentPixels":int(np.sum(np.max(np.abs(default-reopened),axis=2)>0))}
report.write_text(json.dumps(r, ensure_ascii=False, indent=2)+"\n")
route='atlas-orbit:sir3-iii'
frames=[{**artifact(proof/f['file']),"caption":f['caption'],"route":route,"build":build,"origin":"game-capture","captureScope":"viewport","viewport":r["viewport"]} for f in r["frames"]]
fontpath='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
font=ImageFont.truetype(fontpath,19,index=2)
board=Image.new('RGB',(3*504,4*345),(10,16,27)); pen=ImageDraw.Draw(board)
for i,f in enumerate(frames):
  img=Image.open(proof/f['file']).convert('RGB')
  img.thumbnail((484,298),Image.Resampling.LANCZOS)
  x=i%3*504+10;y=i//3*345+8
  board.paste(img,(x,y));pen.text((x,y+302),f"{i+1:02d} {f['caption']}",font=font,fill=(225,232,245))
board.save(proof/'sheet.png')
manifest={"schema":"ATLAS-NATIVE-PROOF v1","id":"sir3-iii","sourceCommit":r['sourceCommit'],"build":build,"products":products,"routes":{route:{"kind":"native-instrument",**{k:r[k] for k in ("entry","exit","reset","neighbor","focus")},"report":artifact(report),"change":{"action":"同一撞击纹观测点点击「高程」，然后切回。只比较仪器内地貌。","channel":"instrument-renderer","before":"同机位切回明暗后，地貌测区相对原始明暗图差异为 0 像素","after":f"高程模式相对原始明暗图变化 {threshold}/{a.shape[0]*a.shape[1]} 像素（任一通道 >8）"}}},"frames":frames,"sheet":artifact(proof/'sheet.png')}
(proof/'native-proof.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
(proof/'README.md').write_text(f"""# Canis III：开发版原生复验
基线 `{r['sourceCommit']}`，构建标识 `{build}`。这是原生观测仪复验，不是飞行主景升级。相对高程是游戏中的虚构地形模型；天狼星双星背景参考 [NASA Hubble](https://science.nasa.gov/mission/hubble/)；没有声称真实观测过 Canis III。

- [汇总图](sheet.png) · [逐图 SHA 与双产物清单](native-proof.json) · [真实路线、区域和实测报告](replay.json)
- 明暗→高程只改变该模式：同机位截取坐标 `{rect}` 的地貌区，{threshold}/{a.shape[0]*a.shape[1]} 像素变化。切回后 0 像素差异；G 仍打开跃迁菜单，关闭后重进仪器回到原机位/原模式。Esc 和退出按钮分别恢复近轨与焦点；Canis II 不串线。
- 10 张不同的全视口原图。控制用两张 PNG 仅用于证明复位，不计入 10 张。两份冻结产物见清单；真实静态宿主运行，不是独立组件。
- 已关闭完整游戏浏览器。待协调员按同一构建独立复跑；不改旧队列记录。未验证触屏或全量游戏回归。
""")
print(json.dumps(r['measurement'],ensure_ascii=False))
