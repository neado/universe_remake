import * as THREE from 'three';

const { clamp, smoothstep } = THREE.MathUtils;
export const ORBIT_LEVEL = 132;
export const APPROACH_SECONDS = 20;
const LOG_RANGE = Math.log1p(1100 / 7);
const PAD_Z = 7;

// A compressed approach corridor. Flight level is a dimensionless display
// coordinate, not the altitude of a physical planet in kilometres.
export function approachPose(level, medium = 'air') {
  const h = clamp(level, 0, ORBIT_LEVEL);
  // Uniform progress in log(height + 7) slows the vehicle continuously
  // without a velocity discontinuity at any of the four camera cues.
  const u = h / ORBIT_LEVEL;
  const y = 7 * Math.expm1(LOG_RANGE * u);
  const glide = smoothstep(h, 0, 38);
  const top = smoothstep(h, 82, ORBIT_LEVEL);
  // Game-space flight paths, not inertial trajectories. The airless route
  // lifts vertically for longer, then pitches over without aerodynamic bank.
  // Match endpoints so reversing the same route does not snap the camera.
  const vacuum = medium === 'vacuum', dust = medium === 'dust';
  const lift = vacuum ? smoothstep(h, 15, 53) : dust ? smoothstep(h, 6, 45) : glide;
  const traverse = vacuum ? 1.12 : dust ? 1.29 : 1.45;
  return {
    y,
    z: PAD_Z + lift * y * (traverse + (2.85 - traverse) * top),
    pitch: -.14 - .28 * lift + .12 * top,
    bank: (vacuum ? 0 : dust ? .028 : .08) * lift * Math.sin(u * 2 * Math.PI),
    upper: smoothstep(h, 68, 103),
  };
}

export function advanceApproach(flight, dt, speed = 1) {
  if (flight.hold || dt <= 0) return;
  const step = ORBIT_LEVEL / APPROACH_SECONDS * clamp(speed, .45, 2) * Math.min(dt, .4);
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

export function approachLabel(level, airless, direction = -1, medium = 'air') {
  if (level > 100) return '低轨弧面';
  if (!airless && medium === 'dust') {
    if (level > 69) return direction > 0 ? '稀薄高空 · 入轨' : '稀薄高空 · 减速';
    if (level > 29) return direction > 0 ? '越过尘霭' : '尘霭导航';
  }
  if (direction > 0) {
    if (level > 69) return airless ? '加速入轨' : '飞离大气';
    if (level > 29) return airless ? '越过山脊' : '穿出云层';
    return '离坪爬升';
  }
  if (level > 69) return airless ? '反推制动' : '大气再入';
  if (level > 29) return airless ? '山脊导航' : '穿云寻迹';
  return '停机坪进近';
}

// Local to the corridor, so neither the parked skiff nor its materials change.
function createBrakeGlow(airless) {
  const wake = new THREE.Group();
  wake.name = airless ? 'Retro jets' : 'Entry sheath';
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color(airless ? '#99dcff' : '#ff8c4c') },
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
  const length = airless ? 3.6 : 6.8;
  const geometry = new THREE.CylinderGeometry(airless ? .54 : .85, airless ? .09 : .24, length, 28, 1, true);
  for (const side of [-1, 1]) {
    const plume = new THREE.Mesh(geometry, material);
    const axis = airless ? new THREE.Vector3(side * .17, -1, -.63) : new THREE.Vector3(side * .34, .08, 1);
    axis.normalize();
    plume.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    plume.position.set(side * (airless ? 1.51 : 3.36), -.18, airless ? 1.2 : .12).addScaledVector(axis, length / 2);
    wake.add(plume);
  }
  wake.visible = false;
  return { wake, power: material.uniforms.power };
}

export function surfaceCoverage(level) {
  return 1 - smoothstep(level, 73, 99);
}

// 近景地物（山体与基地）显现严格受地表覆盖率包络：地面未成片覆盖前绝不早显，避免高空悬浮感。
export function surfaceFeatureOpacity(coverage) {
  const c = clamp(coverage, 0, 1);
  return c * smoothstep(c, .34, .84);
}

