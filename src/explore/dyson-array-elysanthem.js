/**
 * 卡尔达肖夫 II 型 · ELYSANTHEM 双弧星港同源戴森采集阵（纯程序化、0 外部资产、0 每帧 GC）
 *
 * 设计规范严格对齐双弧星港（Twin-Arc Starport）：
 * - 彻底摒弃旧版等粗圆管、密集碎钻网纹（sin*420）与硬朗 BoxGeometry 板砖节点；
 * - 采用 4 组错层交织的舒展收尖珠白陶瓷巨弧（每组含相对的 128° 至 142° 长弧，留出通透航道开口）；
 * - 截面精确复刻双弧星港「双层珠白陶瓷唇边包覆内凹深海蓝高能采能玻璃带 + 香槟细金唇缘镶边」；
 * - 弧宽遵循 w(t) = wMin + wAmp * sin²(πt) 与圆润端头收尖，正面保留 ~75% 洁净珠白陶瓷曲面留白；
 * - 内弧面对中心恒星处嵌入克制的暖金色采能光带；
 * - 搭配柔和发散极向能量羽流，兼容 D3D11（无大角度 sin 哈希、无除零）。
 */

import { portMaterial, portColor } from './elysanthem-design.js';

/**
 * 构造双弧星港截面风格的收尖单道巨弧几何（支持多材质槽：0=珠白陶瓷, 1=香槟细金, 2=深蓝采能内壁）
 */
