import * as THREE from 'three';
import { NEARBY_STARS_26LY } from '../data/observational-catalog.js';
import { createSolarDeepBackdrop } from './solar-deep-backdrop.js';

/**
 * 太阳邻域（本地泡 · 26 光年实测恒星群）电影级深空重构：
 * - 16 颗 Gaia DR3 / Hipparcos 实测近邻恒星：按真实半径与光度对数比例标定
 * - 动态 3D FBM 对流米粒光球 + 菲涅尔等离子体星冕壳 + 真实 3D 伴星公转与碎屑盘
 * - 360° 倾斜银道全景背景 + 半透明本地泡（Local Bubble）星际空腔电离气体壳层
 */

function createPhotosphereMaterial(colorHex, { spectral = 'G2V', timeUniform } = {}) {
  const base = new THREE.Color(colorHex);
  const isRedDwarf = spectral.startsWith('M');
  const isHotA = spectral.startsWith('A') || spectral.startsWith('F');
  const core = base.clone().lerp(new THREE.Color('#ffffff'), isHotA ? 0.76 : isRedDwarf ? 0.36 : 0.62);
  const limb = base.clone().multiplyScalar(isRedDwarf ? 0.34 : isHotA ? 0.68 : 0.48);
  const spotCol = base.clone().multiplyScalar(isRedDwarf ? 0.16 : 0.32);

  return new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: core },
      uMid: { value: base },
      uLimb: { value: limb },
      uSpot: { value: spotCol },
      uTime: timeUniform,
      uGranuleScale: { value: isRedDwarf ? 5.2 : isHotA ? 14.0 : 9.2 },
      uContrast: { value: isRedDwarf ? 0.56 : isHotA ? 0.18 : 0.34 },
    },
    vertexShader: /* glsl */ `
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
    fragmentShader: /* glsl */ `
      uniform vec3 uCore;
      uniform vec3 uMid;
      uniform vec3 uLimb;
      uniform vec3 uSpot;
      uniform float uTime;
      uniform float uGranuleScale;
      uniform float uContrast;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.8975, 397.2973, 491.1871));
        p += dot(p, p.yxz + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1,0,0)), u.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), u.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }

      float fbm(vec3 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * noise3(p);
          p = p * 2.08 + vec3(1.7, -1.3, 0.9);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float limbDark = pow(ndv, 0.62);
        vec3 flow = vec3(uTime * 0.06, -uTime * 0.04, uTime * 0.05);
        float n1 = fbm(vLocal * uGranuleScale + flow);
        float n2 = fbm(vLocal * (uGranuleScale * 2.1) - flow * 1.4 + vec3(n1 * 1.1));
        float spots = smoothstep(0.26, 0.44, n1) * 0.6 + 0.4;
        float gran = (n2 - 0.5) * uContrast;

        vec3 surface = mix(uSpot, uMid, spots);
        surface = mix(uLimb, mix(surface, uCore, clamp(limbDark * 0.85 + gran, 0.0, 1.0)), clamp(limbDark * 1.08, 0.0, 1.0));
        // 耀斑亮斑与边缘热辉
        float flare = smoothstep(0.70, 0.90, n2) * 0.28 * ndv;
        vec3 col = surface + uCore * flare;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createCoronaShellMaterial(colorHex, timeUniform, intensity = 0.65) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: timeUniform,
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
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
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float rim = pow(1.0 - ndv, 2.35) * smoothstep(0.0, 0.32, ndv);
        float wisp = 0.72 + 0.28 * sin(vLocal.x * 11.0 + uTime * 0.8) * cos(vLocal.y * 13.0 - uTime * 0.6 + vLocal.z * 9.0);
        float alpha = clamp(rim * wisp * uIntensity * 1.45, 0.0, 0.82);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.95), rim * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

function createDiffractionSpikeSprite(colorHex, size, intensity = 0.75) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5);
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 28.0) * 0.85;
        float halo = exp(-d * 4.8) * 0.28 * (1.0 - smoothstep(0.68, 1.0, d));
        float spikeX = exp(-abs(p.y) * 72.0) * exp(-abs(p.x) * 5.8);
        float spikeY = exp(-abs(p.x) * 72.0) * exp(-abs(p.y) * 5.8);
        float spikes = (spikeX + spikeY) * 0.30 * (1.0 - smoothstep(0.62, 1.0, d));
        float alpha = clamp((core + halo + spikes) * uIntensity, 0.0, 0.90);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.95), clamp(core * 0.68 + spikes * 0.38, 0.0, 1.0));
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

