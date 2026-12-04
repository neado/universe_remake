import * as THREE from 'three';
import { NEARBY_STARS_26LY } from '../data/observational-catalog.js';

/**
 * 太阳邻域（06）实测天体坐标 + 去线框电影级深空重构：
 * - 16 颗 26 光年内实测近邻恒星严格按 J2000 赤经/赤纬/Gaia 视差距离转换为线性三维银道直角坐标 (4.6 u/ly)
 * - 保留边缘昏暗光球着色器、衍射十字星芒与真实伴星细节（无同心环/射线/投影垂线）
 */

function createPhotosphereMaterial(colorHex, warmBias = 0.35) {
  const base = new THREE.Color(colorHex);
  const core = base.clone().lerp(new THREE.Color('#ffffff'), 0.62);
  const limb = base.clone().multiplyScalar(0.58 + warmBias * 0.14);
  return new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: core },
      uLimb: { value: limb },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main() {
        vLocal = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uCore;
      uniform vec3 uLimb;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float limbDark = pow(ndv, 0.55);
        float gran = sin(vLocal.x * 26.0 + vLocal.y * 19.0) * cos(vLocal.z * 23.0 - vLocal.x * 13.0) * 0.08;
        vec3 col = mix(uLimb, uCore, clamp(limbDark + gran, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createDiffractionSpikeSprite(colorHex, size, intensity = 0.85) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5);
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 22.0) * 0.95;
        float halo = exp(-d * 4.4) * 0.34 * (1.0 - smoothstep(0.72, 1.0, d));
        float spikeX = exp(-abs(p.y) * 58.0) * exp(-abs(p.x) * 4.6);
        float spikeY = exp(-abs(p.x) * 58.0) * exp(-abs(p.y) * 4.6);
        float spikes = (spikeX + spikeY) * 0.42 * (1.0 - smoothstep(0.68, 1.0, d));
        float alpha = clamp((core + halo + spikes) * uIntensity, 0.0, 0.96);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.96), clamp(core * 0.72 + spikes * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  return sprite;
}

export function buildLocalBubbleNeighborhood(scene, seed, pixelRatio, picks, helpers = {}) {
  const { randomFor, starPoints, billboardGlow } = helpers;

  // 1. 16 颗 26 光年内真实三维银道坐标恒星：边缘昏暗光球 + 双层星冕 + 四向衍射星芒 + 真实伴星细节
  const starGeo = new THREE.SphereGeometry(1, 24, 16);
  const companionPoints = [];
  for (const entry of NEARBY_STARS_26LY) {
    const { id, pos: [x, y, z], color, visualRadius: radius, lum, companions = [] } = entry;
    const isSol = id === 'sol';
    const star = new THREE.Mesh(starGeo, createPhotosphereMaterial(color, isSol ? 0.5 : 0.25));
    star.scale.setScalar(radius);
    star.position.set(x, y, z);
    star.userData.hit = { type: 'neighbor-star', id };
    star.userData.visualRadius = radius;
    picks.push(star);

    const extent = radius * (isSol ? 13.5 : 9.2);
    const glint = createDiffractionSpikeSprite(color, extent, isSol ? 0.92 : 0.78 * lum);
    glint.position.set(x, y, z);
    const outerCorona = billboardGlow(color, extent * 1.65, extent * 1.65, isSol ? 0.24 : 0.14 * lum);
    outerCorona.position.set(x, y, z);
    star.userData.halo = glint;
    scene.add(star, glint, outerCorona);

    for (const comp of companions) {
      companionPoints.push({
        x: x + comp.dx,
        y: y + comp.dy,
        z: z + comp.dz,
        size: comp.size,
        opacity: comp.opacity,
        color: comp.color,
      });
    }
  }
  scene.add(starPoints(companionPoints, 2.2, 0.9, pixelRatio));

  // 2. 太阳中心柔光场（无几何环/线，纯指数平滑过渡）
  const bubbleMat = new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: new THREE.Color('#4a86b8') },
      uOuter: { value: new THREE.Color('#28466e') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - vec2(0.5)) * 2.0;
        if (r > 1.0) discard;
        float cavity = smoothstep(0.06, 0.52, r) * (1.0 - smoothstep(0.60, 1.0, r));
        float centerWarm = exp(-r * r * 14.0) * 0.055;
        vec3 col = mix(uInner, uOuter, r) * (cavity * 0.048) + vec3(1.0, 0.84, 0.58) * centerWarm;
        gl_FragColor = vec4(col, clamp(cavity * 0.048 + centerWarm, 0.0, 0.09));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bubbleVeil = new THREE.Mesh(new THREE.PlaneGeometry(310, 310), bubbleMat);
  bubbleVeil.rotation.x = -Math.PI / 2;
  bubbleVeil.position.y = -8;
  scene.add(bubbleVeil);

  // 3. 三维局部星际泡尘埃/电离气体絮片 + 分层邻近背景恒星（丰富立体纵深感）
  const rng = randomFor(`${seed}:local-bubble`);
  const dustClouds = [];
  const cloudPalette = ['#385f94', '#4d6ea8', '#3c7a8c', '#68588f', '#87645c'];
  for (let i = 0; i < 220; i += 1) {
    const u = rng() * 2 - 1;
    const phi = Math.acos(u);
    const theta = rng() * Math.PI * 2;
    // 局部泡内壁富集于 75..185 半径区间，中心区域更澄澈
    const r = 68 + rng() ** 0.72 * 135;
    dustClouds.push({
      x: Math.sin(phi) * Math.cos(theta) * r,
      y: Math.cos(phi) * r * 0.58,
      z: Math.sin(phi) * Math.sin(theta) * r,
      size: 9.0 + rng() * 14.0,
      opacity: 0.022 + rng() * 0.028,
      color: cloudPalette[Math.floor(rng() * cloudPalette.length)],
    });
  }

  const fieldStars = [];
  const spectralPalette = ['#9ac2ff', '#d0e2ff', '#f4f6ff', '#ffe2b6', '#ffac7c', '#ff8066'];
  for (let i = 0; i < 1450; i += 1) {
    const r = 95 + rng() * 235;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const roll = rng();
    const cIdx = roll < 0.08 ? 0 : roll < 0.20 ? 1 : roll < 0.42 ? 2 : roll < 0.65 ? 3 : roll < 0.85 ? 4 : 5;
    fieldStars.push({
      x: Math.sin(phi) * Math.cos(theta) * r,
      y: Math.cos(phi) * r * 0.78,
      z: Math.sin(phi) * Math.sin(theta) * r,
      size: 0.55 + rng() ** 2.3 * 1.85,
      opacity: 0.36 + rng() * 0.52,
      color: spectralPalette[cIdx],
    });
  }

  scene.add(
    starPoints(dustClouds, 2.8, 0.78, pixelRatio),
    starPoints(fieldStars, 2.55, 0.82, pixelRatio),
  );
}