function buildDysonCrescentGeometry(THREE, {
  radius = 240,
  spanRad = (142 * Math.PI) / 180,
  wMin = 3.2,
  wAmp = 13.5,
  hMin = 2.6,
  hAmp = 6.2,
  elevation = 10.0,
  side = 1,
  uSegs = 88,
}) {
  // 与 build_megastructures.py -> build_station 一致的双唇包覆凹槽截面 (x, z, matIndex)
  const profile = [
    [-0.98, -0.25, 0], [-1.00, -0.34, 0], [-0.90, -0.46, 0], [-0.55, -0.62, 0],
    [0.05, -0.66, 0], [0.58, -0.54, 0], [0.92, -0.36, 0],
    [0.99, -0.24, 1], [0.93, -0.18, 2], [0.91, 0.18, 2], [0.98, 0.24, 1],
    [1.00, 0.34, 0], [0.86, 0.48, 0], [0.42, 0.64, 0], [-0.18, 0.68, 0],
    [-0.68, 0.58, 1], [-0.92, 0.44, 0], [-1.00, 0.32, 0],
    [-0.98, 0.24, 1], [-0.91, 0.17, 2], [-0.91, -0.17, 2], [-0.95, -0.22, 1],
  ];

  const pLen = profile.length;
  const positions = [];
  const uvs = [];
  const buckets = [[], [], []];

  for (let i = 0; i <= uSegs; i += 1) {
    const t = i / uSegs;
    const angle = (t - 0.5) * spanRad;
    const taper = Math.sin(Math.PI * t) ** 2;
    const edgeDist = Math.min(t, 1 - t);
    const cap = Math.sqrt(Math.max(0.002, 1 - Math.max(0, 1 - edgeDist * 64) ** 2));
    const hw = (wMin + wAmp * taper) * cap;
    const hh = (hMin + hAmp * Math.sqrt(taper)) * cap;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    for (let j = 0; j < pLen; j += 1) {
      const [px, pz] = profile[j];
      const r = radius + hw * px;
      positions.push(
        side * r * ca,
        side * r * sa,
        -side * elevation + hh * pz,
      );
      uvs.push(t, j / pLen);
    }
  }

  for (let i = 0; i < uSegs; i += 1) {
    const rowA = i * pLen;
    const rowB = (i + 1) * pLen;
    for (let j = 0; j < pLen; j += 1) {
      const prev = (j + pLen - 1) % pLen;
      const matIdx = profile[prev][2];
      const target = buckets[matIdx] || buckets[0];
      target.push(rowA + prev, rowB + prev, rowB + j);
      target.push(rowA + prev, rowB + j, rowA + j);
    }
  }

  // 合并索引并注册材质分组
  const allIndices = [];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  let start = 0;
  for (let m = 0; m < buckets.length; m += 1) {
    const arr = buckets[m];
    for (let k = 0; k < arr.length; k += 1) allIndices.push(arr[k]);
    geo.addGroup(start, arr.length, m);
    start += arr.length;
  }
  geo.setIndex(allIndices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构建卡尔达肖夫 II 型 ELYSANTHEM 双弧戴森采集阵
 * @param {typeof import('three')} THREE
 * @param {object} [options]
 * @param {number} [options.baseRadius=230] - 最内层双弧半径
 * @param {number} [options.beamHeight=680] - 极向柔和能量羽流总长
 */
export function createElysanthemDysonArray(THREE, options = {}) {
  const baseRadius = typeof options.baseRadius === 'number' && Number.isFinite(options.baseRadius)
    ? Math.max(40, options.baseRadius)
    : 230;
  const beamHeight = typeof options.beamHeight === 'number' && Number.isFinite(options.beamHeight)
    ? Math.max(120, options.beamHeight)
    : 680;

  const group = new THREE.Group();
  group.name = 'Elysanthem_Dyson_TwinArc_Array';

  // 严格对齐双弧星港四色物理材质
  const pearlMat = portMaterial('PearlSilk');
  const goldMat = portMaterial('GoldFrame');
  const glassMat = portMaterial('AzureGlass');
  const warmRibbonMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: portColor('CoreGlow') } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        // 严格随弧长两端柔和收尖淡出，杜绝硬截断发光管
        float along = pow(max(0.0, sin(vUv.x * 3.14159265)), 1.35);
        float pulse = 0.74 + 0.26 * sin(vUv.x * 18.8495 - uTime * 2.1);
        float core = exp(-pow((vUv.y - 0.5) * 3.6, 2.0));
        vec3 col = mix(uColor * 0.85, vec3(1.0, 0.90, 0.68), core * 0.65);
        float alpha = clamp(along * pulse * (0.34 + 0.56 * core), 0.0, 0.86);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const multiMats = [pearlMat, goldMat, glassMat];

  // 4 组错层交织双弧采集环（弧长逐层缩短，彻底告别等粗圆管与方盒板砖）
  const ringSpecs = [
    { r: baseRadius, tilt: [0.40, 0.24, 0.12], spin: 0.036, spanDeg: 142, elev: 11.5, wAmp: 14.5 },
    { r: baseRadius + 34, tilt: [-0.66, 0.50, 0.52], spin: -0.026, spanDeg: 138, elev: 13.0, wAmp: 13.8 },
    { r: baseRadius + 68, tilt: [1.04, -0.34, -0.44], spin: 0.019, spanDeg: 134, elev: 14.5, wAmp: 12.6 },
    { r: baseRadius + 102, tilt: [0.18, -0.80, 0.84], spin: -0.014, spanDeg: 128, elev: 16.0, wAmp: 11.4 },
  ];

  const rotatingLayers = [];
  const disposableGeos = [];

  for (let idx = 0; idx < ringSpecs.length; idx += 1) {
    const spec = ringSpecs[idx];
    const layer = new THREE.Group();
    layer.name = `Dyson_TwinArc_Layer_${idx}`;
    const spanRad = (spec.spanDeg * Math.PI) / 180;

    for (const side of [-1, 1]) {
      const arcGeo = buildDysonCrescentGeometry(THREE, {
        radius: spec.r,
        spanRad,
        wMin: 2.8,
        wAmp: spec.wAmp,
        hMin: 2.4,
        hAmp: 6.2,
        elevation: spec.elev,
        side,
        uSegs: 80,
      });
      disposableGeos.push(arcGeo);
      const arcMesh = new THREE.Mesh(arcGeo, multiMats);
      arcMesh.name = side < 0 ? `Dyson_UpperArc_${idx}` : `Dyson_LowerArc_${idx}`;
      layer.add(arcMesh);

      // 内弧面对恒星的两端收尖暖金采能光缝（宽随 sin(πt)^1.2 收束，绝无截断断头）
      const lineSegs = 56;
      const ribPos = [];
      const ribUv = [];
      const ribIdx = [];
      for (let s = 0; s <= lineSegs; s += 1) {
        const u = s / lineSegs;
        const t = 0.06 + u * 0.88;
        const a = (t - 0.5) * spanRad;
        const taper = Math.sin(Math.PI * t) ** 2;
        const innerR = spec.r - (2.8 + spec.wAmp * taper) * 0.955;
        const halfH = 0.06 + 0.86 * (Math.sin(Math.PI * u) ** 1.15);
        const cx = side * innerR * Math.cos(a);
        const cy = side * innerR * Math.sin(a);
        const cz = -side * spec.elev;
        ribPos.push(cx, cy, cz - halfH, cx, cy, cz + halfH);
        ribUv.push(u, 0, u, 1);
      }
      for (let s = 0; s < lineSegs; s += 1) {
        const a = s * 2;
        ribIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      const beamTubeGeo = new THREE.BufferGeometry();
      beamTubeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
      beamTubeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ribUv, 2));
      beamTubeGeo.setIndex(ribIdx);
      beamTubeGeo.computeVertexNormals();
      disposableGeos.push(beamTubeGeo);
      const energyRibbon = new THREE.Mesh(beamTubeGeo, warmRibbonMat);
      layer.add(energyRibbon);
    }

    layer.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
    group.add(layer);
    rotatingLayers.push({ obj: layer, spin: spec.spin });
  }

  // 柔和发散极向太阳风能量羽流（冰蓝×香槟暖金，两端平滑消融）
  const beamUniforms = { uTime: { value: 0 } };
  const beamGeo = new THREE.CylinderGeometry(18.0, 4.6, beamHeight, 28, 1, true);
  disposableGeos.push(beamGeo);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float ang = vUv.x * 6.2831853;
        float flowA = sin(ang * 3.0 + vUv.y * 14.0 - uTime * 1.9 + sin(vUv.y * 7.0) * 1.1);
        float flowB = cos(ang * 5.0 - vUv.y * 23.0 + uTime * 2.6 + flowA * 0.9);
        float filaments = smoothstep(-0.35, 0.92, flowA * 0.58 + flowB * 0.42);
        float endFade = smoothstep(0.0, 0.36, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
        float coreMask = abs(vUv.y - 0.5) * 2.0;
        float edgeSoft = pow(clamp(abs(vNormalView.z), 0.0, 1.0), 2.15);
        vec3 col = mix(vec3(0.36, 0.76, 1.05), vec3(0.98, 0.78, 0.44), smoothstep(0.0, 0.88, coreMask));
        col += vec3(0.32, 0.28, 0.22) * filaments * edgeSoft;
        float alpha = clamp((0.08 + filaments * 0.38) * endFade * edgeSoft * 0.52, 0.0, 0.56);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.name = 'Dyson_PolarEnergyPlume';
  group.add(beamMesh);

  let clock = 0;

  function update(dt) {
    const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 0.016;
    clock += safeDt;
    beamUniforms.uTime.value = clock;
    warmRibbonMat.uniforms.uTime.value = clock;
    group.rotation.y += safeDt * 0.022;
    for (let i = 0; i < rotatingLayers.length; i += 1) {
      rotatingLayers[i].obj.rotation.z += safeDt * rotatingLayers[i].spin;
    }
  }

  function dispose() {
    for (let i = 0; i < disposableGeos.length; i += 1) {
      disposableGeos[i].dispose();
    }
    pearlMat.dispose();
    goldMat.dispose();
    glassMat.dispose();
    warmRibbonMat.dispose();
    beamMat.dispose();
  }

  return { group, uniforms: beamUniforms, update, dispose };
}
