import { createCloudUniforms, flightCloudMix } from './clouds/index.js';
import { positionShipCamera } from './free-look.js';
import { watershedMap, watershedHeight, flightFloor } from './earth-watershed.js';
import * as THREE from 'three';
import { MARS_ENTRY_SECONDS, MARS_TOUCHDOWN_TIME } from './mars-entry.js';
import { MARTIAN_MOONS, setMartianMoonTopocentric } from './martian-surface-sky.js';
import { makeRelief, fragmentShader } from './mars-entry-view.js';
import { attachMarsMaps, hasMarsFlightMaps } from './mars-flight-maps.js';
import { installMarsSoil } from './mars-flight-soil.js';
import { flightProfile, earthRevealHeight } from './earth-moon-flight.js';
import { surfaceSun, companionOrigin, updateCompanion, worldShader } from './earth-moon-view.js';
import { cityMap } from './earth-city-lights.js';
import { chaseAspect, worldChaseRange } from './flight-framing.js';
export { chaseRange } from './flight-framing.js';
import { createTipVortices } from './earth-wing-wakes.js';
import { createFlightMotion } from './earth-flight-motion.js';
import { landingRelief } from './landing-relief.js';
import { attachMoonFlightMap } from './moon-flight-map.js';
import { createMoonFlightFrame } from './moon-flight-frame.js';

const { smoothstep, clamp, lerp } = THREE.MathUtils;
const rad = Math.PI / 180;
const east = new THREE.Vector3(1,0,0);
const north = new THREE.Vector3(0,1,0);
const up = new THREE.Vector3();
const heading = new THREE.Vector3();
const turnFrame = new THREE.Quaternion();

export function setSkyFootprint(u,fov,height=720,scale=1) {
  const span=2*Math.tan(fov*rad*.5);
  u.pixel.value=span/Math.max(320,height*scale);
  if (u.cloudAngle) u.cloudAngle.value=span/Math.max(320,height);
}

