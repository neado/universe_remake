import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { createElysanthemGatePortalMaterial } from '../explore/stargate-portal-shader.js';
import {
  createElysanthemCeramic,
  createElysanthemAzureGlass,
  createElysanthemGoldTrim,
} from './elysanthem-palette.js';

/**
 * ELYSANTHEM 共享远古白玉星门模块
 *
 * 直接复用深空探索同源资产 `assets/combat/ancient-stargate.glb`、
 * `createElysanthemGatePortalMaterial` 与《ELYSANTHEM 的弧面、留白与光》美学规范：
 * - 细节集中在圆周：双互锁莫比乌斯珠白玉环、香槟细金双环 φ 差速反旋与 12 处外圈准晶尖碑；
 * - 门心严格留暗通透：透出背后远星，飞船贴近或穿门时激发清透黄金比率量子涟漪；
 * - 离线单文件（window.__ATLAS_STARGATE_URL__）与 Web 分包（./assets/combat/ancient-stargate.glb）无缝共用缓存。
 */

export const STARGATE_MODEL_RING_RADIUS = 15.0;
export const STARGATE_MODEL_INNER_GOLD_RADIUS = 13.55;
export const STARGATE_MODEL_PORTAL_RADIUS = 13.41;
export const STARGATE_PHI = 1.61803398875;

let _sharedGltfLoader = null;
let _templatePromise = null;
let _cachedEnvOwner = null;
let _cachedEnvTarget = null;

export function getSharedStargateLoader() {
  if (_sharedGltfLoader) return _sharedGltfLoader;
  const manager = new THREE.LoadingManager();
  const inlineDraco = typeof window !== 'undefined' ? window.__ATLAS_DRACO_DECODER__ : null;
  if (inlineDraco?.wrapperUrl && inlineDraco?.wasmUrl) {
    manager.setURLModifier((url) => {
      if (url.endsWith('draco_wasm_wrapper.js')) return inlineDraco.wrapperUrl;
      if (url.endsWith('draco_decoder.wasm')) return inlineDraco.wasmUrl;
      return url;
    });
  }
  const dracoLoader = new DRACOLoader(manager);
  dracoLoader.setDecoderPath(inlineDraco?.wrapperUrl ? 'draco-inline/' : './assets/draco/');
  const gltfLoader = new GLTFLoader(manager);
  gltfLoader.setDRACOLoader(dracoLoader);
  _sharedGltfLoader = gltfLoader;
  return _sharedGltfLoader;
}

function resolveStargateUrl() {
  if (typeof window === 'undefined') return null;
  if (window.__ATLAS_STARGATE_URL__) return window.__ATLAS_STARGATE_URL__;
  // 在纯 file:// 非内联页面或无网络环境下避免无意义的相对路径失败
  if (typeof window.location === 'object' && window.location.protocol === 'file:') {
    return null;
  }
  return './assets/combat/ancient-stargate.glb';
}

function loadSharedStargateTemplate() {
  const url = resolveStargateUrl();
  if (!url) return Promise.resolve(null);
  if (_templatePromise) return _templatePromise;
  _templatePromise = new Promise((resolve) => {
    try {
      getSharedStargateLoader().load(
        url,
        (gltf) => resolve(gltf?.scene || null),
        undefined,
        () => resolve(null),
      );
    } catch {
      resolve(null);
    }
  });
  return _templatePromise;
}

/**
 * 为星门 GLB 注入与深空探索完全一致的 ELYSANTHEM 白玉金丝材质方言。
 * 遵循《ELYSANTHEM 的弧面、留白与光》：大面在掠射光下呈现连续丝绸高光，
 * 新增边光温和收束不洗白表面细节，香槟金精准勾勒弧线转折。
 */
