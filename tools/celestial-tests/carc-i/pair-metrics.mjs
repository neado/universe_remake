// Independent measurement from full native PNGs. No canvas readback or HUD pixels.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { PNG } = createRequire(import.meta.url)('pngjs');
const rounded = x => Number(x.toFixed(4));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

// Coordinates in units of canvas height, relative to the disk viewport center.
// Summit: floor just right of the peak. Polar: ridges left of the main crater.
export function region({x,y,width,height},view) {
  const [left,top,w,h] = view==='summit' ? [.05,.005,.14,.085]
    : view==='polar' ? [-.28,-.10,.23,.20] : [-.24,-.20,.48,.40];
  return [x+width/2+left*height,y+height/2+top*height,w*height,h*height].map(Math.round);
}

export function difference(first,second,roi) {
  const a=PNG.sync.read(first), b=PNG.sync.read(second);
  const [x,y,w,h]=roi, count=w*h;
  assert.deepEqual([a.width,a.height],[b.width,b.height]);
  assert.ok(w>0 && h>0 && x>=0 && y>=0 && x+w<=a.width && y+h<=a.height);
  const sums=[0,0], direct=[0,0], rgb=[a.data,b.data];
  let abs=0,changed=0;
  for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){
    const p=(row*a.width+col)*4;
    let peak=0;
    for(let k=0;k<3;k++){
      const d=Math.abs(a.data[p+k]-b.data[p+k]);
      abs+=d;peak=Math.max(peak,d);
    }
    if(peak>=20)changed++;
    for(let i=0;i<2;i++){
      const r=rgb[i][p],g=rgb[i][p+1],blue=rgb[i][p+2];
      sums[i]+=.2126*r+.7152*g+.0722*blue;
      if(r>=80 && r>1.4*g && r>2*blue)direct[i]++;
    }
  }
  const luma=sums.map(v=>rounded(v/count));
  return {roi,count,meanY8:luma,deltaY8:rounded(luma[1]-luma[0]),
    meanAbsRGB:rounded(abs/(count*3)),changed,changedPct:rounded(changed*100/count),
    orangePct:direct.map(v=>rounded(v*100/count))};
}

export function comparePair(a,b,first,second) {
  assert.deepEqual(a.box,b.box,'instrument viewport moved');
  assert.equal(a.coords,b.coords,'camera moved');
  assert.equal(a.view,b.view,'preset changed');
  const changed=['alt','az','mode'].filter(k=>a[k]!==b[k]);
  assert.deepEqual(changed,[a.view==='polar'?'az':a.view==='contours'?'mode':'alt']);
  const m=difference(first,second,region(a.box,a.view));
  assert.ok(m.changedPct>3 && m.meanAbsRGB>3, a.view+' did not visibly respond: '+JSON.stringify(m));
  if(a.view==='summit'){
    assert.deepEqual([a.alt,b.alt,a.ratio,b.ratio],[7,45,'8.14 ×','1.00 ×']);
    assert.ok(m.deltaY8>25,'crater floor did not brighten');
  }
  if(a.view==='polar'){
    assert.deepEqual([a.az,b.az,a.mode,b.mode],[220,40,2,2]);
    assert.ok(m.orangePct[0]-m.orangePct[1]>15,'illumination pattern did not reverse');
  }
  return m;
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const manifest=resolve(process.argv[2]), root=dirname(manifest);
  const proof=JSON.parse(readFileSync(manifest));
  function verified(obj){
    const file=readFileSync(resolve(root,obj.file));assert.equal(hash(file),obj.sha256);return file;
  }
  const report=JSON.parse(verified(proof.routes['atlas-orbit:carc-i'].report));
  assert.equal(report.build,proof.build);
  assert.equal(report.pairs.length,8);
  const files=new Map(proof.frames.map(e=>[e.file,e]));
  for(const {before,after,measured} of report.pairs){
    const m=comparePair(before,after,verified(files.get(before.file)),verified(files.get(after.file)));
    assert.deepEqual(m,measured);
    console.log(before.view, JSON.stringify(m));
  }
}
