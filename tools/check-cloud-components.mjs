import assert from 'node:assert/strict';
import { cloudComponents, cloudLayers, cloudShader, createCloudUniforms, flightCloudMix, setCloudLayers } from '../src/scene/clouds/index.js';
import { worldShader } from '../src/scene/earth-moon-view.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';
import { createEntryDome, earthOrbitMaterial, setSkyFootprint } from '../src/scene/entry-view.js';

const a=createCloudUniforms(), b=createCloudUniforms();
assert.notEqual(a.cloudCells3D.value,b.cloudCells3D.value);
assert.equal(a.cloudCells3D.value.image.data,b.cloudCells3D.value.image.data);
assert.notEqual(a.cloudMix.value,b.cloudMix.value);
assert.deepEqual(cloudLayers,['low','middle','cirrus','storm']);
const mix=a.cloudMix.value;
assert.equal(setCloudLayers(mix,{cirrus:.125,middle:0}),mix);
assert.deepEqual(mix.toArray(),[1,0,.125,1]);
for (const invalid of [{unknown:1},{low:0,storm:-.1},{low:NaN},{low:2},{low:'1'}]) {
  assert.throws(()=>setCloudLayers(mix,invalid),RangeError);
  assert.deepEqual(mix.toArray(),[1,0,.125,1]);
}
assert.deepEqual(b.cloudMix.value.toArray(),[1,1,1,1]);
const earth=flightProfile('earth'), orbit=earthOrbitMaterial(), flight=worldShader(earth);
assert.ok(orbit.fragmentShader.includes(cloudShader('orbit')));
assert.ok(flight.includes(cloudShader('flight')));
assert.ok(!worldShader(flightProfile('moon')).includes('cloudMix'));
assert.throws(()=>cloudShader('ground'),RangeError);
for(const [name,source] of Object.entries(cloudComponents)) {
  assert.equal(flight.split(source).length-1,1,name);
  const shared=['province','shell','cells','weather','orbit','composite'].includes(name);
  assert.equal(orbit.fragmentShader.includes(source),shared,name);
}
const dome=createEntryDome(earth,null,null,orbit);
assert.equal(orbit.uniforms.cloudMix.value,flightCloudMix);
assert.equal(dome.material.uniforms.cloudMix.value,flightCloudMix);
assert.equal(orbit.uniforms.cloudElapsed,dome.material.uniforms.cloudElapsed);
setSkyFootprint(orbit.uniforms,58,720);
const angle=orbit.uniforms.cloudAngle.value;
setSkyFootprint(orbit.uniforms,58,720,.64);
assert.equal(orbit.uniforms.cloudAngle.value,angle);
assert(orbit.uniforms.pixel.value>angle);
assert.deepEqual(flightCloudMix.toArray(),[1,1,1,1]);
console.log('CLOUD_COMPONENTS_PASS',Object.keys(cloudComponents).length,'components, both passes, shared mix and clock');