export function applyElysanthemStargateDialect(
  root,
  { pearlEmissive = 0.86, pearlEnv = 1.48, goldEmissive = 0.78, coreEmissive = 1.82 } = {},
) {
  let meshCount = 0;
  const matchedMaterials = new Set();
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    meshCount += 1;
    const srcMats = Array.isArray(o.material) ? o.material : [o.material];
    const clonedMats = srcMats.map((src) => {
      const m = src.clone();
      const mName = m.name || '';
      if (mName.includes('PearlSilk')) {
        matchedMaterials.add('PearlSilk');
        if (m.color) m.color.lerp(new THREE.Color(0xfcf7eb), 0.25);
        if ('roughness' in m) m.roughness = 0.22;
        if ('metalness' in m) m.metalness = 0.14;
        if ('envMapIntensity' in m) m.envMapIntensity = pearlEnv;
        if (m.emissive) {
          if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xffe1a8);
          m.emissiveIntensity = pearlEmissive;
        }
        m.userData = { ...(m.userData || {}), _elysanthemPearlInjected: true };
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `
              vec3 elN = normalize(vNormal);
              vec3 elV = normalize(vViewPosition);
              vec3 elR = reflect(-elV, elN);
              float elRim = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.25);
              float elTri = 0.5 + 0.5 * (abs(elN.x) * 0.34 + abs(elN.y) * 0.42 + abs(elN.z) * 0.24);
              float elStudio = 1.0 - smoothstep(0.0, 0.15, abs(dot(elR, normalize(vec3(-0.24, 0.66, 0.71))) - 0.62));
              float elGlint = pow(max(0.0, dot(elR, normalize(vec3(-0.68, 0.36, 0.54)))), 28.0);
              vec3 elAdd = vec3(0.42, 0.38, 0.30) * elStudio * 0.36
                + vec3(1.0, 0.90, 0.70) * (elRim * elTri * 0.38 + elGlint * 0.42);
              gl_FragColor.rgb += elAdd * max(vec3(0.0), 1.0 - gl_FragColor.rgb * 0.64);
              #include <dithering_fragment>
            `,
          );
        };
        m.customProgramCacheKey = () => 'Elysanthem_Stargate_PearlSilk_v3';
        m.needsUpdate = true;
      } else if (mName.includes('GoldFrame')) {
        matchedMaterials.add('GoldFrame');
        if (m.color) m.color.lerp(new THREE.Color(0xf5cf7a), 0.35);
        if ('metalness' in m) m.metalness = 0.88;
        if ('roughness' in m) m.roughness = 0.18;
        if ('envMapIntensity' in m) m.envMapIntensity = 1.42;
        if (m.emissive) {
          if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xf5c869);
          m.emissiveIntensity = goldEmissive;
        }
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `
              vec3 gN = normalize(vNormal);
              vec3 gV = normalize(vViewPosition);
              vec3 gR = reflect(-gV, gN);
              float gRim = pow(1.0 - clamp(abs(dot(gN, gV)), 0.0, 1.0), 2.1);
              float gGlint = pow(max(0.0, dot(gR, normalize(vec3(-0.62, 0.42, 0.66)))), 22.0);
              vec3 gAdd = vec3(1.0, 0.84, 0.52) * (gGlint * 0.58 + gRim * 0.24);
              gl_FragColor.rgb += gAdd * max(vec3(0.0), 1.0 - gl_FragColor.rgb * 0.52);
              #include <dithering_fragment>
            `,
          );
        };
        m.customProgramCacheKey = () => 'Elysanthem_Stargate_GoldFrame_v3';
        m.needsUpdate = true;
      } else if (mName.includes('CoreGlow')) {
        matchedMaterials.add('CoreGlow');
        if (m.emissive) {
          if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xffe29a);
          m.emissiveIntensity = coreEmissive;
        }
      } else if (mName.includes('AzureGlass')) {
        matchedMaterials.add('AzureGlass');
        if ('metalness' in m) m.metalness = 0.24;
        if ('roughness' in m) m.roughness = 0.08;
        if ('envMapIntensity' in m) m.envMapIntensity = 1.65;
        if (m.emissive) {
          if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0x0ea5e9);
          m.emissiveIntensity = 0.24;
        }
      }
      return m;
    });
    o.material = Array.isArray(o.material) ? clonedMats : clonedMats[0];
  });
  return { meshCount, materials: [...matchedMaterials] };
}

/**
 * 构建用于浏览器首帧异步加载前及纯 Node 探针环境的极简双弧占位环（加载真 GLB 后即卸载）
 */
