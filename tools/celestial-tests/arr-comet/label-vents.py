from pathlib import Path
import json,sys
from PIL import Image,ImageDraw,ImageFont
e=Path(sys.argv[1]);d=json.loads((e/'vent-geometry.json').read_text());size=(1200,760);out=Image.new('RGB',(1200,863),'#101923')
out.paste(Image.open(e/'frames/52-a.png').convert('RGB'),(0,0));draw=ImageDraw.Draw(out)
font=lambda n:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',n,index=2)
for i,co in enumerate(['#57d3d5','#ffc767','#e591b5']):
 x,y=d['A']['rootPixels'][i];fx,fy=d['A']['frontPixels'][i]
 for a,b,tag,dx,dy in [(x,y,f'S{i+1}',24 if i!=1 else 9,12 if i==1 else 0),(fx,fy,f'F{i+1}',-42,-13 if i==2 else 0)]:
  draw.ellipse((a-4,b-4,a+4,b+4),outline=co,width=2)
  tx,ty=a+dx,b+dy;draw.line((a,b,tx,ty),fill=co,width=1)
  draw.text((tx,ty-8),tag,font=font(15),fill=co,stroke_width=2,stroke_fill='#141a20')
draw.text((16,767),'52% 原生默认时相 A｜实际绘制的喷口和尘锋目标',font=font(24),fill='white')
draw.text((16,813),'S1–3：彗核三角面起点　F1–3：对应内锋过渡点　仅在此分析图标注；非额外验收原图。',font=font(19),fill='#c6d3db')
out.save(e/'vent-map.jpg',quality=93)
