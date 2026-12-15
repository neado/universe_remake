import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const result=JSON.parse(await readFile(process.argv[2]??'homeport-ab/result.json','utf8'));
const median=a=>{const n=a.length,b=[...a].sort((x,y)=>x-y);return (b[(n-1)>>1]+b[n>>1])/2;};
const simple=(x,field)=>x.samples.slice(1).map(f=>f[field]).filter(v=>Number.isFinite(v));
const r=v=>Math.round(v*10)/10;
const row=(p,q)=>{
  const a=simple(p,'total'),b=simple(q,'total');
  const broader=a.concat(b);
  const warm=[r(median(a)),r(median(b))];
  // A small change must exceed noise; only interpretation aid with n=4.
  const dispersion=r((Math.max(...broader)-Math.min(...broader))/median(broader));
  return {at:p.at,p95:'not assessed',cold:[p.samples[0].total,q.samples[0].total],warm,warmPct:r((warm[1]/warm[0]-1)*100),fullSpreadOverMedian:dispersion,
    cpuNoRender:[r(median(p.setup)),r(median(q.setup))],draws:[p.samples[1].calls,q.samples[1].calls],
    tri:[p.samples[1].triangles,q.samples[1].triangles],warmRAF:[r(median(simple(p,'raf'))),r(median(simple(q,'raf')))]};
};
const summaries=[];
if(result.errors?.length)console.warn('Invalid or incomplete cases',JSON.stringify(result.errors));
for(const view of ['wide','narrow']){
  const [a,b]=['before','after'].map(v=>result.samples.find(x=>x.view===view&&x.variant===v));
  if(!a||!b)continue;
  assert.equal(a.backend,b.backend);
  assert.equal(a.dpr,1);assert.equal(b.dpr,1);assert.equal(a.quality,'high');assert.equal(b.quality,'high');
  assert.deepEqual([a.w,a.h],[b.w,b.h]);assert.deepEqual(a.stats.map(x=>x.pose),b.stats.map(x=>x.pose));
  summaries.push({view,backend:a.backend,dpr:a.dpr,prep:[a.prep,b.prep],rows:a.stats.map((p,i)=>row(p,b.stats[i]))});
}
console.log(JSON.stringify(summaries,null,2));
if(summaries.length!==2||result.errors.length)process.exitCode=1;
