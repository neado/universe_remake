import assert from 'node:assert/strict';
import { FLIGHT_SCENES } from '../src/data/flight-scenes.js';
import { flightFloor, watershedHeight } from '../src/scene/earth-watershed.js';
import { cityMap } from '../src/scene/earth-city-lights.js';
import { createEarthFreeFlight } from '../src/scene/earth-free-flight.js';
import { stepEarthHelm } from '../src/scene/planet-approach.js';

// A preset must be flyable on its first frame, before the helm clamps it.
const clearance={};
for(const scene of FLIGHT_SCENES.filter(p=>p.height!=null)) {
  const gap=scene.height-flightFloor(scene.x??0,scene.north??0);
  assert(gap>10,scene.id+' starts too close to the surface: '+gap);
  clearance[scene.id]=Math.round(gap);
}
let narrowest=Infinity;
for(let dx=-2400;dx<2400;dx+=80) {
  const x=dx-9000, north=4500+520*Math.sin(dx/890)+190*Math.sin(dx/310);
  const bottom=watershedHeight(x,north);
  const shoulder=Math.min(watershedHeight(x,north-1000),watershedHeight(x,north+1000));
  narrowest=Math.min(narrowest,shoulder-bottom);
}
assert(narrowest>240,'lost the flyable cut');
const peaks=[];
for(let i=0;i<72;i++) {
  const theta=i*Math.PI/36;
  const sample=r=>watershedHeight(9200+r*Math.cos(theta),-5000+r*Math.sin(theta));
  assert.equal(sample(900),0,'rock in lake interior');
  let peak=0;
  for(let r=1800;r<3200;r+=48)peak=Math.max(peak,sample(r));
  peaks.push(peak);
}
assert(Math.max(...peaks)-Math.min(...peaks)>650 && peaks.filter(h=>h>730).length>42);

// Every rendered roof needs matching headroom. Exercise the real helm
// at the tallest one as well as the map query used by the chase arm.
const map=cityMap(watershedHeight), data=map.image.data;
let roofs=0, highest={height:0};
for(let k=0;k<data.length;k+=4) {
  if(!data[k])continue;
  const cell=k/4, x=1296+(cell%40+.5)*48, north=4464+(Math.floor(cell/40)+.5)*48;
  const height=data[k]+data[k+1];
  assert(flightFloor(x,north)>=height+4);
  if(height>highest.height)highest={x,north,height};
  roofs++;
}
map.dispose();
assert(roofs>100);
const {x,north,height}=highest;
const manual=createEarthFreeFlight({x,z:7-north,height:height+5});
manual.anchor={x:0,z:7,crossTrack:0,longitude:0,rotation:0,time:0};
const route={world:'earth',manual,hold:false};
const keys=new Set(['KeyZ']);
for(let i=0;i<60;i++)stepEarthHelm(route,{},1/60,keys);
assert.equal(manual.height,height+4);
console.log(JSON.stringify({status:'PASS',clearance,roofs,highest,narrowest,
  rim:[Math.min(...peaks),Math.max(...peaks)]}));
