import * as THREE from 'three';
import { mountGear, makeTrainingLane } from './traveller-gear.js';
import { trainingCourse } from '../traveller-sports.js';
import { createJournalView } from './traveller-view.js';
import { createTravellerPose } from './traveller-pose.js';
import { mountSurveyLeaf, createMeadowContact, createSurveyTrace } from './traveller-details.js';
import { createMeadowLandscape } from './meadow-landscape.js';
import { lightTraveller } from './traveller-light.js';
import { createFutureFarm } from './courtyard-farm.js';
import { createFiligreeStarCore } from '../explore/filigree-star-core.js';
import { installCourtyardOptics } from './courtyard-optics.js';
import { createFutureBaseInterior, HABITAT_LAYER } from './future-habitat.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Keep the courtyard empty until the actual meshes have decoded. Movement,
// collision and survey state live independently of either asset.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function assetUrl(kind = 'eva') {
  if (kind === 'city') {
    return globalThis.__ATLAS_FUTURE_COURTYARD_URL__ || './assets/combat/future-courtyard.glb';
  }
  return globalThis.__ATLAS_EVA_GROUND_URL__ || './assets/combat/ClaudeCode.glb';
}

function loader() {
  const manager = new THREE.LoadingManager();
  const decoder = globalThis.__ATLAS_DRACO_DECODER__;
  if (decoder) {
    manager.setURLModifier(url => {
      if (url.endsWith('draco_wasm_wrapper.js')) return decoder.wrapperUrl;
      if (url.endsWith('draco_decoder.wasm')) return decoder.wasmUrl;
      return url;
    });
  }
  const draco = new DRACOLoader(manager);
  draco.setDecoderPath(decoder ? 'draco-inline/' : './assets/draco/');
  const gltf = new GLTFLoader(manager);
  gltf.setDRACOLoader(draco);
  return gltf;
}

function finishMaterial(material, emissive = false) {
  if (!material || !('roughness' in material) || material.name.startsWith('AD ')) return;
  material.roughness = Math.min(material.roughness ?? .72, .62);
  material.metalness = Math.max(material.metalness ?? 0, .12);
  if (emissive && material.color) {
    material.emissive = material.emissive ?? new THREE.Color();
    material.emissive.copy(material.color).multiplyScalar(.18);
    material.emissiveIntensity = .72;
  }
  material.needsUpdate = true;
}

function setShadows(root, { emissive = false } = {}) {
  root.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.forEach(material => finishMaterial(material, emissive));
  });
}

function normalizeModel(model, width, height = 18) {
  const before = new THREE.Box3().setFromObject(model);
  const size = before.getSize(new THREE.Vector3());
  const scale = Math.min(width / Math.max(size.x, size.z, .001), height / Math.max(size.y, .001));
  model.scale.setScalar(scale);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  return { scale, size };
}

// All garment parts in this export are in bind space. Measuring a freshly
// cloned skinned mesh before the first bone update gives incorrect bounds.
// Batch compatible parts before cloning, keeping the skin attributes intact.
export function prepareCrew(source) {
  const bounds = new THREE.Box3();
  const groups = new Map();
  source.updateMatrixWorld(true);
  source.traverse(part => {
    if (!part.isSkinnedMesh) return;
    const g = part.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    bounds.union(g.boundingBox.clone().applyMatrix4(part.matrixWorld));
    if (part.morphTargetInfluences || part.children.length || Array.isArray(part.material)) return;
    const key = [part.parent.uuid, part.material.uuid, part.skeleton.uuid, part.matrix.elements,
      part.bindMatrix.elements, !!g.index, Object.keys(g.attributes)].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(part);
  });
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    const geometry = mergeGeometries(parts.map(p => p.geometry));
    if (!geometry) continue;
    for (const part of parts.slice(1)) part.removeFromParent();
    parts[0].geometry = geometry;
  }
  const scale = 1.82 / Math.max(bounds.max.y - bounds.min.y, .001);
  source.scale.setScalar(scale);
  source.position.y = -bounds.min.y * scale;
  // Retain the origin between the boots, independent of asymmetric hair.
  return source;
}

