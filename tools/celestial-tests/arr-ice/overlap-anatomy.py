"""Supplemental annotated sheet from untouched native PNGs; never gate photos."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import json,sys
out=Path(sys.argv[1]);ss=json.loads((out/'relief.json').read_text())['stats']
f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',20,index=2)
b=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17)
sheet=Image.new('RGB',(1100,850),'#12212b');d=ImageDraw.Draw(sheet)
d.text((15,9),'原生网格地标｜编号取自实际可见顶点；标注图不计入原始证据',font=f,fill='white')
colors=['#ffe58b','#ff9d9a','#88e4ff','#d7a7ff']
for i,phase in enumerate([.32,.86]):
 s=next(v for v in ss if v['phase']==phase)
 ex=s['visibleLandmarks'];keys=['youngRidge','olderGroove','frostFan']
 if phase==.86:keys.append('overlap')
 for j,mode in enumerate(['a','b']):
  x=550*j;y=48+385*i
  im=Image.open(out/f'{round(100*phase):02}-{mode}.png').convert('RGB');sheet.paste(im.resize((550,344),Image.Resampling.LANCZOS),(x,y))
  for k,key in enumerate(keys):
   where=s['example']['pixel'] if key=='overlap' else ex[key]['pixel'];xx=x+where[0]*550/1280;yy=y+where[1]*344/800
   off=[(22,12),(-35,12),(-35,-24),(14,-22)][k];ox=xx+off[0];oy=yy+off[1];co=colors[k]
   d.line((xx,yy,ox,oy),fill=co,width=2);d.ellipse((xx-2,yy-2,xx+2,yy+2),fill=co);d.ellipse((ox-10,oy-10,ox+10,oy+10),fill='#07131b',outline=co,width=2);d.text((ox,oy),str(k+1),font=b,anchor='mm',fill=co)
  d.text((x+12,y+347),f'{round(100*phase)}% · '+('裸露冰原' if mode=='a' else '同一相机切换为填霜'),font=f,fill='white')
d.text((12,817),'① 年轻短脊    ② 旧斜沟    ③ 局部积霜扇    ④ 前脊遮住远脊。数字按裸露网格落点，B 为同屏区。',font=f,fill='#d9eff3')
sheet.save(out/'anatomy.jpg',quality=92)
