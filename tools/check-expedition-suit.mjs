// Exact native player path with a controlled field camera, no browser claim.
// Lunar dust basis: NASA/TM–2005-213610/REV1, The Effects of Lunar Dust on EVA Systems.
// Mars: https://science.nasa.gov/mars/facts/ . The garments are fictional.
import assert from 'node:assert/strict';
import * as T from 'three';
import { AtlasScene } from '../src/scene.js';
import { createSurvey } from '../src/aurora-survey.js';
import { terrainHeight, SOLAR_BODIES } from '../src/world-data.js';
import { createMotion } from '../src/aurora-motion.js';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';
import { samplePose } from '../src/scene/aurora-preview.js';

const examine = actor => {
  let meshes=0, triangles=0;
  actor.traverse(o => {
    if(!o.isMesh) return;
    meshes++;
    triangles+=(o.geometry.index?.count ?? o.geometry.attributes.position.count)/3;
    assert(o.geometry.attributes.position.array.every(Number.isFinite));
  });
  return { meshes, triangles };
};
const original = createAuroraTraveller('#55eeff','pioneer');
const base=examine(original), rows=[];
const control=createAuroraTraveller('#55eeff','surveyor','martian');
assert(!control.userData.evaKit);
assert.deepEqual(examine(control), base);
for(const [id,isMoon,expected,procedural=false] of [
  ['moon',true,'lunar'],['mars',false,'martian'],['earth',false],['europa',true],
  ['moon',true,undefined,true],['mars',false,undefined,true]
]){
  const seed='ATLAS-7:'+id;
  const visualBody = (isMoon ? SOLAR_BODIES.flatMap(p=>p.moons??[]) : SOLAR_BODIES).find(p=>p.id===id);
  const target={id,name:id,seed,isMoon,procedural,visualBody};
  const survey=createSurvey(target,new Set());
  const state={surfaceTarget:target,survey,surfaceDelta:.025,motion:createMotion(),
    ground:(x,z)=>terrainHeight(x,z,seed),
    player:{x:0,z:7,yaw:0,pitch:0,altitude:0,throttle:0,flying:false,camera:'third'},
    weatherMode:'auto',sunPreset:'day'};
  const world=Object.assign(Object.create(AtlasScene.prototype),{
    scene:new T.Scene(),state,seed,ratio:1,view:'surface',getCachedEnvMap(){return null;},
    balanceSurfaceResolution(){},camera:new T.PerspectiveCamera(50,1,.05,2500),
    goal:new T.Vector3(),offset:new T.Vector3(),target:new T.Vector3(),aim:new T.Vector3(),
    direction:new T.Vector3(),angles:new T.Euler(0,0,0,'YXZ'),time:1,qualityMode:'low',
  });
  world.buildSurface(survey.sites);world.updateSurface(.025);
  const suit=world.data.player;
  assert(suit.visible);assert.equal(suit.userData.evaKit,expected);
  const stats=examine(suit);
  if(expected) {
    assert(stats.meshes<=base.meshes+8 && stats.triangles<=base.triangles+4500);
    assert(suit.getObjectByName('Wrist survey scanner') && suit.getObjectByName('Twin flight cells'));
    const height=new T.Box3().setFromObject(suit,true).getSize(new T.Vector3()).y;
    assert(height>1.75 && height<2.05);
    for(const name of ['idle','run','jump','scan','sample','tune']){
      const preview={name,elapsed:0};
      for(let i=0;i<60;i++){
        preview.elapsed=i/30;
        const args={...samplePose(preview,0),dt:1/30,time:i/30,ground:()=>0};
        suit.userData.animate(args);suit.updateMatrixWorld();
        suit.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
      }
    }
    assert.deepEqual(examine(suit),stats);
  } else assert.deepEqual(stats,base);
  state.player.camera='first';world.updateSurface(.025);assert(!suit.visible);
  state.player.camera='third';state.player.flying=true;world.updateSurface(.025);assert(!suit.visible);
  rows.push({id,procedural,kit:expected??null,...stats});
}
console.log(JSON.stringify({status:'PASS',base,rows,scope:'Three CPU mesh counts, not GPU timing'}));
