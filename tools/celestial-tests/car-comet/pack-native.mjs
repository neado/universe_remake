// Derive a local proof from the trial build and raw Playwright PNGs, never edited.
// ImageMagick decodes RGB for the comparison and lays out a separate captioned board.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { hash } from './browser.mjs';
import { ID, ROUTE } from '../../../src/celestial-observers/car-comet/model.js';
const [dist,run,out]=process.argv.slice(2);
assert(dist&&run&&out,'usage: node pack-native.mjs DIST RAW_RUN EMPTY_PROOF_DIRECTORY');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const sourceCommit=git('rev-parse','HEAD');
assert.equal(git('status','--porcelain','--untracked-files=no'),'','use a committed test build');
const file=k=>join(out,k);
const ref=k=>({file:k,sha256:hash(readFileSync(file(k)))});
const json=(name,value)=>{writeFileSync(file(name),JSON.stringify(value,null,2)+'\n');return ref(name)};
mkdirSync(file('products/explore'),{recursive:true});
mkdirSync(file('frames'),{recursive:true});
const names=['atlas-drift.html','explore/atlas-explore.html'],products={};
for (const key of names) {
  copyFileSync(join(dist,key),file('products/'+key));
  products[key]=ref('products/'+key);
}
const build=hash(names.map(k=>k+' '+products[k].sha256+'\n').join(''));
const raw=JSON.parse(readFileSync(join(run,'result.json'),'utf8'));
assert.equal(raw.sha256,products[names[1]].sha256);
assert.deepEqual(raw.viewport,{width:1280,height:800});
assert.deepEqual(raw.errors,[]);
const log=Object.fromEntries(raw.checks.map(s=>[s.label,s]));
const captions={
  '01-entry':'原生导览 · 长尾冰彗星下方的观测入口',
  '02-fan':'倾角 63° · 双尾张角 '+log['02-fan'].reading,
  '03-edge':'侧视 · 两条标尺重合于 '+log['03-edge'].reading,
  '04-reverse':'反向 90° · 剖面 78% · '+log['04-reverse'].reading,
  '05-smooth':'离子流丝 · 扰动 '+log['05-smooth'].reading,
  '06-ripple':'同机位 · 扰动 '+log['06-ripple'].reading,
  '07-dust':'倾角 63° · 单独观察尘埃扇',
  '08-coma':'内彗发 · 迎光侧气尘束',
  '09-core':'彗核 +28° · '+log['09-core'].detail,
  '10-low':'同机位 −30° · '+log['10-low'].detail,
  '11-high':'同机位 +75° · '+log['11-high'].detail,
  '12-vent':'喷口 · 放大迎光亮脊与射流',
  '13-return':'退出观测仪 · 恢复手动追尾相机',
};
assert.deepEqual(Object.keys(raw.shots),Object.keys(captions));
const frames=Object.entries(captions).map(([name,caption])=>{
  const k='frames/'+name+'.png';
  copyFileSync(join(run,name+'.png'),file(k));
  const img=ref(k);
  assert.equal(img.sha256,raw.shots[name]);
  return {...img,caption,route:ROUTE,build,origin:'game-capture',captureScope:'viewport',viewport:[1280,800]};
});
function compare(a,b,[x,y,w,h]) {
  assert.equal(log[a].sight,log[b].sight);
  assert.equal(log[a].distance,log[b].distance);
  const readRGB=name=>execFileSync('magick',[file('frames/'+name+'.png'),'-crop',w+'x'+h+'+'+x+'+'+y,'+repage','-depth','8','rgb:-'],{maxBuffer:8*1024*1024});
  const u=readRGB(a),v=readRGB(b);
  assert.equal(u.length,w*h*3);assert.equal(v.length,u.length);
  let sum=0,changed=0;
  for(let i=0;i<u.length;i+=3) {
    const r=Math.abs(u[i]-v[i]),g=Math.abs(u[i+1]-v[i+1]),b=Math.abs(u[i+2]-v[i+2]);
    sum+=r+g+b; if(Math.max(r,g,b)>8) changed++;
  }
  assert.ok(changed>w*h*.03,'no substantial renderer response');
  return {before:a,after:b,regionXYWH:[x,y,w,h],meanAbsRGB:+(sum/u.length).toFixed(3),
    changedMaxChannelGt8:changed,totalPixels:w*h,percentChanged:+(changed*100/(w*h)).toFixed(2)};
}
const core=compare('10-low','11-high',[475,246,380,274]);
const plasma=compare('05-smooth','06-ripple',[280,235,700,200]);
const report=json('replay.json',{sourceCommit,build,...raw,comparisons:{core,plasma}});
const font=process.env.CJK_FONT||'/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';
const board=['-size','1680x2130','xc:#08121e','-font',font,'-gravity','NorthWest'];
function text(x,y,pt,str,color='#d8e4ef') {
  board.push('-pointsize',String(pt),'-fill',color,'-annotate','+'+x+'+'+y,str);
}
text(32,15,38,'船底座长尾冰彗星  /  双尾测角仪');
text(34,76,22,'EXPLORE    /    carina-pillars    /    deep-approach:car-comet    /    原生观测仪试接 · 虚构模型    /    '+build.slice(0,16),'#76d1db');
for(const [i,f] of frames.entries()){
  const x=32+(i%3)*544,y=136+Math.floor(i/3)*394;
  board.push('(',file(f.file),'-resize','528x330',')','-geometry','+'+x+'+'+y,'-composite');
  text(x,y+343,20,String(i+1).padStart(2,'0')+'   '+f.caption);
}
text(592,1755,30,'同机位比较    /    10 → 11  彗核受光','#e8bd76');
text(592,1825,24,'仰角 −30° → +75°，'+log['10-low'].detail+' → '+log['11-high'].detail.split(' ').at(-1));
text(592,1878,24,'核面区 380 × 274 px，RGB 平均绝对差 '+core.meanAbsRGB+' / 255，变化像素 '+core.percentChanged+'%');
text(592,1931,24,'05 → 06  离子流丝区 700 × 200 px，变化像素 '+plasma.percentChanged+'%');
text(592,2010,19,'阈值：任一 RGB 通道绝对变化大于 8。对照不含读数与界面。','#94a9bd');
text(592,2045,19,'13 张游戏全视口原图 · 1280 × 800 · 非飞行主景升级 · 待协调员复跑','#94a9bd');
execFileSync('magick',[...board,'-strip','-depth','8','PNG24:'+file('sheet.png')]);
const route={
  kind:'native-instrument',
  entry:'Explore ?system=carina-pillars → G → 天文现象 → 船底座长尾冰彗星下的「抵近并观测 · 双尾测角仪」；追尾锁定 car-comet 后冻结飞行，打开原生仪器。',
  exit:'科学说明中 Esc 只关说明；再按 Esc 或点击「返回驾驶」关闭仪器，解除自动驾驶，返回 chase 并保持 car-comet 锁定。',
  reset:'G 重开，入口按 Enter：双尾 18.0°，倾角 63°、剖面 64%、扰动 60%、光源 28°，标尺关闭。',
  neighbor:'G 目录分别点 car-belt 和 car-comet 标题：进入各自原有巡礼，均不打开仪器，G 收起目录、Esc 回 chase。',
  focus:'进入与重开均聚焦仪器 MAIN；说明页聚焦 back，Esc 回 guide；两种退出后焦点均为 btn-colony。',
  report,change:{action:'彗核 5 → 光源仰角滑条 Home → End，读取同机位可见核面受直射投影像素比例',channel:'instrument-renderer',before:log['10-low'].detail,after:log['11-high'].detail}
};
json('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id:ID,sourceCommit,build,products,routes:{[ROUTE]:route},frames,sheet:ref('sheet.png')});
console.log({sourceCommit,build,core,plasma});

