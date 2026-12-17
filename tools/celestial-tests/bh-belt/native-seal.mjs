import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const sharp=createRequire(import.meta.url)('sharp');
assert(process.argv[2],'node native-seal.mjs <trial-directory>');
const root=resolve(process.argv[2]);
const read=file=>readFileSync(resolve(root,file));
const hash=data=>createHash('sha256').update(data).digest('hex');
const ref=file=>({file,sha256:hash(read(file))});
const r=JSON.parse(read('trial.json'));
assert(r.id==='bh-belt' && r.route==='deep-approach:bh-belt' && r.complete && !r.errors.length);
assert.equal(r.frames.length,13);
assert(r.comparisons.length===3 && r.comparisons.every(c=>c.peakRGBDeltaAtLeast8>300));
for(const item of [...r.frames,...Object.values(r.products)])assert.equal(item.sha256,ref(item.file).sha256);
const [flyby,axes,sample]=r.comparisons;
// Keep the screenshots byte-for-byte intact. Only the companion plate is resized.
const width=1920,height=2280, elements=[], parts=[];
function label(x,y,content,size=20,color='#bbcad7',weight=400){
  const text=content.replaceAll('&','&amp;').replaceAll('<','&lt;');
  elements.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'">'+text+'</text>');
}
label(33,57,'洛希碎岩陨石带    /    潮差测绘',38,'#ffe5af',700);
label(33,101,'G 导览   →   天文现象   →   抵近并观测 · 碎岩潮差       /       原生观测仪候选    ·    非飞行主景升级',23,'#e2ebf6');
label(1420,54,'EXPLORE     /     BH-BELT',26,'#f2d1a8',600);
label(1420,97,'BUILD     '+r.build.slice(0,22)+'     ·     1440 × 900',18);
for(const [i,f] of r.frames.entries()){
  const left=30+i%3*628,top=132+Math.floor(i/3)*426;
  const input=await sharp(read(f.file)).resize(600,375,{fit:'contain'}).png().toBuffer();
  parts.push({input,top,left});
  label(left,top+406,String(i+1).padStart(2,'0'),21,'#f9d490',700);
  label(left+44,top+405,f.caption,19,'#e3e9f1');
}
label(683,1894,'同机位对照   /   05 号机位「潮差取样」',30,'#ffdfa3',600);
label(683,1956,'08  →  09     保持 790 u，关闭潮差箭头',23,'#83dce2');
label(683,1998,'变化 '+axes.peakRGBDeltaAtLeast8.toLocaleString('en-US')+' / '+axes.pixels.toLocaleString('en-US')+' 像素，读数仍为 1.58×。',22);
label(683,2057,'08  →  10     箭头均开，取样半径 790 → 680 u',23,'#83dce2');
label(683,2098,'变化 '+sample.peakRGBDeltaAtLeast8.toLocaleString('en-US')+' / '+sample.pixels.toLocaleString('en-US')+' 像素，潮差 1.58× → 2.48×。',22);
label(683,2163,'统计口径：原图固定区域内任一 RGB 通道绝对差 ≥ 8，排除仪表与文字。',20);
label(683,2204,'虚构天体，游戏长度单位 u。潮差为牛顿点质量一阶近似；盘光及岩屑为程序化光学示意。',20);
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><rect width="100%" height="100%" fill="#0a101b"/><g font-family="Noto Sans CJK SC, sans-serif">'+elements.join('')+'</g></svg>';
await sharp(Buffer.from(svg)).composite(parts).png().toFile(resolve(root,'sheet.png'));
const proof={
  schema:'ATLAS-NATIVE-PROOF v1',id:r.id,sourceCommit:r.sourceCommit,build:r.build,products:r.products,
  routes:{[r.route]:{
    kind:'native-instrument',
    entry:'Explore ?system=gargantua-bh → G → 天文现象 → 洛希碎岩陨石带（普通巡礼）→ 观测洛希带 · 碎岩潮差；另走 G 列表的抵近并观测。',
    exit:'Esc 只关依据卡，下一次 Esc 或返回巡礼按钮卸载观测仪，巡礼继续；再按 Esc 接管进入 chase，2 返回 system。',
    reset:'G 重开 → 抵近并观测：外缘巡弋、920 u、1.00×、箭头关、掠飞进度 0、依据卡关。',
    neighbor:'同系统 bh-outer-belt 独立巡礼，无洛希带观测按钮或仪器；Esc 回 chase。',
    focus:'打开焦点 MAIN；G W 2 Shift+J 未打开宿主、飞船位置不动；退出焦点 flight，接管焦点 btn-colony。',
    report:ref('trial.json'),change:sample,
  }},frames:r.frames,sheet:ref('sheet.png'),
};
writeFileSync(resolve(root,'native-proof.json'),JSON.stringify(proof,null,2)+'\n');
const index=[
  '# 洛希碎岩陨石带 · 原生游戏实拍',
  '',
  '**原生观测仪候选，待协调员独立复跑。不是飞行主景升级。** 唯一登记路线：deep-approach:bh-belt。以下 13 张都是同一冻结 Explore 成品的 1440 × 900 全视口截图，未混入旧图、独立组件或预览。',
  '',
  '[源码重建与接线建议](../../rework/README.md) · [实测记录](trial.json) · [完整清单](native-proof.json) · [大图](sheet.png)',
  '',
  '![13 张实拍及同机位读数对照](sheet.png)',
  '',
  '## 先复查这两组',
  '',
  '1. [08 箭头开](08-axes.png) → [09 箭头关](09-no-axes.png)：保持同一机位、样本半径、潮差 1.58×；仅对照箭头。固定区域内 '+axes.peakRGBDeltaAtLeast8+' 个像素显著变化。',
  '2. [08 半径 790 u](08-axes.png) → [10 半径 680 u](10-sample.png)：同一仪器机位、箭头均开。半径滑条 Home 触发实时取样，读数从 1.58× 变为 2.48×；模型视差与箭长一同变化，不能把全部差值都归给向量。',
  '',
  '另外，[03](03-drift.png) → [04](04-flyby.png) 的掠飞定格只变光学视差，读数仍为 1.00×，不当作同机位测量。比较范围均为左上角为原点的 [x,y,w,h]，像素变化判据为任意 RGB 通道绝对差 ≥ 8；散列为原始 RGBA 逐行拼接（详见 trial.json 的 comparisons）。',
  '',
  '| 操作 | 区域 | 变化像素 / 总像素 | RGB 平均绝对差 |',
  '|---|---|---:|---:|',
  ...[axes,sample,flyby].map(c=>'| '+c.action+' | '+c.roiXYWH.join(', ')+' | '+c.peakRGBDeltaAtLeast8+' / '+c.pixels+' | '+c.meanAbsoluteRGB+' |'),
  '',
  '## 冻结构建',
  '',
  '- 测试源码：'+r.sourceCommit+'（独立试验提交，可由所附 source.commit、候选目录和两份补丁精确重建）',
  '- 构建：'+r.build,
  ...Object.entries(r.products).map(([name,p])=>'- ['+name+']('+p.file+') SHA-256：'+p.sha256),
  '- 只有 Explore 登记了该目标的 deep-approach 入口，Atlas 主图谱产物一并冻结，不声称已在主图谱验证旁路或跨页切换。',
  '',
  '## 原始全视口 PNG',
  '',
  '| 图 | 游戏内操作 | SHA-256 |',
  '|---|---|---|',
  ...r.frames.map(f=>'| ['+f.file+']('+f.file+') | '+f.caption+' | '+f.sha256+' |'),
  '',
  '## 协调员复跑',
  '',
  '在具有官方工具的开发线或独立集成副本执行；T 指向本候选 tools/celestial-tests/bh-belt，E 为本目录绝对路径。先用 Node 24、Playwright 1.62.1、pngjs 7.0.0、隔离的 Chromium '+r.chromium+' 及 Noto Sans CJK SC / DejaVu Sans 字体；新建私有临时、输出与缓存目录，CHROMIUM 指向无头可执行文件。生成汇总图另用 sharp 0.35.6。',
  '',
  '```sh',
  'node tools/celestial-native-proof.mjs "$E/native-proof.json"',
  'export PRODUCTS="$E/products" OUTPUT="$(mktemp -d)"',
  'export SOURCE_COMMIT='+r.sourceCommit,
  'export EXPECT_BUILD='+r.build,
  'node "$T/native-replay.mjs"',
  'node "$T/native-seal.mjs" "$OUTPUT"',
  'node tools/celestial-native-proof.mjs "$OUTPUT/native-proof.json"',
  '```',
  '',
  '复跑脚本只读状态，不注入场景、伪造时间或绕过控件。着重目视核对入口、读值、箭头、掠飞、复位和返回；重新捕捉的运动帧不要求逐字节相同。结构校验不等于协调员复验、合入或发布。真实移动设备、手柄、自动环带抵达、全局性能与生产部署未测。',
  '',
];
writeFileSync(resolve(root,'README.md'),index.join('\n'));
console.log(r.build,r.frames.length,proof.sheet);
