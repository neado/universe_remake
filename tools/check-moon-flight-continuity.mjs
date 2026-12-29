// CPU acceptance of the actual chart, orbit stage, camera and landing grid.
// Does not compile GLSL or infer visual continuity from identical uniforms.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as T from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES, terrainHeight } from '../src/world-data.js';
import { createSolarMoonGlobe } from '../src/celestial-observers/sol-moons/moon-globe.mjs';
import { createExpeditionTerrain, getExpeditionBiome } from '../src/scene/surface-expedition.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';
import { captureEntryView, captureFlyby, createEntryDome, frameOrbitSkiff, frameWorldEntry,
  prepareFlightOrbit, orientFlightSun } from '../src/scene/entry-view.js';
import { surfaceSun, companionOrigin } from '../src/scene/earth-moon-view.js';
import { moonSiteFrame } from '../src/scene/moon-flight-frame.js';
import { moonMapGLSL } from '../src/scene/moon-flight-map.js';
import { NEAR_SIDE_TRAINING_SITE } from '../src/scene/lunar-observer.js';

const hash = array => createHash('sha256').update(array).digest('hex');
const moon = SOLAR_BODIES.find(b => b.id === 'earth').moons.find(m => m.id === 'moon');
const profile = flightProfile('moon'), radius = profile.radiusKm * 1000;
const camera = new T.PerspectiveCamera(58,16/9,.05,9000);
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const up = V(0,1), east = V(1), south = V(0,0,1);
const scene = new T.Scene(), seed = 'ATLAS-7:moon';
const terrain = createExpeditionTerrain(seed,getExpeditionBiome(seed,false),terrainHeight);
const { position,normal,color } = terrain.geometry.attributes;
const meshHash = () => [position,normal,color,terrain.geometry.index].map(x => hash(x.array));
const before = meshHash();
const chart = createSolarMoonGlobe(T,moon.radius);
const stage = AtlasScene.prototype.createOrbitStage.call({state:{seed:'ATLAS-7'},camera},
  {id:'moon',isMoon:true,parentId:'earth',systemId:'sol',body:moon},0,0);
const orbit = prepareFlightOrbit(scene,stage,new T.Group(),new T.Group(),0,0,null);
const horizon = scene.children.at(-1), entryDome = createEntryDome(profile,undefined,terrain);
const u = entryDome.material.uniforms, orb = horizon.material.uniforms;
const map = chart.material.uniforms.uMoonMap.value;
let releases = 0;
map.addEventListener('dispose', () => ++releases);
for (const mesh of [chart,stage.primary,horizon,entryDome]) {
  assert.equal(mesh.material.uniforms.uMoonMap.value,map);
  assert(mesh.material.fragmentShader.includes(moonMapGLSL));
}
assert.equal(map.wrapS,T.RepeatWrapping);
assert.equal(map.wrapT,T.ClampToEdgeWrapping);
assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
assert.equal(map.colorSpace,T.NoColorSpace);
assert.equal(map.flipY,false);
assert.equal(map.format,T.RGFormat);
assert.equal(hash(map.image.data),'fc939d0e0155bdbc5ee702f4b85706795d6329b164b013888ea8cbce3e351f40');
assert.equal(orb.hasPadRelief.value,false);
assert.equal(u.hasPadRelief.value,true);
assert.equal(stage.primary.material.uniforms.uIceMode,orb.uIceMode);
assert.notEqual(u.uIceMode,orb.uIceMode);
assert(!stage.primary.userData.showcasePreview);

