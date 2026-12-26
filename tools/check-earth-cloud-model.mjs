import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeEarthCloudNoise, worldShader } from '../src/scene/earth-moon-view.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';
import { FLIGHT_SCENES } from '../src/data/flight-scenes.js';

const first=makeEarthCloudNoise(), second=makeEarthCloudNoise();
const {data,width,height,depth}=first.image;
assert.notEqual(first,second);
assert.equal(data,second.image.data);
assert.deepEqual([width,height,depth,data.length],[64,64,64,64**3*4]);
for(const axis of ['wrapS','wrapT','wrapR']) assert.equal(first[axis],THREE.RepeatWrapping);
assert.equal(first.magFilter,THREE.LinearFilter);
assert.equal(first.minFilter,THREE.LinearMipmapLinearFilter);
assert.equal(first.generateMipmaps,true);
const sample=(x,y,z,c)=>data[4*((z&63)*4096+(y&63)*64+(x&63))+c];
for(let c=0;c<4;c++) {
  let sum=0,square=0,gradient=0;
  for(let z=0;z<64;z+=2) for(let y=0;y<64;y+=2) for(let x=0;x<64;x+=2) {
    const v=sample(x,y,z,c); sum+=v;square+=v*v;
    gradient+=Math.abs(v-sample(x+1,y,z,c));
    assert.equal(v,sample(x+64,y-64,z+64,c));
  }
  const n=32**3, variance=square/n-(sum/n)**2;
  assert(variance>250 && gradient/n>1,`channel ${c} lacks spatial detail`);
}
const earth=worldShader(flightProfile('earth')), moon=worldShader(flightProfile('moon'));
for(const symbol of ['cloudCells3D','lowCloudDensity','cloudInterval','cloudShadow','lowCloudVolume','cirrus','middleCloud','convectiveCloud']) {
  assert(earth.includes(symbol),symbol);
  assert(!moon.includes(symbol),`lunar shader contains ${symbol}`);
}
assert(earth.includes('float detailWeight=1.-smoothstep(18500.,88000.,h);'));
assert(earth.includes('if(detailWeight>.0005 && h<88000.)'));
assert(earth.includes('float cover=1.-pow(max(.0001,1.-c.a),weight);'));
assert(earth.includes('c.rgb*(cover/c.a)'));
// Daylight is applied in straight colour space, without lifting the
// night pass or turning a clear gap into a white film.
assert(earth.includes('vec3 lit=clouds.rgb/clouds.a;'));
assert(earth.includes('clouds.rgb=white*clouds.a;'));
assert(earth.includes('float sunlit=day*(1.-dawn)'));
assert(earth.includes('if(visibility<=.055) break;'));
assert(earth.includes('if(visibility<=.05) break;'));
assert(!earth.includes('clouds*=descentCloudWeight'));
assert(earth.includes('float elevation=v.y+sqrt(max(0.,C))/(R+h);'));
assert(earth.includes('distantAir=mix(distantAir,azure,clear*mask*fade);'));
assert(earth.includes('float orbitalWeight=smoothstep(15700.,34700.,h);'));
const optical=(alpha,weight)=>1-Math.max(.0001,1-alpha)**weight;
assert(optical(.99,.75)>.96 && optical(.08,.75)<.07);
for(const a of [.07,.5,.985]){
  assert(Math.abs(optical(a,.6)+(1-optical(a,.6))*optical(a,.4)-a)<1e-6);
}
assert(earth.includes('mix(52.,128.,resolved)'));
assert(earth.includes('mix(36.,88.,resolved)'));
assert(earth.includes('textureLod(cloudCells3D,q,lod)'));
assert(earth.includes('float ds=span/float(iceSteps)'));
assert(earth.includes('for(int i=0;i<iceSteps;i++)'));
assert(earth.includes('float count=maxSamples-1.'));
assert(!earth.includes('fract(bounds.x/spacing)'));
const heights=new Map(FLIGHT_SCENES.map(scene=>[scene.id,scene.height]));
assert.equal(heights.get('stratosphere'),32000);
assert.equal(heights.get('cirrus'),12000);
assert.equal(heights.get('clouds6km'),6000);
first.dispose();second.dispose();
console.log(JSON.stringify({status:'PASS',checks:['texture reuse','periodic cells','spatial variation','earth/moon shader isolation','volume mipmaps','full cirrus interval','radial end cells','32/12/6 km routes']}));