function buildPlaceholderRing(radius) {
  const placeholder = new THREE.Group();
  placeholder.name = 'stargate-loading-fallback';
  const pearlMat = createElysanthemCeramic({ emissiveIntensity: 0.32 });
  const glassMat = createElysanthemAzureGlass({ emissiveIntensity: 0.44 });
  const goldMat = createElysanthemGoldTrim({ emissiveIntensity: 0.56 });
  const innerGold = new THREE.Mesh(
    new THREE.TorusGeometry(radius * (STARGATE_MODEL_INNER_GOLD_RADIUS / STARGATE_MODEL_RING_RADIUS), radius * 0.008, 10, 84),
    goldMat,
  );
  innerGold.name = 'Fallback_InnerGoldRing';
  const outerGold = new THREE.Mesh(
    new THREE.TorusGeometry(radius * (16.68 / STARGATE_MODEL_RING_RADIUS), radius * 0.009, 10, 84),
    goldMat,
  );
  outerGold.name = 'Fallback_OuterGoldRing';
  placeholder.add(innerGold, outerGold);

  const arcSpan = Math.PI * 0.86;
  for (let i = 0; i < 2; i += 1) {
    const startAngle = i * Math.PI + Math.PI * 0.07;
    const zShift = i === 0 ? radius * 0.036 : -radius * 0.036;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(radius, radius * 0.068, 16, 68, arcSpan),
      pearlMat,
    );
    arc.rotation.z = startAngle;
    arc.position.z = zShift;
    const inset = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.948, radius * 0.024, 10, 56, arcSpan * 0.94),
      glassMat,
    );
    inset.rotation.z = startAngle + arcSpan * 0.03;
    inset.position.z = zShift;
    placeholder.add(arc, inset);
  }
  return { placeholder, innerGold, outerGold };
}

function disposeObjectTree(root, { keepSharedGeometries = false, retireMaterial } = {}) {
  if (!root) return;
  const disposedMats = new Set();
  const disposedGeos = new Set();
  root.traverse((o) => {
    if (!keepSharedGeometries && o.geometry?.dispose && !disposedGeos.has(o.geometry)) {
      disposedGeos.add(o.geometry);
      o.geometry.dispose();
    }
    const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of ms) {
      if (m?.dispose && !disposedMats.has(m)) {
        disposedMats.add(m);
        if (retireMaterial) retireMaterial(m);
        else m.dispose();
      }
    }
  });
}

/**
 * 创建与深空探索 100% 同源的远古白玉星门实例（直接装配 ancient-stargate.glb + 同源量子门心膜）。
 *
 * @param {object} [options]
 * @param {number} [options.radius=34] 星门主环中心半径（世界单位）
 * @param {number} [options.accentColor=0x8cd8ff] 量子膜冰蓝光色
 * @param {number} [options.goldColor=0xffe09e] 量子膜香槟金丝色
 * @param {number} [options.opacityScale=1.08] 门心膜透光度系数（保持暗度透出远星）
 * @param {number} [options.pearlEmissive=0.86] 珠白玉环自发光强度
 * @param {number} [options.pearlEnv=1.48] 珠白玉环环境反射强度
 * @param {boolean} [options.includeLight=false] 是否附带柔和补光（供无主光照的主图谱近轨使用）
 * @param {function} [options.onLoaded] GLB 装配完成回调
 */
