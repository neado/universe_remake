/**
 * 主图谱极端天体奇观 3D 舞台与近轨奇观观测信标生成器（纯程序化、0 外部资源、0 每帧 GC）
 *
 * 极端星域与主图谱近轨共用程序化天体，M1 与星云深潜共用辐射场。
 *  - 统一使用共享 256×256 连续噪声贴图（createSkyField），彻底淘汰 43758.5453 粗糙哈希与周期 sin 蚊香盘；
 *  - 高频纹理引入 fwidth() 像素足迹防远景闪烁，全部光路经统一指数曝光收束，保暗部层次、防死白雾团；
 *  - 无硬边解析球壳日冕（createAnalyticCoronaShell），彻底消灭旧大气球灰白硬圈；
 *  - 6 类极端奇观统一支持 07 恒星系总览与超级巨无霸近轨：
 *    1. black-hole       : 克尔旋转黑洞（视角解析引力透镜双光弧 + 针尖光子环 + 3D 多普勒域扭曲吸积盘）
 *    2. pulsar           : 船帆座脉冲星（偶极磁力线 r=L·sin²θ、示意性双极光束、激波盘和星云晕）
 *    3. binary-accretion : 天鹅座密近吸积双星（高精沸腾红/蓝双星 + 变径螺旋等离子体潮桥 + 盘缘热斑纤维吸积盘）
 *    4. dyson-array      : 卡尔达肖夫 II 戴森阵列（高精沸腾恒星 + 解析无硬边日冕 + 双弧星港同源四层八弧采集阵）
 *    5. supernova-nebula : 蟹状星云 M1（与星云深潜共用辐射场，弯曲前后壳、中央风区与紧致光源）
 *    6. ancient-stargate : 苍穹白玉星门（直接复用深空探索 ancient-stargate.glb + 同源清透量子能量膜）
 *  - createOrbitWonderBeacon : 遵循《ELYSANTHEM 的弧面、留白与光》的错层竖向双弧观测信标（中央 100% 留白）。
 */
import * as THREE from 'three';
import { createRelativisticBlackHole } from './black-hole.js';
import { createElysanthemDysonArray } from '../explore/dyson-array-elysanthem.js';
import { createSharedStargateAsset } from './elysanthem-stargate.js';
import { ELYSANTHEM_PALETTE } from './elysanthem-palette.js';
import { createSkyField } from './light-chase-sky.js';
import { remnantField } from './remnant-sky.js';

const _tmpColor = new THREE.Color();
let _sharedWonderField = null;
function getSharedWonderField() {
  if (!_sharedWonderField) _sharedWonderField = createSkyField();
  return _sharedWonderField;
}

const NOISE3_GLSL = /* glsl */ `
  uniform sampler2D uField;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  mat2 rot2(float t) { float c = cos(t), s = sin(t); return mat2(c, s, -s, c); }
  float n3(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    vec2 cell = (i.xy + f.xy + 0.5 + vec2(37.0, 17.0) * i.z) / 256.0;
    return mix(texture2D(uField, cell).r, texture2D(uField, cell + vec2(37.0, 17.0) / 256.0).r, f.z);
  }
  float fbm3(vec3 p) {
    float sum = 0.0, w = 0.515;
    for (int i = 0; i < 4; i++) {
      sum += n3(p) * w;
      p = vec3(p.yz, p.x) * 2.08 + vec3(2.11, 7.80, 9.30);
      w *= 0.50;
    }
    return sum;
  }
`;