export function createPlanetApproach({ planet, terrain, biome, airless, features = [] }) {
  const group = new THREE.Group();
  const medium = airless ? 'vacuum' : approachMedium(biome);
  const dust = medium === 'dust';
  const radius = airless ? 2600 : biome.lavaVeins ? 4200 : 3400;
  const { wake, power } = createBrakeGlow(airless);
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
  terrain.material.onBeforeCompile = function(shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.uPatchOpacity = opacity;
    shader.uniforms.uRimWeight = rimWeight;
    shader.fragmentShader = 'uniform float uPatchOpacity, uRimWeight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `diffuseColor.a *= uPatchOpacity * (1. - uRimWeight * smoothstep(292., 377., length(vExpPos.xz)));
       #include <opaque_fragment>`
    );
  };
  terrain.material.customProgramCacheKey = () => terrainKey + ':landing-patch-' + biome.name;
  // 收集随地表覆盖率同步淡入的近景地物（山体台地、岩柱、双弧基地），初始化阶段一次性切好透明管线避免半途重编译。
  const featureGroups = (Array.isArray(features) ? features : []).filter(Boolean);
  const featureMeshes = [];
  const featureMaterials = [];
  const seenMaterials = new Set();
  for (const root of featureGroups) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      featureMeshes.push({
        mesh: obj,
        baseCastShadow: Boolean(obj.castShadow),
        baseRenderOrder: obj.renderOrder,
      });
      // 紧跟在 terrain (renderOrder = -2) 之后、clouds (renderOrder = 0) 之前绘制，确保先铺地表再叠加山体与设施
      obj.renderOrder = -1;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || seenMaterials.has(mat)) continue;
        seenMaterials.add(mat);
        const baseOpacity = Number.isFinite(mat.opacity) ? mat.opacity : 1;
        mat.transparent = true;
        mat.depthWrite = true;
        featureMaterials.push({ mat, baseOpacity });
      }
    });
  }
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
    group, medium,
    frame(camera, pilot, flight, first, reduced) {
      if (camera !== activeCamera) {
        restoreClip();
        activeCamera = camera;
        near = camera.near;
        far = camera.far;
      }
      const h = flight.level;
      const depth = smoothstep(h, 30, 108);
      const n = first ? near : near + depth * .86;
      const f = far + depth * Math.max(0, 3 * radius + 3800 - far);
      if (camera.near !== n || camera.far !== f) {
        camera.near = n;
        camera.far = f;
        camera.updateProjectionMatrix();
      }
      wake.visible = !first && !reduced && flight.direction < 0 && !flight.hold && power.value > 0;
      if (wake.visible) {
        wake.position.copy(pilot.position);
        wake.quaternion.copy(pilot.quaternion);
      }
    },
    update(h, fogColor, quality) {
      if (h <= 0) restoreClip();
      wake.visible = false;
      power.value = (airless ? .85 : dust ? .16 : .74) * smoothstep(h, 44, 75) * (1 - smoothstep(h, 96, 114));
      if (detail) detail.value = h > 114 && quality > .4 ? quality : 0;
      group.visible = h > 22;
      const upper = smoothstep(h, 68, 103);
      // In vacuum the horizon is rock against space, not a fog-coloured disc.
      blend.value = airless ? 0 : dust ? .32 * (1 - upper) : 1 - upper;
      rimWeight.value = smoothstep(h, 28, 60);
      haze.copy(fogColor);
      const coverage = surfaceCoverage(h);
      const featureAlpha = surfaceFeatureOpacity(coverage);
      opacity.value = coverage;
      terrain.visible = coverage > 0;
      const showFeatures = featureAlpha > .002;
      for (let i = 0; i < featureGroups.length; i += 1) {
        featureGroups[i].visible = showFeatures;
      }
      if (showFeatures) {
        const allowShadow = featureAlpha >= .85;
        for (let i = 0; i < featureMaterials.length; i += 1) {
          const entry = featureMaterials[i];
          entry.mat.opacity = entry.baseOpacity * featureAlpha;
        }
        for (let i = 0; i < featureMeshes.length; i += 1) {
          const entry = featureMeshes[i];
          entry.mesh.castShadow = entry.baseCastShadow && allowShadow;
        }
      }
      // Retire the orbital limb before the local mountain silhouettes appear.
      rim.visible = !airless && h > 98;
      rim.material.uniforms.uOpacity.value = smoothstep(h, 98, 114) * (airless ? 0 : dust ? .23 : .96);
    },
  };
}

// The vehicle and its chase camera move in lockstep during high-speed scale
// changes. Smoothing their world positions separately lets the hull escape.
export function frameApproach(scene, flight, padHeight, first) {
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