export function createSharedStargateAsset({
  radius = 34,
  accentColor = 0x8cd8ff,
  goldColor = 0xffe09e,
  opacityScale = 1.08,
  pearlEmissive = 0.86,
  pearlEnv = 1.48,
  includeLight = false,
  onLoaded = null,
  retireMaterial = null,
} = {}) {
  const safeR = Math.max(1, Number(radius) || 34);
  const gateScale = safeR / STARGATE_MODEL_RING_RADIUS;
  const portalRadius = gateScale * STARGATE_MODEL_PORTAL_RADIUS;

  const group = new THREE.Group();
  group.name = 'elysanthem-shared-stargate';

  // 1) 同源清透量子能量膜（严格提取 .material 与 .uniforms，保持中心暗度与远星通透度）
  const portalFx = createElysanthemGatePortalMaterial(THREE, {
    accentColor,
    goldColor,
    opacityScale,
  });
  const portalMesh = new THREE.Mesh(new THREE.CircleGeometry(portalRadius, 96), portalFx.material);
  portalMesh.name = 'Stargate_QuantumPortalMembrane';
  portalMesh.renderOrder = 2;
  group.add(portalMesh);

  // 2) 过渡双弧骨架（真 GLB 到达前防空帧，并确保纯 Node 探针零报错）
  const fallback = buildPlaceholderRing(safeR);
  group.add(fallback.placeholder);

  // 3) 可选柔和冷暖定向补光，确保在主图谱奇观舞台同样能清晰读出珠白曲面与香槟细金
  let localLights = null;
  if (includeLight) {
    localLights = new THREE.Group();
    localLights.name = 'Stargate_LocalRimLights';
    const key = new THREE.PointLight(0xfff1dc, 1.85, safeR * 7.5, 1.35);
    key.position.set(-safeR * 1.4, safeR * 1.1, safeR * 1.9);
    const cool = new THREE.PointLight(0x7ac8ff, 1.15, safeR * 6.5, 1.45);
    cool.position.set(safeR * 1.5, -safeR * 0.9, -safeR * 1.4);
    localLights.add(key, cool);
    group.add(localLights);
  }

  let glbRoot = null;
  let innerGoldRing = null;
  let outerGoldRing = null;
  let disposed = false;
  let loadedFromGlb = false;

  loadSharedStargateTemplate().then((template) => {
    if (disposed || !template) return;
    const cloned = template.clone(true);
    cloned.name = 'Stargate_AncientGLB';
    cloned.scale.setScalar(gateScale);
    // 与深空探索严格一致：ancient-stargate.glb 门环建模在 XZ 平面（法线 +Y），绕 X 轴转 90° 落入 XY 平面与门心共面同轴
    cloned.rotation.x = Math.PI * 0.5;
    const info = applyElysanthemStargateDialect(cloned, { pearlEmissive, pearlEnv });
    innerGoldRing = cloned.getObjectByName('Gate_InnerGoldRing') || null;
    outerGoldRing = cloned.getObjectByName('Gate_OuterGoldRing') || null;
    glbRoot = cloned;
    loadedFromGlb = true;
    group.add(cloned);
    if (fallback.placeholder.parent === group) {
      group.remove(fallback.placeholder);
      disposeObjectTree(fallback.placeholder, { retireMaterial });
    }
    group.userData.stargateAssetReport = {
      loaded: true,
      alignedCoplanar: true,
      meshes: info.meshCount,
      materials: info.materials,
      hasInnerGoldRing: Boolean(innerGoldRing),
      hasOuterGoldRing: Boolean(outerGoldRing),
      portalRadius,
      ringRadius: safeR,
    };
    if (typeof onLoaded === 'function') onLoaded(group.userData.stargateAssetReport);
  });

  group.userData.stargateAssetReport = {
    loaded: false,
    alignedCoplanar: true,
    portalRadius,
    ringRadius: safeR,
  };

  return {
    group,
    portalRadius,
    ringRadius: safeR,
    portalUniforms: portalFx.uniforms,
    get loadedFromGlb() { return loadedFromGlb; },
    setInteraction({ proximity = 0, crossFlash = 0 } = {}) {
      portalFx.uniforms.uShipProximity.value = THREE.MathUtils.clamp(proximity, 0, 1.2);
      portalFx.uniforms.uCrossFlash.value = THREE.MathUtils.clamp(crossFlash, 0, 1.4);
    },
    update(time, dt = 0.016, resonance = 0) {
      const safeDt = Math.min(Math.max(dt || 0.016, 0), 0.12);
      const boost = 1 + THREE.MathUtils.clamp(resonance, 0, 1) * 1.9;
      portalFx.uniforms.uTime.value = time;
      if (innerGoldRing) innerGoldRing.rotation.y += safeDt * 0.24 * STARGATE_PHI * boost;
      if (outerGoldRing) outerGoldRing.rotation.y -= safeDt * 0.24 * boost;
      if (!glbRoot) {
        fallback.innerGold.rotation.z += safeDt * 0.24 * STARGATE_PHI * boost;
        fallback.outerGold.rotation.z -= safeDt * 0.24 * boost;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      // The chart may be closed while the asynchronous portal shader is
      // still linking. Give it to the same queue as ordinary chart meshes.
      group.remove(portalMesh);
      portalMesh.geometry?.dispose?.();
      if (retireMaterial) retireMaterial(portalFx.material);
      else portalFx.dispose();
      if (fallback.placeholder.parent === group) {
        group.remove(fallback.placeholder);
        disposeObjectTree(fallback.placeholder, { retireMaterial });
      }
      if (glbRoot) {
        // GLB 克隆节点共享模板缓冲几何，仅释放克隆后的材质，保留共享模板供再次进入秒加载
        group.remove(glbRoot);
        disposeObjectTree(glbRoot, { keepSharedGeometries: true, retireMaterial });
        glbRoot = null;
      }
      if (localLights) {
        group.remove(localLights);
        localLights = null;
      }
    },
  };
}

/**
 * 为缺乏 IBL 环境贴图的自由飞行/星云深潜场景构建轻量程序化深空 PMREM 环境反射贴图。
 * 遵循《ELYSANTHEM 的弧面、留白与光》：让珠白陶瓷清漆、香槟金镶边与深海蓝玻璃在深空拥有连续
 * 掠射高光与冷暖天球反射，彻底消除无 envMap 时的扁平黑边感。
 */
export function getSharedElysanthemEnvMap(renderer) {
  if (!renderer || typeof renderer.getContext !== 'function') return null;
  if (_cachedEnvOwner === renderer && _cachedEnvTarget) {
    return _cachedEnvTarget.texture;
  }
  if (_cachedEnvTarget) {
    _cachedEnvTarget.dispose();
    _cachedEnvTarget = null;
  }
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(28, 32, 20);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          // 柔和深空基底 + 温润天顶冷蓝 + 暗部深海军蓝，避免纯黑吞噬金属光泽
          vec3 base = mix(vec3(0.055, 0.085, 0.145), vec3(0.16, 0.25, 0.42), smoothstep(-0.6, 0.85, d.y));
          // 模拟主星暖光柔和软箱，给珠白清漆和香槟金形成顺滑连续的高光带
          vec3 warmDir = normalize(vec3(-0.62, 0.48, 0.62));
          vec3 coolDir = normalize(vec3(0.72, 0.18, -0.66));
          vec3 topArc = normalize(vec3(0.05, 0.92, 0.38));
          float wSoft = pow(max(0.0, dot(d, warmDir)), 7.0);
          float wCore = pow(max(0.0, dot(d, warmDir)), 46.0);
          float cSoft = pow(max(0.0, dot(d, coolDir)), 6.0);
          float cCore = pow(max(0.0, dot(d, coolDir)), 34.0);
          float rimBand = pow(1.0 - abs(d.y), 5.0) * 0.24;
          float tSoft = pow(max(0.0, dot(d, topArc)), 8.0);
          vec3 col = base
            + vec3(1.15, 0.92, 0.68) * (wSoft * 0.95 + wCore * 1.45)
            + vec3(0.50, 0.82, 1.25) * (cSoft * 0.78 + cCore * 0.95)
            + vec3(0.68, 0.84, 1.05) * (tSoft * 0.36 + rimBand);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    envScene.add(dome);
    _cachedEnvTarget = pmrem.fromScene(envScene, 0.032);
    _cachedEnvOwner = renderer;
    domeGeo.dispose();
    domeMat.dispose();
    pmrem.dispose();
    return _cachedEnvTarget.texture;
  } catch {
    return null;
  }
}

