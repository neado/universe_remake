import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { DirectionalLight, HemisphereLight, Scene, Vector4 } from 'three';
import { createEntryDome, earthOrbitMaterial } from '../src/scene/entry-view.js';
import { earthSkyResolution, updateSkyBudget } from '../src/scene/earth-sky-resolution.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';
import { AtlasScene } from '../src/scene.js';

function rig(parallel=true){
  const dome=createEntryDome(flightProfile('earth'));
  const u=dome.material.uniforms;
  const seen=[], ready=new Set();
  const scene={renderer:{
    extensions:{has:name=>parallel && name==='KHR_parallel_shader_compile'},
    compile:mesh=>seen.push(mesh.material.name),
    properties:{get:mat=>({currentProgram:{isReady:()=>ready.has(mat.name)}})}
  }};
  function draw(height){
    dome.userData.selectAltitude(height,scene);
    const meshes=[dome,...dome.children];
    assert.equal(new Set(meshes.map(m=>m.material)).size,3);
    assert(meshes.every(m=>m.material.uniforms===u));
    dome.onAfterRender();
    return meshes.filter(m=>m.visible).map(m=>Object.keys(m.material.defines)[0]);
  }
  return {draw,seen,ready,u};
}

const entry=rig();
for(let i=0;i<3;i++)assert.deepEqual(entry.draw(397400),['EARTH_ORBIT']);
assert.deepEqual(entry.seen,[]);
assert.deepEqual(entry.draw(300000),['EARTH_ORBIT']);
assert.deepEqual(entry.seen,['EarthFlight']);
entry.ready.add('EarthFlight');
assert.deepEqual(entry.draw(200000),['EARTH_ORBIT']);
entry.ready.add('EarthBanks');
assert.deepEqual(entry.draw(110000),['EARTH_BASE','EARTH_BANKS']);
assert.deepEqual(entry.draw(90000),['EARTH_BASE']);
for(const h of [87999,42000,32000,12000,6000,24]){
  assert.deepEqual(entry.draw(h),['EARTH_BASE','EARTH_BANKS']);
}
assert.deepEqual(entry.seen,['EarthFlight','EarthBanks']);
const slow=rig();
for(let i=0;i<5;i++)assert.deepEqual(slow.draw(220000),['EARTH_ORBIT']);
assert.deepEqual(slow.draw(71000),['EARTH_ORBIT']);
slow.ready.add('EarthFlight');
slow.ready.add('EarthBanks');
assert.deepEqual(slow.draw(69000),['EARTH_ORBIT','EARTH_BASE','EARTH_BANKS']);
assert.equal(slow.u.detailBlend.value,0);
assert.deepEqual(slow.draw(90000),['EARTH_BASE','EARTH_BANKS']);
assert.equal(slow.u.detailBlend.value,1);
const jump=rig();
for(let i=0;i<5;i++)jump.draw(106000);
// Earth keeps the world-locked orbital cloud field through low altitude.
// There is no visual downgrade to the old template pass during descent.
assert.deepEqual(jump.draw(12000),['EARTH_ORBIT']);
assert.deepEqual(jump.draw(6000),['EARTH_ORBIT']);
jump.ready.add('EarthFlight');
assert.deepEqual(jump.draw(4030),['EARTH_ORBIT']);
jump.ready.add('EarthBanks');
assert.deepEqual(jump.draw(9300),['EARTH_ORBIT','EARTH_BASE','EARTH_BANKS']);
assert.deepEqual(jump.seen,entry.seen);
// A cold start at ground level must eventually leave the preview, too.
const low=rig();
for(let i=0;i<6;i++)assert.deepEqual(low.draw(24),['EARTH_ORBIT']);
assert.deepEqual(low.seen,entry.seen);
assert.deepEqual(low.draw(24),['EARTH_ORBIT']);
low.ready.add('EarthFlight');
assert.deepEqual(low.draw(24),['EARTH_ORBIT']);
assert.equal(low.u.detailBlend.value,1);
low.ready.add('EarthBanks');
let time=1000;
const clock=mock.method(performance,'now',()=>time);
assert.deepEqual(low.draw(24),['EARTH_ORBIT','EARTH_BASE','EARTH_BANKS']);
assert.equal(low.u.detailBlend.value,0);
for(let i=0;i<24;i++) {
  const previous=low.u.detailBlend.value;
  time+=i===0 ? 600 : 50;
  low.draw(24);
  const current=low.u.detailBlend.value;
  assert.ok(current>=previous && current-previous<.07);
}
assert.equal(low.u.detailBlend.value,1);
assert.deepEqual(low.draw(24),['EARTH_BASE','EARTH_BANKS']);
clock.mock.restore();
assert.deepEqual(low.seen,entry.seen);
assert.deepEqual(low.draw(95000),['EARTH_BASE']);
assert.deepEqual(low.draw(600),['EARTH_BASE','EARTH_BANKS']);
assert.equal(low.u.detailBlend.value,1);
assert.deepEqual(rig(false).draw(24),['EARTH_BASE','EARTH_BANKS']);

