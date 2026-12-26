import assert from 'node:assert/strict';
import { watershedHeight, watershedMap } from '../src/scene/earth-watershed.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';
import { worldShader } from '../src/scene/earth-moon-view.js';
import { takeEarthHelm, stepEarthHelm } from '../src/scene/planet-approach.js';

const first=watershedMap(),second=watershedMap();
assert.notEqual(first,second);
assert.equal(first.image.data,second.image.data);
const {width,height,data}=first.image;
assert.equal(width,height);
let summit=0,water=0,steepest;
for(let j=0;j<height;j+=3)for(let i=0;i<width;i+=3){
  const k=4*(j*width+i);
  const x=(i+.5-width/2)*48, north=(j+.5-height/2)*48;
  const z=watershedHeight(x,north);
  assert.equal(z,(256*data[k]+data[k+1])/16);
  assert(data[k+3]*16>=z,'ray skip bound below local relief');
  const corner=watershedHeight(x+24,north+24);
  assert(data[k+3]*16>=corner,'ray skip bound misses adjacent texel');
  if(data[k+2]>170){water++; assert(z<1);}
  if(z>summit){summit=z;steepest={x,z:7-north};}
}
assert(water>300 && summit>1400 && summit<3100);
assert.equal(watershedHeight(0,0),0);
assert.equal(watershedHeight(-2000000,0),0);
const earth=flightProfile('earth');
for(let i=0;i<=1000;i++){
  const p=earth.pose(i/1000);
  assert(p.height>=watershedHeight(p.x,-p.arc)-.001,'approach penetrates terrain');
}
const route={world:'earth',level:0,direction:1,look:0,tilt:0};
assert(takeEarthHelm(route));
Object.assign(route.manual,steepest,{height:summit+.1,vy:-50});
stepEarthHelm(route,{},.05,new Set(['KeyZ']),()=>0);
assert(route.manual.height>=summit);
assert(worldShader(earth).includes('basinHit'));
assert(!worldShader(flightProfile('moon')).includes('watershed'));
first.dispose();second.dispose();
console.log(JSON.stringify({status:'PASS',water,summit,approachSamples:1001}));