const deg = Math.PI/180;
const direction = (lon,lat) => V(Math.cos(lat*deg)*Math.sin(lon*deg),Math.sin(lat*deg),Math.cos(lat*deg)*Math.cos(lon*deg));
const coords = p => [Math.atan2(p.x,p.z)/deg,Math.atan2(p.y,Math.hypot(p.x,p.z))/deg];
function sample(p) {
  const [lon,lat] = coords(p);
  const { width:w,height:h,data } = map.image;
  const x = w*(.5+lon/360)-.5, y = h*(.5-lat/180)-.5;
  const i = Math.floor(x), j = Math.floor(y);
  const get = (a,b,c) => data[2*((a+w)%w + w*T.MathUtils.clamp(b,0,h-1))+c];
  const channel = c => T.MathUtils.lerp(...[j,j+1].map(b =>
    T.MathUtils.lerp(get(i,b,c),get(i+1,b,c),x-i)),y-j);
  return [channel(0),(channel(1)-128)*80];
}
const sites = [[-16,33],[59,17],[20,-50],[150,35],[-75,5]];
const landmarks = sites.map(([lon,lat]) => ({lon,lat,greyHeight:sample(direction(lon,lat))}));
for (const i of [0,1]) {
  assert(landmarks[i].greyHeight[0]+25 < landmarks[2].greyHeight[0]);
  assert(landmarks[i].greyHeight[1]+2500 < landmarks[3].greyHeight[1]);
}
const seam = [0,1].map(i => Math.abs(sample(direction(180-1e-9,15))[i]-sample(direction(-180+1e-9,15))[i]));
assert(seam[0]<1e-6 && seam[1]<1e-4);
for (const [longitudeDeg,latitudeDeg] of [...sites,[0,0],[-180,90],[180,-90],[0,91]]) {
  const site = {longitudeDeg,latitudeDeg}, q = moonSiteFrame(site);
  const c = latitudeDeg>90 ? NEAR_SIDE_TRAINING_SITE : site;
  assert(up.clone().applyQuaternion(q).distanceTo(direction(c.longitudeDeg,c.latitudeDeg))<1e-12);
  assert(companionOrigin('moon',site).normalize().applyQuaternion(q).distanceTo(south)<1e-12);
}

const sky = new T.Group(), pilot = new T.Group(), ship = new T.Group();
pilot.userData.engines = ship.userData.engines = [];
ship.userData.animate = () => {};
const sun = V();
sky.userData.skyUniforms = {uSunDirection:{value:sun}};
const rig = {state:{},camera,goal:V(),offset:V(),direction:V(),target:V(),aim:V(),height:756,
  angles:new T.Euler(),setFov(value){camera.fov=value;},
  data:{approach:{profile,entryDome,frame(){}},pilot,sky,stars:new T.Group(),solarTime:0,grandOrbit:stage}};
function frame(p,turn,first,entryView) {
  orientFlightSun(surfaceSun(sun,'moon',.58),p);
  frameWorldEntry(rig,{turn,entryView},.15,first,p);
}
const body = (uniforms,n) => n.clone().applyMatrix3(uniforms.uMoonTrack.value).applyMatrix3(uniforms.uMoonSite.value);
let handoffError = 0, nativeError = 0, handovers = 0;
for (const side of [0,.23,-.18]) for (const first of [true,false]) {
  const polar = stage.primary.position.clone().negate().applyAxisAngle(south,side);
  ship.position.copy(stage.primary.position).add(polar);
  const player = {altitude:100,yaw:.62,pitch:-.12,bank:.04,camera:first?'first':'third',throttle:25};
  frameOrbitSkiff(rig,player,first,ship,stage);
  camera.up.copy(polar).normalize();
  camera.lookAt(rig.aim);
  for (const mode of [0,1,2,3,0]) {
    stage.primary.material.uniforms.uIceMode.value = mode;
    orbit(camera,756,false);
    assert.equal(orb.uIceMode.value,mode);
    assert.equal(u.uIceMode.value,0);
    assert(horizon.visible && !stage.primary.visible);
  }
  const view = captureEntryView(rig,player);
  frame(profile.pose(view.fraction),0,first,view);
  for (const n of [up,east,south]) {
    handoffError = Math.max(handoffError,body(u,n).distanceTo(body(orb,n)));
    const globeDirection = n.clone().applyQuaternion(horizon.quaternion).applyQuaternion(stage.primary.quaternion.clone().invert());
    const routeDirection = n.clone().applyQuaternion(stage.moonTrack).applyMatrix3(u.uMoonSite.value);
    nativeError = Math.max(nativeError,globeDirection.distanceTo(routeDirection));
  }
  assert(orb.companion.value.distanceTo(u.companion.value)<1e-6);
  handovers++;
}
assert(handoffError<1e-6 && nativeError<1e-6,JSON.stringify({handoffError,nativeError}));
const join = stage.orbitJoin;
join.active = true;
join.ray.set(.4,-.25,-.86).normalize();
join.sine = .1;
const joinErrors = [];
for (const blend of [0,1]) {
  join.blend = blend;
  orbit(camera,756,false);
  const basis = [east,up,south].map(n=>body(orb,n));
  if (blend) {
    join.active = false;
    orbit(camera,756,false);
  }
  joinErrors.push(Math.max(...[east,up,south].map((n,i) => basis[i].distanceTo(
    blend ? body(orb,n) : n.clone().applyQuaternion(horizon.quaternion)))));
}
assert(Math.max(...joinErrors)<1e-6);
camera.position.set(1,2,-2);
camera.up.set(0,1,0);
camera.lookAt(V());
const direct = captureFlyby(camera,{position:camera.position,velocity:V(.2,0,.6),
  approachCandidate:{id:'moon',altitudeRatio:.08}},V(),'moon');