function crewInstance(source) {
  const model = cloneSkinned(source);
  const placement = new THREE.Group();
  placement.position.y = -.09;
  placement.add(model);
  // SkeletonUtils creates one skeleton per mesh. This GLB has one palette
  // shared by every piece of clothing, but never across separate actors.
  let palette;
  model.traverse(part => {
    if (!part.isSkinnedMesh) return;
    palette ??= part.skeleton;
    if (part.skeleton.bones.length === palette.bones.length &&
        part.skeleton.bones.every((b, i) => b === palette.bones[i])) part.skeleton = palette;
    part.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,.92,0), 1.55);
  });
  placement.rotation.y = Math.PI;
  return placement;
}

const linked=program=>!program?.program || program.isReady();

function mountControlledCharacter(model, player, state) {
  if (!model || !player || state.disposed) return;
  // This transform is shared with navigation and stays empty while loading.
  model.traverse(node => node.layers.enable(HABITAT_LAYER));
  model.name = 'House-front crew · controlled traveller';
  player.add(model);
  player.userData.controlledCharacter = model;
  state.controlledBound = !state.programs?.length;
}

function setControlledAction(state, action) {
  if (!action || state.controlledAction === action) return;
  const previous = state.controlledAction;
  if (previous) previous.fadeOut(.12);
  action.reset().fadeIn(.12).play();
  state.controlledAction = action;
}

// The GLB retains a static jewel for standalone viewers. Use the ship's live
// crystal inside its authored socket, after architectural material processing.
function activateRoofCore(model) {
  const socket = model.getObjectByName('AD_RoofCore');
  if (!socket) return null;
  const core = createFiligreeStarCore();
  // Keep a strip of sky under the lowest point from the lawn camera.
  core.position.y = .19;
  for (const part of [...socket.children]) {
    if (!part.name.startsWith('FiligreeStar_')) continue;
    part.removeFromParent();
    part.geometry.dispose();
    part.material.dispose();
  }
  return core;
}

function loadCity(root, ground, x, z, state) {
  const url = assetUrl('city');
  if (!url) return;
  try {
    loader().load(url, gltf => {
      if (state.disposed) return;
      const model = gltf.scene;
      model.name = 'Future courtyard · Blender film set';
      // The walk and pools make the bounds asymmetric. Preserve the authored
      // metre coordinates for the new model; older exports were unitless.
      const door = model.getObjectByName('AD_Lobby');
      if (door) {
        const point = door.getWorldPosition(new THREE.Vector3());
        const entry = state.entry;
        entry.x = entry.exitX = x + point.x;
        entry.z = z + point.z;
        entry.exitZ = entry.z + 1.15;
      } else normalizeModel(model, 34, 15);
      setShadows(model);
      state.roofCore = activateRoofCore(model);
      state.daylight = installCourtyardOptics(model, state.roofCore);
      if (state.roofCore) model.getObjectByName('AD_RoofCore').add(state.roofCore);
      const shell = new THREE.Group();
      shell.name = 'Future courtyard · Blender authored';
      shell.position.set(x, ground(x, z), z);
      shell.add(model);
      root.add(shell);
      state.city = shell;
      // Own assets immediately for teardown, but wait for the driver before
      // the first draw. Leave the simulation ticking while links are pending.
      state.cityPrograms=state.warm?.(shell);
      state.cityReady=!state.cityPrograms?.length;
    }, undefined, () => { state.cityFailed = true; });
  } catch { state.cityFailed = true; }
}

const withGemini = typeof __HAS_GEMINI__ !== 'undefined' && __HAS_GEMINI__;
const preference = 'atlas.traveller.v1';

