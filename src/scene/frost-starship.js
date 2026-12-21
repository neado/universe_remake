import * as THREE from 'three';
import { advanceRibbons } from './ribbon-drive.js';
import { createSignatureUniforms } from './warp-signatures.js';
import { createFiligreeStarCore } from '../explore/filigree-star-core.js';
import { FROST_PRESET, frostBraidGLSL, hullLightGLSL } from './frost-inlay.js';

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
function createPearl() {
  return new THREE.ShaderMaterial({
    uniforms: { ...createSignatureUniforms(), thrust: { value: 0 }, clock: { value: 0 },
      uRibbonPulse: { value: new THREE.Vector2() }, uKeyStar: { value: new THREE.Vector4(0,0,0,0) } },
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
      uniform float thrust, clock;
      uniform vec4 uKeyStar;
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
        vec3 pearl = mix(vec3(.075,.119,.23), vec3(.82,.88,.98), sky);
        pearl = mix(pearl, vec3(.31,.24,.183), .78 * sheen);
        float studio = dot(r, normalize(vec3(-.25,.66,.72)));
        pearl *= .48 + .52 * smoothstep(.0,.29,abs(studio - .27));
        pearl += vec3(.49,.42,.29) * (1.-smoothstep(.00,.105,abs(studio - .67)));
        pearl += vec3(1.,.85,.59) * (glint * .96 + rim * .14);
        float aa = max(.003, fwidth(panel.y));
        float detail = 1. - smoothstep(.04,.20,aa);
        float edge = 1. - smoothstep(.008,.017 + aa, min(panel.y,1.-panel.y));
        vec3 gold = mix(vec3(.45,.28,.14), vec3(1.,.82,.57), sky + .21 * glint);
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
        plate = mix(plate, mix(vec3(.99,.84,.60),vec3(.30,.21,.15),sky), ink * detail * .86);
        float lip = (1. - smoothstep(.01, .052 + aa, panel.y)) * (1. - smoothstep(.12,.48,aa));
        plate = mix(plate, vec3(.012,.035,.072), lip * .88);
        plate = mix(plate, gold, edge * detail * .73);
        vec3 seam = mix(vec3(.004,.016,.040), vec3(.058,.135,.236), sky);
        seam += vec3(.12,.45,.78) * thrust * (1. - smoothstep(.03,.13+aa,abs(panel.y-.5)));
        seam = mix(seam, gold, edge * .63 * (1.-smoothstep(.16,.45,aa)));
        gl_FragColor = vec4(mix(plate, seam, panel.z),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

let ribbonTemplate;
export function createFrostStarship() {
  const ship = new THREE.Group();
  ship.name = 'FrostFiligreeStarship';
  ship.userData.preset = FROST_PRESET.core;
  const frame = new THREE.Group();
  frame.scale.setScalar(.60);
  ship.add(frame);
  const ribbons = new THREE.Group();
  ribbons.name = 'Starship_RibbonPivot';
  const geometry = (ribbonTemplate ??= buildRibbon()).clone();
  const material = createPearl();
  ship.userData.ribbonPulse = material.uniforms.uRibbonPulse.value;
  ship.userData.keyStar = material.uniforms.uKeyStar.value;
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(geometry, material);
    band.name = 'Starship_Ribbon_' + i;
    band.rotation.y = i * Math.PI * 2 / 3;
    ribbons.add(band);
  }
  const core = createFiligreeStarCore({ flight: true });
  frame.add(ribbons, core);
  // Local +Z is forward. Lift the ribbon plane toward the chase camera.
  ribbons.rotation.set(-.39, .16, 0);
  let clock = 0;
  ship.userData.inheritSpin = source => {
    const from = source.getObjectByName('Starship_RibbonPivot');
    ribbons.rotation.copy(from.rotation);
    if (from.userData.motor) ribbons.userData.motor = {...from.userData.motor};
    core.rotation.y = source.getObjectByName('FiligreeStarCore').rotation.y;
  };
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
  };
  return ship;
}
