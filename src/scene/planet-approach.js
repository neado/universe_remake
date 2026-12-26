import { flightFloor } from './earth-watershed.js';
import * as THREE from 'three';
import { flightProfile, entryStage } from './earth-moon-flight.js';
import { marsEntry, marsStage, MARS_ENTRY_SECONDS } from './mars-entry.js';
import { createEntryDome, frameWorldEntry } from './entry-view.js';
import { createEarthFreeFlight, stepEarthFreeFlight, earthFreePose } from './earth-free-flight.js';

const { clamp, smoothstep } = THREE.MathUtils;
export const ORBIT_LEVEL = 132;
export const APPROACH_SECONDS = 20;
const LOG_RANGE = Math.log1p(1100 / 7);
const PAD_Z = 7;

export function takeEarthHelm(route) {
  if (route?.world !== 'earth' || route.manual) return false;
  route.reveal = 0;
  const start = route.direction > 0 && route.level < 2 ? 0 : route.level;
  const path = approachPose(start, 'air', 'earth');
  const view = route.entryView;
  route.manual = createEarthFreeFlight({
    height: path.height, x: path.x, z: path.z,
    yaw: view?.yaw ?? path.yaw, pitch: view ? view.pitch + path.dip : route.tilt,
  });
  route.manual.anchor = {
    x: path.x, z: path.z, arc: path.arc, time: path.time, rotation: path.rotation,
    longitude: view?.longitude ?? -path.arc, crossTrack: view?.crossTrack ?? path.x,
  };
  route.level = start;
  route.hold = false;
  route.look = 0;
  route.tilt = 0;
  return true;
}

export function stepEarthHelm(route, player, dt, held, ground, ship = 'elysanthem') {
  const manual = route.manual;
  if (!manual) return false;
  const axis = (positive, negative) => Number(held.has(positive)) - Number(held.has(negative));
  const surface=(x,north)=>{
    const mountain=flightFloor(x,north);
    if(Math.max(Math.abs(x),Math.abs(north))>410) return mountain;
    return Math.max(mountain,(ground?.(x,PAD_Z-north)??0)-(ground?.(0,PAD_Z)??0));
  };
  const start=earthHelmPose(route);
  const floor=surface(start.crossTrack,start.longitude);
  manual.groundHeight=floor;
  const boost=held.has('ShiftLeft') || held.has('ShiftRight');
  // A fresh press of the boost button can launch from rest. If it was
  // used as a modifier, releasing the other key must not start a new burn.
  const boostOnly=boost && !route.hold && !held.has('KeyW') && !held.has('KeyS')
    && !held.has('Space') && !held.has('KeyZ') && !held.has('KeyQ') && !held.has('KeyE');
  manual.boostLaunch=boostOnly && (!manual.boostPressed || manual.boostLaunch);
  manual.boostPressed=boost;
  const forward = manual.boostLaunch ? 1 : axis('KeyW', 'KeyS');
  const strafe = axis('KeyE', 'KeyQ');
  const climb = axis('Space', 'KeyZ');
  stepEarthFreeFlight(manual, dt, {
    forward, strafe, climb, groundHeight:floor, brakeKey:held.has('KeyS'),
    turn:axis('KeyA','KeyD') + axis('ArrowLeft','ArrowRight'), elevator:axis('ArrowUp','ArrowDown'),
    look:route.look || 0, tilt:route.tilt || 0,
    hold:route.hold, boost, ship,
  });
  route.look = route.tilt = 0;
  // Anticipate steep ridges at speed. The final clamp also protects the
  // camera when a boosted step traverses the edge of the landing apron.
  const here=earthHelmPose(route);
  const elevation=surface(here.crossTrack,here.longitude);
  manual.groundHeight=elevation;
  manual.pullUp=false;
  if(!route.hold && manual.height<3600) {
    const assist=manual.cruise*smoothstep(here.horizontal,25,125);
    let limit=elevation;
    if(assist>.02){
      for(const t of [.18,.4,.7,1.05]) {
        const obstacle=surface(here.crossTrack+manual.vx*t,here.longitude-manual.vz*t);
        limit=Math.max(limit,obstacle-43*t);
      }
      const lift=limit+18-manual.height;
      if(lift>0){
        manual.pullUp=lift>6;
        manual.vy=Math.max(manual.vy,Math.min(145,lift*3.8)*assist);
      }
      limit=elevation+(limit-elevation)*assist;
    }
    if(manual.height<limit) {
      manual.height=limit;
      manual.vy=Math.max(0,manual.vy);
    }
  }
  route.level = ORBIT_LEVEL * flightProfile('earth').join(manual.height);
  player.altitude = route.level;
  player.throttle = route.hold ? 0 : 100 * Math.min(1, Math.hypot(forward, strafe, climb));
  return true;
}

