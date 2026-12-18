"""Format exported native event/RAF timelines without suppressing inconvenient results."""
import json,statistics as stats,sys
from pathlib import Path
p=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
def row(t):return f"{t['p50']:.1f}/{t['p95']:.1f}/{t['max']:.1f}; {t['gt100']}/{t['gt250']} (n={t['n']})"
s=['# 首屏、主动飞行与定格对照必须分看','',
'同台 Chromium/ANGLE SwiftShader，1280×800，DPR 1，默认电影画质（未操作画质按钮），曝光 1。依次测每构建；共享主机调度、shader/OS 缓存会影响绝对值，不能当 Windows GPU 性能或 FPS。旧开发版与新候选路线 ID 相同，旧/新艺术构图必然不同；另加同新版路径的旧材质诊断以隔离构图因素。','',
'## 输入与首帧时间（毫秒）','',
'“到系统”计从导航到真实 API 报当前星系；选目标计从开始点正式目标卡到路由可用并经过两次浏览器 RAF；G 到可操作指首次聚焦 compare。后续两帧是粗略首次绘制/编译窗口，**不是驱动 GPU 编译计时器**。模式切换从开始点真实按钮到两次 RAF，包含 Playwright 调度。','',
'| 构建/温度 | 到系统 | 选目标→可操作 | G→焦点 | 焦点后两帧 | 六次对照 min / 中位 / max |','|---|---:|---:|---:|---:|---:|']
labels={'oldrun':'旧开发版原样','newrun':'暗眼 v2','controlrun':'旧材质＋新路/定格'}
groups={}
for k,name in labels.items():
 try:data=json.loads((p/k/'perf.json').read_text())
 except FileNotFoundError: continue
 for r in data['runs']:
  if 'compareClicks' not in r or 'exit' not in r:continue
  tag=name+' / '+r['cycle'];groups[tag]=r
  t=r['compareClicks'];s.append(f"| {tag} | {r['startToSystem']:.1f} | {r['selectToReady']:.1f} | {r['gToFocus']:.1f} | {r['firstDrawAfterG']:.1f} | {min(t):.1f} / {stats.median(t):.1f} / {max(t):.1f} |")
s+=['','## 连续 RAF 序列（不是 GPU 渲染时长）','','每格：P50 / P95 / 最长（ms）；超过 100 / 250 ms 的间隔数。每段采 n+1 帧算 n 个相邻间隔，不过滤离群值。无输入静止相机按需重绘，此栏测 RAF 可响应性，**不能当正常飞行帧率**。','','| 构建/温度 | 默认飞行 | 开对照后的主动飞行 | 定格对照 |','|---|---|---|---|']
for tag,r in groups.items():s.append('| '+tag+' | '+' | '.join(row(r[k]) for k in ['defaultFlight','activeFlight','heldFlight'])+' |')
s+=['','闭合 G 和返回时焦点按语义回到 launch/CANVAS，详细见原生回放。未观察到页面/GL 错误；旧版与新版冷/热取样截图均非黑画面，新版 140 帧连续录像无全黑帧。只对观察区间负责。','',
'固定纬度模式切换不新建材质、不上传新贴图。旧版重算的多层随机场在新版被离线确定性系数替代，动态光照/平流/高云视差仍在 GPU；冻结相机只在历元、显示、相位等关键条件变化时重绘。性能是整条管线的实测，不能把所有节省都归到着色器。']
f=p/'entry-repetitions.json'
if f.exists():
 d=json.loads(f.read_text());s+=['','## 轮换顺序的首屏复测','','每次冷启动新建 Chromium 进程与空用户目录，随后同页重新导航做热测；不强行清 OS 磁盘缓存。三构建交错轮换：stock=原可玩版、windwall=本冻结版本、primed=同材质的预加载实验。每格列出三轮原始值及中位数；从浏览器 click → 两 RAF 可拆掉点击前的自动化等待；端到端含系统初始载入而非把开销藏在预备里。','','| 版本 / 温度 | 选目标→可操作 (ms) | 浏览器 click→两 RAF | 导航→可操作 |','|---|---|---|---|']
 for tag in ('stock','windwall','primed'):
  for cycle in ['cold','warm']:
   rr=[t for t in d['runs'] if t['tag']==tag and t['cycle']==cycle]
   if not rr:continue
   def col(k):
    arr=[t[k] for t in rr];return ', '.join(str(round(x)) for x in arr)+' (median '+str(round(stats.median(arr)))+')'
   s+=['| '+tag+' / '+cycle+' | '+' | '.join(col(k) for k in ('selectToVisibleTwoRAF','browserClickToTwoRAF','endToEnd'))+' |']
(out/'README.md').write_text('\n'.join(s)+'\n')