export const entryVertex=`varying vec3 entryDir;
  void main(){
    entryDir=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

// No terrain generation or texture uploads are needed to start a link.
// Keep this exact material alive for the first real draw, including its
// uniform dictionary, which Three caches by reference during compile().
export function earthOrbitMaterial(source=worldShader(flightProfile('earth'),{transfer:true})) {
  return new THREE.ShaderMaterial({
    name:'EarthOrbit', defines:{EARTH_ORBIT:1}, side:THREE.BackSide,
    depthWrite:false, transparent:true, toneMapped:false,
    vertexShader:entryVertex, fragmentShader:source,
  });
}

// MathUtils.smoothstep expects ascending edges, even during descent.
export function earthDescentPhase(height) {
  return 1 - smoothstep(height, 900, 180000);
}

export function createEntryDome(profile=flightProfile('mars'), site, terrain, preparedOrbit) {
  const relief=landingRelief(terrain?.geometry);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uEarthObservation:{ value:0 }, uIceMode:{ value:0 },
      padRelief:{ value:relief }, hasPadRelief:{ value:!!relief },
      manualFlight:{ value:0 }, cloudElapsed:{ value:0 },
      ...(profile.id==='earth' ? {
        detailBlend:{value:1},
        ...createCloudUniforms(flightCloudMix),
        descentPhase:{value:0}, sunHalo:{value:.12}, cloudContrast:{value:.35}, terrainResolve:{value:0},
        watershed:{ value:watershedMap() },
        cityBlocks:{ value:cityMap((x,north)=>watershedHeight(x,north)) },
      } : {}),
      companion:{ value:new THREE.Vector3() }, discRadius:{ value:0 }, cloudTime:{ value:0 },
      rock:{ value:makeRelief() }, alpha:{ value:1 }, uOpacity:{ value:.23 }, h:{ value:0 },
      longitude:{ value:0 }, crossTrack:{ value:0 }, fas:{ value:0 }, pixel:{ value:.002 },
      tau0:{ value:.42 }, sun:{ value:new THREE.Vector3() },
      ph:{ value:new THREE.Vector3() }, de:{ value:new THREE.Vector3() },
      moonR:{ value:new THREE.Vector2() }, moonLit:{ value:new THREE.Vector2() },

    },
    side:THREE.BackSide, depthWrite:false, transparent:true, toneMapped:false,
    vertexShader:entryVertex,
    fragmentShader:profile.id==='mars' ? fragmentShader : worldShader(profile),
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(910,40,24),material);
  dome.name='Approach limb';
  if(profile.lunar) {
    material.name='MoonHorizon';
    attachMoonFlightMap(THREE,material);
    dome.userData.moonFrame=createMoonFlightFrame(site,material.uniforms);
  }
  dome.renderOrder=-6;
  dome.frustumCulled=false;
  if (profile.id==='mars') {
    const maps=attachMarsMaps(dome,terrain);
    if (terrain && hasMarsFlightMaps) installMarsSoil(terrain.material,maps);
  }
  if (profile.id!=='mars') dome.userData.origin=companionOrigin(profile.id,site);
  if (profile.id==='earth') {
    // Start with the shared watershed and spherical transfer sky.
    // Full cloud and relief work runs only in the two detailed passes.
    // Split the atmospheric background and the local cloud column so ANGLE
    // can compile them independently. Both use the same terrain ray limit.
    material.name='EarthFlight';
    material.defines.EARTH_BASE=1;
    const variant=define=>new THREE.ShaderMaterial({
      defines:{ [define]:1 }, uniforms:material.uniforms,
      side:material.side, depthWrite:false, transparent:true, toneMapped:false,
      vertexShader:material.vertexShader, fragmentShader:material.fragmentShader,
    });
    const orbital=preparedOrbit ?? earthOrbitMaterial();
    material.uniforms=Object.assign(orbital.uniforms,material.uniforms);
    const banks=new THREE.Mesh(dome.geometry,variant('EARTH_BANKS'));
    banks.material.name='EarthBanks';
    banks.frustumCulled=false;
    banks.renderOrder=dome.renderOrder+.02;
    const spare=new THREE.Mesh(dome.geometry,material);
    spare.visible=banks.visible=false;
    spare.renderOrder=dome.renderOrder+.01;
    spare.frustumCulled=false;
    dome.add(spare,banks);
    let mode,frames=0,fade=0,last=0;
    const programs=[];
    let submitted=-1;
    function prepare(scene) {
      // One link submission per rendered frame. Only the two active
      // materials participate, never the detached preview children.
      if (programs.length<2 && submitted!==frames) {
        const {renderer,camera}=scene;
        const mesh=programs.length ? banks : new THREE.Mesh(dome.geometry,material);
        renderer.compile(mesh,camera,scene.scene);
        programs.push(renderer.properties.get(mesh.material).currentProgram);
        submitted=frames;
      }
      return programs.length===2 && programs.every(program=>program?.isReady());
    }
    dome.onAfterRender=()=>{frames++;};
    // Direct flight does not use the surface pass scheduler. Submit its
    // detailed map only after two actual frames, with the correct lights.
    let detailed, pending;
    dome.userData.detailOrbit=(renderer,camera,stage)=>{
      if (frames < 2 || detailed || !renderer) return;
      if (!pending) {
        const fine=earthOrbitMaterial(material.fragmentShader);
        fine.name='EarthOrbitDetail';
        fine.uniforms={...material.uniforms,alpha:{value:0}};
        const layer=new THREE.Mesh(dome.geometry,fine);
        layer.frustumCulled=layer.visible=false;
        layer.renderOrder=dome.renderOrder+.01;
        dome.add(layer);
        renderer.compile(layer,camera,stage);
        pending={layer,program:renderer.properties.get(fine).currentProgram};
        return;
      }
      const {layer,program}=pending;
      if(!program?.isReady())return;
      const now=performance.now();
      pending.began??=now;
      layer.visible=true;
      layer.material.uniforms.alpha.value=smoothstep((now-pending.began)/650,0,1);
      if(layer.material.uniforms.alpha.value<1)return;
      detailed=layer.material;
      layer.visible=false;
      layer.material=orbital;
      pending=null;
    };
    dome.userData.selectAltitude=(height,scene)=>{
      const high=height>=88000;
      // The orbit guide has no flight renderer. Its controls use one
      // shared set of uniforms across the guide and the horizon.
      if(!scene){
        dome.material=detailed ?? orbital;
        spare.material=material;
        banks.visible=false;
        return;
      }
      if (!mode) {
        const renderer=scene.renderer;
        const parallel=renderer?.extensions?.has('KHR_parallel_shader_compile');
        const cached=['EarthFlight','EarthBanks'].every(name=>
          renderer?.info?.programs?.some(p=>p.name===name && p.isReady()));
        mode=parallel && !cached ? 'orbit' : 'full';
      }
      const fromOrbit=mode==='orbit';
      if(fromOrbit) {
        dome.material=orbital;
        spare.material=material;
        banks.visible=false;
        if(frames<3 || !prepare(scene))return;
        // A slow driver can finish below the orbital boundary. Blend in
        // the missing local detail with the same uniforms and camera.
        if(!high && fade<1) {
          const now=performance.now();
          if(!spare.visible)last=now;
          fade=Math.min(1,fade+Math.min(.05,(now-last)*.001)/1.15);
          last=now;
          material.uniforms.detailBlend.value=smoothstep(fade,0,1);
          spare.visible=banks.visible=true;
          if(fade<1)return;
        }
      }
      mode='full';
      dome.userData.fullReady=true;
      material.uniforms.detailBlend.value=1;
      spare.visible=false;
      banks.visible=!high || !frames || fromOrbit;
      dome.material=material;
      spare.material=orbital;
    };
  }
  return dome;
}

// Map the previous camera into the tangent frame. This also handles a player
// who is looking away from the landing site when engaging approach.
export function captureEntryView(scene, player) {
  const stage=scene?.data?.grandOrbit;
  const profile=flightProfile(stage?.scale.flightWorld);
  if (!profile || !scene.camera) return null;
  const camera=scene.camera;
  up.subVectors(camera.position,stage.primary.position);
  const height=stage.flightEye?.height ?? clamp((up.length()/stage.scale.radius-1)*profile.radiusKm*1000,500,6000000);
  if (stage.flightUp) up.copy(stage.flightUp);
  const fraction=profile.join(Math.max(500,(player.altitude ?? height/1000)*1000));
  const start=profile.pose(fraction);
  turnFrame.setFromUnitVectors(up.normalize(), north);
  camera.getWorldDirection(heading).applyQuaternion(turnFrame);
  return {
    ...stage.flightEye, height, fraction, startArc:start.arc, startX:start.x, startYaw:start.yaw,
    ...(stage.moonTrack ? { moonTrack:stage.moonTrack.toArray() } : {}),
    heading:player.yaw ?? 0, trim:(player.pitch ?? -.06)+.06, bank:player.bank ?? 0,
    fov:camera.fov, yaw:Math.atan2(-heading.x,-heading.z),
    pitch:Math.asin(clamp(heading.y,-1,1)), first:player.camera==='first'||player.camera==='cockpit',
  };
}

// Star-chart distances and velocities are scaled independently. Retain the
// incoming sightline relative to the velocity, with a smooth capture into
// the simulated flight. Never label star-chart speed as metres per second.
export function captureFlyby(camera, flight, planet, world='mars') {
  const profile=flightProfile(world);
  if (!profile || !planet || flight?.approachCandidate?.id!==world) return null;
  const ratio = flight.approachCandidate.altitudeRatio;
  const shipHeight = clamp(ratio * profile.radiusKm * 1000, 500, 18000000);
  const fraction=profile.join(shipHeight);
  // Reconstruct the displayed radius, including chart mode and moon scaling.
  // The dome is sampled from the eye, but the descent starts at hull altitude.
  const radius = up.subVectors(flight.position, planet).length() / (1 + ratio);
  const eye = camera.position.clone().sub(planet);
  const hasEye = radius > 0 && eye.length() >= radius;
  const height = hasEye ? (eye.length() / radius - 1) * profile.radiusKm * 1000 : shipHeight;
  if (hasEye) up.copy(eye);
  up.normalize();
  turnFrame.setFromUnitVectors(up,north);
  camera.getWorldDirection(heading).applyQuaternion(turnFrame);
  const velocity=flight.velocity.clone().applyQuaternion(turnFrame);
  const azimuth=Math.atan2(-heading.x,-heading.z);
  const bearing=Math.hypot(velocity.x,velocity.z)>.001 ? Math.atan2(-velocity.x,-velocity.z) : azimuth;
  const delta=azimuth-bearing;
  return {
    height, fraction, fov:camera.fov, first:false, fromChart:true,
    ...(profile.lunar ? {
      startArc:profile.pose(fraction).arc,
      moonTrack:turnFrame.invert().multiply(new THREE.Quaternion().setFromAxisAngle(north,bearing)).toArray(),
    } : {}),
    yaw:Math.atan2(Math.sin(delta),Math.cos(delta)), pitch:Math.asin(clamp(heading.y,-1,1)),
  };
}

// Shorten the default Earth daylight arc for the guided flight. The route
// coordinates, companion direction and user-selected solar phases stay independent.
export function orientFlightSun(sun, path, guidedEarth=false) {
  const angle=guidedEarth ? .94*Math.tanh(path.rotation/.94) : path.rotation;
  return sun.applyAxisAngle(east,-angle);
}

function setMoon(out,moon,path,height,cycle) {
  const offset=path.rotation+(path.time-MARS_TOUCHDOWN_TIME)*2*Math.PI/(3600*moon.hours);
  return setMartianMoonTopocentric(out,moon,cycle,height*.001,offset);
}

function setLandscape(scene, path, altitude, view, align) {
  const {approach,sky,solarTime,conditions}=scene.data;
  const dome=approach.entryDome;
  const u=dome.material.uniforms;
  const base=sky.userData.skyUniforms;
  const height=Math.max(0,altitude);
  // No physical scale change when crossing from the flight camera to the pad.
  u.h.value=height;
  dome.userData.selectAltitude?.(height,scene);
  u.fas.value=-path.rotation;
  const offsetX=scene.goal.x-scene.data.pilot.position.x;
  const offsetZ=scene.goal.z-scene.data.pilot.position.z;
  // The orbital map already contains the offset of the tracking camera.
  // Cross-fade the residual at the anchor only, keeping the motion of the
  // eye (including viewpoint changes during capture) in both frames.
  u.longitude.value=-path.arc-offsetZ;
  u.crossTrack.value=path.x+offsetX;
  u.manualFlight.value=path.free ? 1 : 0;
  u.cloudElapsed.value=scene.state.reduceEffects ? 0 : scene.time;
  if (path.free) {
    u.longitude.value=path.longitude-offsetZ;
    u.crossTrack.value=path.crossTrack+offsetX;
  }
  if (align && view?.longitude != null) {
    u.longitude.value+=align*(view.longitude+view.startArc+(view.offsetZ ?? offsetZ));
    u.crossTrack.value+=align*(view.crossTrack-view.startX-(view.offsetX ?? offsetX));
  }
  u.tau0.value=.37+.55*(conditions?.dim ?? 0)+.09*(conditions?.clouds ?? 0);
  if (approach.profile?.id==='earth') {
    const phase=earthDescentPhase(height);
    u.descentPhase.value=phase;
    u.sunHalo.value=.12+.88*phase;
    u.cloudContrast.value=.28+.72*phase;
    u.terrainResolve.value=1-smoothstep(height,1200,26000);
  }
  setSkyFootprint(u,scene.camera.fov,scene.height,scene.data?.renderScale);
  u.sun.value.copy(base.uSunDirection.value);
  if(u.polarSite) {
    // Only the two labelled polar demonstrations change the reference site.
    const latitude=scene.state.approach?.manual?.polarSite ?? 0;
    u.polarSite.value=latitude;
    if (latitude) u.sun.value.set(.59,latitude>0?-.115:-.047,-.81).normalize();
  }
  if (approach.profile && approach.profile.id!=='mars') {
    if (approach.profile.lunar) {
      const arm=view?.fromChart ? 1-align : 1;
      dome.userData.moonFrame.approach(dome,path.arc,view,align,offsetX*arm,offsetZ*arm);
    } else updateCompanion(u,approach.profile,dome.userData.origin,path,height);
    u.cloudTime.value=path.free ? path.cloudStart+path.time : path.time;
  } else {
    const a=setMoon(base.uPhobos.value,MARTIAN_MOONS[0],path,height,solarTime);
    const b=setMoon(base.uDeimos.value,MARTIAN_MOONS[1],path,height,solarTime);
    u.ph.value.copy(a);
    u.de.value.copy(b);
    u.moonR.value.set(a.w,b.w);
    u.moonLit.value.set(.5*(1-u.sun.value.dot(u.ph.value)),.5*(1-u.sun.value.dot(u.de.value)));
  }
  dome.position.copy(scene.goal);
  if (approach.profile?.id==='earth') {
    sky.visible=false;
    dome.visible=true;
    u.alpha.value=1;
    return;
  }
  dome.visible=path.height>28;
  u.alpha.value=smoothstep(path.height,28,180);

  sky.visible=path.height<310;
}

// Keep clouds, scattering and the Moon on a single sky across touchdown.
// The ground camera follows the walker and can move independently of the ship.
export function frameEarthSky(scene) {
  const {approach,sky,solarTime,conditions}=scene.data;
  const dome=approach.entryDome, eye=scene.camera.position;
  const u=dome.material.uniforms;
  sky.visible=false;
  dome.visible=true;
  dome.position.copy(eye);
  u.alpha.value=1;
  u.manualFlight.value=0;
  u.cloudElapsed.value=scene.state.reduceEffects ? 0 : scene.time;
  u.h.value=Math.max(1.4,eye.y-scene.data.padHeight);
  const phase=earthDescentPhase(u.h.value);
  if (u.descentPhase) {
    u.descentPhase.value=phase;
    u.sunHalo.value=.12+.88*phase;
    u.cloudContrast.value=.28+.72*phase;
    u.terrainResolve.value=1-smoothstep(u.h.value,1200,26000);
  }
  dome.userData.selectAltitude?.(u.h.value,scene);
  u.fas.value=0;
  u.longitude.value=7-eye.z;
  u.crossTrack.value=eye.x;
  u.tau0.value=.37+.55*(conditions?.dim ?? 0)+.09*(conditions?.clouds ?? 0);
  setSkyFootprint(u,scene.camera.fov,scene.height,scene.data?.renderScale);
  u.sun.value.copy(sky.userData.skyUniforms.uSunDirection.value);
  if (u.polarSite) u.polarSite.value=0;
  const end=approach.touchdown;
  u.cloudTime.value=end.time+solarTime*8;
  updateCompanion(u,approach.profile,dome.userData.origin,end,u.h.value);
}

export function frameWorldEntry(scene, route, padHeight, first, p) {
  const {pilot,sky,stars,approach}=scene.data;
  const reduced=scene.state.reduceEffects||scene.state.userReducedMotion;
  if (p.free) {
    const yaw=p.yaw;
    pilot.position.set(p.x,padHeight+.57+p.y,p.z);
    const thrust=p.cruise;
    const attitude=lerp(clamp(-p.sink*.002,-.28,.28),p.pitch,thrust);
    pilot.rotation.set(attitude,yaw,reduced ? 0 : p.bank,'YXZ');
    pilot.userData.setDetail?.(p.clearance<4 && thrust<.2?'full':'flight');
    approach.vortices??=createTipVortices(approach.group);
    const motion=approach.flightMotion??=createFlightMotion(approach.group);
    motion.update(pilot,p,route.manual,first,reduced);
    pilot.userData.setFlightLoad?.(reduced || p.held ? 0 : Math.max(p.boost, motion.power), motion.turn);
    for(const jet of pilot.userData.engines) {
      jet.material.uniforms.uOpacity.value=.12+.86*Math.max(motion.power,.60*route.manual.thrust);
    }
    approach.frame(scene.camera,pilot,route,first,reduced);
    approach.lift?.(pilot,p,0,first || reduced,route.hold);
    scene.setFov((first?74:58)+motion.fov*(first?.65:1));
    const pitch=clamp(p.pitch-p.dip+(first?0:motion.pitch),-1.46,1.32);
    const chaseYaw=yaw-(first?0:motion.yaw);
    // A three-ring hull is much shorter than the old shuttle. Keep its
    // silhouette readable at cruise altitude without narrowing the FOV.
    const range=(12.3 + 1.2*thrust + motion.pull)*chaseAspect(scene.camera.aspect);
    approach.vortices(pilot,p,first || reduced,range);
    scene.angles.set(pitch,chaseYaw+(first?0:motion.aim),0,'YXZ');
    scene.direction.set(0,0,-1).applyEuler(scene.angles);
    scene.goal.copy(pilot.position);
    if (first) {
      scene.goal.y+=1.18;
      scene.goal.addScaledVector(scene.direction,.72);
    } else {
      const slope=lerp(clamp(.14-pitch,.14,1.45),.17-pitch,thrust);
      scene.offset.set(motion.sway,Math.sin(slope)*range+motion.heave,Math.cos(slope)*range)
        .applyAxisAngle(north,chaseYaw);
      if(scene.state.shipLens) positionShipCamera(scene.offset,scene.state.shipLens,11.8*chaseAspect(scene.camera.aspect),yaw);
      scene.offset.y=Math.max(scene.offset.y,2-p.clearance);
      // A lateral chase arm can cross the high side of the valley even
      // while the ship is clear. Use the same map and eye as the ground ray.
      if(p.height<3600) {
        const underEye=flightFloor(p.crossTrack+scene.offset.x,p.longitude-scene.offset.z);
        scene.offset.y=Math.max(scene.offset.y,underEye+2-p.height);
      }
      scene.goal.add(scene.offset);
    }
    if(!first && scene.state.shipLens) scene.target.copy(pilot.position);
    else scene.target.copy(scene.goal).addScaledVector(scene.direction,30);
    scene.camera.position.copy(scene.goal);
    scene.aim.copy(scene.target);
    sky.position.copy(scene.goal);
    stars.position.copy(scene.goal);
    stars.scale.setScalar(1);
    setLandscape(scene,p,p.height+scene.goal.y-pilot.position.y+.72,null,0);
    return;
  }
  approach.vortices?.(pilot,p,true);
  approach.flightMotion?.reset();
  pilot.userData.setFlightLoad?.(reduced || route.hold ? 0 : .28 + .46 * (p.heat ?? 0), 0);
  const turn=smoothstep(route.turn ?? 0,0,1);
  const handoff=route.entryView;
  const sinceCapture=p.s-(approach.profile?.duration ?? MARS_ENTRY_SECONDS)*(1-(handoff?.fraction ?? 1));
  // Once the orbit frame has been blended out, reversing the playback
  // must not bring its heading, altitude or ground footprint back.
  const captureBlend=handoff ? (1-turn)*(1-smoothstep(sinceCapture,0,3)) : 0;
  const align=Math.min(route.captureBlend ?? 1,captureBlend);
  if (handoff) route.captureBlend=align;
  const yaw=p.yaw+Math.PI*turn;
  const bank=reduced?0:p.bank*(1-2*turn);
  const climb=clamp(Math.atan2(p.sink,Math.max(p.horizontal,1)),0,.32)*smoothstep(p.height,120,600);
  const pitch=lerp(p.pitch,climb,turn);
  pilot.position.set(p.x,padHeight+.57+p.y,p.z);
  // Keep a manually steered or returning ship pointed along its incoming
  // heading at capture. Join the guidance path by the shorter turn.
  // Resolve the wrap against the original tangent once. When approaching
  // from the opposite direction a change of bank must not flip the turn.
  const reference=handoff?.startYaw ?? 0;
  const delta=(handoff?.heading ?? reference)-reference;
  const heading=lerp(yaw,reference+Math.atan2(Math.sin(delta),Math.cos(delta)),align);
  const trim=lerp(pitch,handoff?.trim ?? pitch,align);
  const roll=reduced ? 0 : lerp(bank,handoff?.bank ?? bank,align);
  pilot.rotation.set(trim,heading,roll,'YXZ');
  pilot.userData.setDetail?.(p.height<215?'full':'flight');
  const departure=turn*smoothstep(p.height,120,1400);
  const thrust=route.hold ? 0 : .86*departure;
  for(const jet of pilot.userData.engines) jet.material.uniforms.uOpacity.value=thrust;
  approach.frame(scene.camera,pilot,route,first,reduced);
  approach.lift?.(pilot,p,turn,first || reduced,route.hold);

  const approachHeight=route.reveal>0 ? earthRevealHeight(route.reveal) : p.height;
  const near=1-smoothstep(p.height,0,11000);
  const pad=1-smoothstep(p.height,0,200);
  // The horizon stays stable at speed. The belly camera gradually reveals
  // the target on final approach. Roll belongs to the vehicle, not the horizon.
  const {profile}=approach;
  const reveal=profile?.lunar && !reduced && !first ? smoothstep(p.s,5,10)*(1-smoothstep(p.s,19,24))*(1-turn) : 0;
  // On Earth, keep the valley and skyline in frame below the cloud base.
  // The downward look begins close to the pad, after the horizontal glide.
  const track=profile?.id==='earth' ? smoothstep(p.height,55,240)
    : profile?.lunar ? smoothstep(p.height,165,2050) : smoothstep(p.height,320,7000);
  const tracking=(1-track)*(1-Math.exp(-p.height/(first?8:21)));
  const close=1-smoothstep(p.height,0,16);
  // In the cockpit retain a forward sightline. The external camera can
  // tilt more steeply to show the ship and pad together.
  const below=p.dip+rad*(5+4*near+5*pad+(first?42:56)*tracking+(first?0:13*close));
  const discView=smoothstep(Math.log(approachHeight+1),Math.log(400001),Math.log(10000000));
  const autoPitch=route.reveal>0
    ? lerp(-Math.acos(6371000/(6371000+approachHeight))-5*rad,-1.561,discView)
    : lerp(-below+.09*reveal,-p.dip-rad*(5+8*pad+20*close),turn);
  // Pull the lens in gently through the final Earth approach. The radius and
  // cloud decks already grow from the physical altitude, so this small FOV
  // change makes the planet feel optically larger without a camera pop.
  const earthPhase=profile?.id==='earth' ? earthDescentPhase(p.height) : 0;
  const fov=(first?74:58)-earthPhase*(first?3.5:4.5);
  const start=handoff && handoff.first===first ? align : 0;
  scene.setFov(lerp(fov,handoff?.fov ?? fov,start));
  // Look across the berth from the airlock side. From the opposite
  // side its roof projects straight through the ship during the flare.
  const side = profile?.id==='earth' ? -.68 : .74;
  const settle=1-smoothstep(p.height,.15,12);
  const finalSide=first || reduced ? 0 : (side-.125*settle)*(1-smoothstep(p.height,10,165));
  const baseYaw=yaw+finalSide-.82*reveal;
  const offset=(handoff?.yaw ?? reference)-reference;
  const incoming=reference+Math.atan2(Math.sin(offset),Math.cos(offset));
  const viewYaw=lerp(baseYaw,incoming,start)+(route.look ?? 0);
  // Keep part of the limb visible even if landing was requested while looking up.
  const capturePitch=profile?.id==='earth' && !handoff?.fromChart ? Math.min(handoff?.pitch ?? autoPitch,-p.dip+.12) : handoff?.pitch ?? autoPitch;
  const viewPitch=clamp(lerp(autoPitch,capturePitch,start)+(route.tilt ?? 0),
    route.reveal>0 || handoff?.fromChart ? -1.565 : -1.49, 1.3);
  scene.angles.set(viewPitch,viewYaw,0,'YXZ');
  scene.direction.set(0,0,-1).applyEuler(scene.angles);
  if(first) {
    scene.goal.copy(pilot.position);
    scene.goal.y+=1.18;
    scene.goal.addScaledVector(scene.direction,.72);
  } else {
    // Compose the last descent with the ship above the pad, keeping both
    // clear of the lower controls. Widen the rig before levelling off.
    const landing=1-smoothstep(p.height,170,600);
    // The pose already contains the hull altitude. The captured eye altitude
    // also includes this arm's vertical component, so never feed it back here.
    const range=worldChaseRange(approachHeight,lerp(25-3*near+4*landing-10*close,25,start),profile)*chaseAspect(scene.camera.aspect)
      * (profile?.id==='earth' ? 1-.09*settle : 1);
    const slope=Math.min(1.53+.17*Math.max(discView,handoff?.fromChart ? start : 0),rad*(8-18*landing*(1-start))-viewPitch);
    scene.offset.set(0,Math.sin(slope)*range,Math.cos(slope)*range).applyAxisAngle(north,viewYaw);
    scene.goal.copy(pilot.position).add(scene.offset);
    scene.goal.y=Math.max(scene.goal.y,padHeight+1.75);
  }
  scene.target.copy(scene.goal).addScaledVector(scene.direction,30);
  scene.camera.position.copy(scene.goal);
  scene.aim.copy(scene.target);
  sky.position.copy(scene.goal);
  stars.position.copy(scene.goal);
  stars.scale.setScalar(1);
  // Convert the camera arm back to height above terrain, including any
  // lift displacement. Other landing sites retain their own deck datum.
  const centreOffset = profile?.id==='earth' ? padHeight + .57 - (scene.data.padHeight ?? padHeight) : .72;
  const eye=approachHeight+scene.goal.y-pilot.position.y+centreOffset;
  setLandscape(scene,p,lerp(eye,handoff?.height ?? eye,align),handoff,align);
}

// The chart's collision radius and the camera-to-hull distance have different
// units. Integrate motion on the sphere, then frame the craft in local metres.
const radial=new THREE.Vector3();
const step=new THREE.Vector3();
const tangent=new THREE.Quaternion();
const attitude=new THREE.Euler(0,0,0,'YXZ');

export function moveFlightOrbit(stage, player, forward, lateral, vertical) {
  const centre=stage.primary.position;
  radial.set(player.x,player.orbitY,player.z).sub(centre);
  const radius=radial.length();
  tangent.setFromUnitVectors(north,radial.normalize());
  const pitch=player.pitch+.06;
  const distance=forward*Math.cos(pitch);
  const c=Math.cos(player.yaw), s=Math.sin(player.yaw);
  step.set(c*lateral-s*distance,0,-s*lateral-c*distance).applyQuaternion(tangent);
  const profile=flightProfile(stage.scale.flightWorld);
  const nextRadius=Math.max(stage.scale.radius*(1+.5/profile.radiusKm),radius+vertical+forward*Math.sin(pitch));
  radial.multiplyScalar(radius).add(step).setLength(nextRadius).add(centre);
  player.x=radial.x;
  player.y=player.orbitY=radial.y;
  player.z=radial.z;
}

export function frameOrbitSkiff(scene, player, first, ship, stage) {
  const normal=stage.flightUp ??= new THREE.Vector3();
  normal.subVectors(ship.position,stage.primary.position).normalize();
  stage.flightAnchor=ship.position;
  tangent.setFromUnitVectors(north,normal);
  const profile=flightProfile(stage.scale.flightWorld);
  const dip=Math.acos(profile.radiusKm/(profile.radiusKm+Math.max(0,player.altitude)));
  const pitch=player.pitch+.06;
  const disc=smoothstep(player.altitude/profile.radiusKm,.18,1.4);
  const view=clamp(pitch-lerp(dip+5*rad,1.54,disc),-1.54,1.3);
  ship.rotation.set(pitch,player.yaw,player.bank ?? 0,'YXZ');
  ship.quaternion.premultiply(tangent);
  ship.visible=!first;
  if (!first) {
    const thrust=clamp(player.throttle/100,0,1);
    ship.userData.animate(scene.time,thrust,scene.state.reduceEffects);
    for(const jet of ship.userData.engines) jet.material.uniforms.uOpacity.value=.12+.8*thrust;
  }
  attitude.set(view,player.yaw,0,'YXZ');
  scene.direction.set(0,0,-1).applyEuler(attitude).applyQuaternion(tangent);
  if(first) {
    scene.goal.copy(ship.position).addScaledVector(normal,1.18).addScaledVector(scene.direction,.72);
  } else {
    const range=worldChaseRange(Math.min(player.altitude,profile.orbitKm)*1000,25,profile)*chaseAspect(scene.camera.aspect);
    const slope=8*rad-view;
    if(scene.state.shipLens) positionShipCamera(scene.offset,scene.state.shipLens,14.2*chaseAspect(scene.camera.aspect),player.yaw,tangent);
    else scene.offset.set(0,Math.sin(slope)*range,Math.cos(slope)*range).applyAxisAngle(north,player.yaw).applyQuaternion(tangent);
    scene.goal.copy(ship.position).add(scene.offset);
  }
  if(!first && scene.state.shipLens) scene.target.copy(ship.position);
  else scene.target.copy(scene.goal).addScaledVector(scene.direction,30);
  scene.camera.position.copy(scene.goal);
  scene.aim.copy(scene.target);
}

// The Mars approach program also contains terrain, dust and the landing
// relief. Its first use can block an entire braking sequence on cold
// drivers. Until the link completes, trace the same sphere, in the same
// tangent frame and at the same eye altitude, with just the relief texture.
export function primeOrbitHorizon(renderer, camera, scene, dome, profile) {
  const full = dome.material;
  const compile = material => renderer.compile(new THREE.Mesh(dome.geometry, material),camera,scene);
  if (profile.id !== 'mars') {
    compile(full);
    return;
  }
  const preview = new THREE.ShaderMaterial({
    name:'Mars orbital transfer', uniforms:full.uniforms,
    side:full.side, depthWrite:false, transparent:true, toneMapped:false,
    vertexShader:entryVertex,
    fragmentShader:`
      varying vec3 entryDir;
      uniform float h, longitude, crossTrack;
      uniform vec3 sun;
      uniform sampler2D rock;
      void main() {
        vec3 v=normalize(entryDir);
        float r=3389500., y=r+h;
        float b=y*v.y, c=h*(2.*r+h), d=b*b-c;
        vec3 color=vec3(.012,.019,.042);
        if (b<0.) {
          float edge=sqrt(max(0.,c))+b;
          if (d>=0.) {
            float t=c/(-b+sqrt(d));
            vec3 n=normalize(t*v+vec3(0.,y,0.));
            vec2 p=(n.xz+vec2(crossTrack,longitude)/r)*2.;
            float broad=textureLod(rock,p,2.).r;
            float weather=textureLod(rock,p*4.2+.27,1.).r;
            vec3 floorColor=mix(vec3(.31,.14,.105),vec3(.91,.54,.32),
              smoothstep(.27,.71,.77*broad+.23*weather));
            float day=smoothstep(-.15,.34,dot(n,sun));
            float haze=pow(1.-max(0.,dot(n,-v)),3.);
            color=mix(floorColor,vec3(1.,.73,.5),.61*haze)*(.085+.915*day);
          }
          color+=vec3(.39,.21,.13)*exp(-abs(edge)/14000.);
        }
        gl_FragColor=vec4(color,1.);
      }`,
  });
  compile(preview);
  compile(full);
  const program = renderer.properties.get(full).currentProgram;
  if (!program?.program || program.isReady()) {
    preview.dispose();
    return;
  }
  // The scene owns both materials, even if a second warp cancels this one.
  const pending = new THREE.Mesh(dome.geometry, full);
  pending.visible=false;
  dome.add(pending);
  dome.material=preview;
  dome.userData.finishOrbitLink = () => {
    if (!program.isReady()) return;
    dome.material=full;
    dome.remove(pending);
    preview.dispose();
    delete dome.userData.finishOrbitLink;
  };
}

// Render the same spherical ray trace on both sides of the orbit boundary.
// Navigation still owns the stage, its scan targets and its collision sphere.
export function prepareFlightOrbit(scene, stage, stars, sunGroup, originX, originZ, lights, site, preparedHorizon, renderer) {
  const profile=flightProfile(stage.scale.flightWorld);
  if (!profile) return null;
  const dome=preparedHorizon ?? createEntryDome(profile,site);
  if (profile.id==='mars') stage.marsHorizon=dome;
  dome.name=profile.id[0].toUpperCase()+profile.id.slice(1)+' / orbital horizon';
  const hidden=[stars,sunGroup,stage.primary];
  for(const node of stage.group.children) {
    if(node.name==='grand-orbit-deep-backdrop'||
      node.name.startsWith('grand-orbit-parent:')||node.name.startsWith('grand-orbit-companion-moon:')) hidden.push(node);
  }
  scene.add(dome);
  const path=profile.pose(1);
  const u=dome.material.uniforms;
  // The direct-orbit panel owns the mode. The visible horizon uses its
  // live uniform, while the approach dome always starts in daylight mode.
  const controls=stage.primary.material?.uniforms;
  if (profile.lunar && controls?.uIceMode) u.uIceMode=controls.uIceMode;
  if (profile.id==='earth' && controls?.uEarthObservation) u.uEarthObservation=controls.uEarthObservation;
  const satellite=new THREE.Vector4();
  const localSun=surfaceSun(new THREE.Vector3(),profile.id,.58);
  u.sun.value.copy(orientFlightSun(localSun,path,profile.id==='earth'));
  u.tau0.value=.42;
  u.fas.value=-path.rotation;
  const worldRadius=stage.scale.radius;
  const anchor=stage.primary.position.clone().multiplyScalar(-1);
  anchor.x+=originX;
  anchor.z+=originZ;
  const q0=new THREE.Quaternion().setFromUnitVectors(north,anchor.normalize()).invert();
  const lunarFrame=dome.userData.moonFrame;
  if (lunarFrame) {
    stage.moonTrack=lunarFrame.route;
    if (stage.primary.userData.solarMoonNative) {
      lunarFrame.alignGlobe(stage.primary,q0,path.arc);
      stage.primary.material.uniforms.uLight.value.copy(localSun).applyQuaternion(q0.clone().invert());
    }
  }
  const normal=new THREE.Vector3();
  const toLocal=new THREE.Quaternion();
  // The transit rig uses world axes. In local flight rotate the solar key
  // and the hemisphere into the identical tangent frame as the sky.
  const original=lights && {
    key:lights.light.position.clone(), color:lights.light.color.clone(),
    up:lights.ambient.position.clone(), intensity:lights.light.intensity, fill:lights.ambient.intensity,
  };
  const eye=stage.flightEye={};
  // During braking the same orbital sky is seen from the last chart
  // sightline. At the end its rotation and eye height are exactly those
  // used for free orbit and captured by captureEntryView.
  const join=stage.orbitJoin={active:false,ray:new THREE.Vector3(),sine:0,blend:0};
  const facilities=[stage.group.getObjectByName('grand-orbit-earth-observatory'),stage.wonderBeacon?.group]
    .filter(Boolean).map(node=>({node,scale:node.scale.clone()}));
  const inward=new THREE.Vector3(), correction=new THREE.Quaternion();
  const identity=new THREE.Quaternion();
  return (camera,height,transition,weatherTime=0)=>{
    // The native sphere and local horizon use the same navigation anchor.
    // Special observation modes still need the comparison shader.
    const mapped = profile.id==='mars' && hasMarsFlightMaps;
    const showcase = !lunarFrame && !mapped && stage.primary.userData.showcaseMaterialReady &&
      stage.primary.userData.showcaseMaterialCompiled !== false && !join.active &&
      !transition && !(u.uIceMode?.value > 0);
    dome.userData.finishOrbitLink?.();
    dome.visible=!transition && !showcase;
    if (!join.active || transition) {
      for (const item of facilities) item.node.scale.copy(item.scale);
    }
    for (const obj of hidden) obj.visible = transition || Boolean(showcase && (obj === stage.primary || obj === stars));
    stage.primary.userData.showcaseInView = Boolean(showcase ||
      (mapped && dome.visible && !dome.userData.finishOrbitLink && u.marsColorMix.value===1 && u.marsDEMMix.value===1));
    if (stage.wonderBeacon) stage.wonderBeacon.group.visible=false;
    if(transition) {
      if (lights) {
        lights.light.position.copy(original.key);
        lights.light.color.copy(original.color);
        lights.ambient.position.copy(original.up);
        lights.light.intensity=original.intensity;
        lights.ambient.intensity=original.fill;
      }
      return;
    }
    dome.position.copy(camera.position);
    const anchor=stage.flightAnchor ?? camera.position;
    normal.subVectors(anchor,stage.primary.position);
    const orbitHeight=(normal.length()/worldRadius-1)*profile.radiusKm*1000;
    const eyeOffset=step.subVectors(camera.position,anchor).dot(normal.normalize());
    const h=Math.max(500,orbitHeight+eyeOffset);
    u.h.value=h;
    if (!join.active && !transition) dome.userData.detailOrbit?.(renderer,camera,scene);
    dome.userData.selectAltitude?.(h);
    u.cloudElapsed.value=weatherTime;
    dome.quaternion.setFromUnitVectors(north,normal);
    if (lunarFrame) tangent.copy(dome.quaternion);
    if (join.active) {
      const radius=1000*profile.radiusKm;
      const initial=Math.asin(join.sine);
      const final=Math.asin(radius/(radius+h));
      // Interpolate apparent radius in projection space. Tilt the disc
      // down as it grows so the upper limb stays in the picture.
      const angle=Math.atan(Math.exp(lerp(Math.log(Math.tan(initial)),Math.log(Math.tan(final)),join.blend)));
      const tilt=Math.abs(final-initial)<1e-6 ? join.blend : clamp((angle-initial)/(final-initial),0,1);
      u.h.value=radius*(1/Math.sin(angle)-1);
      // Local structures should only resolve as we reach their orbit.
      const proximity=Math.max(.0001,smoothstep(tilt,.24,1));
      for (const item of facilities) item.node.scale.copy(item.scale).multiplyScalar(proximity);
      inward.copy(normal).negate();
      correction.setFromUnitVectors(inward,join.ray).slerp(identity,tilt);
      dome.quaternion.premultiply(correction);
    }
    step.applyQuaternion(toLocal.setFromUnitVectors(normal,north));
    eye.offsetX=step.x;
    eye.offsetZ=step.z;
    if (lunarFrame) {
      u.sun.value.copy(localSun);
      const arm=join.active ? join.blend : 1;
      lunarFrame.orbit(dome,path.arc,q0,tangent,join,step.x*arm,step.z*arm);
    }
    if (lights) {
      lights.light.position.copy(u.sun.value).applyQuaternion(dome.quaternion).multiplyScalar(64);
      lights.light.color.setRGB(1,.95,.87);
      lights.light.intensity=2.45;
      lights.ambient.intensity=profile.lunar ? .42 : .96;
      lights.ambient.position.copy(normal);
    }
    normal.applyQuaternion(q0);
    u.crossTrack.value=path.x+eye.offsetX+Math.asin(clamp(normal.x,-1,1))*profile.radiusKm*1000;
    u.longitude.value=-path.arc-eye.offsetZ+Math.atan2(-normal.z,normal.y)*profile.radiusKm*1000;
    setSkyFootprint(u,camera.fov,height);
    if (profile.id==='mars') {
      setMoon(satellite,MARTIAN_MOONS[0],path,h,0);
      u.ph.value.copy(satellite);
      u.moonR.value.x=satellite.w;
      setMoon(satellite,MARTIAN_MOONS[1],path,h,0);
      u.de.value.copy(satellite);
      u.moonR.value.y=satellite.w;
      u.moonLit.value.set(.5*(1-u.sun.value.dot(u.ph.value)),.5*(1-u.sun.value.dot(u.de.value)));
    } else {
      if (!lunarFrame) updateCompanion(u,profile,dome.userData.origin,path,h);
      u.cloudTime.value=path.time;
    }
    // Keep the tangent coordinates for the exact first approach frame.
    eye.height=h;
    eye.longitude=u.longitude.value;
    eye.crossTrack=u.crossTrack.value;
  };
}