function loadCrew(root, ground, x, z, state) {
  const wardrobe = new THREE.Group();
  wardrobe.visible = false;
  root.add(wardrobe);
  const rigs = new Map(), pending = new Map();
  state.night = {value:0};
  state.character = null;
  state.expression = 'auto';
  state.withGemini = withGemini;
  let desired = 'claude';
  try { if (withGemini && localStorage.getItem(preference)==='gemini') desired='gemini'; } catch {}
  const prepare = (key, gltf) => {
    if (state.disposed) return;
    const source = prepareCrew(gltf.scene);
    lightTraveller(source, state.night);
    const clips = gltf.animations ?? [];
    if (key==='claude') {
      const visitors = new THREE.Group();
      visitors.name = 'House-front crew';
      for (const [index, [dx,dz]] of [[4.2,2.25],[-3.9,2.95]].entries()) {
        const model=crewInstance(source);
        model.position.set(x+dx,ground(x+dx,z+dz),z+dz);
        model.rotation.y=index ? .48 : -.54;
        setShadows(model);
        visitors.add(model);
        const mixer=new THREE.AnimationMixer(model);
        const idle=clips.find(clip=>clip.name==='Idle');
        if (idle) {
          const action=mixer.clipAction(idle);
          action.time=index*idle.duration*.43;
          action.play();
          state.mixers.push(mixer);
        }
      }
      state.visitorPrograms=state.warm?.(visitors);
      root.add(visitors);
      state.crew = visitors;
    }
    const controlledModel=crewInstance(source);
    setShadows(controlledModel);
    const controlledMixer=new THREE.AnimationMixer(controlledModel);
    const controlledActions=Object.fromEntries(clips.map(clip=>[clip.name.toLowerCase(),controlledMixer.clipAction(clip)]));
    const controlledPose=createTravellerPose(controlledModel);
    if (!controlledActions.idle) throw Error('No idle clip for '+key);
    const rig={character:key,controlledModel,controlledActions,controlledMixer,controlledPose,
      gear:mountGear(controlledModel), showChart:key==='claude' ? mountSurveyLeaf(controlledModel) : null};
    rigs.set(key,rig);
    rig.programs=state.warm?.(controlledModel);
    wardrobe.add(controlledModel);
    // Reading is a separate first-person prop. Keep its book and glove rig.
    if (key==='claude') state.makeJournal=()=>createJournalView(crewInstance(source));
  };
  function fetchRig(key) {
    if (rigs.has(key)) return Promise.resolve();
    if (!pending.has(key)) {
      const url=key==='gemini' ? globalThis.__ATLAS_GEMINI_URL__ || './assets/combat/Gemini.glb' : assetUrl();
      pending.set(key,loader().loadAsync(url).then(gltf=>prepare(key,gltf)).finally(()=>pending.delete(key)));
    }
    return pending.get(key);
  }
  function wear(key) {
    if (state.disposed || key!==desired || state.character===key) return;
    if (state.controlledModel) {
      state.controlledPose.before();
      state.controlledMixer.stopAllAction();
      wardrobe.add(state.controlledModel);
    }
    Object.assign(state,rigs.get(key));
    state.controlledAction=null;
    // A new cast enters a neutral, breathing idle. Do not carry an angry or
    // dance morph from the previous traveller into the freshly fitted rig.
    state.expression='auto';
    state.crewReady=true;
    state.crewFailed=false;
    setControlledAction(state,state.controlledActions.idle);
    state.controlledMixer.update(0);
    mountControlledCharacter(state.controlledModel,state.player,state);
  }
  state.choose=async key=>{
    if (key!=='claude' && (key!=='gemini'||!withGemini)) return false;
    desired=key;
    try {
      await fetchRig(key);
      if (state.disposed || desired!==key) return false;
      wear(key);
      try { localStorage.setItem(preference,key); } catch {}
      return true;
    } catch (error) {
      if (state.disposed || desired!==key) return false;
      desired=state.character ?? 'claude';
      if (!state.character && key==='gemini') await state.choose('claude');
      else if (!state.character) state.crewFailed=true;
      console.warn('Traveller could not be fitted',key,error);
      return false;
    }
  };
  state.releaseRigs=()=>{
    for(const rig of rigs.values()){
      rig.controlledPose.dispose();
      rig.controlledMixer.stopAllAction();
    }
    rigs.clear();
  };
  state.choose(desired);
  if(desired==='gemini') fetchRig('claude').catch(()=>{});
}

function courtyardCentre(anchor) {
  return { x: (anchor?.x ?? 11.8) - 3.6, z: (anchor?.z ?? -22.5) - 7.2 };
}

// The 34 x 19.8 m terrace needs a level lawn, even when the seeded gradient
// slopes into the pools. Blend back to the original terrain outside the quay.
export function courtyardTerrain(heightAt, seed, anchor) {
  const centre = courtyardCentre(anchor);
  const level = heightAt(centre.x, centre.z, seed);
  const berth = heightAt(0, 7, seed);
  return (x, z, key = seed) => {
    const distance = Math.max(Math.abs(x-centre.x)-17.4, z-centre.z-11.2, centre.z-z-39);
    if (distance <= 0) return level;
    // The terrain grid samples beyond the edge of the platform. Extend its
    // level foundation by one grid cell to keep turf out of the metalwork.
    const margin = Math.max(Math.abs(x)-6.2,Math.abs(z-5.3)-7.4);
    const y = margin <= 0 ? berth : THREE.MathUtils.lerp(berth,heightAt(x,z,key),
      THREE.MathUtils.smoothstep(margin,0,5));
    if (distance >= 9) return y;
    return THREE.MathUtils.lerp(level,y,THREE.MathUtils.smoothstep(distance,0,9));
  };
}

