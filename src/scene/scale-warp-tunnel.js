import * as THREE from 'three';

/**
 * ATLAS DRIFT 跨尺度无缝穿越星尘流光隧道 + 对数尺度连续标尺插值器
 * 用于消除 11 层宇宙尺度切换时的硬切割裂感：
 * 0 宇宙网 -> 1 巨引源 -> 2 拉尼亚凯亚 -> 3 本超星系团 -> 4 本星系群 ->
 * 5 银河系 -> 10(5B) 猎户臂 -> 6 太阳邻域 -> 7 恒星系 -> 8 太阳系 -> 9 行星地表
 */

const METERS_PER_KM = 1000;
const METERS_PER_AU = 1.495978707e11;
const METERS_PER_LY = 9.4607304725808e15;

const SUPERSCRIPT_DIGITS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

// 模块级预分配临时对象（热路径 update 严格 0 每帧 GC）
const _camWorldPos = new THREE.Vector3();
const _camWorldQuat = new THREE.Quaternion();
const _tmpColor = new THREE.Color();

/** 无 sin D3D11 X4000 安全 GLSL 伪随机哈希 */
const GLSL_TUNNEL_NOISE = /* glsl */ `
float safePow(float baseVal, float expVal) {
  return pow(max(baseVal, 0.0001), expVal);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toSuperscript(expInt) {
  const str = String(Math.abs(expInt));
  let out = expInt < 0 ? '⁻' : '';
  for (let i = 0; i < str.length; i += 1) {
    out += SUPERSCRIPT_DIGITS[Number(str[i])] || str[i];
  }
  return out;
}

/**
 * 构造星尘流线束几何体（沿局部 -Z 方向铺设的立体星尘速度线片）
 */
function buildWarpStreaksGeometry(streakCount, radiusInner, radiusOuter, tunnelLen) {
  const count = Math.max(24, Math.floor(streakCount));
  const rand = createSeededRandom(0x8fd8ff);

  const positions = new Float32Array(count * 4 * 3);
  const normals = new Float32Array(count * 4 * 3);
  const streakMeta = new Float32Array(count * 4 * 4); // angle, radius, zPhase, speedSeed
  const cornerAttr = new Float32Array(count * 4 * 2); // uAlong (0..1), vAcross (-1..1)
  const indices = new Uint32Array(count * 6);

  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2.0;
    const rNorm = Math.pow(rand(), 0.72);
    const radius = radiusInner + (radiusOuter - radiusInner) * rNorm;
    const zPhase = rand();
    const speedSeed = 0.65 + rand() * 0.95;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const baseV = i * 4;
    const corners = [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1],
    ];

    for (let k = 0; k < 4; k += 1) {
      const vIdx = baseV + k;
      const p3 = vIdx * 3;
      const p4 = vIdx * 4;
      const p2 = vIdx * 2;

      positions[p3] = cosA * radius;
      positions[p3 + 1] = sinA * radius;
      positions[p3 + 2] = -zPhase * tunnelLen;

      normals[p3] = -cosA;
      normals[p3 + 1] = -sinA;
      normals[p3 + 2] = 0;

      streakMeta[p4] = angle;
      streakMeta[p4 + 1] = radius;
      streakMeta[p4 + 2] = zPhase;
      streakMeta[p4 + 3] = speedSeed;

      cornerAttr[p2] = corners[k][0];
      cornerAttr[p2 + 1] = corners[k][1];
    }

    const iBase = i * 6;
    indices[iBase] = baseV;
    indices[iBase + 1] = baseV + 1;
    indices[iBase + 2] = baseV + 2;
    indices[iBase + 3] = baseV;
    indices[iBase + 4] = baseV + 2;
    indices[iBase + 5] = baseV + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aStreakMeta', new THREE.BufferAttribute(streakMeta, 4));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(cornerAttr, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * 创建跨尺度无缝穿越 3D 星尘流光隧道
 * @param {THREE.Object3D|null} [parent] - 可选父节点，自动挂载 group
 * @param {object} [options]
 * @param {number} [options.radius=7.5] - 隧道外环半径
 * @param {number} [options.length=56] - 隧道纵深长度
 * @param {number} [options.streakCount=220] - 立体速度线流数量
 * @param {string} [options.colorHex='#8fd8ff'] - 默认能量主色调
 */
export function createScaleWarpTunnel(parent, options = {}) {
  const tunnelRadius = Math.max(1.0, Number(options.radius) || 7.5);
  const tunnelLength = Math.max(10.0, Number(options.length) || 56.0);
  const streakCount = Math.max(24, Math.floor(Number(options.streakCount) || 220));
  const initialColor = new THREE.Color(options.colorHex || '#8fd8ff');

  const group = new THREE.Group();
  group.name = 'ScaleWarpTunnel';
  group.visible = false;
  if (parent && typeof parent.add === 'function') {
    parent.add(group);
  }

  // A. 外层圆锥形星云流光光幕壳体（沿相机 -Z 轴向前伸展，中心保持绝对净空）
  const shellGeo = new THREE.CylinderGeometry(
    tunnelRadius * 1.15,
    tunnelRadius * 0.48,
    tunnelLength,
    48,
    4,
    true
  );
  // 将圆柱默认 Y 轴转至局部 -Z 方向（近端在 -2.5，远端在 -2.5 - tunnelLength）
  shellGeo.rotateX(Math.PI * 0.5);
  shellGeo.translate(0, 0, -tunnelLength * 0.5 - 2.2);

  const shellMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uDirection: { value: 1 },
      uColor: { value: initialColor.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uDirection;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      ${GLSL_TUNNEL_NOISE}

      void main() {
        float depthU = clamp(vUv.y, 0.0, 1.0);
        float angleU = vUv.x * 6.2831853;

        // 彻底摒弃粗糊灰白烟雾筒：仅在外环极远边缘保留几乎不可察觉的深蓝/微金空间细丝，确保中心与底色漆黑澄澈
        float flowOffset = uTime * (1.6 + 2.4 * uIntensity) * uDirection;
        vec2 coordA = vec2(cos(angleU) * 6.4 + sin(angleU) * 3.2, depthU * 12.0 + flowOffset);
        vec2 coordB = vec2(sin(angleU * 3.0) * 8.2, depthU * 22.0 + flowOffset * 1.5);

        float rib = safePow(0.5 + 0.5 * sin(angleU * 28.0 + noise2(coordA * 1.6) * 2.4), 6.0);
        float fine = smoothstep(0.66, 0.98, noise2(coordA) * 0.55 + noise2(coordB) * 0.45);
        float filament = rib * fine;

        // 仅在近端外沿透出极轻微冷色细丝，绝不产生任何灰白烟雾团
        float depthFade = smoothstep(0.04, 0.24, depthU) * smoothstep(0.76, 0.28, depthU);
        float alpha = clamp(filament * depthFade * uIntensity * 0.068, 0.0, 0.075);
        if (alpha < 0.004) {
          discard;
        }

        vec3 deepSpaceBlue = vec3(0.24, 0.48, 0.86);
        vec3 col = mix(deepSpaceBlue, uColor * 0.82, 0.48);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.BackSide,
  });

  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.name = 'ScaleWarpShell';
  shellMesh.frustumCulled = false;
  shellMesh.renderOrder = 998;
  group.add(shellMesh);

  // B. 极纤细立体多普勒星尘细针（扩宽中央净空、消除旧版粗白牙签感）
  const streaksGeo = buildWarpStreaksGeometry(
    streakCount,
    tunnelRadius * 0.56,
    tunnelRadius * 1.22,
    tunnelLength
  );
  const streaksMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uDirection: { value: 1 },
      uTunnelLength: { value: tunnelLength },
      uColor: { value: initialColor.clone() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aStreakMeta;
      attribute vec2 aCorner;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uDirection;
      uniform float uTunnelLength;
      varying vec2 vCorner;
      varying float vDepthNorm;
      varying float vSpeedSeed;

      void main() {
        float angle = aStreakMeta.x;
        float radius = aStreakMeta.y;
        float zPhase = aStreakMeta.z;
        float speedSeed = aStreakMeta.w;

        vCorner = aCorner;
        vSpeedSeed = speedSeed;

        // 沿隧道循环高速推进：direction = +1 向近端(-2)冲来，-1 向远端退去
        float travel = fract(zPhase - uTime * speedSeed * (0.95 + 1.85 * uIntensity) * uDirection);
        vDepthNorm = travel;

        float zHead = -2.4 - travel * uTunnelLength;
        float streakLen = (2.2 + 9.5 * uIntensity) * speedSeed;
        float zSample = zHead - (1.0 - aCorner.x) * streakLen * uDirection;

        // 越靠近镜头四周径向略张开，增强立体纵深透视感
        float perspSpread = mix(0.68, 1.24, 1.0 - travel);
        float radialR = radius * perspSpread;

        vec3 radDir = vec3(cos(angle), sin(angle), 0.0);
        vec3 sideTan = vec3(-sin(angle), cos(angle), 0.0);
        // 收细为精致星光细针，彻底杜绝白色粗塑料棍观感
        float halfWidth = 0.011 + 0.013 * uIntensity;

        vec3 localPos = radDir * radialR + sideTan * (aCorner.y * halfWidth) + vec3(0.0, 0.0, zSample);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vCorner;
      varying float vDepthNorm;
      varying float vSpeedSeed;

      ${GLSL_TUNNEL_NOISE}

      void main() {
        float along = clamp(vCorner.x, 0.0, 1.0);
        float across = abs(vCorner.y);

        float headProfile = smoothstep(0.0, 0.82, along) * smoothstep(1.0, 0.88, along);
        float crossProfile = exp(-across * across * 6.5);
        float depthEnv = smoothstep(0.0, 0.16, vDepthNorm) * smoothstep(1.0, 0.72, vDepthNorm);

        vec3 tintBlue = vec3(0.64, 0.84, 1.0);
        vec3 tintWarm = vec3(1.0, 0.84, 0.62);
        vec3 col = mix(mix(tintBlue, uColor, 0.45), tintWarm, smoothstep(1.15, 1.55, vSpeedSeed) * 0.48);
        col = mix(col, vec3(0.94, 0.97, 1.0), headProfile * 0.36);

        float alpha = clamp(headProfile * crossProfile * depthEnv * uIntensity * 0.62, 0.0, 0.72);
        if (alpha < 0.004) {
          discard;
        }
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const streaksMesh = new THREE.Mesh(streaksGeo, streaksMat);
  streaksMesh.name = 'ScaleWarpStreaks';
  streaksMesh.frustumCulled = false;
  streaksMesh.renderOrder = 999;
  group.add(streaksMesh);

  let clock = 0;
  let currentIntensity = 0;
  let targetIntensity = 0;
  let autoPulseTimer = 0;
  let autoPulseDuration = 0;
  let direction = 1;
  let disposed = false;

  /**
   * 触发一次跨尺度穿越脉冲效果
   * @param {number} [dir=1] - 穿越方向：+1 深入下级尺度，-1 跃迁回宏观尺度
   * @param {string} [colorHex='#8fd8ff'] - 光流色调
   */
  function trigger(dir = 1, colorHex = '#8fd8ff') {
    if (disposed) return;
    direction = dir >= 0 ? 1 : -1;
    _tmpColor.set(colorHex || '#8fd8ff');
    shellMat.uniforms.uColor.value.copy(_tmpColor);
    streaksMat.uniforms.uColor.value.copy(_tmpColor);
    shellMat.uniforms.uDirection.value = direction;
    streaksMat.uniforms.uDirection.value = direction;

    autoPulseDuration = 1.15;
    autoPulseTimer = 0.001;
    currentIntensity = Math.max(currentIntensity, 0.35);
    targetIntensity = 1.0;
    shellMat.uniforms.uIntensity.value = currentIntensity;
    streaksMat.uniforms.uIntensity.value = currentIntensity;
    group.visible = true;
  }

  /**
   * 手动/进度条直接设定穿越强度（0..1）；当设为 0 时立即隐藏以保持零开销
   */
  function setIntensity(v) {
    if (disposed) return;
    const clamped = typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : 0;
    autoPulseTimer = 0;
    autoPulseDuration = 0;
    targetIntensity = clamped;
    currentIntensity = clamped;
    shellMat.uniforms.uIntensity.value = clamped;
    streaksMat.uniforms.uIntensity.value = clamped;
    group.visible = clamped > 0.005;
  }

  /**
   * 每帧同步相机位姿与流光强度（0 每帧 GC）
   */
  function update(dt, camera) {
    if (disposed) return;
    const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;

    if (autoPulseTimer > 0 && autoPulseDuration > 0) {
      autoPulseTimer += safeDt;
      const p = clamp(autoPulseTimer / autoPulseDuration, 0, 1);
      // 0 -> 0.22 快速升至 1.0，0.22 -> 1.0 平滑消退归零
      if (p < 0.22) {
        currentIntensity = clamp(p / 0.22, 0.35, 1.0);
      } else {
        const tail = (p - 0.22) / 0.78;
        currentIntensity = (1.0 - tail) * (1.0 - tail);
      }
      if (p >= 1.0) {
        autoPulseTimer = 0;
        autoPulseDuration = 0;
        currentIntensity = 0;
        targetIntensity = 0;
      }
    } else if (Math.abs(targetIntensity - currentIntensity) > 1e-4) {
      currentIntensity += (targetIntensity - currentIntensity) * (1 - Math.exp(-10.0 * safeDt));
    }

    if (currentIntensity <= 0.005) {
      currentIntensity = 0;
      shellMat.uniforms.uIntensity.value = 0;
      streaksMat.uniforms.uIntensity.value = 0;
      group.visible = false;
      return;
    }

    group.visible = true;
    clock += safeDt;
    shellMat.uniforms.uTime.value = clock;
    shellMat.uniforms.uIntensity.value = currentIntensity;
    streaksMat.uniforms.uTime.value = clock;
    streaksMat.uniforms.uIntensity.value = currentIntensity;

    // 同步相机世界坐标与朝向（0 每帧堆分配）
    if (camera) {
      if (typeof camera.getWorldPosition === 'function' && typeof camera.getWorldQuaternion === 'function') {
        camera.updateMatrixWorld(true);
        camera.getWorldPosition(_camWorldPos);
        camera.getWorldQuaternion(_camWorldQuat);
        group.position.copy(_camWorldPos);
        group.quaternion.copy(_camWorldQuat);
      } else {
        if (camera.position) group.position.copy(camera.position);
        if (camera.quaternion) group.quaternion.copy(camera.quaternion);
      }
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    if (group.parent) {
      group.parent.remove(group);
    }
    shellGeo.dispose();
    shellMat.dispose();
    streaksGeo.dispose();
    streaksMat.dispose();
  }

  return {
    group,
    trigger,
    setIntensity,
    update,
    dispose,
  };
}

// ---------------------------------------------------------------------------
// 对数尺度连续标尺插值器 (formatCosmicScaleReadout)
// ---------------------------------------------------------------------------

/** 11 层宇宙尺度物理量级定义（startM -> endM 沿推进方向递减） */
const COSMIC_SCALE_TABLE = Object.freeze({
  0: {
    title: '宇宙网',
    subtitle: '可观测宇宙 · 大尺度纤维网络',
    startM: 4.6e10 * METERS_PER_LY,
    endM: 1.0e9 * METERS_PER_LY,
  },
  1: {
    title: '巨引源',
    subtitle: '超星系团本动速度流汇区',
    startM: 5.2e8 * METERS_PER_LY,
    endM: 2.5e8 * METERS_PER_LY,
  },
  2: {
    title: '拉尼亚凯亚',
    subtitle: '拉尼亚凯亚超星系团引力盆地',
    startM: 5.2e8 * METERS_PER_LY,
    endM: 1.6e8 * METERS_PER_LY,
  },
  3: {
    title: '本超星系团',
    subtitle: '室女座超星系团 · 室女-长蛇结构',
    startM: 1.1e8 * METERS_PER_LY,
    endM: 3.3e7 * METERS_PER_LY,
  },
  4: {
    title: '本星系群',
    subtitle: '银河系与仙女座 M31 引力群',
    startM: 1.0e7 * METERS_PER_LY,
    endM: 2.5e6 * METERS_PER_LY,
  },
  5: {
    title: '银河系',
    subtitle: '银盘与银心黑洞 Sgr A*',
    startM: 1.0e5 * METERS_PER_LY,
    endM: 2.6e4 * METERS_PER_LY,
  },
  10: {
    title: '猎户臂',
    subtitle: '猎户-天鹅座旋臂与本地泡',
    startM: 1.0e4 * METERS_PER_LY,
    endM: 1.0e3 * METERS_PER_LY,
  },
  6: {
    title: '太阳邻域',
    subtitle: '26 光年近邻恒星圈',
    startM: 26 * METERS_PER_LY,
    endM: 4.2 * METERS_PER_LY,
  },
  7: {
    title: '恒星系',
    subtitle: '系外恒星与行星系统轨道域',
    startM: 120 * METERS_PER_AU,
    endM: 0.5 * METERS_PER_AU,
  },
  8: {
    title: '太阳系',
    subtitle: '日球层与八大行星公转轨道',
    startM: 40 * METERS_PER_AU,
    endM: 1.0 * METERS_PER_AU,
  },
  9: {
    title: '行星地表',
    subtitle: '近轨大气进近与地表尺度',
    startM: 12000 * METERS_PER_KM,
    endM: 1.2 * METERS_PER_KM,
  },
});

function formatScientificLy(ly) {
  let exp = Math.floor(Math.log10(ly));
  let mantissa = ly / Math.pow(10, exp);
  if (mantissa >= 9.95) {
    mantissa /= 10;
    exp += 1;
  }
  return `${mantissa.toFixed(1)} × 10${toSuperscript(exp)} ly`;
}

function formatDistanceLabel(meters) {
  const ly = meters / METERS_PER_LY;
  if (ly >= 1000) {
    return formatScientificLy(ly);
  }
  if (ly >= 1.0) {
    return `${ly >= 10 ? ly.toFixed(1) : ly.toFixed(2)} ly`;
  }
  const au = meters / METERS_PER_AU;
  if (au >= 0.05) {
    return `${au >= 10 ? au.toFixed(1) : au.toFixed(2)} AU`;
  }
  const km = meters / METERS_PER_KM;
  if (km >= 1.0) {
    return km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
  }
  return `${Math.max(1, Math.round(meters))} m`;
}

/**
 * 计算当前跨尺度穿越的连续对数尺度读数与中文阶段标题
 * @param {number|string} scaleId - 尺度 ID（0..10 或 '5B'）
 * @param {number} [progress01=0] - 当前尺度内部推进进度（0..1）
 */
export function formatCosmicScaleReadout(scaleId, progress01 = 0) {
  let normId = 8;
  if (scaleId === '5B' || scaleId === '5b') {
    normId = 10;
  } else {
    const num = Number(scaleId);
    if (Number.isInteger(num) && COSMIC_SCALE_TABLE[num]) {
      normId = num;
    }
  }

  const p = typeof progress01 === 'number' && Number.isFinite(progress01) ? clamp(progress01, 0, 1) : 0;
  const entry = COSMIC_SCALE_TABLE[normId];

  const logStart = Math.log(entry.startM);
  const logEnd = Math.log(entry.endM);
  const meters = Math.exp(logStart + (logEnd - logStart) * p);
  const lightYears = meters / METERS_PER_LY;
  const au = meters / METERS_PER_AU;
  const km = meters / METERS_PER_KM;

  return {
    scaleId: normId,
    progress: p,
    title: entry.title,
    subtitle: entry.subtitle,
    valueText: formatDistanceLabel(meters),
    meters,
    lightYears,
    au,
    km,
  };
}
