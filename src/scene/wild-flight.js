import * as THREE from 'three';
import { createFlightFlagship, makeGlow } from './remnant-flight.js';
import { WORLDS, drift, zonePosition, CRUISE } from '../wild-flight.js';
import { buildFlyby } from './atlas-flybys.js';
import { wildSky, bodyVertex, bodyFragment, coronaFragment, curtainVertex, curtainFragment } from './wild-sky.js';
import { light, stream, disk, buildBinaryBridgeVolume, buildCometTailVolumes } from './wild-streams.js';
import {
  createSharedStargateAsset,
  createElysanthemApproachBeaconPair,
  getSharedElysanthemEnvMap,
} from './elysanthem-stargate.js';

const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const directions = [vec(-.51,.14,-1),vec(-1,.35,.6),vec(-1,-.31,.54),vec(-1,.32,.51),vec(-.62,.36,-.68)];
const types = [[0,4],[2,3],[5],[1,4],[7]];
const tints = [[0x72a5ff,0xe4dcf5],[0xffbd51,0xa6e4ff],[0xaccbde],[0xfdecc2,0xc4d2d9],[0x7bc2f5]];
const worldLights = [
  { key: '#d8ecff', keyInt: 2.05, keyPos: vec(-10, 14, -18), rim: '#6cf5cc', rimInt: 1.55, rimPos: vec(8, 6, -6), hemiSky: '#98cfff', hemiGnd: '#3c2552', hemiInt: 1.15 },
  { key: '#ff9044', keyInt: 2.85, keyPos: vec(-48, 8, -22), rim: '#62b8ff', rimInt: 2.35, rimPos: vec(44, 4, -18), hemiSky: '#c7a4c2', hemiGnd: '#2b1b30', hemiInt: 0.96 },
  { key: '#e4f0ff', keyInt: 2.25, keyPos: vec(-22, -6, 12), rim: '#5fd0ff', rimInt: 1.65, rimPos: vec(16, 10, -24), hemiSky: '#9bc4e8', hemiGnd: '#1b263c', hemiInt: 1.05 },
  { key: '#ffe0a8', keyInt: 2.55, keyPos: vec(-24, 14, 14), rim: '#84b9ff', rimInt: 1.42, rimPos: vec(26, 8, -22), hemiSky: '#d2c8be', hemiGnd: '#2f272c', hemiInt: 1.12 },
  { key: '#f2f6ff', keyInt: 2.45, keyPos: vec(-26, 18, 22), rim: '#f8cb7e', rimInt: 1.68, rimPos: vec(24, -8, -16), hemiSky: '#b7d4f6', hemiGnd: '#1e2c44', hemiInt: 1.18 },
];
function generator() {
  let seed=17791;
  return () => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
}
// 焊接共顶点索引网格后再位移并计算光滑法线，彻底消除非索引 IcosahedronGeometry 导致的三角形硬折面
function crag(detail) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  const srcPos = raw.attributes.position;
  const uniqueVerts = [];
  const vertMap = new Map();
  const indices = [];
  for (let i = 0; i < srcPos.count; i += 1) {
    const x = srcPos.getX(i), y = srcPos.getY(i), z = srcPos.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = uniqueVerts.length / 3;
      vertMap.set(key, idx);
      const r = .84
        + .086 * Math.sin(3.4 * x + 2.3 * y) * Math.cos(3.2 * z)
        + .064 * Math.sin(5.2 * z - 2.7 * y + 3.1 * x)
        + .030 * Math.cos(10.5 * x + 7.2 * z) * Math.sin(11.0 * y + 5.8 * x);
      uniqueVerts.push(x * r * 1.12, y * r * .84, z * r * .98);
    }
    indices.push(idx);
  }
  raw.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(uniqueVerts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addBody(group,b,index,i,uniforms) {
  const kind=types[index][i], tint=new THREE.Color(tints[index][i]);
  const u={...uniforms,kind:{value:kind},tint:{value:tint}};
  const geometry=kind===5 ? crag(16) : new THREE.SphereGeometry(1,128,80);
  const body=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    vertexShader:bodyVertex, fragmentShader:bodyFragment, uniforms:u, toneMapped:false,
  }));
  body.scale.setScalar(b.radius);
  body.position.copy(b.center);
  group.add(body);
  if(kind!==5){
    const shell=[1.031,1.052,1.57,1.72,1.044,1.0,1.0,1.042][kind] ?? 1.044;
    const strength=[1.18,.6,1.15,.98,.20,0,0,.52][kind] ?? .21;
    const halo=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      ...light,side:THREE.FrontSide,vertexShader:bodyVertex,fragmentShader:coronaFragment,
      uniforms:{...u,shell:{value:shell},strength:{value:strength}},
    }));
    halo.position.copy(b.center);
    halo.scale.setScalar(b.radius*shell);
    group.add(halo);
  }
  if(kind===2 || kind===3 || kind===5){
    const glow=makeGlow(kind===2?'#ff5e1e':kind===3?'#579cff':'#69e0ff',b.radius*6,b.radius*6,kind===5?.42:kind===3?.30:.38);
    glow.position.copy(b.center);
    group.add(glow);
  }
  return body;
}

