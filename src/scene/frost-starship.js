import * as THREE from 'three';
import { advanceRibbons } from './ribbon-drive.js';
import { createSignatureUniforms } from './warp-signatures.js';
import { createFiligreeStarCore } from '../explore/filigree-star-core.js';
import { FROST_PRESET, frostBraidGLSL, hullLightGLSL } from './frost-inlay.js';
import { ATLAS_SPACE_PALETTE } from './space-palette.js';

// Same 180 sections as build_starship_explorer.py, in glTF axes (X,Z,-Y).
// Bake both relative morphs without parsing a second GLB on each scale change.
function buildRibbon() {
  const segments = 180;
  const pos = [], uv = [], side = [], across = [], indices = [];
  const plane = new THREE.Vector3(0, 1, .64).normalize();
  const tangent = new THREE.Vector3(), center = new THREE.Vector3();
  const radial = new THREE.Vector3(), depth = new THREE.Vector3(), point = new THREE.Vector3();
  const thickening = new THREE.Vector3();
  const corners = [[1,1],[-1,1],[-1,-1],[1,-1]];
  for (let i = 0; i <= segments; i++) {
    const t = (i % segments) * Math.PI * 2 / segments;
    const c = Math.cos(t), s = Math.sin(t), y = 1.43 * s;
    const lobe = .5 + .5 * c, turn = (1 - lobe) ** 1.8;
    center.set(.62 + 1.88 * c, .64 * y, -y);
    tangent.set(-1.88 * s, .64 * 1.43 * c, -1.43 * c).normalize();
    radial.crossVectors(tangent, plane).normalize().applyAxisAngle(tangent, 1.4 * turn);
    depth.crossVectors(radial, tangent).normalize();
    thickening.copy(depth).multiplyScalar(.018 * FROST_PRESET.thickness);
    const sculpt = -.41 * turn + .12 * s;
    radial.applyAxisAngle(tangent, sculpt).multiplyScalar((.165 + .045 * lobe) * (1.04 + .23 * lobe));
    // ThickerSection is relative to the original frame, not the sculpted one.
    depth.applyAxisAngle(tangent, sculpt).multiplyScalar(.024).add(thickening);
    for (let face = 0; face < 4; face++) {
      const wall = face % 2;
      for (let end = 0; end < 2; end++) {
        const [w, h] = corners[(face + end) % 4];
        point.copy(center).addScaledVector(radial, w).addScaledVector(depth, h);
        pos.push(point.x, point.y, point.z);
        uv.push(i / segments, .5 + .5 * (wall ? h : w));
        across.push(radial.x, radial.y, radial.z);
        side.push(wall);
      }
      if (i === segments) continue;
      const j = i * 8 + face * 2;
      indices.push(j, j + 8, j + 9, j, j + 9, j + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('wall', new THREE.Float32BufferAttribute(side, 1));
  geo.setAttribute('across', new THREE.Float32BufferAttribute(across, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Separate UVs across the closure, continuous highlights along each face.
  const n = geo.attributes.normal;
  for (let j = 0; j < 8; j++) {
    const k = segments * 8 + j;
    radial.fromBufferAttribute(n, j).add(depth.fromBufferAttribute(n, k)).normalize();
    n.setXYZ(j, radial.x, radial.y, radial.z);
    n.copyAt(k, n, j);
  }
  return geo;
}

// A bounded studio reflection keeps the hull legible from an unlit star
// field to a sunlit ice sheet without adding point lights to chart shaders.
function createPearl(palette = ATLAS_SPACE_PALETTE) {
  return new THREE.ShaderMaterial({
    uniforms: { ...createSignatureUniforms(), entryHeat: { value: 0 }, thrust: { value: 0 }, clock: { value: 0 },
      uRibbonPulse: { value: new THREE.Vector2() }, uKeyStar: { value: new THREE.Vector4(0,0,0,0) },
      // The flagship uses the same cool energy and warm edge accents as the
      // star field. Keeping them as uniforms lets scene palettes change the
      // ship without rebuilding its geometry or shader program.
      uTonesA: { value: new THREE.Color(palette.energy) }, uTonesB: { value: new THREE.Color(palette.edge) },
      uHullDeep: { value: new THREE.Color(palette.hullShadow) },
      uHullBright: { value: new THREE.Color(palette.hull) },
      uEdgeShadow: { value: new THREE.Color(palette.edgeShadow) },
      uEnergyHot: { value: new THREE.Color(palette.energyHot) },
      uVoid: { value: new THREE.Color(palette.void) },
    },
    vertexShader: `
      attribute float wall;
      attribute vec3 across;
      varying vec3 panel, N, V, span;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        panel = vec3(uv, wall);
        N = normalMatrix * normal;
        span = normalMatrix * across;
        V = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float thrust, clock, entryHeat;
      uniform vec4 uKeyStar;
      uniform vec3 uHullDeep, uHullBright, uEdgeShadow, uEnergyHot, uVoid;
      ${hullLightGLSL}
      varying vec3 panel, N, V, span;
      ${frostBraidGLSL}
      void main() {
        // A shallow crown breaks up flat reflections without changing the
        // measured profile. Only the broad faces roll into the polished rim.
        float w = panel.y * 2. - 1.;
        vec3 n = normalize(N + (1.-panel.z) * normalize(span) * w * (.17 + .23 * pow(abs(w), 8.)));
        vec3 v = normalize(V);
        vec3 r = reflect(-v, n);
        float rim = pow(1.0 - clamp(dot(n,v), 0., 1.), 3.0);
        float sky = smoothstep(-.32, 1.12, .74 * n.y + .27 * n.z - .55 * n.x);
        float light = dot(r, normalize(vec3(-.71,.35,.51)));
        float glint = pow(max(0., light), 34.);
        float horizon = dot(r, normalize(vec3(.72, .26, .52)));
        float sheen = smoothstep(-.72, .59, horizon);
        vec3 pearl = mix(uHullDeep, uHullBright, sky);
        pearl = mix(pearl, uEdgeShadow, .78 * sheen);
        float studio = dot(r, normalize(vec3(-.25,.66,.72)));
        pearl *= .48 + .52 * smoothstep(.0,.29,abs(studio - .27));
        pearl += uTonesB * (1.-smoothstep(.00,.105,abs(studio - .67)));
        pearl += uEnergyHot * (glint * .96 + rim * .14);
        float aa = max(.003, fwidth(panel.y));
        float detail = 1. - smoothstep(.04,.20,aa);
        float edge = 1. - smoothstep(.008,.017 + aa, min(panel.y,1.-panel.y));
        vec3 gold = mix(vec3(.45,.28,.14), uTonesB, .56 + .34 * sky + .21 * glint);
        float u = fract(panel.x+.5)-.5;
        vec2 p = vec2(u/.053, (panel.y-.5)/.36);
        float a = atan(p.y, p.x + .00001);
        float d = abs(length(p) - (.68 + .25 * cos(8. * a)));
        float ink = 1. - smoothstep(.013,.013+max(.01,fwidth(d)),d);
        float vein = abs(abs(panel.y-.5-.025*sin(u*28.)) - .05 - .27*pow(max(0.,1.-abs(u)/.145),1.35));
        ink = max(ink, (1.-smoothstep(.005,.005+aa,vein))*(1.-smoothstep(.065,.15,abs(u))));
        vec3 sun = normalize(vec3(-.76 + thrust*.42*sin(clock*1.8),.64,.32));
        // In solar flight, the key stays with the system center while the
        // camera moves. Keep the softer fill so the dark side stays legible.
        if (uKeyStar.w > 0. && dot(uKeyStar.xyz,uKeyStar.xyz) > .001) {
          vec3 key = normalize(mat3(viewMatrix) * uKeyStar.xyz);
          float incidence = smoothstep(-.09,.36,dot(n,key));
          float sparkle = pow(max(0.,dot(r,key)),64.);
          vec3 exposure = mix(vec3(.56,.68,.90),vec3(1.22,1.14,1.01),incidence);
          pearl = mix(pearl,pearl*exposure + vec3(1.4,1.15,.81)*sparkle,uKeyStar.w);
        }
        vec3 plate = frostBraid(lightFlightHull(pearl,n,v,sun,panel.xy,thrust,clock),panel.xy);
        plate = mix(plate, mix(uEnergyHot, uEdgeShadow, sky), ink * detail * .86);
        float lip = (1. - smoothstep(.01, .052 + aa, panel.y)) * (1. - smoothstep(.12,.48,aa));
        plate = mix(plate, uVoid, lip * .88);
        plate = mix(plate, gold, edge * detail * .73);
        vec3 seam = mix(vec3(.004,.016,.040), vec3(.058,.135,.236), sky);
        seam += uTonesA * (.34 + .66 * thrust) * (1. - smoothstep(.03,.13+aa,abs(panel.y-.5)));
        seam = mix(seam, gold, edge * .63 * (1.-smoothstep(.16,.45,aa)));
        // The heating front moves with each real ribbon, even at grazing angles.
        float hot = entryHeat * (.17 + .42*rim + .55*edge + .32*panel.z);
        vec3 plasma = mix(vec3(1.,.15,.022), vec3(1.,.76,.34), smoothstep(.28,1.,hot));
        gl_FragColor = vec4(mix(plate, seam, panel.z) + hot*plasma, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

let ribbonTemplate;
export function createFrostStarship(palette = ATLAS_SPACE_PALETTE) {
  const ship = new THREE.Group();
  ship.name = 'FrostFiligreeStarship';
  ship.userData.preset = FROST_PRESET.core;
  const frame = new THREE.Group();
  frame.scale.setScalar(.60);
  ship.add(frame);
  const ribbons = new THREE.Group();
  ribbons.name = 'Starship_RibbonPivot';
  const geometry = (ribbonTemplate ??= buildRibbon()).clone();
  const material = createPearl(palette);
  ship.userData.setEntryHeat = value => {
    material.uniforms.entryHeat.value = THREE.MathUtils.clamp(value, 0, 1);
  };
  ship.userData.ribbonPulse = material.uniforms.uRibbonPulse.value;
  ship.userData.keyStar = material.uniforms.uKeyStar.value;
  ship.userData.setSpacePalette = next => {
    const p = next || ATLAS_SPACE_PALETTE;
    material.uniforms.uTonesA.value.set(p.energy);
    material.uniforms.uTonesB.value.set(p.edge);
    material.uniforms.uHullDeep.value.set(p.hullShadow);
    material.uniforms.uHullBright.value.set(p.hull);
    material.uniforms.uEdgeShadow.value.set(p.edgeShadow);
    material.uniforms.uEnergyHot.value.set(p.energyHot);
    material.uniforms.uVoid.value.set(p.void);
    ship.userData.spacePalette = p;
    return p;
  };
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(geometry, material);
    band.name = 'Starship_Ribbon_' + i;
    band.rotation.y = i * Math.PI * 2 / 3;
    ribbons.add(band);
  }
  const core = createFiligreeStarCore({ flight: true });
  // A compact keel gives the three energy ribbons a readable spacecraft
  // silhouette in atmosphere. The same hull stays with the ship in orbit,
  // so the transition never swaps to an aircraft-shaped proxy.
  const keel = new THREE.Group();
  keel.name = 'Starship_Central_Keel';
  const keelMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.hull, roughness: .24, metalness: .56, clearcoat: .78, clearcoatRoughness: .16,
  });
  const keelBody = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18), keelMaterial);
  keelBody.scale.set(.48, .21, 1.08);
  keelBody.position.set(0, -.02, .02);
  keel.add(keelBody);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.19, .52, 24), keelMaterial);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = .88;
  keel.add(nose);
  const canopyMaterial = new THREE.MeshPhysicalMaterial({
    color: palette.glass, emissive: palette.energyDeep, emissiveIntensity: .62,
    roughness: .12, metalness: .22, clearcoat: 1, transparent: true, opacity: .86,
  });
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), canopyMaterial);
  canopy.scale.set(.19, .065, .31);
  canopy.position.set(0, .18, .36);
  keel.add(canopy);
  const engineMaterial = new THREE.MeshStandardMaterial({
    color: palette.hullShadow, emissive: palette.energy, emissiveIntensity: .24,
    roughness: .28, metalness: .72,
  });
  const engines = [];
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(.11, .15, .43, 16), engineMaterial);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * .31, -.045, -.60);
    keel.add(pod);
    const socket = new THREE.Object3D();
    socket.name = side < 0 ? 'Engine_Port' : 'Engine_Starboard';
    socket.position.set(side * .31, -.045, -.86);
    // Flight motion treats engine entries as lightweight plume handles. Keep
    // the socket render-free while exposing the same opacity uniform used by
    // the existing exhaust pass.
    socket.material = { uniforms: { uOpacity: { value: 0 } } };
    // Keep the handle out of the render tree. It is a local transform consumed
    // by the flight exhaust pass and should never enter shader preflight.
    engines.push(socket);
  }
  frame.add(ribbons, core, keel);
  // One rig in all views. Keep the motor and the attached ion streams
  // alive while changing the proportions and cant of the bands.
  const envelope = ship.userData.entryEnvelope = new THREE.Vector3();
  ship.userData.setVariant = id => {
    const fast = id === 'nightwing', wide = id === 'solaris';
    const variant = fast || wide ? id : 'elysanthem';
    ship.userData.variant = variant;
    if (fast) envelope.set(.78, 1.08, 1.16);
    else if (wide) envelope.set(1.22, .86, .96);
    else envelope.set(1, 1, 1);
    frame.scale.copy(envelope).multiplyScalar(.60);
    for (let i = 0; i < ribbons.children.length; i++) {
      const band = ribbons.children[i];
      band.rotation.y = fast ? [0, Math.PI, Math.PI / 2][i] : i * Math.PI * 2 / 3;
      band.scale.setScalar(fast && i === 2 ? .68 : 1);
      const roll = fast ? (i === 2 ? 1.08 : .23) : wide ? -.42 : 0;
      band.rotation.z = roll;
      band.userData.rest = { pitch: 0, roll };
    }
    ship.userData.wakeAnchor = [.62 * envelope.x, -.02, .52 * envelope.z];
    return variant;
  };
  ship.userData.setVariant('elysanthem');
  // Local +Z is forward. Lift the ribbon plane toward the chase camera.
  ribbons.rotation.set(-.39, .16, 0);
  let clock = 0;
  ship.userData.inheritSpin = source => {
    const from = source.getObjectByName('Starship_RibbonPivot');
    if (!from) return;
    ship.userData.setVariant(source.userData.variant);
    ribbons.rotation.copy(from.rotation);
    if (from.userData.motor) ribbons.userData.motor = {...from.userData.motor};
    ribbons.children.forEach((band, i) => band.rotation.copy(from.children[i].rotation));
    core.rotation.y = source.getObjectByName('FiligreeStarCore').rotation.y;
    clock = from.children[0].material.uniforms.clock.value;
  };
  ship.userData.filigree = frame;
  ship.userData.advance = (dt, boost, reduced = false) => {
    const thrust = THREE.MathUtils.clamp(boost, 0, 1);
    const step = reduced ? 0 : Math.min(.05, Math.max(0, dt));
    clock += step;
    if (step) {
      const motor = advanceRibbons(ribbons,step,thrust,THREE.MathUtils.clamp(boost-1,0,1));
      ribbons.rotation.x = -.39 + Math.sin(motor.phase*.75)*(.065+.12*motor.drive);
      ribbons.rotation.z = Math.cos(motor.phase*.75)*(.07+.13*motor.drive);
    }
    core.rotation.y -= step * (.09 + .16 * thrust);
    material.uniforms.thrust.value = thrust;
    material.uniforms.clock.value = clock;
    core.userData.updateThrust(thrust, clock);
    engineMaterial.emissiveIntensity = .24 + thrust * .72;
  };
  ship.userData.engines = engines;
  let previousTime;
  ship.userData.animate = (time, boost, reduced) => {
    const elapsed = previousTime == null ? 0 : Math.max(0, time - previousTime);
    previousTime = time;
    ship.userData.advance(elapsed, boost, reduced);
  };
  ship.userData.setFlightLoad = boost => ship.userData.advance(0, boost);
  return ship;
}