export function earthHelmPose(route) {
  const pose = earthFreePose(route.manual);
  const anchor = route.manual.anchor;
  const departure = smoothstep(pose.height, 30, 8000);
  pose.longitude = PAD_Z - pose.z + departure * (anchor.longitude + anchor.z - PAD_Z);
  pose.crossTrack = pose.x + departure * (anchor.crossTrack - anchor.x);
  pose.rotation = departure * anchor.rotation;
  pose.cloudStart = anchor.time;
  return pose;
}

export function earthHelmStatus(route) {
  const p = route.manual;
  const distance = Math.hypot(p.x, p.z - PAD_Z);
  const height = p.height >= 1000 ? (p.height / 1000).toFixed(1) + ' km' : Math.round(p.height) + ' m';
  const range = distance >= 1000 ? (distance / 1000).toFixed(1) + ' km' : Math.round(distance) + ' m';
  return {
    text: height + ' · 停机坪 ' + range,
    range,
    speed:Math.round(Math.hypot(p.vx,p.vy,p.vz)*3.6),
    turning:p.cruise>.2,
    bank:Math.round(p.bank*180/Math.PI),
    contact: distance < 10 && p.height - (p.groundHeight ?? 0) < 2.2 && Math.hypot(p.vx, p.vy, p.vz) < 2.8,
    orbit: p.height >= 400000,
  };
}

// A compressed approach corridor. Flight level is a dimensionless display
// coordinate, not the altitude of a physical planet in kilometres.
export function approachPose(level, medium = 'air', world = null) {
  const h = clamp(level, 0, ORBIT_LEVEL);
  if (world) return flightProfile(world).pose(h / ORBIT_LEVEL);
  if (medium === 'dust') return marsEntry(h / ORBIT_LEVEL);
  // Uniform progress in log(height + 7) slows the vehicle continuously
  // without a velocity discontinuity at any of the four camera cues.
  const u = h / ORBIT_LEVEL;
  const y = 7 * Math.expm1(LOG_RANGE * u);
  const glide = smoothstep(h, 0, 38);
  const top = smoothstep(h, 82, ORBIT_LEVEL);
  // Game-space flight paths, not inertial trajectories. The airless route
  // lifts vertically for longer, then pitches over without aerodynamic bank.
  // Match endpoints so reversing the same route does not snap the camera.
  const vacuum = medium === 'vacuum';
  const lift = vacuum ? smoothstep(h, 15, 53) : glide;
  const traverse = vacuum ? 1.12 : 1.45;
  return {
    y,
    z: PAD_Z + lift * y * (traverse + (2.85 - traverse) * top),
    pitch: -.14 - .28 * lift + .12 * top,
    bank: (vacuum ? 0 : .08) * lift * Math.sin(u * 2 * Math.PI),
    upper: smoothstep(h, 68, 103),
  };
}

export function advanceApproach(flight, dt, speed = 1) {
  if (flight.hold || dt <= 0) return;
  const elapsed = Math.min(dt, .4);
  if (flight.reveal>0 && flight.direction<0) {
    flight.reveal=Math.max(0,flight.reveal-elapsed*clamp(speed,.45,2));
    return;
  }
  if (flight.world || flight.mars) {
    flight.turn ??= 0;
    // Turn in place before following the return arc. Reversing the command
    // part-way through the turn is continuous. Hover freezes attitude too.
    const facing = flight.direction > 0 ? 1 : 0;
    const error = facing - flight.turn;
    if (Math.abs(error) > 1e-8) {
      flight.turn += Math.sign(error) * Math.min(Math.abs(error), elapsed / 1.45);
      return;
    }
  }
  const duration = flightProfile(flight.world)?.duration ?? (flight.mars ? MARS_ENTRY_SECONDS : APPROACH_SECONDS);
  const step = ORBIT_LEVEL / duration * clamp(speed, .45, 2) * elapsed;
  const h = flight.level + flight.direction * step;
  flight.level = h < 1e-8 ? 0 : h > ORBIT_LEVEL - 1e-8 ? ORBIT_LEVEL : h;
}

