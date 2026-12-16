import assert from 'node:assert/strict';
import * as oldM from './original/src/celestial-observers/vegac-ii/optics.js';
import * as newM from './pilot/src/celestial-observers/vegac-ii/optics.js';
import * as oldD from './original/src/celestial-observers/vega-d/model.mjs';
import * as newD from './pilot/src/celestial-observers/vega-d/model.mjs';
const radii=Array.from({length:15001},(_,i)=>(11000+i)/10000);
for(const r of radii){
  assert.equal(newM.normalDepth(r),oldM.normalDepth(r),'M2 depth at '+r);
  assert.equal(newD.depth(r),oldD.depth(r),'d depth at '+r);
}
let m=0,d=0;
for(let n=0;n<=1500;n++){
  const r=(1100+n)/1000;
  if(r>=1.12&&r<=2.52){
    for(let angle=-65;angle<=65;angle++){
      if(Math.abs(angle)<5) continue;
      assert.deepEqual(newM.measure(r,angle),oldM.measure(r,angle));m++;
    }
  }
  for(let angle=-42;angle<=42;angle++){
    assert.equal(newD.transmission(r,angle),oldD.transmission(r,angle));d++;
  }
}
console.log(JSON.stringify({strictEqualDepth:radii.length*2,strictEqualTransmission:{vegacii:m,vegaD:d}}));