function createDebrisDiskRing(innerR, outerR, colorHex, opacity = 0.26) {
  const geo = new THREE.RingGeometry(innerR, outerR, 96);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uInner: { value: innerR },
      uOuter: { value: outerR },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uInner;
      uniform float uOuter;
      varying vec3 vPos;
      void main() {
        float r = length(vPos.xz);
        float t = clamp((r - uInner) / max(0.001, uOuter - uInner), 0.0, 1.0);
        float edge = smoothstep(0.0, 0.28, t) * (1.0 - smoothstep(0.58, 1.0, t));
        float band = 0.72 + 0.28 * sin(t * 18.0);
        gl_FragColor = vec4(uColor, edge * band * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

function createSubtleOrbitLine(radius, colorHex, opacity = 0.16) {
  const pts = [];
  const segs = 64;
  for (let i = 0; i <= segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.Line(geo, new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
  }));
}

export function buildLocalBubbleNeighborhood(scene, seed, pixelRatio, picks, helpers = {}) {
  const { randomFor, starPoints, billboardGlow } = helpers;
  const uTime = { value: 0 };

  // 0. 360° 真实 60.2° 倾斜银道全景深空背景（消除邻域背景空洞感）
  const deepBackdrop = createSolarDeepBackdrop({ radius: 2200 });
  scene.add(deepBackdrop);

  // 1. 16 颗 26 光年内真实三维银道坐标恒星：动态对流光球 + 菲涅尔星冕 + 真实 3D 伴星 + 碎屑盘
  const starGeo = new THREE.SphereGeometry(1, 48, 32);
  const compGeo = new THREE.SphereGeometry(1, 24, 16);
  const coronaGeo = new THREE.SphereGeometry(1, 36, 24);
  const animatedCompanions = [];
  const rotatingStars = [];

  for (const entry of NEARBY_STARS_26LY) {
    const {
      id, pos: [x, y, z], color, visualRadius: radius, lum,
      spectral = 'G2V', oblateness = 1.0, hasDebrisDisk = false, companions = [],
    } = entry;
    const isSol = id === 'sol';

    const star = new THREE.Mesh(starGeo, createPhotosphereMaterial(color, { spectral, timeUniform: uTime }));
    star.scale.set(radius, radius * oblateness, radius);
    star.position.set(x, y, z);
    star.userData.hit = { type: 'neighbor-star', id };
    star.userData.visualRadius = radius;
    picks.push(star);
    rotatingStars.push({ mesh: star, speed: oblateness < 0.9 ? 0.42 : 0.14 });

    const corona = new THREE.Mesh(coronaGeo, createCoronaShellMaterial(color, uTime, isSol ? 0.65 : 0.55 * lum));
    corona.scale.set(radius * 1.24, radius * 1.24 * oblateness, radius * 1.24);
    corona.position.set(x, y, z);

    const extent = radius * (isSol ? 9.5 : 6.4 + lum * 3.6);
    const glint = createDiffractionSpikeSprite(color, extent, isSol ? 0.85 : 0.65 * lum);
    glint.position.set(x, y, z);
    const outerCorona = billboardGlow(color, extent * 1.55, extent * 1.55, isSol ? 0.18 : 0.11 * lum);
    outerCorona.position.set(x, y, z);
    star.userData.halo = glint;
    scene.add(star, corona, glint, outerCorona);

    // 太阳母星：极细香槟金日球层定位环
    if (isSol) {
      const solRing = createSubtleOrbitLine(radius * 2.25, '#f4d394', 0.24);
      solRing.position.set(x, y, z);
      scene.add(solRing);
    }

    // 已知年轻尘埃碎屑盘恒星（织女星、波江座 ε、鲸鱼座 τ）
    if (hasDebrisDisk) {
      const disk = createDebrisDiskRing(radius * 2.1, radius * 4.4, color, 0.22);
      disk.position.set(x, y, z);
      disk.rotation.set(0.32, 0.4, -0.22);
      scene.add(disk);
    }

    // 真实 3D 伴星 + 细微轨道环 + 缓慢公转
    for (const comp of companions) {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      pivot.rotation.set(comp.tilt ?? 0.2, comp.phase ?? 0, (comp.tilt ?? 0.2) * 0.5);

      const orbitLine = createSubtleOrbitLine(comp.orbitR, comp.color, 0.14);
      pivot.add(orbitLine);

      const compMesh = new THREE.Mesh(
        compGeo,
        createPhotosphereMaterial(comp.color, { spectral: comp.isWhiteDwarf ? 'A0V' : 'M3V', timeUniform: uTime }),
      );
      compMesh.scale.setScalar(comp.radius);
      const compGlow = billboardGlow(comp.color, comp.radius * 7.2, comp.radius * 7.2, comp.isWhiteDwarf ? 0.55 : 0.24);
      const compHolder = new THREE.Group();
      compHolder.add(compMesh, compGlow);
      compHolder.position.set(Math.cos(comp.phase) * comp.orbitR, 0, Math.sin(comp.phase) * comp.orbitR);
      pivot.add(compHolder);
      scene.add(pivot);

      animatedCompanions.push({
        holder: compHolder,
        orbitR: comp.orbitR,
        speed: comp.speed ?? 0.2,
        phase: comp.phase ?? 0,
      });
    }
  }

  // 2. 本地泡（Local Bubble）不规则三维星际空腔壳层（半透明丝状电离尘埃边界）
  const bubbleShellMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uInnerCol: { value: new THREE.Color('#2c5888') },
      uWarmCol: { value: new THREE.Color('#8e5c4e') },
    },
    vertexShader: /* glsl */ `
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
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uInnerCol;
      uniform vec3 uWarmCol;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      float hash(vec3 p) {
        p = fract(p * vec3(443.897, 397.297, 491.187));
        p += dot(p, p.yxz + 19.19);
        return fract((p.x + p.y) * p.z);
      }
      float n3(vec3 p) {
        vec3 i = floor(p), f = fract(p), u = f*f*(3.0-2.0*f);
        return mix(
          mix(mix(hash(i), hash(i+vec3(1,0,0)), u.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), u.x), u.y),
          mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), u.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }
      void main() {
        float wisp = n3(vLocal * 4.5 + vec3(0.0, uTime * 0.008, 0.0)) * 0.65
                   + n3(vLocal * 9.5 - vec3(1.2, 0.4, 2.1)) * 0.35;
        float ridge = smoothstep(0.46, 0.88, wisp);
        float band = exp(-abs(vLocal.y) * 2.4);
        vec3 col = mix(uInnerCol, uWarmCol, smoothstep(0.55, 0.85, wisp)) * (0.55 + 0.45 * band);
        float alpha = ridge * (0.042 + 0.048 * band);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const bubbleShell = new THREE.Mesh(new THREE.SphereGeometry(280, 48, 32), bubbleShellMat);
  bubbleShell.scale.set(1.18, 0.72, 1.06);
  scene.add(bubbleShell);

  // 3. 本地星际云（LIC）微粒絮片 + 26–90 光年外围实景邻星场
  const rng = randomFor(`${seed}:local-bubble-v2`);
  const dustClouds = [];
  const cloudPalette = ['#3a6a9c', '#5478b4', '#408498', '#705e96', '#946e60'];
  for (let i = 0; i < 240; i += 1) {
    const u = rng() * 2 - 1;
    const phi = Math.acos(u);
    const theta = rng() * Math.PI * 2;
    const r = 115 + rng() ** 0.78 * 145;
    dustClouds.push({
      x: Math.sin(phi) * Math.cos(theta) * r * 1.12,
      y: Math.cos(phi) * r * 0.56,
      z: Math.sin(phi) * Math.sin(theta) * r,
      size: 11.0 + rng() * 16.0,
      opacity: 0.032 + rng() * 0.038,
      color: cloudPalette[Math.floor(rng() * cloudPalette.length)],
    });
  }

  const fieldStars = [];
  const spectralPalette = ['#9ac2ff', '#d0e2ff', '#f4f6ff', '#ffe2b6', '#ffac7c', '#ff8066'];
  for (let i = 0; i < 1800; i += 1) {
    const r = 125 + rng() * 320;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const roll = rng();
    const cIdx = roll < 0.08 ? 0 : roll < 0.22 ? 1 : roll < 0.44 ? 2 : roll < 0.66 ? 3 : roll < 0.85 ? 4 : 5;
    fieldStars.push({
      x: Math.sin(phi) * Math.cos(theta) * r,
      y: Math.cos(phi) * r * 0.74,
      z: Math.sin(phi) * Math.sin(theta) * r,
      size: 0.50 + rng() ** 2.6 * 1.75,
      opacity: 0.34 + rng() * 0.56,
      color: spectralPalette[cIdx],
    });
  }

  scene.add(
    starPoints(dustClouds, 2.8, 0.82, pixelRatio),
    starPoints(fieldStars, 2.4, 0.84, pixelRatio),
  );

  // 返回逐帧动画更新回调（驱动光球对流、星冕翻涌、伴星公转与 360° 深空银道背景）
  return (dt = 0, cameraPos = null) => {
    uTime.value += dt;
    for (const st of rotatingStars) {
      st.mesh.rotation.y += dt * st.speed;
    }
    for (const c of animatedCompanions) {
      c.phase += dt * c.speed;
      c.holder.position.set(Math.cos(c.phase) * c.orbitR, 0, Math.sin(c.phase) * c.orbitR);
    }
    if (cameraPos) {
      deepBackdrop.userData.update?.(uTime.value, cameraPos, 'high', 0.86);
    }
  };
}