// The Moon's tenuous exosphere has no visible weather in this corridor.
// Mars uses suspended dust, not an Earth cloud deck. These classifications
// affect the corridor only; they are not a pressure or drag simulation.
export function approachMedium(biome) {
  if (biome?.airless) return 'vacuum';
  return biome?.martianAtmosphere ? 'dust' : 'air';
}

export function approachLabel(level, airless, direction = -1, medium = 'air', world = null) {
  if (world==='earth' || world==='moon') return entryStage(world, level / ORBIT_LEVEL, direction > 0);
  if (!airless && medium === 'dust') return marsStage(level / ORBIT_LEVEL, direction > 0);
  if (level > 100) return '低轨弧面';
  if (direction > 0) {
    if (level > 69) return airless ? '加速入轨' : '飞离大气';
    if (level > 29) return airless ? '越过山脊' : '穿出云层';
    return '离坪爬升';
  }
  if (level > 69) return airless ? '反推制动' : '大气再入';
  if (level > 29) return airless ? '山脊导航' : '穿云寻迹';
  return '停机坪进近';
}

// Rounded bow wave in the local -Z flight frame. The open aft end fades
// into the wake. There is no fixed silhouette underneath the moving ribbons.
function createBrakeGlow(airless, earth) {
  const wake = new THREE.Group();
  wake.name = airless ? 'Retro jets' : 'Entry sheath';
  wake.visible = false;
  if (!airless) {
    const power = { value: 0 };
    const geometry = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, 2.13);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: { power }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying float falloff;
        varying vec3 N, V;
        void main(){
          vec4 p = modelViewMatrix * vec4(position, 1.);
          N = normalMatrix * normal;
          V = -p.xyz;
          falloff = 1.-smoothstep(-.62,.50,position.z);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `uniform float power;
        varying float falloff;
        varying vec3 N, V;
        void main(){
          float rim = pow(1.-abs(dot(normalize(N),normalize(V))),2.);
          float flux = clamp(power * falloff * (.17 + 1.08 * rim),0.,.68);
          gl_FragColor=vec4(mix(vec3(1.,.17,.034),vec3(1.,.84,.52),rim),flux);
          #include <colorspace_fragment>
        }`,
    });
    material.forceSinglePass = true;
    const shock = new THREE.Mesh(geometry, material);
    shock.scale.set(1.72, 1.23, 1.88);
    shock.name = earth ? 'Windward shock layer' : 'Aerobraking glow';
    wake.add(shock);
    return { wake, power };
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color('#99dcff') },
      power: { value: 0 },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying float along;
      varying float edge;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        edge = dot(normalMatrix * normal, -normalize(p.xyz));
        along = uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying float along;
      varying float edge;
      uniform float power;
      uniform vec3 tint;
      void main(){
        float falloff = pow(1.-along, 1.8) * smoothstep(0.,.12,along);
        falloff *= smoothstep(0.,.72,edge);
        gl_FragColor=vec4(tint, power * falloff);
        #include <colorspace_fragment>
      }`,
  });
  const length = 2.4;
  const geometry = new THREE.CylinderGeometry(.32, .06, length, 24, 1, true);
  for (const side of [-1, 1]) {
    const plume = new THREE.Mesh(geometry, material);
    const axis = new THREE.Vector3(side * .17, -1, -.63).normalize();
    plume.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    plume.position.set(side * .55, -.18, .34).addScaledVector(axis, length / 2);
    wake.add(plume);
  }
  wake.visible = false;
  return { wake, power: material.uniforms.power };
}

// Vector thrust under the core during braking, cut at surface contact.
function createLiftJets(group, profile) {
  const jets = new THREE.Group();
  jets.name = 'Skiff lift jets';
  jets.visible = false;
  const material = new THREE.ShaderMaterial({
    uniforms: { power:{value:0} },
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `varying vec2 plume;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        plume=vec2(uv.y,max(0.,dot(normalMatrix*normal,-normalize(p.xyz))));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `uniform float power;
      varying vec2 plume;
      void main() {
        float core=pow(plume.x,2.)*smoothstep(0.,.65,plume.y);
        gl_FragColor=vec4(mix(vec3(.12,.48,1.),vec3(.72,.91,1.),core),core*power);
        #include <colorspace_fragment>
      }`,
  });
  const geometry=new THREE.CylinderGeometry(.16,.54,1,24,1,true);
  geometry.translate(0,-.5,0);
  for (const side of [-1,1]) {
    const jet=new THREE.Mesh(geometry,material);
    jet.position.set(.5*side,-.16,.25);
    jets.add(jet);
  }
  group.add(jets);
  return (pilot,path,turn,hidden,hold) => {
    const landingLift = 1-smoothstep(path.height,3200,5100);
    const brakingLift = profile.lunar ? smoothstep(path.s,7.6,8.6) : landingLift;
    const powered = THREE.MathUtils.lerp(brakingLift,landingLift,turn);
    const lift = powered*smoothstep(path.height,0,1.5);
    jets.visible = !hidden && lift>.001;
    if (!jets.visible) return;
    const brake = hold ? 0 : (1-turn)*path.brake;
    material.uniforms.power.value = lift*(hold ? .35 : .47+.42*brake+.27*turn);
    jets.position.copy(pilot.position);
    jets.quaternion.copy(pilot.quaternion);
    for (const jet of jets.children) {
      jet.rotation.x = brake*.73;
      jet.scale.y = Math.min(.32+path.height,hold ? 1.6 : 2.4+2.8*brake+1.7*turn);
    }
  };
}

