import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const sharp=createRequire(import.meta.url)('sharp');
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const productNames=['atlas-drift.html','explore/atlas-explore.html'];
export function buildId(products) {
  return sha(productNames.map(k=>k+' '+products[k].sha256+'\n').join(''));
}

// Regions are fixed *before* capture, as fractions of the instrument canvas.
// Stay inside the surface, clear of legend, coordinate readout, outline and HUD.
export const visits=[
  ['双弦断带','双带交叠与偏心坑','height',[.32,.31,.36,.38]],
  ['弦眼撞击坑','峰、阶地和坑缘','height',[.27,.22,.45,.55]],
  ['错切交点','斜带切过宽带','height',[.31,.27,.38,.52]],
  ['掠光剖面','可见光下的陡坎','phase',[.32,.32,.39,.41]],
  ['南侧遗盆','残环被沟带切断','height',[.29,.22,.42,.55]],
  ['高差图谱','盆侧低地与坡面','visible',[.31,.25,.39,.52]],
  ['北极坑原','高纬坑和暗原','phase',[.30,.28,.40,.46]],
  ['薄弦余照','弦眼坑与晨昏线','phase',[.56,.22,.18,.34]],
];
export function area(box,station) {
  const [x,y,w,h]=visits[station][3];
  return {left:Math.round(box.x+x*box.width),top:Math.round(box.y+y*box.height),
    width:Math.round(w*box.width),height:Math.round(h*box.height)};
}

export async function compare(dir,pair) {
  const {before,after,station,roi}=pair;
  const [name,,test]=visits[station-1];
  assert.equal(before.title,name);
  assert.equal(after.title,name);
  assert.deepEqual(before.canvas,after.canvas,'camera viewport moved');
  assert.deepEqual(roi,area(before.canvas,station-1));
  assert.equal(before.coords,after.coords,'center moved');
  assert.equal(before.distanceR,after.distanceR,'radius changed');
  if(test==='phase'){
    assert.equal(before.band,after.band);
    assert.ok(before.phaseDeg>0);assert.equal(after.phaseDeg,0);
  }else{
    assert.equal(before.phaseDeg,after.phaseDeg);
    assert.notEqual(before.band,after.band);
    assert.match(after.band,test==='height'?/RELIEF/:/VIS/);
  }
  const [a,b]=await Promise.all([before,after].map(async frame=>{
    const bytes=await readFile(resolve(dir,frame.file));
    assert.equal(sha(bytes),frame.sha256);
    return sharp(bytes).extract(roi).removeAlpha().raw().toBuffer();
  }));
  const count=roi.width*roi.height;
  assert.equal(a.length,count*3);assert.equal(b.length,a.length);
  let changed=0,abs=0;
  for(let i=0;i<a.length;i+=3){
    const r=Math.abs(a[i]-b[i]),g=Math.abs(a[i+1]-b[i+1]),d=Math.abs(a[i+2]-b[i+2]);
    abs+=r+g+d;
    changed+=Number(Math.max(r,g,d)>=8);
  }
  const mae=Number((abs/a.length).toFixed(4));
  assert.ok(mae>3 && changed>count*.1,'too little surface change at '+name);
  return {rgbBefore:sha(a),rgbAfter:sha(b),pixels:count,changedAtLeast8:changed,mae255:mae};
}

export async function contactSheet(dir,pairs,build){
  const layers=[];
  const label=(left,top,text,size=17,color='#e1eff5')=>{
    layers.push({left,top,input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1410" height="42">'+
      '<text x="0" y="28" font-family="Noto Sans CJK SC,sans-serif" font-size="'+size+'" fill="'+color+'">'+text+'</text></svg>')});
  };
  const width=720, height=450;
  // SVG strips must not exceed the sheet's right edge.
  label(24,10,'Vega-D2  /  双弦断带     ·     原生观测仪     ·     同站位、同一区域对照',24);
  label(24,47,'ATLAS DRIFT    /    atlas-orbit:vegad-ii    /    '+build,15,'#91bacc');
  for(const pair of pairs){
    const top=102+(pair.station-1)*516;
    label(24,top,'0'+pair.station+'   '+pair.before.title+'   ·   '+visits[pair.station-1][1]+
      '      /      '+pair.before.coords+'      '+pair.before.distanceR.toFixed(2)+' R      /      '+
      pair.action+'      /      RGB 平均绝对差 '+pair.measure.mae255+'  (0–255)',18,'#f3cc94');
    for(const [col,frame] of [pair.before,pair.after].entries()){
      layers.push({left:24+col*(width+16),top:top+42,input:await sharp(resolve(dir,frame.file))
        .resize(width,height,{fit:'contain',background:'#08101a'}).png().toBuffer()});
    }
  }
  await sharp({create:{width:width*2+64,height:102+pairs.length*516,channels:3,background:'#0b1823'}})
    .composite(layers).png().toFile(resolve(dir,'sheet.png'));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const dir=resolve(process.argv[2]);
  const report=JSON.parse(await readFile(resolve(dir,'trials.json'),'utf8'));
  assert.equal(report.pairs.length,visits.length);
  for (const [i,pair] of report.pairs.entries()){
    assert.equal(pair.station,i+1);
    const measure=await compare(dir,pair);
    assert.deepEqual(measure,pair.measure);
    console.log(pair.before.title,measure.mae255,measure.changedAtLeast8+'/'+measure.pixels);
  }
}