function disposeTreeKeepingSharedTex(root, sharedTex) {
  const geos = new Set();
  const mats = new Set();
  root.traverse((o) => {
    if (o.geometry?.dispose) geos.add(o.geometry);
    const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of ms) {
      if (m && m !== sharedTex && m.dispose) mats.add(m);
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

/**
 * 解析球壳无硬边日冕（移植自 wild-sky.js coronaFragment 解析算法）
 * 通过射线切点到光球表面的精确归一化高度 h 实现日冕贴边喷涌并在外缘前 100% 衰减到零，
 * 彻底消灭旧版大气球壳的灰白圆圈硬边！
 */
function createAnalyticCoronaShell(innerRadius, colorHex, { shell = 1.48, strength = 1.15, timeUniform = null } = {}) {
  const uTime = timeUniform || { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uField: { value: getSharedWonderField() },
      uTint: { value: new THREE.Color(colorHex) },
      uShell: { value: shell },
      uStrength: { value: strength },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: NOISE3_GLSL + /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uShell;
      uniform float uStrength;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vNormalW);
        float a = dot(n, view);
        // 精确计算当前视线相对内光球半径的归一化离表高度 h ∈ [0, 1]
        float h = (sqrt(max(0.0, 1.0 - a * a)) * uShell - 1.0) / max(0.001, uShell - 1.0);
        float coverage = smoothstep(-0.08, 0.02, h) * (1.0 - smoothstep(0.48, 0.96, h));
        if (coverage <= 0.002) discard;
        vec3 limbDir = normalize(n - a * view + vec3(0.0001));
        float ray = fbm3(limbDir * 12.0 + vec3(uTime * 0.035, -uTime * 0.025, 0.0));
        float fine = n3(limbDir * 34.0 + ray * 2.2 + uTime * 0.06);
        float intensity = exp(-max(0.0, h) * (5.2 + 7.2 * ray));
        float alpha = clamp(coverage * intensity * uStrength * (0.42 + 0.92 * ray + 0.28 * fine), 0.0, 0.92);
        vec3 col = mix(uTint, vec3(1.0, 0.95, 0.86), exp(-max(0.0, h) * 18.0) * 0.45);
        gl_FragColor = vec4(col * .68, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(innerRadius * shell, 56, 40), mat);
  mesh.name = 'AnalyticCoronaShell';
  mesh.renderOrder = 2;
  return { mesh, uTime };
}

/**
 * 高精程序化 3D 恒星光球着色器（共享 256×256 连续噪声 + 多级沸腾米粒对流 + fwidth 抗锯齿 + 胶片曝光）
 */
export function createStellarSphereMaterial(coreHex, midHex, limbHex, speed = 1.0, profile = 'standard') {
  const uniforms = {
    uTime: { value: 0 },
    uField: { value: getSharedWonderField() },
    uCore: { value: new THREE.Color(coreHex) },
    uMid: { value: new THREE.Color(midHex) },
    uLimb: { value: new THREE.Color(limbHex) },
    uSpeed: { value: speed },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    defines: profile === 'compact' ? { COMPACT_SOURCE: 1 } :
      profile === 'convection' ? { CONVECTION: 1 } : {},
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: NOISE3_GLSL + /* glsl */ `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uMid;
      uniform vec3 uLimb;
      uniform float uSpeed;
      varying vec3 vDir;
      varying vec3 vNormalV;
      varying vec3 vViewV;

      void main() {
        vec3 p = normalize(vDir);
        float t = uTime * 0.026 * uSpeed;
        p.xz = rot2(t * 0.45) * p.xz;

        // 依据屏幕像素足迹平滑消隐超精细米粒，远景不闪烁、近景满沸腾颗粒
        float footprint = length(fwidth(p));
        float fineMask = 1.0 - smoothstep(0.008, 0.045, footprint);
        float mu = sat(dot(normalize(vNormalV), normalize(vViewV)));
        #ifdef COMPACT_SOURCE
        // The lighthouse poles and the cooler equator stay readable at a distance.
        float cap = pow(abs(p.y), 7.);
        float flow = fbm3(p*3.4 + vec3(t,0.,-t));
        float ribbon = exp(-abs(p.y + .42*p.x + .5*(flow-.5))*9.);
        vec3 col = mix(uLimb, uMid, .19 + .81*mu) * (.63 + flow*.84);
        col += uCore*(.70*mu*mu + 1.32*cap) + vec3(.10,.21,.40)*ribbon;
        #elif defined(CONVECTION)
        // Large rising cells carry the finer filaments. Fade unresolved detail
        // towards the local mean instead of making it black at chart distance.
        float plume = fbm3(p*3.25 + vec3(.4*t,-t,.1*t));
        vec3 q = p*9.1 + vec3(plume,-plume,.4*plume)*2.6;
        float cell = fbm3(q + t*.25);
        float ridge = exp(-abs(cell-.55)*23.);
        float dust = (n3(q*6.2 + 2.4*cell) - .5)*fineMask;
        float temp = smoothstep(.20,.82, .56*plume+.44*cell + .17*dust);
        vec3 col = mix(uMid*.56,uCore, .10+.82*temp);
        col += uCore * (.19*ridge + .16*dust + .14*temp);
        col = mix(uLimb*.82, col, .13+.87*pow(mu,.56));
        #else
        float cells = fbm3(p * 8.4 + vec3(t, -t * 0.6, t * 0.4));
        float dots = fbm3(p * 34.0 + cells * 3.4 - vec3(t * 0.9, t * 0.5, 0.0));
        float lace = n3(p * 92.0 + dots * 2.8) * fineMask;
        float network = exp(-abs(cells - 0.50) * 12.0);
        float granules = smoothstep(0.30, 0.70, dots) * 0.18 + 0.18 * network;

        float val = 0.24 + 0.56 * cells + 0.36 * dots + 0.18 * lace;
        vec3 col = mix(uLimb, uMid, sat(1.55 * val - 0.72));
        col = mix(col, uCore, smoothstep(0.54, 0.96, val * 0.92 + granules));
        col += uCore * granules * 0.36;
        // 柔和物理临边昏暗 + 色球灼热边缘光
        col *= 0.64 + 0.44 * sqrt(mu);
        col += mix(uMid, uCore, 0.62) * (0.12 + exp(-mu * 7.8) * 0.48);
        #endif
        col = 1.20 * (1.0 - exp(-col * 1.06));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mat, uniforms };
}

/**
 * 构建毫秒脉冲星（对标 light-chase.js pulsar() 电影光学 + 真 3D 环绕体验）：
 * - 彻底摒弃旧版 CylinderGeometry 塑料圆锥筒、TorusGeometry 死环与 sin() 蚊香盘；
 * - 真实偶极磁力线方程 r = L · sin²θ 3D 发光丝壳 + 多层湍流双极相对论光束 + 脉动激波环 + 紫红电离星云晕。
 */
function buildPulsarPhenomenon(radius) {
  const group = new THREE.Group();
  group.name = 'extreme-wonder:pulsar';
  const sharedTime = { value: 0 };
  const field = getSharedWonderField();

  const coreR = radius * 0.146;
  const coreFx = createStellarSphereMaterial('#ffffff', '#73d9ff', '#164296', 2.8, 'compact');
  const core = new THREE.Mesh(new THREE.SphereGeometry(coreR, 44, 32), coreFx.mat);

  const corona = createAnalyticCoronaShell(coreR, '#58c8ff', { shell: 1.95, strength: 1.38, timeUniform: sharedTime });
  group.add(corona.mesh);

  // 倾斜旋转的磁轴组（磁轴与自转轴成 26° 夹角，再现灯塔扫掠）
  const rotor = new THREE.Group();
  rotor.name = 'Pulsar_MagneticRotor';
  rotor.rotation.order = 'YXZ';
  rotor.rotation.z = 0.45;
  rotor.add(core);
  group.add(rotor);

  // 1) 双极相对论湍流光束（交叉双体积光刃 + 多层噪声纤维 + 指数中心针轴，零硬圆锥边！）
  const jetMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, uField: { value: field } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: NOISE3_GLSL + /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float z = vUv.y;
        float x = vUv.x*2.-1.;
        float travel = z*7. - uTime*.68;
        float curl = fbm3(vec3(x*2., travel, 3.4))-.5;
        float d = abs(x+z*curl*.36);
        float fuzz = fbm3(vec3(x*9. + curl*3.,travel*1.8,1.3));
        float width = (.047+z*.29)*(.40+1.18*fuzz);
        float beam = .27*exp(-d/width) + .16*exp(-d/(width*2.6));
        float along = smoothstep(.0,.065,z) * (1.-smoothstep(.55,.98,z));
        vec3 col = vec3(.12,.49,1.18)*beam*(.32+2.*fuzz*fuzz);
        col += vec3(.56,.87,1.04)*.44*exp(-d*42.-z*3.);
        gl_FragColor = vec4(col, along*(1.-smoothstep(.72,1.,d)));
      }
    `,
  });
  const jetLen = radius * 2.55;
  const jetW = radius * 1.05;
  for (const sign of [-1, 1]) {
    for (let plane = 0; plane < 3; plane += 1) {
      const geo = new THREE.PlaneGeometry(jetW, jetLen);
      geo.translate(0, sign * (jetLen * 0.5 + coreR * 0.35), 0);
      if (sign < 0) {
        const uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - uv.getY(k));
      }
      const blade = new THREE.Mesh(geo, jetMat);
      blade.rotation.y = (plane * Math.PI) / 3;
      rotor.add(blade);
    }
  }

  // 2) 真实三维偶极磁力线丝层（严格遵循 r = L · sin²θ，取代旧版 3 个假圆环）
  const dipoleMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float poleFade = pow(max(0.0, sin(vUv.x * 3.14159265)), 0.85);
        float across = exp(-pow(abs(vUv.y - 0.5) * 3.8, 2.0));
        float stream = 0.55 + 0.45 * sin(vUv.x * 25.1327 - uTime * 4.4);
        vec3 col = mix(vec3(0.24, 0.68, 1.12), vec3(0.76, 0.94, 1.15), stream * across);
        float alpha = clamp(poleFade * across * stream * 0.17, 0.0, 0.26);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const dipoleLayers = [
    { L: radius * 0.95, count: 6, halfW: radius * 0.015 },
    { L: radius * 1.42, count: 8, halfW: radius * 0.018 },
  ];
  for (const layer of dipoleLayers) {
    for (let k = 0; k < layer.count; k += 1) {
      const phi = (k / layer.count) * Math.PI * 2 + (layer.L > radius ? 0.25 : 0);
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const segs = 40;
      const pos = [];
      const uv = [];
      const idx = [];
      for (let i = 0; i <= segs; i += 1) {
        const u = i / segs;
        const theta = 0.24 + u * (Math.PI - 0.48);
        const st = Math.sin(theta), ct = Math.cos(theta);
        const rr = layer.L * st * st;
        const cx = rr * st * cp;
        const cy = rr * ct;
        const cz = rr * st * sp;
        const w = layer.halfW * (0.4 + 0.6 * st);
        // 沿切向方位展开微薄丝带
        pos.push(cx - sp * w, cy, cz + cp * w, cx + sp * w, cy, cz - cp * w);
        uv.push(u, 0, u, 1);
      }
      for (let i = 0; i < segs; i += 1) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      dGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      dGeo.setIndex(idx);
      rotor.add(new THREE.Mesh(dGeo, dipoleMat));
    }
  }

  // 3) 脉冲星赤道脉动激波环 + 紫蓝同步辐射星云晕（彻底淘汰正弦波蚊香盘）
  const windMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, uField: { value: field } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: NOISE3_GLSL + /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = atan(vUv.y, vUv.x);
        vec2 p = vUv * 2.4;
        float flow = fbm3(vec3(p * 1.8, uTime * 0.04));
        float wisps = fbm3(vec3(p * 3.4 + flow * 2.2, -uTime * 0.05));

        // 紫红同步辐射星云底晕
        vec3 plasma = mix(vec3(0.30, 0.18, 0.92), vec3(0.92, 0.24, 0.64), 0.42 + 0.38 * sin(a * 2.0 + flow * 4.0));
        float front = r + .23*(flow-.5) + .18*(wisps-.5);
        float cloud = exp(-sq((front-.46)*3.45));
        float knots = n3(vec3(p*13. + flow*3., wisps*4. + uTime*.015));
        float lace = exp(-abs(.52 - (.36*flow+.44*wisps+.2*knots))*66.);
        vec3 col = plasma * (.12+.96*sq(wisps)+.22*lace) * cloud;
        col += vec3(.13,.43,.83)*exp(-r*6.5)*(.87+.13*sin(uTime*3.1));

        // 脉冲星风同心激波涟漪
        float ripple = r + 0.036 * wisps + 0.02 * sin(a * 4.0 + uTime * 0.45);
        float shock = pow(0.5 + 0.5 * cos(38.0 * ripple - uTime * 2.1), 5.0);
        float ringEnv = exp(-sq((ripple - 0.52) * 4.8)) * smoothstep(0.14, 0.30, r);
        col += vec3(0.24, 0.56, 1.08) * (0.24 + shock * 0.95) * ringEnv * sq(wisps) * 1.9;

        float fade = 1.0 - smoothstep(0.76, 1.0, r);
        col = 1.16 * (1.0 - exp(-col * 1.15));
        gl_FragColor = vec4(col, fade*.83);
      }
    `,
  });
  const eqDisk = new THREE.Mesh(new THREE.PlaneGeometry(radius * 3.6, radius * 3.6), windMat);
  eqDisk.name = 'Pulsar_WindShockDisk';
  eqDisk.rotation.set(Math.PI * 0.22, 0.12, -0.18);
  group.add(eqDisk);

  return {
    group,
    update(time, dt) {
      sharedTime.value = time;
      coreFx.uniforms.uTime.value = time;
      const d = Math.min(0.1, dt || 0.016);
      rotor.rotation.y += d * 0.82;
      eqDisk.rotation.z -= d * 0.018;
    },
    dispose({ sceneOwnsTree = false } = {}) {
      if (!sceneOwnsTree) disposeTreeKeepingSharedTex(group, field);
    },
  };
}

/**
 * 构建红蓝密近吸积双星（对标 wild-flight 双星潮桥电影水准）：
 * - 彻底摒弃固定粗细塑料 TubeGeometry 与正弦波方片；
 * - 高精沸腾红/蓝双星 + 解析无硬边日冕 + 变径螺旋等离子体体积潮桥 + 带盘缘撞击热斑的域扭曲纤维吸积盘。
 */
function buildBinaryAccretionPhenomenon(radius) {
  const group = new THREE.Group();
  group.name = 'extreme-wonder:binary-accretion';
  const sharedTime = { value: 0 };
  const field = getSharedWonderField();

  const orbitPivot = new THREE.Group();
  orbitPivot.rotation.set(0.20, -0.30, 0.06);
  group.add(orbitPivot);

  const redR = radius * 0.54;
  const blueR = radius * 0.23;
  const sep = radius * 1.68;

  const redFx = createStellarSphereMaterial('#ffe494', '#f45e22', '#5c0e06', 0.9, 'convection');
  const redStar = new THREE.Mesh(new THREE.SphereGeometry(redR, 56, 40), redFx.mat);
  redStar.position.set(-sep * 0.40, 0, 0);
  redStar.add(createAnalyticCoronaShell(redR, '#ff6824', { shell: 1.48, strength: 1.18, timeUniform: sharedTime }).mesh);
  orbitPivot.add(redStar);

  const blueFx = createStellarSphereMaterial('#edf8ff', '#62b4ff', '#1646a8', 1.7, 'compact');
  const blueStar = new THREE.Mesh(new THREE.SphereGeometry(blueR, 48, 36), blueFx.mat);
  blueStar.position.set(sep * 0.60, 0, 0);
  blueStar.add(createAnalyticCoronaShell(blueR, '#5ca8ff', { shell: 1.66, strength: 0.96, timeUniform: sharedTime }).mesh);
  orbitPivot.add(blueStar);

  // 1) 伴星多频纤维螺旋吸积盘 + 洛希瓣潮桥撞击盘缘热斑（彻底淘汰 sin 蚊香片）
  const accDiskMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, uField: { value: field } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: NOISE3_GLSL + /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r < 0.24 || r > 1.0) discard;
        float x = (r - 0.24) / 0.76;
        float a = atan(vUv.y, vUv.x);
        float edge = smoothstep(0.0, 0.08, x) * (1.0 - smoothstep(0.82, 1.0, x));
        vec2 dir = normalize(vUv + vec2(0.0001));
        vec3 q = vec3(rot2(-uTime * 0.45 + x * 5.2) * dir, x * 5.5);
        float streaks = fbm3(q * vec3(2.8, 2.8, 7.2));
        float fine = n3(q * vec3(7.5, 7.5, 18.0) + streaks * 1.8);
        float arm = 0.5 + 0.5 * sin(a * 3.0 + x * 12.0 - uTime * 1.8);
        vec3 tint = mix(vec3(0.62, 0.90, 1.18), vec3(0.74, 0.34, 0.94), x);
        float power = (0.42 + 0.54 * arm) * (sq(streaks) * 1.65 + fine * 0.35) * (1.42 - x * 0.72);
        // 潮桥汇入盘缘的灼热撞击热斑
        float hotspot = exp(-length(vUv - vec2(-0.62, 0.28)) * 6.5) * 0.58;
        vec3 col = tint * power * edge + vec3(1.08, 0.88, 0.62) * hotspot * edge;
        col = 1.18 * (1.0 - exp(-col * 1.08));
        gl_FragColor = vec4(col, .78);
      }
    `,
  });
  const accDisk = new THREE.Mesh(new THREE.PlaneGeometry(blueR * 7.8, blueR * 7.8), accDiskMat);
  accDisk.name = 'Binary_AccretionDisk';
  accDisk.rotation.set(Math.PI * 0.22, -0.16, 0.14);
  blueStar.add(accDisk);

  // 2) 变径螺旋等离子体体积潮桥（凌空优美弧拱，从红巨星表层拉出倾泻汇入蓝伴星盘缘热斑）
  const bridgeCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(redStar.position.x + redR * 0.80, redR * 0.08, redR * 0.16),
    new THREE.Vector3(redStar.position.x + redR * 1.56, redR * 0.42, sep * 0.18),
    new THREE.Vector3(blueStar.position.x - blueR * 2.10, redR * 0.36, sep * 0.22),
    new THREE.Vector3(blueStar.position.x - blueR * 1.38, blueR * 0.22, -blueR * 0.45),
  );
  const segs = 72;
  const rSegs = 16;
  const frames = bridgeCurve.computeFrenetFrames(segs, false);
  const bPos = [];
  const bUv = [];
  const bIdx = [];
  const pt = new THREE.Vector3();
  const bn = new THREE.Vector3();
  const bb = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    bridgeCurve.getPointAt(u, pt);
    bn.copy(frames.normals[i]);
    bb.copy(frames.binormals[i]);
    // 起点宽阔拉丝 -> 鞍点自然收细 -> 撞击盘缘展宽
    const rad = radius * (0.068 + 0.088 * (1 - Math.sin(Math.PI * u) * 0.42) + 0.052 * u);
    for (let j = 0; j <= rSegs; j += 1) {
      const v = j / rSegs;
      const a = v * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      bPos.push(
        pt.x + (bn.x * ca + bb.x * sa) * rad,
        pt.y + (bn.y * ca + bb.y * sa) * rad,
        pt.z + (bn.z * ca + bb.z * sa) * rad,
      );
      bUv.push(u, v);
    }
  }
  const stride = rSegs + 1;
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < rSegs; j += 1) {
      const a = i * stride + j;
      const c = a + stride;
      bIdx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const bridgeGeo = new THREE.BufferGeometry();
  bridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bridgeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
  bridgeGeo.setIndex(bIdx);
  bridgeGeo.computeVertexNormals();

  const bridgeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, uField: { value: field } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: NOISE3_GLSL + /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float ndv = abs(dot(normalize(vNormalW), viewDir));
        float softVol = pow(ndv, 1.45);
        float u = vUv.x;
        float ang = vUv.y * 6.2831853;
        float flow = fbm3(vec3(u * 9.0 - uTime * 0.78, cos(ang + u * 5.0) * 1.35, sin(ang + u * 5.0) * 1.35));
        float filament = smoothstep(0.22, 0.86, flow);
        float ends = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.78, 1.0, u));
        vec3 col = mix(vec3(1.10, 0.42, 0.10), vec3(0.50, 0.86, 1.24), smoothstep(0.22, 0.88, u));
        col += vec3(0.65, 0.56, 0.32) * pow(ndv, 2.0) * filament;
        float alpha = clamp(softVol * ends * (0.34 + 0.72 * filament), 0.0, 0.94);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * (.24 + .34*filament), alpha);
      }
    `,
  });
  const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
  bridgeMesh.name = 'Binary_PlasmaTidalBridge';
  orbitPivot.add(bridgeMesh);

  return {
    group,
    update(time, dt) {
      sharedTime.value = time;
      redFx.uniforms.uTime.value = time;
      blueFx.uniforms.uTime.value = time;
      orbitPivot.rotation.y += Math.min(0.1, dt || 0.016) * 0.10;
    },
    dispose({ sceneOwnsTree = false } = {}) {
      if (!sceneOwnsTree) disposeTreeKeepingSharedTex(group, field);
    },
  };
}

/**
 * 构建卡尔达肖夫 II 戴森双弧阵列奇观（高精沸腾恒星 + 解析无硬边日冕 + 双弧星港同源四层八弧巨构）
 */
function buildDysonPhenomenon(radius) {
  const group = new THREE.Group();
  group.name = 'extreme-wonder:dyson-array';
  const sharedTime = { value: 0 };
  const field = getSharedWonderField();

  const starR = radius * 0.62;
  const starFx = createStellarSphereMaterial('#fff8e2', '#f7b448', '#8a320b', 1.1, 'convection');
  const star = new THREE.Mesh(new THREE.SphereGeometry(starR, 56, 40), starFx.mat);
  star.add(createAnalyticCoronaShell(starR, '#ff9f42', { shell: 1.46, strength: 1.12, timeUniform: sharedTime }).mesh);
  group.add(star);

  const dyson = createElysanthemDysonArray(THREE, { baseRadius: 230, beamHeight: 680 });
  const scaleFactor = (radius * 1.05) / 230;
  dyson.group.scale.setScalar(scaleFactor);
  group.add(dyson.group);

  const starLight = new THREE.PointLight(0xffcb82, 2.8, radius * 6.5, 1.35);
  const rimLight = new THREE.PointLight(0x78beff, 1.25, radius * 6.0, 1.5);
  rimLight.position.set(-radius * 1.9, radius * 1.3, radius * 1.8);
  group.add(starLight, rimLight);

  return {
    group,
    update(time, dt) {
      sharedTime.value = time;
      starFx.uniforms.uTime.value = time;
      dyson.update(dt || 0.016);
    },
    dispose({ sceneOwnsTree = false } = {}) {
      dyson.dispose();
      if (!sceneOwnsTree) disposeTreeKeepingSharedTex(star, field);
    },
  };
}

// The flight and chart use the same density, colour fronts and pulsar wind.
// Here the two emission fronts live on opposite sides of a bent ellipsoid.
// Geometry gives orbiting observers parallax without rotating a texture at them.
function buildSupernovaNebulaPhenomenon(radius) {
  const group = new THREE.Group();
  group.name = 'extreme-wonder:supernova-nebula';
  const field = getSharedWonderField();
  const seconds = { value: 0 };
  const uniforms = { seconds, field: { value: field }, band: { value: 0 } };
  // Bake the emitting surface into positions so culling, picking and rendering
  // agree. Keep the original unit directions as material coordinates.
  const ejecta = new THREE.SphereGeometry(1, 72, 48);
  const points = ejecta.getAttribute('position');
  ejecta.setAttribute('shellCoord', points.clone());
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i) * 2.32, y = points.getY(i) * 1.92;
    const stretch = 1 + .085 * Math.sin(y*4 + x*2) * Math.sin(x*3.1 - y);
    const z = points.getZ(i)*.70 + .11 * Math.sin(5*x + 1.7*y) * Math.sin(4.2*y - x);
    points.setXYZ(i, x*stretch, y*stretch, z);
  }
  ejecta.computeBoundingSphere();
  const gas = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    premultipliedAlpha: true,
    vertexShader: /* glsl */ `
      attribute vec3 shellCoord;
      varying vec3 vShell;
      void main() {
        vShell = shellCoord;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: remnantField + /* glsl */ `
      varying vec3 vShell;
      void main() {
        vec3 s = normalize(vShell);
        float edge = smoothstep(.04, .48, abs(s.z));
        if (edge < .001) discard;
        bool front = s.z > 0.;
        vec2 q = s.xy * vec2(2.32, 1.92) / (front ? 1.08 : 1.65);
        float r = length(q);
        if (r > 2.05) discard;
        vec3 emission = shell(q, front ? 2.64 : 7.19, front ? .58 : -.56);
        float radiusFade = edge*(1.-smoothstep(1.48,2.05,r));
        float optical = (front ? .15 : .68) * exp(-.77*r*r);
        // Emission and extinction are independent. Multiplying faint light by
        // its own brightness a second time erases the material between threads.
        vec3 light = 1.12*(1.-exp(-emission*(front ? .53 : .61)));
        gl_FragColor = vec4(light, optical)*radiusFade;
      }`,
  });
  const cloud = new THREE.Mesh(ejecta, gas);
  cloud.name = 'M1_Ejecta';
  cloud.scale.setScalar(radius);
  group.add(cloud);

  const engine = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vPlane;
      void main() {
        vPlane = 2.*uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: remnantField + /* glsl */ `
      varying vec2 vPlane;
      void main() {
        vec2 q = vPlane * 1.09;
        float fade = 1. - smoothstep(.72, 1.08, length(q));
        float windGain = band == 3. ? 1.45 : (band == 0. ? 1.0 : 0.0);
        float flareGain = (band == 1. || band == 2.) ? 0.14 : 1.0;
        vec3 light = wind(q)*.96*windGain + flare(q*.41,vec3(.27,.80,1.18),.36*flareGain);
        gl_FragColor = vec4(1.12*(1.-exp(-light)), fade);
      }`,
  });
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(3.1*radius, 3.1*radius), engine);
  wind.name = 'Nebula_PulsarWindTorus';
  wind.rotation.set(.19, -.17, .02);
  wind.renderOrder = 1;
  group.add(wind);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xe4faff, toneMapped: false, transparent: true, opacity: 1 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * .017, 24, 16), coreMat);
  core.name = 'M1_CompactSource';
  group.add(core);
  function setBand(nextBand) {
    const n = Number(nextBand);
    const b = Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0;
    uniforms.band.value = b;
    coreMat.opacity = (b === 1 || b === 2) ? 0.16 : 1;
    return b;
  }
  return {
    group,
    setBand,
    getBand: () => uniforms.band.value,
    update(time) { seconds.value = time; },
    dispose({ sceneOwnsTree = false } = {}) {
      if (!sceneOwnsTree) disposeTreeKeepingSharedTex(group, field);
    },
  };
}