// Pre-linking must not replace the uniform dictionary cached by Three.
const prepared=earthOrbitMaterial(), dictionary=prepared.uniforms;
const dome=createEntryDome(flightProfile('earth'),null,null,prepared);
const view=new Scene(), sun=new DirectionalLight(), ambient=new HemisphereLight();
view.add(sun,ambient,dome);
const {budget,render}=earthSkyResolution(view,dome,ambient,sun);
const tick=(n,seconds,scale=.64,moving=true)=>{
  for(let i=0;i<n;i++)updateSkyBudget(budget,seconds,scale,moving);
};
tick(1,.32);
tick(400,1/60);
tick(30,.07,1);
assert.equal(budget.level,0);
assert.equal(render(null,null,1),false);
tick(12,.05);
assert.equal(budget.level,1);
tick(45,.12);
assert.equal(budget.level,3);
tick(180,1/30);
assert.equal(budget.level,2);
tick(600,1/60);
assert.equal(budget.level,0);
tick(13,.055,1,false);
assert.equal(budget.level,1);

for (const moving of [true,false]) {
  const ratios=[];
  const controller={
    data:{earthSky:{budget:{level:0,slow:0,fast:0}},prepareLanding:()=>false},
    renderer:{setPixelRatio:r=>ratios.push(r)},state:{},ratio:1.25,
  };
  const frame=s=>AtlasScene.prototype.balanceSurfaceResolution.call(controller,s,moving,moving);
  frame(.32);
  frame(.016);
  for(let i=0;i<4;i++)frame(.11);
  assert.deepEqual(ratios,[]);
  for(let i=0;i<40;i++)frame(.11);
  assert.deepEqual(ratios,[.8]);
  assert.equal(controller.data.deferLandingFrames,2);
  controller.state.portrait=true;
  frame(.1);
  assert.deepEqual(ratios,[.8,1.25]);
  controller.state.portrait=false;
  for(let i=0;i<800;i++)frame(.016);
  assert.equal(controller.data.earthSky.budget.level,0);
  assert.equal(controller.data.renderScale,1);
}

const viewport=new Vector4(0,0,1280,720), initial=viewport.clone();
let copy=null, count=0, fail;
const renderer={
  autoClear:true,autoClearColor:true,shadowMap:{autoUpdate:true,needsUpdate:true},
  info:{autoReset:true,render:{calls:0,triangles:0}},
  getViewport:v=>v.copy(viewport),
  setViewport:(...args)=>args.length===1?viewport.copy(args[0]):viewport.set(...args),
  getDrawingBufferSize:v=>v.set(1024,576),getPixelRatio:()=>.8,
  getRenderTarget:()=>null,getScissorTest:()=>false,
  copyFramebufferToTexture:(origin,tex)=>{copy=tex;},
  render(s) {
    count++;
    const main=s===view;
    assert.equal(dome.visible,!main);
    assert.equal(view.children.at(-1).visible,main);
    assert.equal(this.shadowMap.autoUpdate,main);
    assert.equal(dome.parent,view);
    assert.equal(sun.parent,view);
    if (fail===(main?'scene':'sky'))throw new Error(fail);
    this.info.render.calls=main?8:2;
  },
};
assert.equal(render(renderer,null,.64),false);
dome.userData.selectAltitude(300000,{renderer:{extensions:{has:()=>true}}});
assert.equal(dome.material,prepared);
assert.equal(dome.material.uniforms,dictionary);
assert.equal(dictionary.lightSamples.value,2);
assert.equal(dictionary.weatherOctaves.value,6);
// Tier 1 (.72) exceeds the reduced world buffer (.64). Skip the copy
// until sustained overload selects tier 2 (.56).
assert.equal(render(renderer,null,.64),false);
tick(9,.07);
assert.equal(budget.level,2);
const originalPixel=dictionary.pixel.value;
assert.equal(render(renderer,null,.64),true);
assert.equal(dictionary.pixel.value,originalPixel);
assert.deepEqual([budget.width,budget.height,count,renderer.info.render.calls],[896,504,2,10]);
const texture=copy;
assert.equal(render(renderer,null,.64),true);
assert.equal(copy,texture);
renderer.getScissorTest=()=>true;
assert.equal(render(renderer,null,.64),false);
renderer.getScissorTest=()=>false;
for(fail of ['sky','scene']){
  assert.throws(()=>render(renderer,null,.64),new RegExp(fail));
  assert.deepEqual(viewport,initial);
  assert.deepEqual(renderer.shadowMap,{autoUpdate:true,needsUpdate:true});
  assert.equal(view.children.at(-1).visible,false);
  assert.equal(dome.visible,true);
}
console.log(JSON.stringify({status:'PASS',checks:['orbit to lake','nonblocking orbital start','late completion','staged warmup','material ownership','synchronous fallback','prelinked uniforms','sustained pressure and recovery','one resize before warmup','GPU copy and state restoration']}));
