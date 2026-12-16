import assert from 'node:assert/strict';
import { AtlasScene } from '../src/scene.js';
import { STAR_SYSTEMS as EXPLORE } from '../src/explore/explore-systems-catalog.js';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { isMannIceHazeTarget } from '../src/scene/mann-ice-haze-observation.js';
import { mannHazeReference,syncMannIceHazeObservation } from '../src/ui/mann-ice-haze-observation.js';

const gargantua=getStarSystemPreset('gargantua');
const list=buildIntraSystemWarpTargets(gargantua,SOLAR_BODIES);
const mann=list.find(t=>t.id==='gargantua-mann');
assert.equal(list.filter(t=>t.id==='gargantua-mann').length,1);
assert(!EXPLORE.find(s=>s.id==='gargantua-bh').wonders.some(o=>o.id==='gargantua-mann'));
assert(isMannIceHazeTarget(mann,{systemSpec:gargantua}));
const open=(target=mann,state={})=>AtlasScene.prototype.createOrbitStage.call(
  {state:{systemSpec:gargantua,seed:'ATLAS-7',...state},camera:{aspect:1000/720}},target,0,0);
const stage=open(), world=stage.primary, model=world.userData.mannIceHazeObservation;
assert(model,'the exact native scene hook must mount');
assert.equal(model.mode,0);
assert.equal(model.hypothetical,false);
assert(world.material.depthWrite && !world.material.transparent);
assert.equal(world.material.uniforms.uType.value,1);
assert.equal(world.material.uniforms.uMannIceHazeMode.value,0);
assert.match(world.material.fragmentShader,/uMannIceHazeMode == 1 \? vec3\(0\.\)/);
assert.match(world.material.fragmentShader,/if \(uMannIceHazeMode == 2\)/);
const shell=world.getObjectByName('grand-orbit-atmosphere');
const cameraIndependentPosition=world.position.clone();
assert(shell?.visible);
model.setMode(1);
assert(!shell.visible);
model.setMode(2);
assert(shell.visible);
model.setMode(0);
assert(shell.visible);
assert(world.position.equals(cameraIndependentPosition));
assert(!model.setMode(3));
shell.visible=false; model.setMode(2);assert(shell.visible);model.setMode(0);assert(!shell.visible);
shell.visible=true;

const noShell=open(mann,{seed:'MANNSIM'}), hypothetical=noShell.primary.userData.mannIceHazeObservation;
assert(hypothetical?.hypothetical);
assert(!noShell.primary.getObjectByName('grand-orbit-atmosphere'));
const optional=noShell.primary.getObjectByName('mann-hypothetical-haze');
assert(optional&&!optional.visible);
assert(optional.material.uniforms.uSunWorldPos.value.equals(noShell.sunWorldPos));
hypothetical.setMode(1); assert(!optional.visible);
hypothetical.setMode(2); assert(optional.visible);
hypothetical.setMode(0); assert(!optional.visible);

class Node {
 constructor(){this.children=[];this.attr={};this.events={};this.dataset={};this.style={setProperty(){}};}
 setAttribute(k,v){this.attr[k]=v;}
 addEventListener(k,v){this.events[k]=v;}
 append(...v){for(const kid of v){this.children.push(kid);kid.parent=this;}}
 remove(){this.parent.children=this.parent.children.filter(k=>k!==this);}
 click(){this.events.click?.();}
}
const app=new Node();app.ownerDocument={createElement:()=>new Node()};
let redraw=0;
const sync=mesh=>syncMannIceHazeObservation(app,mesh,()=>redraw++);
sync(world);
const panel=app.children[0],[row,note,link]=panel.children,[composite,ice,haze]=row.children;
assert.equal(link.href,mannHazeReference);
assert.equal(composite.attr['aria-pressed'],'true');
assert.match(note.textContent,/虚构/);
ice.click();assert.equal(ice.attr['aria-pressed'],'true');
haze.click();assert.equal(haze.attr['aria-pressed'],'true');assert.match(note.textContent,/不是实测大气/);
sync(noShell.primary);
assert.equal(model.mode,0);
const [row2,note2]=app.children[0].children;
assert.match(note2.textContent,/默认只有模拟冰面/);
assert.equal(row2.children[2].textContent,'假设薄霾');
row2.children[2].click();
assert.match(note2.textContent,/不代表实际存在大气/);
sync(null);
assert.equal(hypothetical.mode,0);
assert.equal(app.children.length,0);
haze.click();assert.equal(model.mode,0);assert.equal(redraw,3);

for(const [target,state] of [
  ...list.filter(t=>t.id!==mann.id).map(t=>[t,{}]),
  [{...mann,procedural:true},{}],
  [{...mann,systemId:'carina'},{}],
  [{...mann,body:{...mann.body,name:'程序仿曼恩'}},{}],
  [mann,{scaleId:7}],
  [mann,{systemSpec:{id:'gargantua',procedural:true}}],
  [mann,{systemSpec:{...gargantua,isCatalogPreset:false}}],
]) {
 const variant=open(target,state);
 assert(!variant.primary.userData.mannIceHazeObservation);
 sync(variant.primary);
 assert.equal(app.children.length,0);
 variant.dispose();
}
noShell.dispose();stage.dispose();
console.log('PASS Mann: canonical Atlas-only route, exact frost/aerosol layers, no-shell fallback only in hypothetical mode, and siblings unchanged');