/**
 * 构建苍穹白玉星门圣殿（直接复用深空探索同源 ancient-stargate.glb + 同源清透量子能量膜）
 */
function buildAncientStargatePhenomenon(radius) {
  const stargate = createSharedStargateAsset({
    radius: radius * 1.14,
    accentColor: 0x8cd8ff,
    goldColor: 0xffe09e,
    opacityScale: 1.12,
    pearlEmissive: 0.96,
    pearlEnv: 1.52,
    includeLight: true,
  });
  stargate.group.name = 'extreme-wonder:ancient-stargate';
  return {
    group: stargate.group,
    update(time, dt) {
      stargate.update(time, dt, 0);
    },
    dispose() {
      stargate.dispose();
    },
  };
}

/**
 * 统一入口：根据 phenomenon 标识构建 6 类极端宇宙奇观（可同时用于恒星系总览与超级巨无霸近轨）
 */
export function createExtremeStarPhenomenon(phenomenon, radius = 8) {
  const safeR = Math.max(1, Number(radius) || 8);
  if (phenomenon === 'black-hole') {
    const bh = createRelativisticBlackHole(safeR * 0.59, safeR * 2.16);
    bh.group.name = 'extreme-wonder:black-hole';
    return {
      group: bh.group,
      update(time) {
        bh.clockUniform.value = time;
      },
      dispose({ sceneOwnsTree = false } = {}) {
        if (!sceneOwnsTree) disposeTreeKeepingSharedTex(bh.group, getSharedWonderField());
      },
    };
  }
  if (phenomenon === 'pulsar') return buildPulsarPhenomenon(safeR);
  if (phenomenon === 'binary-accretion') return buildBinaryAccretionPhenomenon(safeR);
  if (phenomenon === 'dyson-array') return buildDysonPhenomenon(safeR);
  if (phenomenon === 'supernova-nebula') return buildSupernovaNebulaPhenomenon(safeR);
  if (phenomenon === 'ancient-stargate') return buildAncientStargatePhenomenon(safeR);
  return null;
}

