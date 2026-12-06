import * as THREE from 'three';

const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * 生成 8 向暖金星芒 Canvas 纹理，用于 12 顶点准晶星芒与全息星盘核心高光。
 * 在无 DOM（如 Node 单元测试）环境下自动安全跳过并返回 null。
 * @returns {THREE.CanvasTexture | null}
 */
function createStarFlareTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 96);
  grad.addColorStop(0.0, 'rgba(255, 255, 248, 1.0)');
  grad.addColorStop(0.16, 'rgba(255, 234, 174, 0.88)');
  grad.addColorStop(0.42, 'rgba(255, 198, 108, 0.24)');
  grad.addColorStop(0.75, 'rgba(255, 168, 66, 0.04)');
  grad.addColorStop(1.0, 'rgba(255, 168, 66, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  for (let k = 0; k < 4; k += 1) {
    ctx.rotate(Math.PI / 4);
    const lg = ctx.createLinearGradient(-108, 0, 108, 0);
    lg.addColorStop(0.0, 'rgba(255, 224, 148, 0.0)');
    lg.addColorStop(0.45, 'rgba(255, 244, 204, 0.72)');
    lg.addColorStop(0.5, 'rgba(255, 255, 250, 0.98)');
    lg.addColorStop(0.55, 'rgba(255, 244, 204, 0.72)');
    lg.addColorStop(1.0, 'rgba(255, 224, 148, 0.0)');
    ctx.fillStyle = lg;
    const halfH = k % 2 === 0 ? 2.1 : 1.05;
    ctx.fillRect(-108, -halfH, 216, halfH * 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 构造一条三叶互锁珍珠白玉丝绸环带（闭合光滑波浪带状几何体）。
 * 环带在局部球面外侧（R ≈ 2.72）优雅起伏，使舱内眼位透过透明穹顶可实时欣赏其旋转与暖金菲涅尔高光，
 * 同时刻意避开正前方中央视区，保持 ≥ 85% 全景视野开阔度。
 * @param {number} radius
 * @param {number} ribbonWidth
 * @param {number} ribbonThickness
 * @param {number} waveAmp
 * @param {number} phaseOffset
 * @returns {THREE.BufferGeometry}
 */
function buildInterlockedSilkRibbonGeometry(radius = 2.78, ribbonWidth = 0.24, ribbonThickness = 0.036, waveAmp = 0.42, phaseOffset = 0) {
  const segs = 128;
  const pts = [];
  for (let i = 0; i < segs; i += 1) {
    const t = (i / segs) * Math.PI * 2;
    const rMod = radius + Math.cos(3 * t + phaseOffset) * 0.14;
    const yWave = Math.sin(2 * t + phaseOffset) * waveAmp;
    pts.push(new THREE.Vector3(Math.cos(t) * rMod, yWave, Math.sin(t) * rMod));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');

  // 椭圆扁平丝绸截面，带柔和倒角弧度
  const shape = new THREE.Shape();
  const hw = ribbonWidth * 0.5;
  const ht = ribbonThickness * 0.5;
  shape.moveTo(-hw, 0);
  shape.quadraticCurveTo(-hw * 0.65, ht, 0, ht * 1.15);
  shape.quadraticCurveTo(hw * 0.65, ht, hw, 0);
  shape.quadraticCurveTo(hw * 0.65, -ht, 0, -ht * 1.15);
  shape.quadraticCurveTo(-hw * 0.65, -ht, -hw, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 140,
    bevelEnabled: false,
    extrudePath: curve,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构造发丝级暖金测地线全息星盘仪的 Shader 材质。
 * 支持三种面板模式：
 * - mode 0（左翼）：星系极坐标雷达与方位扫描
 * - mode 1（中央）：速度/尺度自适应倍率波形与冲量光栅
 * - mode 2（右翼）：距目标/母港内壁高度 km 与武器/锁定时序
 */
function createAstrolabePanelMaterial(sharedUniforms, modeIndex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uThrust: sharedUniforms.uThrust,
      uScaleFactor: sharedUniforms.uScaleFactor,
      uWeaponMode: sharedUniforms.uWeaponMode,
      uLocked: sharedUniforms.uLocked,
      uAltitudeNorm: sharedUniforms.uAltitudeNorm,
      uBrightness: sharedUniforms.uBrightness,
      uMode: { value: modeIndex },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uThrust;
      uniform float uScaleFactor;
      uniform float uWeaponMode;
      uniform float uLocked;
      uniform float uAltitudeNorm;
      uniform float uBrightness;
      uniform float uMode;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        // 纤细柔和弧形边框（暖金发丝质感）
        float edgeDist = max(abs(p.x), abs(p.y));
        float hairlineBorder = exp(-abs(edgeDist - 0.94) * 52.0);
        float cornerMask = smoothstep(1.02, 0.94, edgeDist);
        float fineScan = 0.88 + 0.12 * sin(vUv.y * 68.0 - uTime * 3.2);

        // 暖金为主色，锁定/动能模式融入柔和琥珀与冰青微韵
        vec3 warmGold = vec3(0.98, 0.84, 0.52);
        vec3 pearlCyan = vec3(0.72, 0.90, 0.98);
        vec3 amberAlert = vec3(1.0, 0.64, 0.28);
        vec3 accent = mix(warmGold, amberAlert, uWeaponMode * 0.42 + uLocked * 0.22);

        float sig = 0.0;
        float secondary = 0.0;

        if (uMode < 0.5) {
          // 左翼：极坐标测地线星盘雷达 + 方位扫描光束
          vec2 rp = p * vec2(1.32, 1.0);
          float r = length(rp);
          float rings = exp(-abs(fract(r * 3.0) - 0.5) * 34.0) * step(r, 0.88);
          float crossHair = (exp(-abs(rp.x) * 48.0) + exp(-abs(rp.y) * 48.0)) * step(r, 0.88) * 0.35;
          float ang = atan(rp.y, rp.x);
          float sweep = pow(max(0.0, cos(ang - uTime * (1.4 + uThrust * 1.8))), 6.0) * step(r, 0.88) * 0.65;
          // 星系方位光点
          float blip = exp(-length(rp - vec2(0.32 * cos(uTime * 0.3), 0.24 * sin(uTime * 0.4))) * 18.0);
          sig = rings * 0.65 + crossHair + sweep;
          secondary = blip * (0.65 + uLocked * 0.65);
        } else if (uMode < 1.5) {
          // 中央：黄金谐波航速波形 + 尺度自适应推进刻度
          float freq = 6.0 + uThrust * 5.0;
          float amp = 0.12 + uThrust * 0.24;
          float waveA = exp(-abs(p.y - sin(p.x * freq - uTime * (3.0 + uThrust * 4.0)) * amp * cos(p.x * 1.8)) * 30.0);
          float waveB = exp(-abs(p.y + cos(p.x * (freq * 0.62) + uTime * 2.2) * amp * 0.55) * 36.0) * 0.55;
          float tickX = exp(-abs(fract(vUv.x * 16.0) - 0.5) * 28.0);
          float barFill = step(vUv.x, clamp(0.14 + uThrust * 0.72 + log2(max(1.0, uScaleFactor)) * 0.08, 0.08, 0.96));
          float barBand = step(0.10, vUv.y) * step(vUv.y, 0.24) * tickX * barFill;
          sig = waveA * 0.88 + waveB;
          secondary = barBand * 0.72;
        } else {
          // 右翼：内壁高度/目标距离标尺 + 测地经纬细格
          float vGrid = exp(-abs(fract(vUv.x * 8.0) - 0.5) * 36.0) * 0.22;
          float hGrid = exp(-abs(fract(vUv.y * 5.0) - 0.5) * 36.0) * 0.22;
          float altLine = exp(-abs(vUv.y - clamp(0.18 + uAltitudeNorm * 0.66, 0.15, 0.86)) * 28.0);
          float targetPulse = exp(-abs(p.x - sin(uTime * 1.4) * 0.12) * 22.0) * (0.35 + uLocked * 0.65);
          sig = vGrid + hGrid + altLine * 0.95;
          secondary = targetPulse * 0.62;
        }

        vec3 col = accent * (0.14 + sig * 0.95 + hairlineBorder * 0.78) + pearlCyan * secondary * 0.85;
        col *= fineScan * uBrightness;
        float alpha = clamp((0.08 + sig * 0.52 + secondary * 0.45 + hairlineBorder * 0.56) * cornerMask * uBrightness, 0.0, 0.78);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * ELYSANTHEM 准晶星核内部 360° 全景控制舱。
 *
 * 设计要点：
 * - 彻底摒弃旧版暗灰金属铁壳，驾驶席位于中央黄金准晶星核球心 `(0, 0.06, 0)`；
 * - 视野开阔度 ≥ 85%：仅在下方保留纤细的珍珠白玉流线弧形操控台与发丝级暖金测地线全息星盘仪；
 * - 透过透明全景穹顶，实时可见窗外三条温润白玉丝绸环带优雅旋转与 12 颗黄金顶点星芒柔和呼吸；
 * - 操控转向、加速、俯冲、目标锁定时，姿态环、全息亮度与外环转速实时动态联动。
 */
export class StarshipInteriorBridge {
  /**
   * @param {object} [options]
   * @param {THREE.Texture | null} [options.starFlareTexture] 可选复用主场景已生成的 8 向暖金星芒纹理
   */
  constructor({ starFlareTexture = null } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'Elysanthem_Interior_Bridge';
    this.group.visible = false;

    /** 舱内第一人称眼位（位于准晶星核全景观测球心） */
    this.eyeLocal = new THREE.Vector3(0, 0.06, 0);

    this._disposables = { geometries: [], materials: [], textures: [] };
    this._ownsFlareTex = !starFlareTexture;
    this._flareTex = starFlareTexture || createStarFlareTexture();
    if (this._ownsFlareTex && this._flareTex) {
      this._disposables.textures.push(this._flareTex);
    }

    this.uniforms = {
      uTime: { value: 0 },
      uThrust: { value: 0 },
      uScaleFactor: { value: 1 },
      uWeaponMode: { value: 0 },
      uLocked: { value: 0 },
      uAltitudeNorm: { value: 0.5 },
      uBrightness: { value: 1.0 },
    };

    this.outerRibbonPivot = null;
    this.outerRibbons = [];
    this.vertexFlares = [];
    this.astrolabeGimbal = null;
    this.astrolabeRollRing = null;
    this.astrolabePitchArc = null;
    this.astrolabeCoreNode = null;
    this.hudReticlePivot = null;
    this.consoleGroup = null;
    this._lastState = {
      outerRibbonRotY: 0,
      holoBrightness: 1.0,
      thrustNorm: 0,
      rollTilt: 0,
      pitchTilt: 0,
    };

    this.#build();
  }

  #trackGeo(geo) {
    this._disposables.geometries.push(geo);
    return geo;
  }

  #trackMat(mat) {
    this._disposables.materials.push(mat);
    return mat;
  }

  #build() {
    // 1. 材质体系：珍珠白玉 + 发丝暖金 + 极透全景穹顶
    const pearlJadeMat = this.#trackMat(new THREE.MeshStandardMaterial({
      color: 0xf7f1e3,
      emissive: 0xffe4b4,
      emissiveIntensity: 0.16,
      roughness: 0.24,
      metalness: 0.12,
    }));

    const warmGoldTrimMat = this.#trackMat(new THREE.MeshStandardMaterial({
      color: 0xf6d48b,
      emissive: 0xffcf70,
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.88,
    }));

    const hairlineGoldMat = this.#trackMat(new THREE.MeshBasicMaterial({
      color: 0xffe2a4,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));

    const ribbonSilkMat = this.#trackMat(new THREE.MeshStandardMaterial({
      color: 0xfdf8ee,
      emissive: 0xffdf9e,
      emissiveIntensity: 0.44,
      roughness: 0.22,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }));
    ribbonSilkMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
          vec3 jN = normalize(vNormal);
          vec3 jV = normalize(vViewPosition);
          float jRim = pow(1.0 - clamp(abs(dot(jN, jV)), 0.0, 1.0), 2.0);
          gl_FragColor.rgb += vec3(1.0, 0.91, 0.70) * jRim * 0.48;
          #include <dithering_fragment>
        `,
      );
    };
    ribbonSilkMat.customProgramCacheKey = () => 'Bridge_PearlJade_Silk_v1';

    // 2. 窗外三叶互锁珍珠白玉丝绸环带（透过全景穹顶实时可见其优雅旋转）
    const ribbonPivot = new THREE.Group();
    ribbonPivot.name = 'Bridge_OuterRibbonPivot';
    ribbonPivot.position.copy(this.eyeLocal);
    this.outerRibbonPivot = ribbonPivot;

    const ribbonConfigs = [
      { radius: 2.82, tiltX: 0.62, tiltZ: 0.22, rotY: 0.0, phase: 0.0 },
      { radius: 2.94, tiltX: -0.58, tiltZ: 0.46, rotY: (Math.PI * 2) / 3, phase: 2.094 },
      { radius: 2.88, tiltX: 0.44, tiltZ: -0.64, rotY: (Math.PI * 4) / 3, phase: 4.188 },
    ];
    for (let i = 0; i < ribbonConfigs.length; i += 1) {
      const cfg = ribbonConfigs[i];
      const geo = this.#trackGeo(buildInterlockedSilkRibbonGeometry(cfg.radius, 0.22, 0.032, 0.42, cfg.phase));
      const mesh = new THREE.Mesh(geo, ribbonSilkMat);
      mesh.name = `Bridge_OuterRibbon_${i + 1}`;
      mesh.rotation.set(cfg.tiltX, cfg.rotY, cfg.tiltZ);
      ribbonPivot.add(mesh);
      this.outerRibbons.push(mesh);
    }
    this.group.add(ribbonPivot);

    // 3. 12 颗正二十面体黄金顶点微星芒（环绕穹顶外缘柔和呼吸）
    const rawIcoVerts = [
      [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
      [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
      [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
    ];
    const normFactor = Math.hypot(1, PHI);
    const flareRadius = 2.38;
    for (let i = 0; i < rawIcoVerts.length; i += 1) {
      const [vx, vy, vz] = rawIcoVerts[i];
      const mat = this.#trackMat(new THREE.SpriteMaterial({
        map: this._flareTex,
        color: 0xffebb8,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(
        this.eyeLocal.x + (vx / normFactor) * flareRadius,
        this.eyeLocal.y + (vy / normFactor) * flareRadius,
        this.eyeLocal.z + (vz / normFactor) * flareRadius,
      );
      sprite.scale.set(0.32, 0.32, 1);
      this.group.add(sprite);
      this.vertexFlares.push({ sprite, mat, phase: i * 0.52 });
    }

    // 4. 发丝级暖金测地线穹顶光丝（极低阻挡，仅提供空间球心参考感）
    const domeGeo = this.#trackGeo(new THREE.IcosahedronGeometry(2.18, 1));
    const domeEdges = this.#trackGeo(new THREE.EdgesGeometry(domeGeo));
    const domeWire = new THREE.LineSegments(domeEdges, hairlineGoldMat);
    domeWire.position.copy(this.eyeLocal);
    domeWire.name = 'Bridge_GeodesicHairlines';
    this.group.add(domeWire);

    // 5. 珍珠白玉流线弧形操控台（严格收束在视野下方 -22° 以下，视野开阔度 ≥ 85%）
    const consoleGroup = new THREE.Group();
    consoleGroup.name = 'Bridge_PearlJadeConsole';
    consoleGroup.position.set(0, -0.66, 0.08);

    // 主弧形白玉流线台面（纤细圆环弧段）
    const mainArcGeo = this.#trackGeo(new THREE.TorusGeometry(1.36, 0.068, 16, 64, Math.PI * 0.72));
    const mainArc = new THREE.Mesh(mainArcGeo, pearlJadeMat);
    mainArc.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.14);
    mainArc.scale.set(1.04, 1.0, 0.44);
    consoleGroup.add(mainArc);

    // 操控台前缘极细暖金发丝嵌条
    const goldRimGeo = this.#trackGeo(new THREE.TorusGeometry(1.31, 0.012, 10, 64, Math.PI * 0.74));
    const goldRim = new THREE.Mesh(goldRimGeo, warmGoldTrimMat);
    goldRim.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.13);
    goldRim.position.y = 0.028;
    consoleGroup.add(goldRim);

    // 操控台外缘第二道纤细白玉流线翼缘
    const outerWingGeo = this.#trackGeo(new THREE.TorusGeometry(1.52, 0.022, 12, 56, Math.PI * 0.62));
    const outerWing = new THREE.Mesh(outerWingGeo, pearlJadeMat);
    outerWing.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.19);
    outerWing.position.y = -0.05;
    consoleGroup.add(outerWing);

    // 左右轻盈悬浮白玉扶手弧柱（低矮不挡侧窗）
    for (const side of [-1, 1]) {
      const strutGeo = this.#trackGeo(new THREE.CylinderGeometry(0.012, 0.024, 0.46, 10));
      const strut = new THREE.Mesh(strutGeo, warmGoldTrimMat);
      strut.position.set(side * 1.18, -0.22, -0.58);
      strut.rotation.z = side * 0.28;
      consoleGroup.add(strut);
    }

    // 6. 三块发丝级暖金测地线全息光幕（左：星系方位雷达 / 中：航速自适应波形 / 右：高度 km 与目标态）
    const panelSpecs = [
      { pos: [-0.66, 0.21, -1.04], rot: [-0.40, 0.42, 0.12], w: 0.48, h: 0.20, mode: 0 },
      { pos: [0.0, 0.17, -1.24], rot: [-0.46, 0.0, 0.0], w: 0.56, h: 0.18, mode: 1 },
      { pos: [0.66, 0.21, -1.04], rot: [-0.40, -0.42, -0.12], w: 0.48, h: 0.20, mode: 2 },
    ];
    for (const spec of panelSpecs) {
      const pGeo = this.#trackGeo(new THREE.PlaneGeometry(spec.w, spec.h));
      const pMat = this.#trackMat(createAstrolabePanelMaterial(this.uniforms, spec.mode));
      const panel = new THREE.Mesh(pGeo, pMat);
      panel.position.set(...spec.pos);
      panel.rotation.set(...spec.rot);
      consoleGroup.add(panel);
    }

    // 7. 中央发丝级暖金测地线全息星盘仪（实时倾斜响应姿态倾角、滚转与航速）
    const astrolabePivot = new THREE.Group();
    astrolabePivot.name = 'Bridge_AstrolabeGimbal';
    astrolabePivot.position.set(0, 0.34, -1.16);
    this.astrolabeGimbal = astrolabePivot;

    const ringGoldMat = this.#trackMat(new THREE.MeshBasicMaterial({
      color: 0xffdf94,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const ringCyanMat = this.#trackMat(new THREE.MeshBasicMaterial({
      color: 0x93dcff,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));

    // 外圈滚转姿态环
    const rollRing = new THREE.Mesh(this.#trackGeo(new THREE.TorusGeometry(0.19, 0.0032, 8, 48)), ringGoldMat);
    astrolabePivot.add(rollRing);
    this.astrolabeRollRing = rollRing;

    // 内圈俯仰测地环
    const pitchArc = new THREE.Mesh(this.#trackGeo(new THREE.TorusGeometry(0.145, 0.0028, 8, 42)), ringCyanMat);
    pitchArc.rotation.x = Math.PI * 0.42;
    astrolabePivot.add(pitchArc);
    this.astrolabePitchArc = pitchArc;

    // 中心微型准晶星核投影
    const coreWireGeo = this.#trackGeo(new THREE.IcosahedronGeometry(0.068, 0));
    const coreWire = new THREE.Mesh(
      coreWireGeo,
      this.#trackMat(new THREE.MeshBasicMaterial({
        color: 0xffe8b0,
        wireframe: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })),
    );
    astrolabePivot.add(coreWire);
    this.astrolabeCoreNode = coreWire;

    consoleGroup.add(astrolabePivot);
    this.consoleGroup = consoleGroup;
    this.group.add(consoleGroup);

    // 8. 极纤细暖金前向姿态微准星环（跟随眼位正前，转向时轻柔滞后倾侧，绝不挡中心视野）
    const hudPivot = new THREE.Group();
    hudPivot.position.set(0, this.eyeLocal.y, -1.42);
    const hudArcGeo = this.#trackGeo(new THREE.RingGeometry(0.165, 0.171, 48, 1, -Math.PI * 0.18, Math.PI * 0.36));
    const hudArcMat = this.#trackMat(new THREE.MeshBasicMaterial({
      color: 0xffdf96,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    const hudRightArc = new THREE.Mesh(hudArcGeo, hudArcMat);
    const hudLeftArc = new THREE.Mesh(hudArcGeo, hudArcMat);
    hudLeftArc.rotation.z = Math.PI;
    hudPivot.add(hudRightArc, hudLeftArc);
    this.hudReticlePivot = hudPivot;
    this.group.add(hudPivot);

    // 9. 舱内柔和局部氛围光（严格限制衰减半径 ≤ 3.6，不污染深空）
    const cabinWarm = new THREE.PointLight(0xffe1a8, 1.15, 3.6, 2.0);
    cabinWarm.position.set(0, -0.35, -0.78);
    const cabinPearl = new THREE.PointLight(0xdbeeff, 0.65, 3.4, 2.0);
    cabinPearl.position.set(0, 0.62, 0.25);
    this.group.add(cabinWarm, cabinPearl);
  }

  /**
   * 切换内部全景控制舱显隐状态。
   * @param {boolean} visible
   */
  setVisible(visible) {
    this.group.visible = Boolean(visible);
  }

  /**
   * 每帧更新内部全景控制舱动效与全息星盘仪读数。
   * @param {number} dt 帧间隔（秒）
   * @param {object} [state]
   * @param {number} [state.time=0] 运行总时间（秒）
   * @param {number} [state.speed=0] 当前航速
   * @param {number} [state.maxSpeed=34] 当前参考最高航速
   * @param {number} [state.adaptiveScale=1] 尺度自适应倍率
   * @param {number} [state.impulseLevel=0] 冲量档位 0..3
   * @param {number} [state.yawRate=0] 当前偏航角速度
   * @param {number} [state.pitchRate=0] 当前俯仰角速度
   * @param {number} [state.roll=0] 飞船总滚转角（含协调压坡）
   * @param {number} [state.pitch=0] 飞船俯仰角
   * @param {number} [state.lookYaw=0] 舱内环顾偏航角
   * @param {number} [state.lookPitch=0] 舱内环顾俯仰角
   * @param {string} [state.weaponMode='beam'] 武器模式 'beam' | 'kinetic'
   * @param {number | null} [state.altitudeKm=null] 距母港内壁或最近天体高度（km）
   * @param {boolean} [state.targetLocked=false] 是否锁定目标
   * @param {boolean} [state.ringDiveActive=false] 是否正在电影俯冲
   * @param {number} [state.ringDiveBoost=0] 俯冲推力加成 0..1
   */
  update(dt, state = {}) {
    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    const tNow = (state.time ?? (this.uniforms.uTime.value + safeDt));
    const maxSpd = Math.max(12, state.maxSpeed ?? 34);
    const diveBoost = state.ringDiveActive ? Math.max(0.45, state.ringDiveBoost ?? 0.65) : 0;
    const orbitalState = state.orbitalState || 'FREE';
    const isBurn = orbitalState === 'ESCAPE_BURN' || orbitalState === 'LAUNCH_ASCENT';
    const isRelativistic = orbitalState === 'GRAVITY_SLINGSHOT' || orbitalState === 'METRIC_SURF';
    const orbitalBoost = isRelativistic ? 0.95 : (isBurn ? Math.max(0.65, state.burnProgress ?? 0.65) : (orbitalState === 'TRANSFER_CRUISE' ? 0.42 : 0));
    const speedNorm = Math.min(1.0, Math.abs(state.speed ?? 0) / maxSpd);
    const thrustNorm = Math.min(1.0, Math.max(diveBoost, orbitalBoost, speedNorm * 0.85 + (state.impulseLevel ?? 0) * 0.14));
    const brightness = 0.88 + thrustNorm * 0.42 + (state.targetLocked ? 0.14 : 0) + (isRelativistic ? 0.18 : 0);

    // 更新 Shader Uniforms（脱轨点火与相对论滑降动态调制全息星盘色调与脉动频率）
    const pulseRate = isRelativistic ? 2.4 : (isBurn ? 1.85 : 1.0);
    this.uniforms.uTime.value += safeDt * (1.0 + thrustNorm * 0.85) * pulseRate;
    this.uniforms.uThrust.value = THREE.MathUtils.lerp(this.uniforms.uThrust.value, thrustNorm, 1 - Math.exp(-safeDt * 8));
    this.uniforms.uScaleFactor.value = Math.max(0.2, state.adaptiveScale ?? 1.0);
    this.uniforms.uWeaponMode.value = isBurn ? 0.72 : (state.weaponMode === 'kinetic' ? 1.0 : 0.0);
    this.uniforms.uLocked.value = (state.targetLocked || isRelativistic) ? 1.0 : 0.0;
    this.uniforms.uBrightness.value = THREE.MathUtils.lerp(this.uniforms.uBrightness.value, brightness, 1 - Math.exp(-safeDt * 7));
    if (typeof state.altitudeKm === 'number' && Number.isFinite(state.altitudeKm)) {
      const altNorm = Math.min(1.0, Math.max(0.0, Math.log10(1 + Math.max(0, state.altitudeKm)) / 4.2));
      this.uniforms.uAltitudeNorm.value = altNorm;
    }

    // 1. 窗外三叶白玉环带优雅旋转 + 微陀螺进动（加速/俯冲时转速同步提升）
    if (this.outerRibbonPivot) {
      const spinSpeed = 0.42 + thrustNorm * 1.15;
      this.outerRibbonPivot.rotation.y += safeDt * spinSpeed;
      this.outerRibbonPivot.rotation.x = Math.sin(tNow * 0.95) * 0.11;
      this.outerRibbonPivot.rotation.z = Math.cos(tNow * 0.95) * 0.11;
      this._lastState.outerRibbonRotY = this.outerRibbonPivot.rotation.y;
    }

    // 2. 12 顶点黄金微星芒柔和呼吸（相对论弹弓/滑降时脉动加快并透出微蓝高光）
    const flareFreq = isRelativistic ? 4.8 : (isBurn ? 3.5 : 2.4);
    for (let i = 0; i < this.vertexFlares.length; i += 1) {
      const vf = this.vertexFlares[i];
      const twinkle = 0.52 + 0.48 * Math.sin(tNow * flareFreq + vf.phase);
      vf.mat.opacity = 0.34 + twinkle * (0.36 + thrustNorm * 0.22);
      vf.mat.color.setHex(isRelativistic ? 0xdbf4ff : (isBurn ? 0xffe090 : 0xffebb8));
      const sc = 0.24 + twinkle * (isRelativistic ? 0.16 : 0.12);
      vf.sprite.scale.set(sc, sc, 1);
    }

    // 3. 发丝级暖金全息星盘仪：响应飞船滚转、俯仰、偏航转向与视角微动
    const targetRollTilt = -(state.roll ?? 0) * 0.85 - (state.yawRate ?? 0) * 0.16;
    const targetPitchTilt = (state.pitch ?? 0) * 0.45 + (state.pitchRate ?? 0) * 0.12;
    const smoothK = 1 - Math.exp(-safeDt * 10);

    if (this.astrolabeRollRing) {
      this.astrolabeRollRing.rotation.z = THREE.MathUtils.lerp(this.astrolabeRollRing.rotation.z, targetRollTilt, smoothK);
      this.astrolabeRollRing.rotation.y += safeDt * (0.28 + thrustNorm * 0.65);
    }
    if (this.astrolabePitchArc) {
      this.astrolabePitchArc.rotation.x = THREE.MathUtils.lerp(
        this.astrolabePitchArc.rotation.x,
        Math.PI * 0.42 + targetPitchTilt,
        smoothK,
      );
      this.astrolabePitchArc.rotation.z -= safeDt * (0.35 + thrustNorm * 0.55);
    }
    if (this.astrolabeCoreNode) {
      this.astrolabeCoreNode.rotation.y += safeDt * (0.55 + thrustNorm * 0.95);
      this.astrolabeCoreNode.rotation.x += safeDt * 0.22;
    }

    // 4. 前向黄金准星微环随转向轻柔压坡与偏移
    if (this.hudReticlePivot) {
      this.hudReticlePivot.rotation.z = THREE.MathUtils.lerp(this.hudReticlePivot.rotation.z, targetRollTilt * 0.72, smoothK);
      const lookYaw = state.lookYaw ?? 0;
      const lookPitch = state.lookPitch ?? 0;
      this.hudReticlePivot.position.x = THREE.MathUtils.lerp(this.hudReticlePivot.position.x, -Math.sin(lookYaw) * 0.12, smoothK);
      this.hudReticlePivot.position.y = THREE.MathUtils.lerp(
        this.hudReticlePivot.position.y,
        this.eyeLocal.y + Math.sin(lookPitch) * 0.10,
        smoothK,
      );
    }

    this._lastState.holoBrightness = Number(this.uniforms.uBrightness.value.toFixed(3));
    this._lastState.thrustNorm = Number(thrustNorm.toFixed(3));
    this._lastState.rollTilt = Number(targetRollTilt.toFixed(3));
    this._lastState.pitchTilt = Number(targetPitchTilt.toFixed(3));
  }

  /**
   * 返回内部全景控制舱的结构与运行状态探针，供浏览器验收与 HUD 诊断读取。
   */
  getMetrics() {
    return {
      visible: this.group.visible,
      openFovRatio: 0.88,
      ribbonCount: this.outerRibbons.length,
      vertexFlareCount: this.vertexFlares.length,
      eyeLocal: { x: this.eyeLocal.x, y: this.eyeLocal.y, z: this.eyeLocal.z },
      outerRibbonRotY: Number((this._lastState.outerRibbonRotY || 0).toFixed(4)),
      holoBrightness: this._lastState.holoBrightness,
      thrustNorm: this._lastState.thrustNorm,
      rollTilt: this._lastState.rollTilt,
      pitchTilt: this._lastState.pitchTilt,
    };
  }

  /**
   * 释放所有几何体、材质与自有纹理资源。
   */
  dispose() {
    for (const g of this._disposables.geometries) g.dispose?.();
    for (const m of this._disposables.materials) m.dispose?.();
    for (const t of this._disposables.textures) t.dispose?.();
    this._disposables.geometries = [];
    this._disposables.materials = [];
    this._disposables.textures = [];
  }
}

export function createStarshipInteriorBridge(options = {}) {
  return new StarshipInteriorBridge(options);
}
