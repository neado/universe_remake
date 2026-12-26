import * as THREE from 'three';
import { localGroupScenePositions, COSMIC_WEB_LANDMARKS } from '../data/observational-catalog.js';
import { getSuperclusterNodes } from '../scene/deep-field-scenes.js';

const { lerp, smoothstep } = THREE.MathUtils;
const ease = t => smoothstep(t, 0, 1);
const zoom = (a, b, t) => a * (b / a) ** t;

// The expedition catalog gives radial story distances from the home system.
// Only borrow bearings from the navigation diagram, never its exaggerated radii.
export function routeLength(from, to, home) {
  const position = node => node.group.position.clone().sub(home.group.position)
    .setLength(Number.parseFloat(node.spec.distanceLy) || 0);
  return position(from).distanceTo(position(to));
}

export function planScaleShots(ly, compact = false) {
  const shots = [];
  const add = (phase, label, seconds, scale, reverse = false) =>
    shots.push({ phase, label, seconds, scale, reverse });
  add('system-overview', '恒星系全景', 2.8);
  add('breakaway', '脱离引力井', 1.7);
  const levels = [];
  if (ly >= 220) levels.push(['local-group', '本星系群', 1.18, 4]);
  if (ly >= 500) levels.push(['supercluster', '本超星系团', 1.06, 3]);
  if (ly >= 750) levels.push(['cosmic-web', '宇宙网', .82, 0], ['universal-overview', '可观测宇宙', 1.3, 0]);
  add('galaxy-overview', '银河系', levels.length ? 1.45 : 2.35, 5);
  for (const level of levels) add(...level);
  for (const [phase, label, seconds, scale] of levels.slice(0, -1).reverse()) {
    add(phase, label, seconds * .57, scale, true);
  }
  if (levels.length) add('galaxy-overview', '银河系', 1.18, 5, true);
  add('target-lock', '重返航道', 1.04);
  return shots;
}

