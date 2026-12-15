import assert from 'node:assert/strict';
import { createMotion, createSurfaceObstacles, queueMove, surfaceGravity } from '../aurora-motion.js';
import { createSurvey, siteDistance } from '../aurora-survey.js';
import { createAuroraFauna } from '../scene/aurora-fauna.js';
import { createExpeditionStation } from '../scene/expedition-station.js';
import { getExpeditionBiome } from '../scene/surface-expedition.js';
import { terrainHeight } from '../world-data.js';
import { walkSurface, wingNames } from './surface-walk.js';

const worlds = { mars:'biosphere', europa:'cryo', moon:'vacuum', mercury:'thermal' };
const idle = new Set();
// A scan can pulse a lens or beacon, but must preserve its model proportions.
for (const kind of ['solar-drone','solar-rover']) {
  const unit=createAuroraFauna(kind);
  const sizes=new Map();
  unit.traverse(node=>{ if(node.isMesh) sizes.set(node,node.scale.clone()); });
  for (const scanning of [0,1,1,0]) {
    unit.userData.animate({dt:1/60,time:1,scanning});
    for (const [node,size] of sizes) {
      const ratio=node.scale.clone().divide(size);
      assert.ok(Math.abs(ratio.x-ratio.y)<1e-6 && Math.abs(ratio.x-ratio.z)<1e-6);
      assert.ok(ratio.x>=1 && ratio.x<=(scanning ? 1.451 : 1.00001));
    }
  }
}
for (const [id, kind] of Object.entries(worlds)) {
  const seed = 'ATLAS-7:' + id;
  const surfaceTarget = { id, seed, gravityG:surfaceGravity({id}, id==='moon'||id==='europa') };
  const ground = (x,z) => terrainHeight(x,z,seed);
  const station = createExpeditionStation(seed,terrainHeight,getExpeditionBiome(seed,id==='mars')).userData;
  assert.equal(station.archetype,kind);
  assert.ok(wingNames[kind]);
  const spawn = () => ({
    surfaceTarget,ground,survey:createSurvey(surfaceTarget,new Set()), motion:createMotion(),
    player:{ x:0,z:0,yaw:0,pitch:0,jetpackHeight:0,jetpackVel:0 },
  });
  const obstacles = createSurfaceObstacles(ground,{stationObstacles:station.obstacles,sites:spawn().survey.sites});
  for (const dt of [1/60,.1]) {
    const s = spawn();
    const tick = (keys=idle) => walkSurface(s,keys,dt,dt===.1,obstacles,station);
    const guide = (route,target,range) => {
      s.survey.navigate = route;
      let boarded = false;
      for (let t=0;t<20 && s.survey.navigate;t+=dt) {
        boarded = tick();
        for (const o of obstacles) assert.ok(siteDistance(s.player,o) >= o.r+.439, id+' '+o.kind);
      }
      assert.ok(!s.survey.navigate && siteDistance(s.player,target)<=range, id+' '+route+' '+JSON.stringify(s.player));
      assert.equal(boarded,route==='ship');
    };
    guide('wing',station.wingAnchor,5.6);
    guide('ship',s.survey.sites[0],6.5);
    s.survey.navigate='ship';
    assert.equal(tick(new Set(['KeyS'])),false);
    assert.equal(s.survey.navigate,false);
    s.player.x=0; s.player.z=14; s.motion=createMotion();
    s.survey.step=1;
    guide('site',s.survey.sites[1],s.survey.sites[1].range);
    s.survey.navigate='wing';
    tick(new Set(['KeyD']));
    assert.equal(s.survey.navigate,false);
    for (const code of ['KeyZ','KeyR','Space']) {
      s.survey.navigate='wing';
      queueMove(s.motion,code);
      tick();
      assert.equal(s.survey.navigate,false);
    }
    assert.ok(s.motion.airborne);
  }
  const s=spawn();
  const reverse=new Set(['KeyS']);
  for (let i=0;i<180;i++) walkSurface(s,reverse,1/60,false,obstacles,station);
  assert.ok(s.motion.blocked && Math.abs(s.player.z-5.01)<.01);
  console.log(id,kind,obstacles.length,'PASS');
}