export function surfaceCoverage(level) {
  return 1 - smoothstep(level, 73, 99);
}

// 近景地物（山体与基地）显现严格受地表覆盖率包络：地面未成片覆盖前绝不早显，避免高空悬浮感。
export function surfaceFeatureOpacity(coverage) {
  const c = clamp(coverage, 0, 1);
  return c * smoothstep(c, .34, .84);
}

export function createPlanetApproach({ planet, terrain, biome, airless, features = [], world = null, site, preparedOrbit }) {
  const group = new THREE.Group();
  const medium = airless ? 'vacuum' : approachMedium(biome);
  const dust = medium === 'dust';
  const profile = flightProfile(world ?? (dust ? 'mars' : null));
  const radius = airless ? 2600 : biome.lavaVeins ? 4200 : 3400;
  const { wake, power } = createBrakeGlow(airless, profile?.id === 'earth');
  group.add(wake);
  group.name = 'Planetary approach';
  // The far planet shares the landing patch's tangent plane. Its highest
  // point stays below the local terrain, including negative elevations.
  planet.scale.setScalar(radius);
  planet.position.set(0, -radius - 31, 0);
  planet.rotation.set(1.28, .4, -.19);
  planet.material.uniforms.uLight.value.set(-.47, .82, .35).normalize();
  const detail = planet.material.uniforms.uDetailLevel;
  planet.renderOrder = -3;
  group.add(planet);
  const haze = new THREE.Color(biome.fog);
  const blend = { value: 0 };
  const farMaterial = planet.material;
  farMaterial.uniforms.uVeil = blend;
  farMaterial.uniforms.uHaze = { value: haze };
  farMaterial.fragmentShader = 'uniform float uVeil;\nuniform vec3 uHaze;\n' +
    farMaterial.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, uVeil);\n#include <tonemapping_fragment>');
  // Feather the approach at the horizon. At walking height the entire
  // surface stays opaque, including the edge of the playable area.
  const opacity = { value: 1 }, rimWeight = { value: 0 };
  const original = terrain.material.onBeforeCompile;
  // Compose with the geology and local soil variants; the biome name alone
  // can be shared by a generated world and the real Mars.
  const terrainKey = terrain.material.customProgramCacheKey();
  terrain.material.transparent = true;
  terrain.renderOrder = -2;
  // Fade the edge well inside the local terrain when seen from above.
  const edgeStart = profile ? '72.' : '292.';
  terrain.material.onBeforeCompile = function(shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.uPatchOpacity = opacity;
    shader.uniforms.uRimWeight = rimWeight;
    shader.fragmentShader = 'uniform float uPatchOpacity, uRimWeight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `diffuseColor.a *= uPatchOpacity * (1. - uRimWeight * smoothstep(${edgeStart}, 377., length(vExpPos.xz)));
       #include <opaque_fragment>`
    );
  };
  terrain.material.customProgramCacheKey = () => terrainKey + ':landing-patch-' + biome.name + '-' + medium + '-' + edgeStart;
  // 收集随地表覆盖率同步淡入的近景地物（山体台地、岩柱、双弧基地），初始化阶段一次性切好透明管线避免半途重编译。
  const featureGroups = (Array.isArray(features) ? features : []).filter(Boolean);
  const shadowMeshes = [];
  const stagger=profile?.id==='earth';
  const firstFinish=[];
  let liveShadows=0,previousAlpha=-1;
  const featureMaterials = [];
  const seenMaterials = new Set();
  for (const root of featureGroups) {
    firstFinish.push(featureMaterials.length);
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if(obj.castShadow) {
        shadowMeshes.push(obj);
        obj.castShadow=false;
      }
      // 紧跟在 terrain (renderOrder = -2) 之后、clouds (renderOrder = 0) 之前绘制，确保先铺地表再叠加山体与设施
      obj.renderOrder = -1;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || seenMaterials.has(mat)) continue;
        seenMaterials.add(mat);
        const baseOpacity = Number.isFinite(mat.opacity) ? mat.opacity : 1;
        mat.transparent = true;
        mat.depthWrite = true;
        featureMaterials.push({ mat, baseOpacity, visible:mat.visible });
      }
    });
  }
  // The patch already resolves the distant soil and the forest shadows.
  // Light up a few finishes at a time as their footprints gain pixels.
  // One shared finish (e.g. all of a station's trim) always fades together.
  const revealDistance=i=>1220-540*i/Math.max(1,featureMaterials.length-1);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(radius * (dust ? 1.006 : 1.017), 96, 64),
    new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0 }, uColor: { value: dust ? new THREE.Color('#ef9566') : new THREE.Color(biome.fog).lerp(new THREE.Color('#a4dfff'), .28) } },
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: `
        varying float facing;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          facing = abs(dot(normalize(normalMatrix * normal), normalize(p.xyz)));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying float facing;
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          float glow = smoothstep(0., .08, facing) * pow(max(0., 1. - facing), 4.);
          gl_FragColor = vec4(uColor, uOpacity * glow);
          #include <colorspace_fragment>
        }`,
    }));
  rim.name = 'Approach limb';
  rim.position.copy(planet.position);
  group.add(rim);
  // Profiled approaches use one analytic limb and ground trace. Retain the old geometry
  // under the group for disposal, but never superpose two planet surfaces.
  const entryDome = profile ? createEntryDome(profile, site, terrain, preparedOrbit) : null;
  if (entryDome) {
    planet.visible = false;
    rim.name = 'Legacy limb';
    rim.visible = false;
    group.add(entryDome);
  }
  group.visible = false;
  let activeCamera, near, far;
  function restoreClip() {
    if (!activeCamera) return;
    activeCamera.near = near;
    activeCamera.far = far;
    activeCamera.updateProjectionMatrix();
    activeCamera = null;
  }
  group.addEventListener('removed', restoreClip);
  planet.geometry.addEventListener('dispose', restoreClip);
  return {
    group, medium, profile, entryDome, lift:profile ? createLiftJets(group,profile) : null,
    frame(camera, pilot, flight, first, reduced) {
      if (camera !== activeCamera) {
        restoreClip();
        activeCamera = camera;
        near = camera.near;
        far = camera.far;
      }
      const h = flight.level;
      const depth = smoothstep(h, 30, 108);
      const n = first || profile ? near : near + depth * .86;
      const f = far + depth * Math.max(0, 3 * radius + 3800 - far);
      if (camera.near !== n || camera.far !== f) {
        camera.near = n;
        camera.far = f;
        camera.updateProjectionMatrix();
      }
      wake.visible = !first && !reduced && flight.direction < 0 && !flight.hold && power.value > 0;
      pilot.userData.setEntryHeat?.(wake.visible && !airless ? power.value / .53 : 0);
      if (wake.visible) {
        wake.scale.copy(pilot.userData.entryEnvelope ?? pilot.scale);
        wake.position.copy(pilot.position);
        wake.quaternion.copy(pilot.quaternion);
      }
    },
    update(h, fogColor, quality, path) {
      if (h <= 0) restoreClip();
      wake.visible = false;
      power.value = profile ? .53 * Math.max(0,(path?.heat ?? 0)-.02)
        : (airless ? .85 : .74) * smoothstep(h, 44, 75) * (1 - smoothstep(h, 96, 114));
      if (detail) detail.value = h > 114 && quality > .4 ? quality : 0;
      group.visible = profile ? h > 0 : h > 22;
      const upper = smoothstep(h, 68, 103);
      // In vacuum the horizon is rock against space, not a fog-coloured disc.
      blend.value = airless ? 0 : dust ? .32 * (1 - upper) : 1 - upper;
      rimWeight.value = profile ? smoothstep(path?.height ?? 0, 18, 230) : smoothstep(h, 28, 60);
      haze.copy(fogColor);
      const distance = path?.free ? Math.max(path.height,Math.hypot(path.x,path.z-PAD_Z)*.55)
        : dust ? path?.height ?? 0 : Math.max(path?.height ?? 0, (path?.arc ?? 0)*.55);
      const coverage = profile ? 1 - smoothstep(distance, 240, 1360) : surfaceCoverage(h);
      const featureAlpha = profile ? 1 - smoothstep(distance, 215, stagger?1220:1060) : surfaceFeatureOpacity(coverage);
      opacity.value = coverage;
      terrain.visible = coverage > 0;
      const showFeatures = featureAlpha > .002;
      for (let i = 0; i < featureGroups.length; i += 1) {
        featureGroups[i].visible = showFeatures && (!stagger || distance<revealDistance(firstFinish[i]));
      }
      if (showFeatures && featureAlpha!==previousAlpha) {
        for (let i = 0; i < featureMaterials.length; i += 1) {
          const entry = featureMaterials[i];
          const alpha=stagger ? 1-smoothstep(distance,215,revealDistance(i)) : featureAlpha;
          if(stagger)entry.mat.visible=entry.visible && alpha>.002;
          entry.mat.opacity = entry.baseOpacity * alpha;
        }
      }
      previousAlpha=featureAlpha;
      const shadowWeight=stagger ? 1-smoothstep(distance,215,820) : featureAlpha;
      const count=Math.round(shadowMeshes.length*smoothstep(shadowWeight,.76,.98));
      while(liveShadows<count) shadowMeshes[liveShadows++].castShadow=true;
      while(liveShadows>count) shadowMeshes[--liveShadows].castShadow=false;
      // Retire the orbital limb before the local mountain silhouettes appear.
      rim.visible = !airless && !profile && h > 98;
      rim.material.uniforms.uOpacity.value = smoothstep(h, 98, 114) * (airless ? 0 : dust ? .23 : .96);
    },
  };
}