export function createFutureGroundAssets({ seed = 'ATLAS-7', terrainHeight, dockHeight, anchor = null, warm = null } = {}) {
  const root = new THREE.Group();
  root.name = 'Future ground assets';
  const ground = typeof terrainHeight === 'function' ? (x, z) => terrainHeight(x, z, seed) : () => 0;
  // Keep the settlement inside the first low-altitude sightline. It sits
  // beyond the landing garden, close enough for characters to read without
  // putting them on the runway or in front of the main station.
  const { x, z } = courtyardCentre(anchor);
  const crewX = x;
  const crewZ = z + 8.45;
  const farm = createFutureFarm(ground, x, z);
  const training = trainingCourse(ground);
  const lane = makeTrainingLane(training,ground);
  root.add(lane);
  const interior = createFutureBaseInterior(ground, x, z);
  const cityRoot = new THREE.Group();
  cityRoot.name = 'Future city assets';
  const crewRoot = new THREE.Group();
  crewRoot.name = 'Future crew assets';
  const landscape=createMeadowLandscape({ground,x,z,entry:interior.userData.entry});
  root.add(cityRoot, crewRoot, interior, farm, landscape);
  const state = { entry: interior.userData.entry, city: null, farm, crew: null, cityReady: false, crewReady: false, mixers: [], disposed: false, interiorOpen: false, player: null, controlledModel: null, controlledBound: false, controlledActions: {}, controlledAction: null };
  state.warm=warm;
  loadCity(cityRoot, ground, x, z, state);
  loadCrew(crewRoot, ground, crewX, crewZ, state);
  root.userData.update = ({ time = 0, dt = .016, altitude = 0, quality = 1, reduced = false, night = 0, wind = 0, windmill } = {}) => {
    state.night.value = night;
    if (state.interiorOpen) interior.userData.updateRoom(time, reduced);
    landscape.userData.update({time,dt,wind,quality,reduced,altitude,inside:state.interiorOpen,night,player:state.player});
    if(state.programs && state.player && !state.controlledBound && state.programs.every(linked)) {
      state.programs=null;
      state.controlledBound=true;
    }
    if(state.cityPrograms && !state.cityReady && state.cityPrograms.every(linked)){
      state.cityPrograms=null;
      state.cityReady=true;
    }
    if(state.visitorPrograms?.every(linked)) state.visitorPrograms=null;
    const cityVisible = state.cityReady && !state.interiorOpen && altitude < 420 && quality > .18;
    const crewVisible = !state.visitorPrograms && !state.interiorOpen && altitude < 6 && quality > .34;
    cityRoot.visible = cityVisible;
    crewRoot.visible = crewVisible;
    if (state.daylight) state.daylight.value = 1 - night;
    lane.visible = cityVisible && !state.interiorOpen;
    farm.visible = cityVisible || state.interiorOpen;
    if (farm.visible) farm.userData.animate({ time, dt, reduced, windmill });
    if (cityVisible && state.roofCore && !reduced) {
      const pulse = Math.sin(time * .86);
      state.roofCore.position.y = .19 + .035 * pulse;
      state.roofCore.rotation.y -= clamp(dt, 0, .05) * .09;
      state.roofCore.userData.updateThrust(.18 + .09 * pulse, time * .5);
    }
    if (crewVisible) for (const mixer of state.mixers) mixer.update(clamp(dt, 0, .25));
  };
  const meadow = createMeadowContact(root, ground);
  root.userData.dispose = () => {
    state.disposed = true;
    state.warm=null;
    state.journal?.dispose();
    state.makeJournal = null;
    state.releaseRigs?.();
    for (const mixer of state.mixers) mixer.stopAllAction();
    state.mixers.length = 0;
    const instances = globalThis.__ATLAS_FUTURE_GROUND_INSTANCES__;
    const slot = instances?.indexOf(root) ?? -1;
    if (slot >= 0) instances.splice(slot, 1);
  };
  root.userData.futureGround = {
    anchor: { x, z }, training, city: state, crew: state, farm, interior, meadow, ground,
    trace: createSurveyTrace(root, ground),
    journal(motion,step,time,aspect,reduced,windmill) {
      if (state.makeJournal) {
        state.journal = state.makeJournal();
        state.makeJournal = null;
      }
      state.journal?.update(motion,step,time,aspect,reduced,windmill);
      return state.journal;
    },
    entry: interior.userData.entry,
    walkHeight(px, pz, terrain) {
      const deck = dockHeight?.(px, pz);
      if (deck != null) return deck;
      if (!state.cityReady) return terrain;
      const dx = Math.abs(px - x), dz = pz - z;
      if (dx > 4.7 || dz < 6.7 || dz > 11.3) return terrain;
      const step = THREE.MathUtils.smoothstep(11.3 - dz,0,3.1);
      const top = state.city.position.y + .94;
      return THREE.MathUtils.lerp(terrain,top,step*(1 - THREE.MathUtils.smoothstep(dx,2.42,4.7)));
    },
    interiorHeight(px, pz, terrain) {
      if (!state.interiorOpen || !interior?.userData?.floorHeightAt) return terrain;
      const base = interior.position.y + .135;
      return interior.userData.floorHeightAt(px - x, pz - z, base);
    },
    constrainWalk(player, lastX, lastZ) {
      if (state.interiorOpen) {
        interior.userData.constrainWalk(player, lastX, lastZ);
        return;
      }
      // Slide along the superelliptic glass; the entrance stays on the apron.
      const dx = (player.x - x) / 14.6;
      const dz = (player.z - z) / 6.76;
      if (dx ** 4 + dz ** 4 >= 1) return;
      if (Math.abs(dx) > Math.abs(dz)) {
        player.x = x + (lastX < x ? -1 : 1) * 14.6 * (1 - dz ** 4) ** .25;
      } else {
        player.z = z + (lastZ < z ? -1 : 1) * 6.76 * (1 - dx ** 4) ** .25;
      }
    },
    setInteriorOpen(open) {
      state.interiorOpen = Boolean(open);
      interior.userData.setOpen(open);
      cityRoot.visible = !open;
      crewRoot.visible = !open;
      root.userData.futureGround.inside = Boolean(open);
    },
    inside: false,
    get controlledBound() { return state.controlledBound; },
    bindPlayer(player) {
      state.player = player;
      if (state.controlledModel) mountControlledCharacter(state.controlledModel, player, state);
    },
    syncControlled(movement) {
      if (!state.controlledMixer || state.disposed) return;
      const { sprint = 0, slide = 0, airborne, forward = 0, dt = 0 } = movement;
      const speed = Number.isFinite(movement.speed) ? movement.speed : 0;
      const stride = Number.isFinite(movement.stride) ? movement.stride : 0;
      state.controlledPose.before();
      const actions = state.controlledActions;
      const stairs = state.interiorOpen && interior.userData.onStairs();
      const sport = movement.motionKey;
      state.gear?.(sport);
      const action = sport?.skating || sport?.wing || sport?.traverse || sport?.rollLeft ? actions.idle :
        airborne ? actions.jump : slide > .25 ? actions.slide : speed < .15 ? actions.idle
        : stairs ? actions.stairs : sprint > .45 ? actions.run : actions.walk;
      setControlledAction(state, action ?? actions.idle);
      const current = state.controlledAction;
      // Advance the fade clock normally but sample footfalls from the
      // controller's distance phase. Walk/run changes retain the planted leg.
      if (current === actions.walk || current === actions.run || current === actions.stairs) {
        current.paused = true;
        const phase = (forward < -.2 ? -stride : stride) / (Math.PI * 2);
        current.time = (phase - Math.floor(phase)) * current.getClip().duration;
      }
      state.controlledMixer.update(clamp(dt, 0, .25));
      movement.character=state.character;
      movement.expression=state.expression;
      state.performancePose = state.controlledPose.after(movement);
      state.showChart?.(state.performancePose, movement.step, movement.reduced, movement.windmill);
    },
  };
  if (typeof window !== 'undefined') {
    (window.__ATLAS_FUTURE_GROUND_INSTANCES__ ??= []).push(root);
  }
  return root;
}
