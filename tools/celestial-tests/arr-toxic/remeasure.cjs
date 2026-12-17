'use strict';
// Recompute the reported differences directly from the two original, full-size PNGs.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp'), assert=require('node:assert/strict');
const dir=process.argv[2]; assert.ok(dir,'Pass the directory containing trial.json and the original frames');
(async()=>{
 const t=JSON.parse(fs.readFileSync(path.join(dir,'trial.json'),'utf8'));
 for(const p of t.pairs){
  assert.deepEqual(p.A.pose,p.B.pose);assert.equal(p.A.held,'true');assert.equal(p.B.held,'true');assert.equal(p.A.read.drawnMode,0);assert.equal(p.B.read.drawnMode,1);
  const [a,b]=await Promise.all(p.frames.map(f=>sharp(path.join(dir,f)).extract(p.roi).removeAlpha().raw().toBuffer()));
  let ya=0,yb=0,mae=0,changed=0;
  for(let i=0;i<a.length;i+=3){const ds=[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c]));mae+=ds.reduce((x,y)=>x+y);if(Math.max(...ds)>8)changed++;ya+=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];yb+=.2126*b[i]+.7152*b[i+1]+.0722*b[i+2];}
  const n=a.length/3;assert.equal(n,p.totalPixels);assert.equal(changed,p.maxChannelOver8);
  for(const [x,y] of [[ya/n,p.Yvisible],[yb/n,p.Yabsorption],[mae/a.length,p.rgbMAE]])assert.ok(Math.abs(x-y)<1e-8);
  console.log(`${p.phase}%: Y' ${(ya/n).toFixed(3)} → ${(yb/n).toFixed(3)}; RGB MAE ${(mae/a.length).toFixed(3)}; ${changed}/${n} pixels exceed 8`);
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
