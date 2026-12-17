import * as T from 'three';
import { rng } from './survey.js';

// Broken reliquary: the circular ribs, exposed channels and split dorsal blade
// belong to a fictional ship fragment, not to the independently catalogued gate.
export function wreckage(scene, uniforms, { flight = false } = {}) {
  const h = new T.Group(),
    rand = rng(9205);
  scene.add(h);
  h.name = 'ori:fractured-keel';
  h.position.set(-0.05, 0.13, -2.7);
  h.rotation.set(-0.28, 0.55, 0.32, 'ZXY');
  const parts = new Map(),
    stamp = new T.Object3D();
  const ash = 0x26323d,
    brass = 0xab652b,
    bone = 0xafa997,
    black = 0x0c131d;
  const amber = 0xff9b3b,
    white = 0xffedb5,
    ice = 0x7bffff;
  function box(x, y, z, w, d, t, color, angle = 0, yaw = 0, lean = 0) {
    stamp.position.set(x, y, z);
    stamp.scale.set(w, d, t);
    stamp.rotation.set(lean, yaw, angle, 'ZYX');
    stamp.updateMatrix();
    if (!parts.has(color)) parts.set(color, []);
    parts.get(color).push(stamp.matrix.clone());
  }
  function rib(cx, cy, cz, r, start, end, n, thickness) {
    const step = (end - start) / n;
    for (let i = 0; i < n; i++) {
      const a = start + (i + 0.5) * step,
        length = r * step;
      const arm = (s, t, z, l, w, d, c) =>
        box(
          cx + Math.cos(a) * s - Math.sin(a) * t,
          cy + Math.sin(a) * s + Math.cos(a) * t,
          cz + z,
          l,
          w,
          d,
          c,
          a,
        );
      arm(r, 0, 0, thickness, length * 1.03, 0.28, ash);
      arm(r + 0.006, 0, 0.151, thickness * 0.81, length * 0.97, 0.03, black);
      arm(r + 0.009, 0, 0.181, thickness * 0.41, length * 0.96, 0.032, brass);
      if (rand() > 0.37) arm(r, 0, 0.202, 0.021, length * 0.83, 0.012, amber);
      arm(r - 0.104, 0, -0.031, 0.047, length * 1.03, 0.32, brass);
      if (rand() > 0.17) arm(r + 0.12, 0, 0, 0.071, length * 0.91, 0.34, rand() > 0.5 ? bone : ash);
      if (i % 3 === 0) arm(r, 0, 0.099, thickness * 1.85, length * 0.18, 0.29, ash);
      for (const j of [-1, 1]) {
        arm(r + thickness * 0.34, j * length * 0.31, 0.183, 0.044, 0.026, 0.067, bone);
        arm(r - 0.086, j * length * 0.3, 0.191, 0.021, 0.041, 0.02, rand() > 0.56 ? amber : ash);
      }
    }
  }
  rib(-1.08, 0, 0.24, 1.71, 1.62, 5.48, 29, 0.21);
  rib(-1.2, 0.43, 0.87, 1.91, 0.29, 1.08, 6, 0.21);
  rib(-1.08, 0, -0.51, 1.64, 1.23, 4.79, 25, 0.16);
  rib(-1.08, 0, 0.18, 1.29, 2.1, 3.76, 13, 0.099);
  // Residual bolts/posts jut out of two fractures. The upper arc has come free.
  for (const [x, y, z, s] of [
    [-1.13, 1.71, 0.18, 1],
    [-0.36, 2.12, 0.82, -1],
    [0.058, -1.18, 0.17, 1],
  ]) {
    for (let j = 0; j < 15; j++) {
      const c = rand() * 0.5 + 0.05;
      box(
        x + s * c * 0.36,
        y + (rand() - 0.5) * 0.26,
        z + (rand() - 0.5) * 0.34,
        c,
        0.012 + rand() * 0.024,
        0.018,
        rand() > 0.53 ? brass : ash,
        0.62 * (rand() - 0.5),
        rand() - 0.5,
      );
    }
  }
  for (let i = 0; i < 84; i++) {
    const d = rand() ** 1.7;
    box(
      -0.41 + d * (rand() - 0.4) * 2.14,
      1.62 + d * rand(),
      0.45 + d * (rand() - 0.5) * 1.81,
      0.02 + rand() * 0.088,
      0.019,
      0.028,
      i % 4 ? ash : brass,
      rand() * 5,
      rand() * 3,
    );
  }
  rib(-1.08, 0, 0.14, 2.04, 2.4, 3.56, 9, 0.085);
  for (let j = 0; j < 17; j++) {
    const a = 1.83 + j * 0.19;
    box(
      -1.08 + 1.66 * Math.cos(a),
      1.66 * Math.sin(a),
      -0.2,
      0.106,
      0.095,
      0.85,
      ash,
      a,
      0.31 * (j % 2 ? 1 : -1),
    );
    if (j % 3 === 0) box(-1.08 + 1.43 * Math.cos(a), 1.43 * Math.sin(a), -0.11, 0.59, 0.087, 0.19, brass, a);
  }
  for (const side of [-1, 1]) {
    box(0.21, side * 0.27, 0, 6.63, 0.18, 0.32, black, side * 0.027);
    box(0.72, side * 0.29, 0.155, 5.5, 0.105, 0.044, brass, side * 0.014);
    box(-0.43, side * 0.29, 0.18, 2.14, 0.016, 0.034, amber, side * 0.014);
    box(0.21, side * 0.49, 0.025, 3.3, 0.125, 0.18, ash, -0.12 * side);
    for (let i = 0; i < 20; i++) {
      const x = -2.84 + i * 0.32;
      if ((rand() > 0.76 && x < 0) || (x > 1.5 && side === 1 && i < 18)) continue;
      const d = 0.28 + 0.46 * (1 - Math.abs(x) / 3.6);
      box(x, side * d * 0.67, -0.06, 0.29, d * 0.63, 0.51, rand() > 0.74 ? bone : ash);
      box(x, side * d * 0.84, 0.18, 0.24, 0.068, 0.14, rand() > 0.65 ? brass : ash);
      box(x, side * 0.18, 0.23, 0.282, 0.05, 0.061, black);
      if (rand() > 0.65) box(x, side * 0.18, 0.28, 0.176, 0.015, 0.015, amber);
      for (let k = 0; k < 5; k++) {
        box(x - 0.14 + k * 0.054, side * d * 0.72, -0.273, 0.044, rand() * 0.22, 0.017, k % 3 ? ash : brass);
      }
      if (i % 2 === 0) box(x, side * 0.21, -0.291, 0.42, 0.023, 0.035, brass);
      for (let k = 0; k < 7; k++) {
        const y = side * d * (0.56 + rand() * 0.47);
        box(
          x + rand() * 0.21 - 0.105,
          y,
          0.218,
          0.04 + rand() * 0.067,
          0.06,
          0.033 + 0.041 * rand(),
          rand() > 0.37 ? ash : brass,
        );
      }
    }
    for (let j = 0; j < 7; j++) {
      const x = 1.17 + j * 0.4,
        y = side * (0.488 - 0.028 * j);
      if (side === 1 && j > 1) continue;
      box(x, y, 0, 0.388, 0.191 - 0.022 * j, 0.35 - 0.032 * j, bone, -side * 0.043);
      box(x, y, 0.187 - j * 0.014, 0.33, 0.011, 0.021, black, -side * 0.043);
    }
    for (let i = 0; i < 4; i++) {
      const a = side * (0.19 + 0.035 * i + (side === 1 ? 0.21 : 0));
      if (side === 1 && i === 3) continue;
      const y = side * (0.76 + i * 0.09);
      box(
        1.12 - i * 0.31,
        y,
        -0.13 + i * 0.042,
        (side === 1 ? 2.14 : 3.55) - i * 0.38,
        0.102,
        0.123,
        i % 2 ? ash : brass,
        a,
      );
      if (!i) box(0.84, y, 0.01, side === 1 ? 1.01 : 2.42, 0.016, 0.023, amber, a);
    }
    for (let i = 0; i < 20; i++) {
      const x = -3.31 - 0.97 * rand(),
        y = side * (rand() * 0.42 + 0.12);
      box(
        x,
        y,
        rand() * 0.43 - 0.21,
        0.2 + rand() * 0.99,
        0.018 + rand() * 0.068,
        0.044,
        rand() > 0.38 ? ash : brass,
        rand() * 0.58 - 0.29,
      );
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = -2.71 + i * 0.54;
    box(x, 0, 0.026, 0.46, 0.32, 0.29, black);
    box(x, 0, 0.19, 0.34, 0.19, 0.022, brass);
    if ([1, 2, 4, 6, 9].includes(i)) {
      box(x, 0, 0.207, 0.25, 0.064, 0.021, amber);
      box(x, 0, 0.223, 0.19, 0.023, 0.011, white);
    } else box(x, 0, 0.219, 0.32, 0.091, 0.044, black, 0.21);
    box(x, 0, 0.268, 0.036, 0.46, 0.14, ash, 0.38);
  }
  for (let i = 0; i < 37; i++) {
    const a = rand() - 0.36,
      x = 3.32 + 0.67 * rand();
    box(
      x,
      0.81 * (rand() - 0.57),
      0.47 * (rand() - 0.5),
      1.25 * rand() + 0.19,
      0.021 + 0.041 * rand(),
      0.039,
      i % 3 ? ash : brass,
      a * 0.5,
      rand() * 0.52 - 0.26,
    );
    if (i % 12 === 0) box(x + 0.38, -0.31 + a * 0.55, 0, 0.03, 0.018, 0.04, ice);
  }
  const geom = new T.BoxGeometry();
  for (const [color, mats] of parts) {
    const luminous = [white, amber, ice].includes(color);
    const material = luminous
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.25 });
    if (flight) {
      // Only this metal, never the game's other worlds, gets the bounce from
      // the remnant's deck lights. Keep the stock lighting configuration.
      if (luminous) material.color.multiplyScalar(2.15);
      else material.emissive.copy(material.color).multiplyScalar(0.15);
    }
    if (!luminous)
      material.onBeforeCompile = (shader) => {
        shader.uniforms.scorch = uniforms.grains;
        shader.vertexShader =
          'varying vec3 wreck;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n wreck=(instanceMatrix*vec4(position,1.)).xyz;',
          );
        shader.fragmentShader =
          'uniform sampler2D scorch; varying vec3 wreck;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
        vec2 uvh=wreck.xy+wreck.z*vec2(.38,-.57);
        vec4 wear=texture2D(scorch,uvh*.18);
        float pits=texture2D(scorch,uvh*.72).x;
        float charred=texture2D(scorch,.014*uvh).g;
        float grime=smoothstep(.06,1.14,charred*.86+wear.g*.38+pits*.31);
        diffuseColor.rgb*=mix(.063,1.48,grime);
        diffuseColor.rgb+=vec3(.024,.044,.069)*smoothstep(.62,.96,wear.b);
        `,
          );
      };
    const m = new T.InstancedMesh(geom, material, mats.length);
    mats.forEach((v, i) => m.setMatrixAt(i, v));
    h.add(m);
  }

  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(center+vec4(position*length(modelMatrix[0].xyz),0.));
      }`,
    fragmentShader: `
      varying vec2 p;
      void main(){
        float falloff=exp(-length(p)*9.)+.24*exp(-abs(p.y)*58.-abs(p.x)*4.);
        gl_FragColor=vec4(1.,.31,.047,falloff*.62);
      }`,
  });
  const halo = new T.PlaneGeometry(1.5, 1.5);
  for (const i of [1, 2, 4, 6, 9]) {
    const m = new T.Mesh(halo, glow);
    m.position.set(-2.71 + i * 0.54, 0, 0.38);
    h.add(m);
  }
  if (flight) return h;
  const key = new T.DirectionalLight(0xddf6ff, 3.8);
  key.position.set(0.49, 0.29, -0.82);
  const fill = new T.DirectionalLight(0x90c8fa, 1.12);
  fill.position.set(-0.61, 0.74, 0.21);
  const sunken = new T.PointLight(0xff761e, 3.6, 6);
  sunken.position.set(-0.68, -0.54, 0.79);
  h.add(sunken);
  scene.add(key, fill, new T.HemisphereLight(0xb6e1ff, 0x705038, 0.82));
}