/**
 * 按《ELYSANTHEM 的弧面、留白与光》规则构造门前「错层竖向双弧导引翼」：
 * - 两道长短错层的收尖珠白弧，宽随 sin(πt)^0.68 收束，厚随 sin(πt)^0.52 收尖；
 * - 深海蓝凹槽退台 + 内唇中段香槟细金线 + 极克制的琥珀呼吸点，严守中央通道完全留白净空。
 */
export function createElysanthemApproachBeaconPair({
  halfSpread = 16.5,
  arcHeight = 14.5,
  depthStagger = 3.2,
} = {}) {
  const group = new THREE.Group();
  group.name = 'Elysanthem_ApproachArcBeacons';

  const pearlMat = createElysanthemCeramic({
    emissive: 0x243449,
    emissiveIntensity: 0.24,
    roughness: 0.22,
    clearcoat: 0.78,
  });
  const glassMat = createElysanthemAzureGlass({
    emissiveIntensity: 0.52,
    roughness: 0.10,
  });
  const goldMat = createElysanthemGoldTrim({
    emissiveIntensity: 0.52,
    roughness: 0.19,
    metalness: 0.86,
  });
  const amberMat = new THREE.MeshBasicMaterial({
    color: 0xf7be6d,
    transparent: true,
    opacity: 0.78,
    toneMapped: false,
  });

  function buildTaperedBlade(length, maxHalfW, maxThick, curveOut, segments = 32) {
    const positions = [];
    const indices = [];
    const ringSides = 8;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const s = Math.sin(Math.PI * t);
      const y = (t - 0.5) * length;
      const x = curveOut * Math.sin(Math.PI * t);
      const z = 0.45 * Math.sin(Math.PI * t * 2.0) * Math.sign(curveOut || 1);
      const halfW = 0.04 + maxHalfW * Math.pow(Math.max(0, s), 0.68);
      const halfT = 0.025 + maxThick * Math.pow(Math.max(0, s), 0.52);
      for (let j = 0; j < ringSides; j += 1) {
        const a = (j / ringSides) * Math.PI * 2;
        const dx = Math.cos(a) * halfT;
        const dz = Math.sin(a) * halfW;
        positions.push(x + dx, y, z + dz);
      }
    }
    for (let i = 0; i < segments; i += 1) {
      for (let j = 0; j < ringSides; j += 1) {
        const a = i * ringSides + j;
        const b = i * ringSides + ((j + 1) % ringSides);
        const c = b + ringSides;
        const d = a + ringSides;
        indices.push(a, b, c, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  const amberNodes = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.name = side < 0 ? 'ApproachWing_Port' : 'ApproachWing_Starboard';
    wing.position.set(side * halfSpread, 0, 0);

    // 主外弧：珠白陶瓷流线长弧，向航道外侧微拱，中央完全留白
    const mainBlade = new THREE.Mesh(
      buildTaperedBlade(arcHeight, 1.38, 0.34, side * 2.45, 34),
      pearlMat,
    );
    wing.add(mainBlade);

    // 深蓝内凹承力层（贴于主弧朝向航道的内侧，交代层间深度）
    const innerSlot = new THREE.Mesh(
      buildTaperedBlade(arcHeight * 0.72, 0.58, 0.16, side * 1.95, 24),
      glassMat,
    );
    innerSlot.position.set(-side * 0.24, 0, 0);
    wing.add(innerSlot);

    // 错层短副弧（深度错开 + 低一阶长度，斜视呈现双层建筑层次）
    const secondaryBlade = new THREE.Mesh(
      buildTaperedBlade(arcHeight * 0.62, 0.76, 0.20, side * 1.65, 26),
      pearlMat,
    );
    secondaryBlade.position.set(side * 1.45, side * 0.85, -depthStagger);
    wing.add(secondaryBlade);

    // 仅在内唇中段布置一段收尖香槟金细线（避免整圈等亮等粗）
    const goldPts = [];
    for (let i = 0; i <= 24; i += 1) {
      const t = 0.16 + (i / 24) * 0.68;
      const y = (t - 0.5) * arcHeight;
      const x = side * (2.45 * Math.sin(Math.PI * t) - 0.34);
      const z = 0.45 * Math.sin(Math.PI * t * 2.0) * side;
      goldPts.push(new THREE.Vector3(x, y, z));
    }
    const goldTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(goldPts), 28, 0.055, 6, false),
      goldMat,
    );
    wing.add(goldTube);

    // 克制的暖琥珀微呼吸短灯缝（嵌于内侧承力槽中段，不外溢刺眼）
    const amberSlit = new THREE.Mesh(
      buildTaperedBlade(arcHeight * 0.26, 0.14, 0.06, side * 1.55, 14),
      amberMat,
    );
    amberSlit.position.set(-side * 0.36, 0, 0);
    wing.add(amberSlit);
    amberNodes.push(amberSlit);

    group.add(wing);
  }

  return {
    group,
    update(time, resonance = 0) {
      const pulse = 0.58 + 0.24 * Math.sin(time * 1.75) + THREE.MathUtils.clamp(resonance, 0, 1) * 0.32;
      amberMat.opacity = Math.min(1, pulse);
      for (const slit of amberNodes) {
        slit.scale.set(1, 0.86 + 0.22 * Math.sin(time * 1.75), 1);
      }
    },
    dispose() {
      disposeObjectTree(group);
    },
  };
}