// Solid ice chunks have matching contact volumes. Keep the marked lane
// clear while leaving the surrounding belt open for manual manoeuvres.
function addRocks(group,random,uniforms) {
  const rocks=[], obj=new THREE.Object3D();
  const mesh=new THREE.InstancedMesh(crag(4),new THREE.ShaderMaterial({
    vertexShader:bodyVertex,fragmentShader:bodyFragment,toneMapped:false,
    uniforms:{...uniforms, kind:{value:6}, tint:{value:vec(1.24,1.16,1.12)}},
  }),780);
  for(let i=0;i<mesh.count;i++){
    const x=random()*235-118,z=-random()*135+4;
    const r=Math.hypot(x-48,z+177);
    const y=28+(x-48)*.24-(z+177)*.15+(random()-.5)*19;
    const size=.17+random()**4*4.4;
    if (r<93 || r>189 || Math.abs(r-139)<6 || Math.hypot(x,z)<14 ||
       (Math.abs(x)<8 && z>-55) || (x>=-52 && x<5 && z<-39 && z>-108)) continue;
    obj.position.set(x,y,z);
    obj.rotation.set(random()*6,random()*6,random()*6);
    obj.scale.setScalar(size);
    obj.updateMatrix();
    mesh.setMatrixAt(rocks.length,obj.matrix);
    rocks.push({center:obj.position.clone(),radius:size});
  }
  mesh.count=rocks.length;
  group.add(mesh);
  return rocks;
}

function buildWorld(index,uniforms) {
  const local=new THREE.Group(), random=generator();
  const world=WORLDS[index];
  const bodies=world.bodies.map((b,i)=>addBody(local,b,index,i,uniforms));
  let rocks=[], stargate=null, beacons=null;
  const particles=(name,count)=>local.add(stream(name,count,uniforms,random));
  if(index===0){
    const geo=new THREE.PlaneGeometry(1,1,420,18);
    for(let layer=0;layer<3;layer++){
      const curtain=new THREE.Mesh(geo,new THREE.ShaderMaterial({
        ...light,vertexShader:curtainVertex,fragmentShader:curtainFragment,
        uniforms:{...uniforms,layer:{value:layer}},
      }));
      curtain.frustumCulled=false;
      local.add(curtain);
    }
  }else if(index===1){
    local.add(buildBinaryBridgeVolume(uniforms));
    particles('current',22500);
    particles('corona',6900);
    local.add(disk(world.bodies[1],13,32,vec(.28,1,-.38),uniforms,true));
  }else if(index===2){
    local.add(buildCometTailVolumes(uniforms));
    particles('tail',56500);
    particles('jets',12600);
  }else if(index===3){
    rocks=addRocks(local,random,uniforms);
    particles('rings',53000);
    local.add(disk(world.bodies[0],92,188,vec(-.24,1,.15),uniforms,false));
  }else{
    // 第 5 奇观航区「星门圣殿」：直接复用深空探索同源 ancient-stargate.glb + 同源量子门心膜 + ELYSANTHEM 引航双弧
    const gateSpec = world.gates?.[0] || { center: vec(0, 1, -86), radius: 34 };
    stargate = createSharedStargateAsset({
      radius: gateSpec.radius,
      accentColor: 0x8cd8ff,
      goldColor: 0xffe09e,
      opacityScale: 1.06,
      pearlEmissive: 0.92,
      pearlEnv: 1.56,
    });
    stargate.group.position.copy(gateSpec.center);
    local.add(stargate.group);

    beacons = createElysanthemApproachBeaconPair({
      halfSpread: 12.6,
      arcHeight: 12.2,
      depthStagger: 2.8,
    });
    beacons.group.position.set(0, -0.6, -34);
    local.add(beacons.group);
  }
  return {local,rocks,bodies,stargate,beacons};
}