/**
 * 构建近轨 3D 奇观观测信标（严格对齐《ELYSANTHEM 的弧面、留白与光》双弧信标与共鸣点规范）：
 * - 两片长短错层的收尖竖向珠白双弧 + 深海蓝遮光凹槽（#071526 强光下不发白失辨）+ 内唇香槟金细线，中央 100% 镂空留白；
 * - 双弧内侧嵌置一对带遮光背衬的收尖状态光标：未发现时暖香槟金轻缓斜摆、扫描中冰蓝收拢对齐、已归档静青竖稳贴合。
 */
function beaconFinish(color, highlight, gloss, rim) {
  // One program for the three finishes. The small navigation arcs need a
  // stable highlight over both space and bright clouds, independent of IBL.
  return new THREE.ShaderMaterial({
    name: 'OrbitBeaconSilk',
    uniforms: {
      body: { value: new THREE.Color(color) },
      glint: { value: new THREE.Color(highlight) },
      gloss: { value: gloss },
      rim: { value: rim },
    },
    vertexShader: /* glsl */ `
      varying vec3 N, V;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        N = normalMatrix * normal;
        V = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 N, V;
      uniform vec3 body, glint;
      uniform float gloss, rim;
      void main() {
        vec3 n = normalize(N), v = normalize(V);
        vec3 r = reflect(-v, n);
        float edge = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
        float sky = smoothstep(-.9, .95, dot(n, normalize(vec3(-.56, .8, .42))));
        float band = 1. - smoothstep(.0, .32, abs(dot(r, normalize(vec3(.28, .72, .62))) - .45));
        float key = pow(max(0., dot(r, normalize(vec3(-.62, .41, .66)))), gloss);
        vec3 silk = body * mix(vec3(.27, .36, .55), vec3(1.12, 1.06, .96), sky);
        vec3 reflected = glint * (.32 * band + .85 * key + rim * edge);
        gl_FragColor = vec4(silk + reflected, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createOrbitWonderBeacon({ accentHex = '#e8c987', radius = 32 } = {}) {
  const group = new THREE.Group();
  group.name = 'grand-orbit-wonder-beacon';
  const r = Math.max(4, Number(radius) || 32);

  function buildBeaconArcGeometry(arcR, spanRad, maxW, maxT, segs = 32) {
    const pos = [];
    const idx = [];
    const sides = 8;
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const a = (t - 0.5) * spanRad;
      const s = Math.sin(Math.PI * t);
      const hw = maxW * (0.06 + 0.94 * (s ** 0.68));
      const ht = maxT * (0.08 + 0.92 * (s ** 0.52));
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j < sides; j += 1) {
        const phi = (j / sides) * Math.PI * 2;
        const rr = arcR + Math.cos(phi) * hw;
        const zz = Math.sin(phi) * ht;
        pos.push(rr * ca, rr * sa, zz);
      }
    }
    for (let i = 0; i < segs; i += 1) {
      for (let j = 0; j < sides; j += 1) {
        const a = i * sides + j;
        const b = i * sides + ((j + 1) % sides);
        const c = b + sides;
        const d = a + sides;
        // Sweep along the arc first so the normals face the outside of the lip.
        idx.push(a, d, c, a, c, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const palette = ELYSANTHEM_PALETTE;
  const pearlMat = beaconFinish(palette.pearlColor, 0xfff1de, 30, .32);
  const recessMat = beaconFinish(palette.azureGlassColor, 0x5487b8, 64, .4);
  const goldMat = beaconFinish(palette.goldColor, palette.goldLiteColor, 45, .55);

  const frameGroup = new THREE.Group();
  frameGroup.name = 'Beacon_TwinArcFrame';
  for (const [idx, side, span, zShift, scaleR] of [
    [0, 1, Math.PI * 0.56, r * 0.08, 1.0],
    [1, -1, Math.PI * 0.44, -r * 0.08, 0.94],
  ]) {
    const wing = new THREE.Group();
    wing.rotation.z = side > 0 ? 0 : Math.PI;
    wing.position.z = zShift;

    const mainArc = new THREE.Mesh(
      buildBeaconArcGeometry(r * scaleR, span, r * 0.052, r * 0.032, 30),
      pearlMat,
    );
    mainArc.name = `Beacon_PearlArc_${idx}`;

    const recessArc = new THREE.Mesh(
      buildBeaconArcGeometry(r * (scaleR - 0.055), span * 0.88, r * 0.024, r * 0.022, 24),
      recessMat,
    );

    const goldArc = new THREE.Mesh(
      buildBeaconArcGeometry(r * (scaleR - 0.072), span * 0.72, r * 0.011, r * 0.011, 22),
      goldMat,
    );

    wing.add(mainArc, recessArc, goldArc);
    frameGroup.add(wing);
  }
  group.add(frameGroup);

  const cursorMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.94,
    toneMapped: false,
  });
  const backingMat = new THREE.MeshBasicMaterial({
    color: 0x071526,
    transparent: true,
    opacity: 0.88,
  });
  const cursorPivot = new THREE.Group();
  cursorPivot.name = 'Beacon_StateCursors';
  const cursorGeo = buildBeaconArcGeometry(r * 0.74, Math.PI * 0.24, r * 0.016, r * 0.014, 18);
  const backingGeo = buildBeaconArcGeometry(r * 0.74, Math.PI * 0.26, r * 0.028, r * 0.008, 18);
  for (const side of [-1, 1]) {
    const holder = new THREE.Group();
    holder.rotation.z = side > 0 ? 0 : Math.PI;
    const back = new THREE.Mesh(backingGeo, backingMat);
    back.position.z = -r * 0.016;
    const slit = new THREE.Mesh(cursorGeo, cursorMat);
    holder.add(back, slit);
    cursorPivot.add(holder);
  }
  group.add(cursorPivot);

  const pulseMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.96, r * 1.01, 64), pulseMat);
  pulseRing.name = 'Beacon_ScanWave';
  group.add(pulseRing);

  const baseColor = new THREE.Color(accentHex);
  const scanColor = new THREE.Color('#7ce4ff');
  const doneColor = new THREE.Color('#7ee8c4');

  let stateDiscovered = false;
  let stateScanning = false;
  let stateProgress = 0;

  function setState({ discovered = false, scanning = false, scanProgress = 0 } = {}) {
    stateDiscovered = Boolean(discovered);
    stateScanning = Boolean(scanning);
    stateProgress = Math.max(0, Math.min(1, Number(scanProgress) || 0));
    if (stateScanning) {
      _tmpColor.copy(baseColor).lerp(scanColor, 0.65 + stateProgress * 0.35);
      cursorMat.color.copy(_tmpColor);
      pulseMat.color.copy(scanColor);
    } else if (stateDiscovered) {
      cursorMat.color.copy(doneColor);
      pulseMat.color.copy(doneColor);
    } else {
      cursorMat.color.copy(baseColor);
      pulseMat.color.copy(baseColor);
    }
  }

  function update(time, dt = 0.016) {
    const safeDt = Math.min(0.1, Math.max(0, dt || 0.016));
    if (stateScanning) {
      frameGroup.rotation.y += safeDt * 0.55;
      cursorPivot.rotation.z = (1 - stateProgress) * 0.42 * Math.sin(time * 9.5);
      cursorPivot.scale.setScalar(1.0 + (1 - stateProgress) * 0.10);
      pulseRing.visible = true;
      pulseRing.scale.setScalar(1.36 - stateProgress * 0.52);
      pulseMat.opacity = 0.48 + 0.22 * Math.sin(time * 14.0);
      cursorMat.opacity = 0.98;
    } else if (stateDiscovered) {
      frameGroup.rotation.y += safeDt * 0.06;
      cursorPivot.rotation.z = 0;
      cursorPivot.scale.setScalar(1.06);
      pulseRing.visible = false;
      pulseMat.opacity = 0.0;
      cursorMat.opacity = 0.72;
    } else {
      frameGroup.rotation.y += safeDt * 0.16;
      cursorPivot.rotation.z = Math.PI * 0.22 + Math.sin(time * 1.45) * 0.18;
      cursorPivot.scale.setScalar(0.96 + 0.03 * Math.sin(time * 2.1));
      pulseRing.visible = false;
      pulseMat.opacity = 0.0;
      cursorMat.opacity = 0.88 + 0.10 * Math.sin(time * 2.2);
    }
  }

  function dispose() {
    disposeTreeKeepingSharedTex(group, null);
  }

  return { group, setState, update, dispose };
}