const chartPoint = camera.position.clone().normalize();
frame(profile.pose(direct.fraction),0,false,direct);
const chartError = body(u,up).distanceTo(chartPoint);
assert(chartError<1e-6);

// Remove the physical eye arm before comparing the hull subpoint. Reverse
// flight intentionally moves the eye to the other side of the hull.
const samples = [];
let routeError = 0, reverseError = 0;
for (const s of [0,8,22,29,profile.duration*(1-profile.join(232)),35,42]) {
  const pose = profile.pose(1-s/profile.duration);
  const expected = up.clone().applyAxisAngle(east,pose.arc/radius).applyQuaternion(moonSiteFrame());
  const points = [0,1].map(turn => {
    frame(pose,turn,false);
    const arm = rig.goal.clone().sub(pilot.position);
    const n = up.clone().applyAxisAngle(east,-arm.z/radius).applyAxisAngle(south,arm.x/radius);
    const point = body(u,n);
    routeError = Math.max(routeError,point.distanceTo(expected));
    return point;
  });
  reverseError = Math.max(reverseError,points[0].distanceTo(points[1]));
  samples.push({seconds:s,heightM:pose.height,arcM:pose.arc,lonLat:coords(points[0]),greyHeight:sample(points[0])});
}
assert(routeError<1e-6 && reverseError<1e-6);
assert(!entryDome.visible);

// Sweep the entire nominal descent, including the local chart seam. Track
// the motion of a fixed off-axis ray after removing eye parallax.
const ray = V(.13,.97,-.18).normalize();
let maxStep = 0, previous;
const ticks = profile.duration*60;
for (let i=0;i<=ticks;i++) {
  const p = profile.pose(1-i/ticks);
  frame(p,0,true);
  const arm = rig.goal.clone().sub(pilot.position);
  const local = ray.clone().applyAxisAngle(east,-arm.z/radius).applyAxisAngle(south,arm.x/radius);
  const direction = body(u,local);
  assert(direction.distanceTo(ray.clone().applyAxisAngle(east,p.arc/radius).applyQuaternion(moonSiteFrame()))<1e-6);
  if (previous) maxStep = Math.max(maxStep,previous.angleTo(direction));
  previous = direction;
}
assert(maxStep<.02);

const tile = u.padRelief.value.image;
let gridSamples = 0, maxGridError = 0;
for (let i=0;i<position.count;i++) {
  const x = position.getX(i), z = position.getZ(i);
  if (x%4 || z%4 || !normal.getY(i)) continue;
  const idx = 4*((380+x)/4+tile.width*(380-z)/4);
  assert.equal(tile.data[idx],Math.round(255*Math.sqrt(T.MathUtils.clamp(color.getX(i),0,1))));
  maxGridError = Math.max(maxGridError,Math.abs(position.getY(i)-(tile.data[idx+3]-128)/4));
  gridSamples++;
}
assert.equal(gridSamples,191*191);
assert(maxGridError<=.125);
assert.deepEqual(meshHash(),before);
stage.dispose();
chart.material.dispose(); chart.geometry.dispose();
assert.equal(releases,0);
for (const dome of [entryDome,horizon]) {
  dome.material.uniforms.rock.value.dispose();
  dome.material.uniforms.padRelief.value?.dispose();
  dome.geometry.dispose(); dome.material.dispose();
}
terrain.material.dispose(); terrain.geometry.dispose();
assert.equal(releases,1);
console.log(JSON.stringify({status:'PASS',handovers,handoffError,nativeError,chartError,joinErrors,routeError,reverseError,
  sampledFrames:ticks+1,maxStepDegrees:maxStep/deg,
  gridSamples,maxGridError,releases,seam,landmarks,samples},null,2));