// One angular-size beacon replaces the ship below pixel resolution. Project
// both ends of the wake through the current camera, including the bank angle.
function createBeacon() {
  const uniforms = {
    head: { value: new THREE.Vector3() }, tail: { value: new THREE.Vector3() },
    aspect: { value: 1 }, intensity: { value: 0 }, pulse: { value: 0 },
    tint: { value: new THREE.Color(0xa1e6ff) },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform vec3 head, tail;
      uniform float aspect;
      varying vec2 v;
      varying float extent;
      void main() {
        vec4 a = projectionMatrix * viewMatrix * vec4(head, 1.);
        vec4 b = projectionMatrix * viewMatrix * vec4(tail, 1.);
        vec2 ratio = vec2(aspect, 1.);
        vec2 delta = (a.xy / max(.01, a.w) - b.xy / max(.01, b.w)) * ratio;
        float len = length(delta);
        vec2 axis = len > .0001 ? delta / len : vec2(1., 0.);
        extent = min(1.24, len);
        v = position.xy * vec2(.16 + extent * .5, .135) - vec2(extent * .5, 0.);
        vec2 offset = mat2(axis, vec2(-axis.y, axis.x)) * v / ratio;
        gl_Position = vec4(a.xy + offset * a.w, 0., a.w);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float intensity, pulse;
      varying vec2 v;
      varying float extent;
      void main() {
        float r = length(v);
        float t = clamp(-v.x / max(.001, extent), 0., 1.);
        float taper = (1.-t)*(1.-t) * (1.-smoothstep(-.003, .002, v.x)) * smoothstep(0., .06, extent);
        float y = abs(v.y);
        float wake = exp(-y / (.0016 + .006*t)) + .26 * exp(-y / (.009 + .018*t));
        float edge = abs(y - .012*t - .001);
        wake += .52 * exp(-edge / .0015);
        float flare = exp(-r*53.) + .48*exp(-y*800.-abs(v.x)*25.);
        float ripple = exp(-abs(r - .105*pulse)*570.) * 2.6*pulse*(1.-pulse);
        vec3 light = tint*(wake*taper*1.85 + flare*.87 + ripple) + vec3(3.3)*exp(-r*189.);
        gl_FragColor = vec4(light, intensity);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2000;
  return { mesh, uniforms };
}

const localPositions = {
  4: () => localGroupScenePositions().milkyWay,
  3: () => getSuperclusterNodes().milkyWay,
  0: () => COSMIC_WEB_LANDMARKS.find(node => node.id === 'local').pos,
};

export function createWarpScaleCinema(scene, createField) {
  const frame = scene.warpFrame;
  const sky = new THREE.Group();
  sky.name = 'WarpScaleBackdrops';
  scene.scene.add(sky);
  const layers = new Map();
  const beacon = createBeacon();
  const target = createBeacon();
  target.uniforms.tint.value.setHex(0xffbb68);
  sky.add(beacon.mesh, target.mesh);
  const shipProxy = new THREE.Group();
  shipProxy.name = 'WarpScaleShipProxy';
  const proxyCore = new THREE.Mesh(
    new THREE.SphereGeometry(.42, 16, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: .96 }),
  );
  proxyCore.scale.set(.72, .28, 1.35);
  const proxyHalo = new THREE.Mesh(
    new THREE.SphereGeometry(.76, 16, 10),
    new THREE.MeshBasicMaterial({ color: 0x83ddff, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const proxyRingMaterial = new THREE.MeshBasicMaterial({ color: 0xffc46f, transparent: true, opacity: .86, blending: THREE.AdditiveBlending, depthWrite: false });
  const proxyRingA = new THREE.Mesh(new THREE.TorusGeometry(.86, .035, 8, 48), proxyRingMaterial);
  const proxyRingB = new THREE.Mesh(new THREE.TorusGeometry(.64, .022, 8, 48), proxyRingMaterial.clone());
  proxyRingA.rotation.set(.92, .12, .12);
  proxyRingB.rotation.set(.92, -.8, -.08);
  const proxyWake = new THREE.Mesh(
    new THREE.CylinderGeometry(.028, .12, 3.2, 8),
    new THREE.MeshBasicMaterial({ color: 0xbbeaff, transparent: true, opacity: .62, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  proxyWake.rotation.x = Math.PI / 2;
  proxyWake.position.z = 1.55;
  shipProxy.add(proxyWake, proxyHalo, proxyCore, proxyRingA, proxyRingB);
  shipProxy.visible = false;
  shipProxy.traverse(object => { object.frustumCulled = false; });
  sky.add(shipProxy);
  sky.visible = false;
  const from = new THREE.Vector3(), to = new THREE.Vector3(), aim = new THREE.Vector3();
  const track = new THREE.Vector3(), forward = new THREE.Vector3(), start = new THREE.Vector3(), handoff = new THREE.Vector3();
  const previous = new Map();
  const show = (obj, visible) => {
    if (!obj || obj.visible === visible) return;
    if (!previous.has(obj)) previous.set(obj, obj.visible);
    obj.visible = visible;
  };
  let route, shot, index, elapsed, skipped, ly, destination, origin, hasContext;
  let stageReady = false;
  const marker = beacon.uniforms;

  function layerFor(scale) {
    if (!layers.has(scale)) {
      const layer = createField(sky, scale, scene.renderer.getPixelRatio());
      layer.field.visible = false;
      layer.anchor = new THREE.Vector3(...localPositions[scale]()).applyQuaternion(layer.field.quaternion);
      layers.set(scale, layer);
    }
    return layers.get(scale);
  }

  // Relative tracking keeps the ship inside the frame while the system
  // shrinks behind it. Move only the rendered carrier, never the flight save.
  function leave(t, burn, aspect) {
    const climb = ease(t);
    const width = Math.min(1, aspect);
    const rush = burn ** 3;
    const distance = zoom(19, origin.range / width, climb) * (1 + 2.3 * rush);
    const fov = lerp(56, 48, climb) + 13 * Math.sin(burn * Math.PI);
    const pan = 1.27 * climb + .21 * burn;
    const ship = scene.shipGroup.position.copy(start)
      .addScaledVector(forward, 22 * t * t + 1.84 * origin.range * rush);
    aim.copy(ship).lerp(origin.center, climb ** 3 * (1 - ease(burn)));
    frame.track(aim, scene.shipYaw, -.56 * climb - .16 * burn, aspect, fov, distance,
      lerp(.18, 0, climb) - .27 * Math.sin(Math.PI * burn), .27 * (1 - climb), pan);
    scene.camera.fov = fov;
    marker.head.value.copy(ship);
    marker.tail.value.copy(ship).addScaledVector(forward, -Math.min(22 + origin.range * 1.84 * rush, distance * .51));
    marker.intensity.value = smoothstep(distance, 42, 240) * (1 + .9 * Math.sin(burn * Math.PI));
    marker.pulse.value = Math.min(1, burn * 2);
    scene.warpCosmos?.update(0, ship, scene.shipYaw, 1, .9 * (1 - smoothstep(t, .01, .62)));
    scene.warpBolts.position.copy(ship);
    scene.warpRimLight.intensity = 2 * (1 - climb);
  }

  function chart(t, aspect) {
    // Resolve the live, tilted map frame. Do not rotate or translate the user's galaxy.
    origin.node.group.getWorldPosition(from);
    destination.group.getWorldPosition(to);
    track.subVectors(to, from);
    // WarpFraming measures the camera's back vector from +Z toward +X.
    const yaw = Math.atan2(track.x, track.z);
    const u = hasContext ? (shot.reverse ? .5 + .5 * ease(t) : .5 * ease(t)) : ease(t);
    const spread = hasContext ? ease(shot.reverse ? 1 - t : t) : Math.sin(Math.PI * u);
    const radius = zoom(26, 320, spread) / Math.min(1, aspect);
    marker.head.value.lerpVectors(from, to, u);
    marker.tail.value.lerpVectors(from, to, Math.max(0, u - .28));
    marker.intensity.value = 1.24;
    marker.pulse.value = shot.reverse ? 0 : Math.min(1, t * 2.4);
    target.uniforms.head.value.copy(to);
    target.uniforms.tail.value.copy(to);
    target.uniforms.intensity.value = .95 * (1 - smoothstep(u, .76, .995));
    target.uniforms.pulse.value = t;
    aim.copy(marker.head.value).lerp(track.lerpVectors(from, to, .5), spread * spread);
    // The ship stays on screen through the turn, with the departure behind it.
    const fov = 54 - spread * 7;
    frame.track(aim, yaw, -.58 - .44 * spread, aspect, fov, radius,
      .24 * Math.sin(u * Math.PI * 2), 0, .38 * (u - .5));
    scene.camera.fov = fov;
    const shipU = u;
    shipProxy.position.copy(marker.head.value);
    shipProxy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), track.normalize());
    shipProxy.scale.setScalar(1.0 + .20 * Math.sin(shipU * Math.PI));
    proxyRingA.rotation.y += .12;
    proxyRingB.rotation.y -= .08;
    proxyWake.scale.z = 1.0 + .8 * Math.sin(shipU * Math.PI);
  }

  function context(t, aspect, dt) {
    const layer = layerFor(shot.scale);
    layer.deepUpdater?.(dt);
    const u = ease(shot.reverse ? 1 - t : t);
    const web = shot.phase === 'cosmic-web';
    const outer = shot.phase === 'universal-overview';
    const distance = outer ? 250 + 238 * Math.sin(Math.PI * t) ** 2
      : zoom(web ? 30 : 72, web ? 250 : 290, u);
    const fov = 49;
    // Zoom out and back around our own location. Interstellar destinations
    // remain unresolved at these scales, never on another galaxy's route.
    aim.copy(layer.anchor).multiplyScalar(1 - u);
    marker.head.value.copy(layer.anchor);
    marker.tail.value.copy(layer.anchor);
    marker.intensity.value = .78;
    marker.pulse.value = 0;
    frame.track(aim, .4 + u * .38 + (outer ? .42 * ease(t) : shot.reverse && web ? .42 * u : 0),
      -.49 - .4 * u, aspect, fov, distance / Math.min(1, aspect), 0, 0, 0);
    scene.camera.fov = fov;
  }

  function rejoin(t, aspect, dt) {
    // Last pose matches WarpFraming.departure(..., 1, 0), including off-axis framing.
    const u = ease(t);
    const ship = scene.shipGroup.position.copy(scene.shipPos);
    const bridge = ease(Math.min(1, t / .58));
    aim.lerpVectors(handoff, ship, bridge);
    const fov = 56 + 11 * Math.sin(t * Math.PI);
    frame.track(aim, scene.shipYaw, -.24 * (1 - u), aspect, fov,
      zoom(175, 19, u), .18 * u, .27 * u, .78 * (1 - u));
    scene.camera.fov = fov;
    marker.head.value.copy(aim);
    marker.tail.value.copy(aim).addScaledVector(forward, -60);
    marker.intensity.value = 1 - smoothstep(t, .08, .74);
    marker.pulse.value = 0;
    scene.warpCosmos?.update(dt * .26, aim, scene.shipYaw, .9, .9 * u);
    scene.warpBolts.position.copy(aim);
    scene.warpRimLight.intensity = 0;
  }

  const director = {
    get phase() { return shot?.phase ?? null; },
    get active() { return !!shot; },
    get canStage() { return stageReady; },
    get wide() { return this.phase === 'breakaway' || (this.phase === 'system-overview' && elapsed > shot.seconds * .82); },
    start(fromId, toId) {
      const node = id => scene.galaxyNodes.find(n => n.id === id);
      const source = node(fromId), home = node('imperial-core');
      destination = node(toId);
      if (!source || !home || !destination || source === destination) return;
      origin = { node: source, center: scene.sysOrbitCenter.clone(), range: 5600 };
      ly = routeLength(source, destination, home);
      route = planScaleShots(ly);
      hasContext = route.some(s => s.scale === 4);
      stageReady = skipped = false;
      index = elapsed = 0;
      shot = route[0];
    },
    skip() { skipped = true; },
    advance(dt) {
      if (!shot) return;
      if (!index && !elapsed) {
        start.copy(scene.shipPos);
        forward.set(-Math.sin(scene.shipYaw), 0, -Math.cos(scene.shipYaw));
        origin.range = Math.max(origin.range, start.distanceTo(origin.center) * 2.35);
      }
      elapsed += Math.max(0, dt);
      while (shot && (elapsed >= shot.seconds || skipped)) {
        elapsed -= shot.seconds;
        const previousShot = shot;
        shot = skipped ? null : route[++index];
        if (shot?.phase === 'target-lock' && previousShot?.scale !== undefined) {
          destination.group.getWorldPosition(handoff);
        }
        if (!shot) {
          scene.shipGroup.position.copy(scene.shipPos);
          scene.camera.fov = frame.departure(scene.shipPos, scene.shipYaw, scene.camera.aspect, 1, 0);
          return;
        }
      }
      const t = elapsed / shot.seconds;
      const aspect = scene.camera.aspect;
      marker.aspect.value = target.uniforms.aspect.value = aspect;
      if (shot.scale !== undefined) {
        stageReady = true;
        if (shot.scale === 5) chart(t, aspect);
        else context(t, aspect, dt);
      } else if (shot.phase === 'target-lock') {
        rejoin(t, aspect, dt);
      } else {
        if (scene.starshipRingPivot) scene.starshipRingPivot.rotation.y += dt * 5.8;
        if (shot.phase === 'breakaway') leave(1, t, aspect);
        else leave(t, 0, aspect);
      }
    },
    beforeRender() {
      if (!shot || !['charging', 'streaking'].includes(scene.warpState) || !elapsed && index === 0) return;
      const map = shot.scale !== undefined;
      show(sky, true);
      show(target.mesh, shot.scale === 5);
      show(shipProxy, shot.scale === 5);
      if (this.wide) show(scene.orbitGuideGroup, true);
      if (map) {
        show(scene.systemGroup, false);
        show(scene.galaxyRoutes, false);
        show(scene.galaxyGroup, shot.scale === 5);
        if (shot.scale !== 5) show(layers.get(shot.scale).field, true);
        for (const obj of [scene.shipGroup, scene.warpCosmos?.group, scene.warpBolts,
          scene.parallaxDust, scene.skyDome, scene.exhaustMotes, scene.spacetimeGrid?.group]) show(obj, false);
      }
      return this;
    },
    restore() {
      for (const [obj, visible] of previous) obj.visible = visible;
      previous.clear();
    },
    stop() {
      shot = null;
      skipped = true;
      this.restore();
      sky.visible = false;
      scene.systemGroup.visible = scene.cameraMode !== 'galaxy';
    },
    getStatus() {
      if (!shot) return null;
      const detail = shot.scale < 5 ? '尺度示意 · 航线位于银河系内'
        : destination.spec.name.split(' · ')[0] + ' · 约 ' + ly.toFixed(1) + ' 光年（设定）';
      return {
        phase: shot.phase, label: shot.label, detail,
        progress: elapsed / shot.seconds, reverse: shot.reverse, distanceLy: ly,
        fromId: origin.node.id, toId: destination.id,
      };
    },
  };
  return director;
}