export function createWildView(renderer,field) {
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(60,1,.08,930);
  const axes=new THREE.Matrix3(), pixels=new THREE.Vector2(), frame=new THREE.Vector2();
  const uniforms={
    field:{value:field}, axes:{value:axes}, pixels:{value:pixels}, frame:{value:frame},
    site:{value:0}, seconds:{value:0}, aspect:{value:1}, warp:{value:0}, flash:{value:0}, sun:{value:vec()},
  };
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms,vertexShader:'varying vec2 screen;void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:wildSky,depthTest:false,depthWrite:false,toneMapped:false,
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-9;
  const ship=createFlightFlagship();
  ship.scale.setScalar(.56);
  const envMap = getSharedElysanthemEnvMap(renderer);
  if (envMap) scene.environment = envMap;
  const keyLight=new THREE.DirectionalLight('#fff0da',2.32);
  const rim=new THREE.DirectionalLight('#73c8ff',1.45);
  const hemi=new THREE.HemisphereLight('#b4cdff','#49344e',1.15);
  scene.add(sky,ship,stream('dust',5900,uniforms,generator()),keyLight,rim,hemi);
  const places=[], overlay={x:0,y:0,behind:false};
  const point=vec(), diff=vec(), up=vec(), follow=vec(), ray=new THREE.Ray(), sphere=new THREE.Sphere(), intersection=vec();
  let place, activeLight = worldLights[0], lastTime = 0, lastGateSide = 0, gateCrossFlash = 0;
  function select(world) {
    if (place) {
      scene.remove(place.local);
      place.dispose?.();
    }
    const index=world.atlas ? (world.surface==='star'?1:4) : WORLDS.indexOf(world);
    place=world.atlas ? buildFlyby(world,uniforms,generator()) : (places[index]??=buildWorld(index,uniforms));
    scene.add(place.local);
    uniforms.site.value=world.atlas ? (world.surface==='star'?1:5) : index;
    uniforms.sun.value.copy(place.sun??directions[index]).normalize();
    activeLight = worldLights[index] || worldLights[0];
    keyLight.color.set(activeLight.key);
    keyLight.intensity = activeLight.keyInt;
    keyLight.position.copy(activeLight.keyPos);
    rim.color.set(activeLight.rim);
    rim.intensity = activeLight.rimInt;
    rim.position.copy(activeLight.rimPos);
    hemi.color.set(activeLight.hemiSky);
    hemi.groundColor.set(activeLight.hemiGnd);
    hemi.intensity = activeLight.hemiInt;
    lastGateSide = 0;
    gateCrossFlash = 0;
    return place.rocks;
  }

  function draw(d,warp,quiet) {
    renderer.getDrawingBufferSize(pixels);
    const aspect=pixels.x/pixels.y;
    const portrait=THREE.MathUtils.clamp((1.12-aspect)/.64,0,1);
    const thrust=Math.min(1.5,d.velocity.length()/CRUISE);
    const focus=(.878-portrait*.344)*(1.-(quiet?0:.045*thrust));
    const time=quiet?0:d.clock;
    const frameDt = Math.max(0, Math.min(0.12, time - lastTime));
    lastTime = time;
    uniforms.seconds.value=time;
    uniforms.aspect.value=aspect;
    uniforms.flash.value=Math.min(1,d.event/2)*(quiet?.58:1);
    uniforms.warp.value=warp;
    drift(d,d.clock,place.local.position);
    place.tick?.(time,frameDt,quiet);
    if(d.world.id==='comet') place.bodies[0].rotation.set(.25+time*.017,time*.048,.35);
    if(place.stargate){
      const gateSpec = d.world.gates?.[0] || { center: vec(0, -1.8, -94), radius: 34 };
      const dz = d.pos.z - gateSpec.center.z;
      const radial = Math.hypot(d.pos.x - gateSpec.center.x, d.pos.y - gateSpec.center.y);
      const insideAperture = radial < gateSpec.radius * 0.92;
      const curSide = dz >= 0 ? 1 : -1;
      if (lastGateSide !== 0 && curSide !== lastGateSide && insideAperture && Math.abs(dz) < 14) {
        gateCrossFlash = 1.0;
      }
      lastGateSide = curSide;
      gateCrossFlash = Math.max(0, gateCrossFlash - frameDt * 0.85);
      const distToGate = Math.hypot(radial, dz);
      const prox = THREE.MathUtils.clamp(1 - (distToGate - 8) / 56, 0, 1);
      place.stargate.setInteraction({
        proximity: prox + uniforms.flash.value * 0.55,
        crossFlash: Math.max(gateCrossFlash, uniforms.flash.value * 0.85),
      });
      place.stargate.update(time, quiet ? 0 : (frameDt || 0.016), uniforms.flash.value);
    }
    if(place.beacons){
      place.beacons.update(time, uniforms.flash.value);
    }
    frame.set(focus,.052+portrait*.055);
    camera.rotation.set(d.pitch,-d.yaw,0,'YXZ');
    camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(.5/focus));
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]=-2*frame.y;
    follow.set(0,1.94+portrait*1.05,7.6).multiplyScalar(1+2.45*d.pullback).applyQuaternion(camera.quaternion);
    let offset=d.cockpit?0:follow.length();
    ray.set(d.pos,follow.normalize());
    const check=b=>{
      sphere.center.copy(b.center).add(place.local.position);
      sphere.radius=b.radius+.38;
      if(ray.intersectSphere(sphere,intersection))offset=Math.min(offset,intersection.distanceTo(d.pos));
    };
    if(offset>0) {
      d.world.bodies.forEach(check);
      place.rocks.forEach(check);
    }
    const cockpit=offset<4.4;
    camera.position.copy(d.pos).addScaledVector(follow,cockpit?0:offset);
    camera.updateMatrixWorld();
    axes.setFromMatrix4(camera.matrixWorld);
    if (d.world.id !== 'binary') {
      rim.position.copy(activeLight.rimPos).applyQuaternion(camera.quaternion);
    }
    ship.visible=!cockpit && warp<.29;
    if(ship.visible){
      up.set(0,.032*Math.sin(time*1.57),0).applyQuaternion(camera.quaternion);
      ship.position.copy(d.pos).add(up);
      ship.quaternion.copy(camera.quaternion);
      ship.rotateX(.125);
      ship.rotateZ(quiet?0:d.bank);
      ship.userData.animate(time,thrust,quiet);
    }
    place.local.visible=warp<.68;
    zonePosition(d,d.target,point);
    diff.subVectors(point,camera.position).applyMatrix3(axes.transpose());
    axes.transpose();
    overlay.behind=diff.z>=-.01;
    if(!overlay.behind){
      point.project(camera);
      overlay.x=.5+.5*point.x;
      overlay.y=.5-.5*point.y;
    }else{
      overlay.x=diff.x>=0?1.5:-.5;
      overlay.y=.5-diff.y/Math.max(.1,diff.length())*.45;
    }
    renderer.render(scene,camera);
    return overlay;
  }
  return {select,draw};
}
