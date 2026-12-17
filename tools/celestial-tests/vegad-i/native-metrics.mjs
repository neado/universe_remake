// Re-measure the game viewport originals without re-running or importing the renderer.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { PNG } = createRequire(import.meta.url)('pngjs');
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const decode = bytes => PNG.sync.read(bytes);
const round = n => +n.toFixed(4);
export function sample(png, [x, y, w, h]) {
  assert(x>=0 && y>=0 && w>0 && h>0 && x+w<=png.width && y+h<=png.height);
  const rgb = Buffer.alloc(w*h*3), luma = new Float64Array(w*h);
  let total=0, dark=0;
  for (let i=0; i<h; i++) for (let j=0; j<w; j++) {
    const p = (png.width*(y+i)+x+j)*4, k=i*w+j;
    const r=rgb[3*k]=png.data[p], g=rgb[3*k+1]=png.data[p+1], b=rgb[3*k+2]=png.data[p+2];
    const value=luma[k]=.2126*r+.7152*g+.0722*b;
    total+=value;
    if(value<35)dark++;
  }
  return { luma, stats:{ rgbSha256:sha(rgb), meanY:round(total/(w*h)), darkPx:dark } };
}
export function measure(a,b,regions) {
  assert.equal(a.width,b.width); assert.equal(a.height,b.height);
  return regions.map(({label,rect})=>{
    const left=sample(a,rect), right=sample(b,rect);
    let sum=0, changed=0;
    for(let i=0;i<left.luma.length;i++){
      const d=Math.abs(left.luma[i]-right.luma[i]);
      sum+=d;
      if(d>=8)changed++;
    }
    const n=left.luma.length;
    assert(changed/n>.04 && sum/n>2, label+': no clear response in the scene');
    return {label,rect,before:left.stats,after:right.stats,meanAbsY:round(sum/n),changedPx:changed,totalPx:n,changedPct:round(100*changed/n)};
  });
}
function verify(file) {
  const proof=JSON.parse(readFileSync(file,'utf8')), dir=dirname(file);
  assert.equal(proof.id,'vegad-i');
  const bytes=entry=>{
    const data=readFileSync(join(dir,entry.file));
    assert.equal(sha(data),entry.sha256,entry.file);
    return data;
  };
  const route=proof.routes['atlas-orbit:vegad-i'];
  assert.equal(route.kind,'native-instrument');
  const report=JSON.parse(bytes(route.report));
  assert.equal(report.sourceCommit,proof.sourceCommit);
  assert.equal(report.build,proof.build);
  assert.equal(report.pairs.length,8);
  assert.equal(proof.frames.length,16);
  const used=new Set();
  const image=f=>{
    const frame=proof.frames.find(x=>x.file===f.file);
    assert(frame&&!used.has(frame.file));
    used.add(frame.file);
    const png=decode(bytes(frame));
    assert.deepEqual([png.width,png.height],frame.viewport);
    assert.equal(frame.build,report.build);
    return png;
  };
  for(const pair of report.pairs){
    assert.deepEqual(pair.a.pose,pair.b.pose);
    assert(Math.abs(pair.a.phase-pair.b.phase)>=30);
    for(const f of [pair.a,pair.b]){
      const lit=Math.round(50*(1+Math.cos(f.phase*Math.PI/180)));
      assert.equal(f.lit,lit);
    }
    const diffs=measure(image(pair.a),image(pair.b),pair.regions);
    assert.deepEqual(diffs,pair.regions);
    assert.deepEqual(pair.recallRgbSha256,diffs.map(r=>r.before.rgbSha256));
    console.log(pair.a.pose.title,pair.a.phase+'° → '+pair.b.phase+'°',diffs.map(r=>r.label+': ΔY '+r.meanAbsY+' / '+r.changedPct+'%').join(' · '));
  }
  const central=report.pairs[3].regions[0];
  assert.equal(route.change.before,central.before.meanY);
  assert.equal(route.change.after,central.after.meanY);
  console.log('16 originals, 8 pairs: PNG-region differences reproduced. Does not certify the input route.');
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url)verify(resolve(process.argv[2]));
