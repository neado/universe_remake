import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { observerId,routes,measure,planck,brightness,bands,hot,cold,stations,sample }
  from '../../../src/celestial-observers/bh-lava/model.mjs';
import { terrain, colors } from '../../../src/celestial-observers/bh-lava/terrain.mjs';

const source = JSON.parse(await readFile('coordination/targets.json','utf8'));
const actual = source.targets.filter(t=>t.id===observerId);
assert.equal(actual.length,1);
assert.equal(actual[0].system,'gargantua-bh');
assert.deepEqual(actual[0].routes,routes);

const near = (a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
for(const lambda of bands) {
  for(let temp=cold;temp<=hot;temp+=10) near(brightness(lambda,planck(lambda,temp)),temp);
}
// An independent SI-units reference at 10 µm and 300 K.
near(planck(10,300),9.92403333,1e-6);
for(const {T} of measure(0)) near(T,cold);
for(const {T} of measure(1)) near(T,hot);
let prev=[cold,cold];
for(let k=1;k<1000;k++){
  const [a,b]=measure(k/1000).map(v=>v.T);
  assert.ok(hot>a && a>b && a>prev[0] && b>prev[1]);
  prev=[a,b];
}
assert.throws(()=>measure(NaN),RangeError);
const fixture={width:3,height:3,field:[-1,0,1,-1,1,0,-1,0,0]};
assert.equal(sample(fixture,0,1,0),null);
near(sample(fixture,1,1,1).fraction,.25);
near(sample(fixture,2,0,4).fraction,1/3);
assert.equal(sample(fixture,1,1,1).count,4);
assert.equal(stations.length,8);
const data=new Set();
for (const station of stations) {
  const p=terrain(320,180,station), px=p.py*p.width+p.px;
  assert.ok(p.field.every(f=>f===-1 || (f>=0 && f<=1)));
  assert.ok(p.field[px]>0 && sample(p,p.px,p.py,5).count>0);
  data.add(p.field[px-16]+p.field[px+4]);
}
assert.equal(data.size,stations.length);
for (const m of [1,2]) {
  const palette=colors(m);
  assert.equal(palette.length,4097);
  assert.ok(palette.every(rgb=>rgb.every(c=>c>=0&&c<=255)));
}
console.log('PASS: route identity, radiance, inversion, 999 mixtures, masked aperture, eight fields, palettes');