// The vehicle and its chase camera move in lockstep during high-speed scale
// changes. Smoothing their world positions separately lets the hull escape.
export function frameApproach(scene, flight, padHeight, first, path) {
  if (scene.data.approach.entryDome) {
    frameWorldEntry(scene, flight, padHeight, first, path);
    return;
  }
  const h = flight.level;
  const { y, z, pitch, bank, upper } = approachPose(h, scene.data.approach.medium);
  const { pilot, sky, stars } = scene.data;
  const azimuth = flight.look;
  const elevation = clamp(pitch + flight.tilt, -1.25, .65);
  scene.angles.set(elevation, azimuth, 0, 'YXZ');
  scene.direction.set(0, 0, -1).applyEuler(scene.angles);
  pilot.position.set(0, padHeight + .57 + y, z);
  pilot.rotation.set(pitch * smoothstep(h, 0, 26), 0, bank, 'YXZ');
  scene.data.approach.frame(scene.camera, pilot, flight, first, scene.state.reduceEffects);
  scene.setFov(first ? 70 : 58);
  if (first) {
    scene.goal.copy(pilot.position).addScaledVector(scene.direction, .99);
    scene.goal.y += 1.18;
  } else {
    const distance = scene.camera.aspect < .8 ? 19.4 : 11.5;
    scene.offset.set(0, 3.2 + upper * .7, distance).applyEuler(scene.angles);
    scene.goal.copy(pilot.position).add(scene.offset);
  }
  scene.target.copy(pilot.position).addScaledVector(scene.direction, first ? 30 : 17);
  scene.target.y += first ? 1.18 : -2.15 - upper * .45;
  scene.camera.position.copy(scene.goal);
  scene.aim.copy(scene.target);
  sky.position.copy(scene.goal);
  stars.position.copy(scene.goal);
  stars.scale.setScalar(1 + upper * 2.6);
}
