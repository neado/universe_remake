import assert from 'node:assert/strict';
import { advanceSurvey, createSurvey, nextSite, siteDistance, surveyAction, surveyText } from '../src/aurora-survey.js';
import { createMotion, createSurfaceObstacles } from '../src/aurora-motion.js';
import { prepareCourtyard, startReading, tickReading, roomAction, guideCourtyard } from '../src/courtyard-play.js';
import { estateObstacles } from '../src/scene/earth-estate.js';
import { samplePose } from '../src/scene/aurora-preview.js';

const target = { id:'earth', seed:'ATLAS-7:earth' };
const records = new Set();
function save(id) {
  assert(!records.has(id), 'duplicate award');
  records.add(id);
}
const f = createSurvey(target, records), p = { x:0,z:0,yaw:0,pitch:0 }, m = createMotion();
prepareCourtyard(f);
const [ship, drone, rover, relay] = f.sites;
const anchor = { x:8.2, z:-29.7 }, flat = () => 0;
const obstacles = [...createSurfaceObstacles(flat,{sites:f.sites,shipDocked:true}),
  ...estateObstacles(flat), {x:rover.x,z:rover.z,r:.92}];
assert(siteDistance(p,ship) > ship.range);
assert.equal(siteDistance(ship.hatch,ship),0);
assert.equal(f.step,0);
const read = action => {
  assert(startReading(f,p,m,action));
  assert.equal(tickReading(f,p,m,.31),undefined);
  const kind = tickReading(f,p,m,.18);
  assert.equal(kind,action);
  surveyAction(f,p,kind,save);
  assert.equal(tickReading(f,p,m,.41),undefined);
  assert(!m.reading && !m.gesture);
};
for (const reason of ['airborne','slideLeft','dashLeft','sprint']) {
  assert(startReading(f,p,m,'scan'));
  tickReading(f,p,m,.25);
  m[reason] = 1;
  assert.equal(tickReading(f,p,m,.26),undefined);
  assert(!m.gesture && !m.reading);
  assert.equal(f.step,0);
  m[reason] = 0;
}
m.speed = 3.4;
read('scan');
assert.equal(f.step,1);
function walk(action) {
  const dest = action === 'home' ? ship : nextSite(f);
  surveyAction(f,p,action,save);
  let i = 0;
  for (;i < 2400 && f.navigate;i++) {
    advanceSurvey(f,p,1/60,false,false);
    guideCourtyard(f,p,1/60,false,obstacles,anchor);
    for (const o of obstacles) assert(Math.hypot(o.x-p.x,o.z-p.z) >= o.r+.44-1e-5);
    assert(((p.x-anchor.x)/14.6)**4+((p.z-anchor.z)/6.76)**4 >= 1-1e-5);
  }
  assert(i > 0 && i < 2400 && siteDistance(p,dest) < dest.range);
}
walk('use');
for (let i=0;i<1500;i++) {
  advanceSurvey(f,p,1/60,false,false);
  assert(siteDistance(p,drone) < drone.range, 'target wandered out of reach');
}
const x = p.x;
assert(startReading(f,p,m,'use'));
p.x -= 12;
assert.equal(tickReading(f,p,m,.49),undefined);
assert.equal(f.step,1);
p.x = x;
read('use');
walk('use');
read('use');
walk('use');
assert.equal(nextSite(f),relay);
surveyAction(f,p,'use',save);
assert(f.syncing);
for (const tone of f.order.slice(0,-1)) surveyAction(f,p,tone,save);
assert(startReading(f,p,m,f.order[2]));
m.airborne = true;
tickReading(f,p,m,.51);
m.airborne = false;
assert.equal(f.step,3);
read(f.order[2]);
assert.equal(records.size,4);
walk('home');
assert.equal(surveyText(f,p).action,'登舰');
assert(siteDistance(p,ship) < .001);
assert.equal(surveyAction(f,p,'use',save),'board');
const restored = createSurvey(target,records);
prepareCourtyard(restored);
assert.equal(restored.step,4);
assert.equal(restored.prefix,f.prefix);
assert(!createSurvey({id:'mars',seed:'ATLAS-7:mars'},records).sites[0].hatch);
Object.assign(p,{x:8.2,z:-44});
walk('home');
Object.assign(p,{x:0,z:9.1});
walk('home');
Object.assign(p,{x:8.2,z:-22.94});
walk('home');
const where = (level,dx,dz) => roomAction({anchor,inside:true,entry:{},interior:{userData:{level:()=>level}}},
  {x:anchor.x+dx,z:anchor.z+dz});
assert.equal(where('gallery',0,-3),'observe');
assert.equal(where('stairs',5,.6),'locate');
assert.equal(where('lobby',0,1.5),'service');
assert.equal(where('lobby',0,3),'leave');
for (const name of ['idle','turn','scan','sample','tune','call']) {
  const pose = samplePose({name,elapsed:.36},0);
  assert.equal(pose.gait,0);
  assert(Number.isFinite(pose.stride));
}
console.log(JSON.stringify({status:'PASS',survey:f.step,records:records.size,landing:ship.hatch}));
