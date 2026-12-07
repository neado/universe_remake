import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function isChunkedWebOrigin() {
  return typeof window !== 'undefined' && /^https?:$/i.test(window.location?.protocol ?? '');
}

/** 昼半球瑞利散射薄大气 Shader（含晨昏线瑞利红移，背阳面严格归零） */
export function createRayleighAtmosphere(radius, colorHex, intensity = 0.72, power = 3.4) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uPower: { value: power },
      uSunWorldPos: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      uniform vec3 uSunWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(uSunWorldPos - vWorldPos);
        float ndl = dot(N, sunDir);
        float dayMask = smoothstep(-0.14, 0.38, ndl);
        float twilight = exp(-pow((ndl + 0.02) / 0.16, 2.0)) * 0.34;
        float fresnel = pow(1.0 - max(0.0, dot(N, viewDir)), uPower);
        vec3 twilightCol = mix(uColor, vec3(1.0, 0.42, 0.16), twilight * 0.75);
        float alpha = clamp(fresnel * dayMask * uIntensity * 0.86, 0.0, 0.78);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(twilightCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 34), mat);
}

/** 含卡西尼环缝、恩克环缝、冰晶微差与行星球体解析本影的物理光照土星环 */
export function createSaturnRingMesh(innerR, outerR, planetRadius = innerR / 1.27) {
  const width = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < width; x++) {
    const t = x / width;
    let alpha = 0.88;
    // C 环（内侧半透明暗纱）-> B 环（高密亮环）-> 卡西尼环缝 -> A 环 -> 恩克环缝 -> F 环细边
    if (t < 0.15) alpha = 0.08 + (t / 0.15) * 0.24;
    else if (t < 0.22) alpha = 0.32 + ((t - 0.15) / 0.07) * 0.56;
    else if (t > 0.595 && t < 0.665) alpha = 0.015; // 卡西尼环缝纯黑透空
    else if (t > 0.665 && t < 0.685) alpha = 0.58;
    else if (t > 0.875 && t < 0.892) alpha = 0.05; // 恩克环缝锐利暗缝
    else if (t > 0.94 && t < 0.97) alpha = ((0.97 - t) / 0.03) * 0.52;
    else if (t >= 0.97 && t < 0.985) alpha = 0.02;
    else if (t >= 0.985) alpha = Math.sin(((t - 0.985) / 0.015) * Math.PI) * 0.45; // 外缘 F 环细丝
    const ripple = 0.82 + 0.18 * Math.sin(t * 240) * Math.cos(t * 53) * (0.65 + 0.35 * Math.sin(t * 610));
    const coolMix = 0.5 + 0.5 * Math.sin(t * 34.0);
    const r = Math.floor((226 - coolMix * 22) * ripple);
    const g = Math.floor((208 - coolMix * 12) * ripple);
    const b = Math.floor((178 + coolMix * 24) * ripple);
    ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, alpha * ripple).toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const geo = new THREE.RingGeometry(innerR, outerR, 144);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
  }
  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uPlanetRadius: { value: planetRadius },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vPlanetCenter;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vPlanetCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uPlanetRadius;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vPlanetCenter;
      float ringHash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec4 texel = texture2D(uMap, vUv);
        vec3 sunDir = normalize(-vWorldPos);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 toCenter = vPlanetCenter - vWorldPos;
        float proj = dot(toCenter, sunDir);
        float perpDist = length(toCenter - sunDir * max(0.0, proj));
        float ringShadow = proj > 0.0
          ? smoothstep(uPlanetRadius * 0.985, uPlanetRadius * 1.035, perpDist)
          : 1.0;
        float phase = 0.88 + 0.22 * pow(max(0.0, dot(-viewDir, sunDir)), 3.0);
        // 移植自 solar-atlas/saturn-ring-material.ts：暖象牙冰晶散射与稀有冰晶微闪
        vec2 iceUv = vLocalPos.xy * 18.0;
        vec2 iceCell = floor(iceUv);
        vec2 iceLocal = fract(iceUv);
        float iceSeed = ringHash2(iceCell);
        vec2 icePoint = vec2(0.22) + vec2(ringHash2(iceCell + 17.3), ringHash2(iceCell + 43.7)) * 0.56;
        float iceDist = length(iceLocal - icePoint);
        float iceRare = smoothstep(0.90, 0.97, iceSeed);
        float iceSparkle = (1.0 - smoothstep(0.045, 0.16, iceDist)) * iceRare
          * (0.82 + 0.18 * sin(uTime * 0.34 + iceSeed * 6.28318)) * ringShadow;
        vec3 col = texel.rgb * vec3(1.06, 1.0, 0.90) * phase * (0.02 + 0.92 * ringShadow);
        col = mix(col, vec3(0.68, 0.86, 0.94), iceSparkle * 0.24 * texel.a);
        gl_FragColor = vec4(col, texel.a * 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(geo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.rotation.z = 0.36;
  return ring;
}

/** 天王星高精度连续冰蓝微光环带（替代锯齿硬切环形片，含行星球体本影） */
export function createUranusRingMesh(innerR, outerR, planetRadius) {
  const geo = new THREE.RingGeometry(innerR, outerR, 144);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#80c4cc') },
      uPlanetRadius: { value: planetRadius },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vPlanetCenter;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vPlanetCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPlanetRadius;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vPlanetCenter;
      void main() {
        float t = clamp(vUv.x, 0.0, 1.0);
        float bands = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.86, 1.0, t));
        float fine = 0.42
          + 0.36 * pow(0.5 + 0.5 * sin(t * 42.0), 2.0)
          + 0.22 * pow(0.5 + 0.5 * sin(t * 115.0 + 1.1), 3.0);
        float epsilonRing = exp(-pow((t - 0.84) / 0.032, 2.0)) * 0.42;
        float alpha = clamp((bands * fine * 0.26 + epsilonRing * 0.34), 0.0, 0.44);
        if (alpha < 0.01) discard;
        vec3 sunDir = normalize(-vWorldPos);
        vec3 toCenter = vPlanetCenter - vWorldPos;
        float proj = dot(toCenter, sunDir);
        float perpDist = length(toCenter - sunDir * max(0.0, proj));
        float ringShadow = proj > 0.0
          ? smoothstep(uPlanetRadius * 0.985, uPlanetRadius * 1.035, perpDist)
          : 1.0;
        gl_FragColor = vec4(uColor * (0.02 + 0.92 * ringShadow), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

/** 哈雷彗星：含椭圆轨道线 + 动态背离太阳的离子尾与尘埃尾 */
export function createHalleyComet(parentGroup, orbitContainer = null) {
  const a = 78, e = 0.78, inc = THREE.MathUtils.degToRad(162.3);

  // 绘制哈雷彗星大偏心率椭圆轨道线
  const orbitPts = [];
  for (let i = 0; i <= 160; i++) {
    const E = (i / 160) * Math.PI * 2;
    const xOrb = a * (Math.cos(E) - e);
    const zOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);
    orbitPts.push(new THREE.Vector3(xOrb, zOrb * Math.sin(inc), zOrb * Math.cos(inc)));
  }
  const halleyOrbit = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(orbitPts),
    new THREE.LineBasicMaterial({ color: 0x7cb8e8, transparent: true, opacity: 0.045, depthWrite: false })
  );
  (orbitContainer ?? parentGroup).add(halleyOrbit);

  const node = new THREE.Group();
  const tailGroup = new THREE.Group();
  node.add(tailGroup);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6e8 })
  );
  node.add(core);

  // 柔和蓝白彗发（Coma）光晕
  const comaMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float c = pow(max(0.0, dot(normalize(vNormal), normalize(vView))), 3.0);
        gl_FragColor = vec4(0.76, 0.90, 1.0, c * 0.42);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  node.add(new THREE.Mesh(new THREE.SphereGeometry(1.45, 18, 14), comaMat));

  // 自定义透明渐变彗尾着色器（消除硬边圆锥感）
  const makeTailMaterial = (colorHex, opacity) => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float softEdge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.45);
        float lengthFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 2.3);
        gl_FragColor = vec4(uColor, softEdge * lengthFade * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const ionGeo = new THREE.CylinderGeometry(1.35, 0.22, 24.0, 20, 1, true);
  ionGeo.rotateX(Math.PI / 2);
  ionGeo.translate(0, 0, 12.0);
  tailGroup.add(new THREE.Mesh(ionGeo, makeTailMaterial(0x7cc4ff, 0.56)));

  const dustGeo = new THREE.CylinderGeometry(2.35, 0.35, 17.5, 20, 1, true);
  dustGeo.rotateX(Math.PI / 2);
  dustGeo.translate(0, 0, 8.75);
  const dustTail = new THREE.Mesh(dustGeo, makeTailMaterial(0xe8d2ae, 0.34));
  dustTail.rotation.y = 0.18;
  tailGroup.add(dustTail);

  parentGroup.add(node);

  let phase = 0.26;
  const away = new THREE.Vector3();

  return function updateHalley(dt) {
    phase += dt * 0.16;
    let E = phase;
    for (let i = 0; i < 4; i++) E -= (E - e * Math.sin(E) - phase) / (1 - e * Math.cos(E));
    const xOrb = a * (Math.cos(E) - e);
    const zOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);
    node.position.set(xOrb, zOrb * Math.sin(inc), zOrb * Math.cos(inc));

    const dist = Math.max(node.position.length(), 10);
    away.copy(node.position).normalize();
    tailGroup.lookAt(node.position.clone().add(away));
    tailGroup.scale.set(1, 1, THREE.MathUtils.clamp(42 / dist, 0.45, 2.3));
  };
}

/** 恒星日冕与色球层耀斑壳（细腻边缘辉光，消除大团雾霾感） */
export function createSolarCoronaShell(radius = 5.4, colorHex = '#ffd488') {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vPos;
      void main() {
        vPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vPos;
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vView)));
        float rim = pow(1.0 - ndv, 3.8);
        float a = atan(vPos.y, vPos.x);
        float b = atan(vPos.z, length(vPos.xy));
        float flare = 0.56 + 0.28 * sin(a * 7.0 + uTime * 0.72) * cos(b * 5.0 - uTime * 0.55)
                    + 0.16 * sin(a * 13.0 - uTime * 1.15 + b * 4.0);
        float arc = pow(max(0.0, sin(a * 3.0 - uTime * 0.42 + b * 4.0) * cos(b * 3.0 + uTime * 0.3)), 5.0) * 0.42;
        vec3 col = mix(uColor, vec3(1.0, 0.88, 0.62), rim * 0.55 + arc);
        float alpha = clamp((rim * flare * 0.38 + arc * rim * 0.46), 0.0, 0.52);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 28), mat);
}

/** 类地/气态行星独立云层球壳（程序 FBM 卷云） */
export function createPlanetCloudLayer(radius, tintHex = '#ffffff', opacity = 0.58) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(tintHex) },
      uOpacity: { value: opacity },
      uSunWorldPos: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocal = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uSunWorldPos;
      varying vec3 vLocal;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), u.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), u.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }
      void main() {
        vec3 p = vLocal * 3.6;
        float f = noise(p) * 0.55 + noise(p * 2.3) * 0.30 + noise(p * 5.1) * 0.15;
        float cloud = smoothstep(0.46, 0.78, f);
        vec3 sunDir = normalize(uSunWorldPos - vWorldPos);
        float day = 0.16 + 0.84 * smoothstep(-0.12, 0.35, dot(normalize(vWorldNormal), sunDir));
        gl_FragColor = vec4(uColor * day, cloud * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 26), mat);
}

/** 卫星轨道按相机距离渐显 */
export function updateMoonOrbitVisibility(planets, cameraPos, showOrbits = true) {
  const hostPos = new THREE.Vector3();
  for (const p of planets) {
    if (!p.moons?.length) continue;
    p.object.getWorldPosition(hostPos);
    const dist = cameraPos.distanceTo(hostPos);
    const fadeDist = Math.max(46, p.body.radius * 20);
    const prox = THREE.MathUtils.clamp(1 - (dist - fadeDist * 0.45) / (fadeDist * 0.75), 0, 1);
    for (const m of p.moons) {
      m.orbit.visible = showOrbits && prox > 0.02;
      m.orbit.material.opacity = 0.15 * prox;
    }
  }
}

/**
 * 深空黄道尘埃盘与太阳风星际介质薄纱（替代生硬雷达线框网格）：
 * - 零同心环、零放射射线、零刻度线，纯多层柔和 FBM 星际微尘旋流与平滑指数衰减
 */
export function createSciFiSolarGrid(maxOrbit = 115, accentHex = '#ffd8a4') {
  const group = new THREE.Group();
  const radius = Math.max(95, maxOrbit * 1.42);
  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(accentHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec2 centered = (vUv - vec2(0.5)) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;
        float ang = atan(centered.y, centered.x) + r * 1.8 - uTime * 0.025;
        vec2 flow = vec2(cos(ang), sin(ang)) * (r * 3.4);
        float wisp = noise(flow + vec2(1.7, -0.9)) * 0.62 + noise(flow * 2.2 - vec2(0.4, 2.1)) * 0.38;
        float dust = smoothstep(0.32, 0.85, wisp);
        float fade = smoothstep(0.04, 0.18, r) * pow(1.0 - r, 1.75);
        vec3 col = mix(vec3(0.30, 0.46, 0.72), uColor, pow(1.0 - r, 1.4));
        gl_FragColor = vec4(col, clamp(dust * fade * 0.022, 0.0, 0.020));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dustPlane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.1, radius * 2.1), dustMat);
  dustPlane.rotation.x = -Math.PI / 2;
  dustPlane.position.y = -0.15;
  group.add(dustPlane);

  group.userData.update = (time) => {
    dustMat.uniforms.uTime.value = time;
  };
  return group;
}

/** 行星动态相位尾迹弧（克制细弧线，收向低饱和冷白/淡香槟金） */
export function createOrbitalPhaseTrail(colorHex = '#66e8f8', segments = 40) {
  const positions = new Float32Array((segments + 1) * 3);
  const colors = new Float32Array((segments + 1) * 3);
  const base = new THREE.Color('#c8d4e6').lerp(new THREE.Color(colorHex), 0.35);
  const head = new THREE.Color('#eef4ff').lerp(base, 0.32);
  const c = new THREE.Color();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments; // 0 = tail, 1 = planet head
    const intensity = Math.pow(t, 2.8);
    c.copy(base).lerp(head, t * 0.52).multiplyScalar(intensity);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.userData.segments = segments;
  return line;
}

/** 保持导出兼容但不绘制突兀垂直垂线与底面脚标 */
export function createPlanetTelemetryPin() {
  const group = new THREE.Group();
  group.userData.updatePin = () => {};
  return group;
}

/** 恒星 4 向锐利天文衍射十字星芒与干净 HDR 炫光核芯 */
export function createStarGlintSprite(colorHex = '#ffd898', size = 56) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(colorHex) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5);
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float coreGlow = exp(-d * 11.5) * 0.88;
        float corona = exp(-d * 5.8) * 0.22 * (1.0 - smoothstep(0.45, 0.95, d));
        float sx = exp(-abs(p.y) * 240.0) * exp(-abs(p.x) * 4.2);
        float sy = exp(-abs(p.x) * 240.0) * exp(-abs(p.y) * 4.2);
        float diagA = exp(-abs(p.x + p.y) * 220.0) * exp(-d * 5.2) * 0.26;
        float diagB = exp(-abs(p.x - p.y) * 220.0) * exp(-d * 5.2) * 0.26;
        float spikes = (sx + sy) * 0.72 * (1.0 - smoothstep(0.65, 1.0, d)) + (diagA + diagB) * 0.44;
        float total = coreGlow + corona + spikes;
        vec3 col = mix(vec3(1.0, 0.62, 0.20), vec3(1.0, 0.97, 0.90), clamp(coreGlow * 0.65 + spikes * 0.80, 0.0, 1.0)) * (1.15 + coreGlow * 0.85);
        gl_FragColor = vec4(col, clamp(total, 0.0, 0.86));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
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

/** 程序恒星系外围冰尘碎屑带与内区暖尘环（赋予 07 恒星系深邃天文景深） */
export function createExoDebrisDisk(maxOrbit = 110, starColorHex = '#ffd8a4', random = Math.random, pixelRatio = 1.5) {
  const count = 1350;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const starTint = new THREE.Color(starColorHex);
  const iceTint = new THREE.Color('#88a8cc');
  const warmTint = new THREE.Color('#c8a888').lerp(starTint, 0.35);
  const col = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const innerRing = i < count * 0.25;
    const r = innerRing
      ? maxOrbit * (0.42 + random() * 0.14)
      : maxOrbit * (1.08 + random() * 0.38);
    const a = random() * Math.PI * 2;
    const scatterY = (random() + random() - 1) * (innerRing ? 1.8 : 4.2);
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = scatterY;
    positions[i * 3 + 2] = Math.sin(a) * r;
    col.copy(innerRing ? warmTint : iceTint).multiplyScalar(0.55 + random() * 0.45);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    sizes[i] = 0.36 + random() ** 3.2 * 0.95;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: pixelRatio } },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (160.0 / max(40.0, -mv.z)), 0.7, 3.6);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float a = exp(-d * d * 8.0) * 0.36;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

/** 恒星色球层边缘湍流球壳（取代穿帮甜甜圈几何，仅掠射角显现微弱日珥丝缕） */
export function createEpicSolarProminence(radius = 7.6, colorHex = '#ffd488') {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);
  const hotColor = new THREE.Color('#fff5dd').lerp(baseColor, 0.35);

  const chromoMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: baseColor },
      uHotColor: { value: hotColor },
    },
    vertexShader: `
      varying vec3 vLocalDir;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uHotColor;
      varying vec3 vLocalDir;
      varying vec3 vNormal;
      varying vec3 vView;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), u.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), u.x), u.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), u.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), u.x), u.y),
          u.z
        );
      }
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vView)));
        float rim = pow(1.0 - ndv, 5.5);
        vec3 p = normalize(vLocalDir);
        float n1 = noise(p * 6.5 + vec3(uTime * 0.16, -uTime * 0.11, uTime * 0.08));
        float n2 = noise(p * 15.0 - vec3(uTime * 0.22, uTime * 0.14, 0.0));
        float wisp = smoothstep(0.46, 0.88, n1 * 0.65 + n2 * 0.35);
        float alpha = clamp(rim * wisp * 0.36, 0.0, 0.28);
        if (alpha < 0.003) discard;
        vec3 col = mix(uColor, uHotColor, wisp * 0.72);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.12, 48, 32),
    chromoMat,
  );
  group.add(shell);

  group.userData.update = (time) => {
    chromoMat.uniforms.uTime.value = time;
  };
  return group;
}

let earthGlbPromise = null;
function loadEarthGlb() {
  if (!earthGlbPromise) {
    const loader = new GLTFLoader();
    earthGlbPromise = loader.loadAsync('./assets/solar/earth-epic.glb').catch(() => null);
  }
  return earthGlbPromise;
}

/**
 * 异步升级地球为 Blender 烘焙的多通道科幻史诗地球（含海洋高光、城市夜光、极光与独立云层）。
 * 保留 earthModel.material.uniforms.uLight 与 this.picks 拾取接口；单文件离线版自动跳过。
 */
export function upgradeEarthWithBlenderGLB(earthModel, radius = 1.65) {
  if (!earthModel || !isChunkedWebOrigin()) return;

  loadEarthGlb().then((gltf) => {
    if (!gltf || !earthModel.parent) return;

    let surfMatSrc = null;
    let cloudMatSrc = null;
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.name.includes('Earth_Surface') || obj.material.name?.includes('Earth_Surface')) {
        surfMatSrc = obj.material;
      } else if (obj.name.includes('Earth_Clouds') || obj.material.name?.includes('Earth_Clouds')) {
        cloudMatSrc = obj.material;
      }
    });

    const albedoMap = surfMatSrc?.map ?? null;
    const roughMap = surfMatSrc?.roughnessMap ?? null;
    const normalMap = surfMatSrc?.normalMap ?? null;
    const nightMap = surfMatSrc?.emissiveMap ?? null;
    const cloudMap = cloudMatSrc?.map ?? null;
    if (!albedoMap) return;

    for (const tex of [albedoMap, roughMap, normalMap, nightMap, cloudMap]) {
      if (!tex) continue;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    }

    const oldLight = earthModel.material?.uniforms?.uLight?.value?.clone() ?? new THREE.Vector3(0, 1, 0);
    const epicSurfaceMat = new THREE.ShaderMaterial({
      uniforms: {
        uLight: { value: oldLight },
        uTime: { value: 0 },
        uAlbedo: { value: albedoMap },
        uRoughness: { value: roughMap },
        uNormal: { value: normalMap },
        uNight: { value: nightMap },
        uCloudMap: { value: cloudMap },
        uHasRough: { value: roughMap ? 1 : 0 },
        uHasNormal: { value: normalMap ? 1 : 0 },
        uHasNight: { value: nightMap ? 1 : 0 },
        uHasCloudMap: { value: cloudMap ? 1 : 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalDir;
        void main() {
          vUv = uv;
          vLocalDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLight;
        uniform float uTime;
        uniform sampler2D uAlbedo;
        uniform sampler2D uRoughness;
        uniform sampler2D uNormal;
        uniform sampler2D uNight;
        uniform sampler2D uCloudMap;
        uniform float uHasRough;
        uniform float uHasNormal;
        uniform float uHasNight;
        uniform float uHasCloudMap;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalDir;

        void main() {
          vec3 baseN = normalize(vNormal);
          vec3 up = abs(baseN.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 T = normalize(cross(up, baseN));
          vec3 B = normalize(cross(baseN, T));
          vec3 N = baseN;
          if (uHasNormal > 0.5) {
            vec3 mapN = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
            mapN.xy *= 1.18;
            N = normalize(T * mapN.x + B * mapN.y + baseN * mapN.z);
          }

          vec3 L = normalize(uLight);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 H = normalize(L + V);

          vec3 albedo = texture2D(uAlbedo, vUv).rgb;
          float rough = uHasRough > 0.5 ? texture2D(uRoughness, vUv).r : 0.65;
          vec3 nightLights = uHasNight > 0.5 ? texture2D(uNight, vUv).rgb : vec3(0.0);

          float ndl = dot(N, L);
          float baseNdl = dot(baseN, L);
          float dayWrap = smoothstep(-0.10, 0.22, baseNdl);
          float diffuse = max(0.0, ndl) * smoothstep(-0.08, 0.14, baseNdl);

          // 海洋镜面高光（低粗糙度区域产生干净太阳反光，不越过泛光阈值）
          float oceanMask = 1.0 - smoothstep(0.22, 0.55, rough);
          float specPower = mix(22.0, 110.0, oceanMask);
          float spec = pow(max(0.0, dot(N, H)), specPower) * oceanMask * max(0.0, baseNdl) * 0.72;

          // 极窄柔和的晨昏线瑞利散射过渡（避免球心出现生硬棕橙竖条）
          float terminator = exp(-pow((baseNdl + 0.01) / 0.055, 2.0)) * (1.0 - max(0.0, dot(baseN, V)) * 0.45);
          vec3 twilightCol = vec3(1.0, 0.48, 0.20) * terminator * 0.11;

          // 极高纬极细电离极光薄弧（极克制微光，绝不在暗面形成大块色斑）
          float nightMask = 1.0 - smoothstep(-0.18, 0.10, baseNdl);
          float aurLat = abs(vLocalDir.y);
          float aurRing = exp(-pow((aurLat - 0.81) / 0.032, 2.0));
          float aurCurtain = pow(0.5 + 0.5 * sin(atan(vLocalDir.z, vLocalDir.x) * 9.0 + uTime * 0.45), 3.0)
            * (0.55 + 0.45 * sin(atan(vLocalDir.z, vLocalDir.x) * 23.0 - uTime * 0.7));
          vec3 aurora = vec3(0.14, 0.88, 0.58) * aurRing * aurCurtain * nightMask * 0.14;

          // 地表云影：沿太阳切向偏移采样云图，形成轨道级云层立体投影
          float cloudShadow = 0.0;
          if (uHasCloudMap > 0.5) {
            vec2 shadowUv = vUv + vec2(dot(T, L), dot(B, L)) * 0.0045;
            vec4 cloudSample = texture2D(uCloudMap, shadowUv);
            cloudShadow = smoothstep(0.18, 0.86, max(cloudSample.r, cloudSample.g)) * max(0.0, baseNdl);
          }

          // 边缘大气瑞利轮廓光：严格绑定向阳遮罩，背阳面 100% 归零
          float sunFacing = smoothstep(-0.18, 0.28, baseNdl);
          float fresnel = pow(1.0 - max(0.0, dot(baseN, V)), 3.2);
          vec3 rimGlow = vec3(0.28, 0.68, 1.0) * fresnel * sunFacing * 0.88;

          vec3 dayColor = (albedo * (0.008 + diffuse * 0.96) + vec3(0.92, 0.97, 1.0) * spec) * (1.0 - cloudShadow * 0.42) + twilightCol;
          vec3 nightColor = albedo * vec3(0.005, 0.009, 0.016) + nightLights * nightMask * 1.55 + aurora;
          vec3 finalCol = mix(nightColor, dayColor, dayWrap) + rimGlow;

          gl_FragColor = vec4(finalCol, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    const prevMat = earthModel.material;
    earthModel.material = epicSurfaceMat;
    if (prevMat && prevMat !== epicSurfaceMat) prevMat.dispose?.();
    earthModel.userData.epicClock = epicSurfaceMat.uniforms.uTime;

    // 挂载独立旋转云层球壳
    if (cloudMap && !earthModel.getObjectByName('earth-epic-clouds')) {
      const cloudMat = new THREE.ShaderMaterial({
        uniforms: {
          uLight: epicSurfaceMat.uniforms.uLight,
          uCloudMap: { value: cloudMap },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uLight;
          uniform sampler2D uCloudMap;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vWorldPos;
          void main() {
            vec4 tex = texture2D(uCloudMap, vUv);
            float alpha = smoothstep(0.14, 0.88, max(tex.r, tex.g));
            if (alpha < 0.02) discard;
            vec3 N = normalize(vNormal);
            vec3 L = normalize(uLight);
            float ndl = dot(N, L);
            float day = 0.004 + 0.94 * smoothstep(-0.12, 0.28, ndl);
            float twilight = exp(-pow((ndl + 0.02) / 0.14, 2.0)) * 0.22;
            vec3 col = mix(vec3(0.55, 0.72, 0.96), vec3(0.96, 0.95, 0.92), day) * day + vec3(1.0, 0.48, 0.20) * twilight;
            gl_FragColor = vec4(col, alpha * 0.82);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      const cloudShell = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.018, 56, 40), cloudMat);
      cloudShell.name = 'earth-epic-clouds';
      earthModel.add(cloudShell);
      earthModel.userData.epicClouds = cloudShell;
    }
  });
}

let asteroidGlbPromise = null;
function loadAsteroidGlb() {
  if (!asteroidGlbPromise) {
    const loader = new GLTFLoader();
    asteroidGlbPromise = loader.loadAsync('./assets/solar/asteroid-pack.glb').catch(() => null);
  }
  return asteroidGlbPromise;
}

/**
 * 异步为太阳系主小行星带叠加 Blender 立体碎石 InstancedMesh（受太阳中心点光源照亮）。
 * 单文件离线版自动跳过，保留原有粒子带兜底。
 */
export function upgradeAsteroidBeltWithBlenderGLB(beltGroup, seedStr = 'sol') {
  if (!beltGroup || !isChunkedWebOrigin()) return;

  loadAsteroidGlb().then((gltf) => {
    if (!gltf || !beltGroup.parent || beltGroup.getObjectByName('epic-asteroid-belt')) return;

    const prototypes = [];
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        prototypes.push({ geometry: obj.geometry, material: obj.material });
      }
    });
    if (!prototypes.length) return;

    const container = new THREE.Group();
    container.name = 'epic-asteroid-belt';
    let s = 2166136261;
    for (let i = 0; i < seedStr.length; i += 1) {
      s ^= seedStr.charCodeAt(i);
      s = Math.imul(s, 16777619);
    }
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const perProto = 110;
    const dummy = new THREE.Object3D();
    for (let pIdx = 0; pIdx < prototypes.length; pIdx += 1) {
      const proto = prototypes[pIdx];
      const mat = proto.material?.clone() ?? new THREE.MeshStandardMaterial({ color: '#7a7166', roughness: 0.8 });
      mat.roughness = Math.max(0.45, mat.roughness ?? 0.78);
      const inst = new THREE.InstancedMesh(proto.geometry, mat, perProto);
      inst.name = `asteroid-inst-${pIdx}`;

      for (let i = 0; i < perProto; i += 1) {
        const radius = 66 + (rand() + rand()) * 19;
        const angle = rand() * Math.PI * 2;
        const y = (rand() - rand()) * 3.8;
        dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        dummy.rotation.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
        const sc = 0.42 + rand() ** 1.6 * 0.78;
        dummy.scale.set(sc * (0.8 + rand() * 0.45), sc * (0.75 + rand() * 0.4), sc * (0.8 + rand() * 0.45));
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      container.add(inst);
    }

    beltGroup.add(container);
    beltGroup.userData.epicAsteroidBelt = container;
  });
}

let nebulaGlbPromise = null;
function loadNebulaGlb() {
  if (!nebulaGlbPromise) {
    const loader = new GLTFLoader();
    nebulaGlbPromise = loader.loadAsync('./assets/solar/nebula-skybox.glb').catch(() => null);
  }
  return nebulaGlbPromise;
}

/**
 * 异步加载 Blender 生成的 2K 深空星云全景天空盒（BackSide），为太阳系/恒星系增加宏观宇宙景深。
 */
export function upgradeSolarNebulaSkybox(backdropGroup, radius = 1400) {
  if (!backdropGroup || !isChunkedWebOrigin()) return;

  loadNebulaGlb().then((gltf) => {
    if (!gltf || !backdropGroup.parent || backdropGroup.getObjectByName('epic-nebula-skybox')) return;
    let map = null;
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.material?.map && !map) map = obj.material.map;
    });
    if (!map) return;
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 40, 28),
      new THREE.MeshBasicMaterial({
        map,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        color: new THREE.Color(0.62, 0.68, 0.80),
      }),
    );
    dome.name = 'epic-nebula-skybox';
    dome.renderOrder = -10;
    backdropGroup.add(dome);
  });
}

/**
 * 不规则流线型太阳日冕流（移植自 solar-atlas/solar-activity-geometry.ts）。
 * 使用固定 3D 平面低透明流线打破对称光晕，保留日面轮廓清晰度。
 */
export function createSolarCoronaStreamers(radius = 7.6, seed = 'sol') {
  const group = new THREE.Group();
  group.name = 'solar-corona-streamers';
  let s = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    s ^= seed.charCodeAt(i);
    s = Math.imul(s, 16777619);
  }
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const tau = Math.PI * 2;
  for (let i = 0; i < 11; i += 1) {
    const a = (i / 11) * tau + (rand() - 0.5) * 0.18;
    const len = 3.4 + rand() * 4.2;
    const bendFreq = 1.2 + rand() * 0.7;
    const points = Array.from({ length: 10 }, (_, j) => {
      const t = j / 9;
      const bend = Math.sin(t * Math.PI * bendFreq + i) * (0.14 + t * 0.36);
      const r = radius + t * len;
      return new THREE.Vector3(
        Math.cos(a) * r - Math.sin(a) * bend,
        Math.sin(a) * r + Math.cos(a) * bend,
        0,
      );
    });
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({
        color: i % 3 === 0 ? '#ffcc86' : '#ff8b42',
        transparent: true,
        opacity: 0.065 + rand() * 0.06,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    line.rotation.set((rand() - 0.5) * 0.75, (rand() - 0.5) * 0.75, (rand() - 0.5) * 0.14);
    group.add(line);
  }
  return group;
}

/**
 * 太阳风径向微粒流（移植自 solar-atlas/solar-wind-veil.ts）。
 * 240 颗暖金微粒沿径向与切向螺旋向外缓慢吹拂，营造恒星风动力学质感。
 */
export function createSolarWindVeil(minRadius = 8.4, seed = 'sol-wind') {
  const count = 240;
  const positions = new Float32Array(count * 3);
  const directions = [];
  const tangents = [];
  const phases = new Float32Array(count);

  let s = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    s ^= seed.charCodeAt(i);
    s = Math.imul(s, 16777619);
  }
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = minRadius + rand() * 6.5;
    const y = (rand() * 2 - 1) * r * 0.68;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    directions.push(dir);
    const refAxis = Math.abs(dir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    tangents.push(new THREE.Vector3().crossVectors(dir, refAxis).normalize());
    phases[i] = rand() * Math.PI * 2;
    positions[i * 3] = dir.x * r;
    positions[i * 3 + 1] = dir.y * r;
    positions[i * 3 + 2] = dir.z * r;
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);

  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,244,214,1)');
  grad.addColorStop(0.4, 'rgba(255,212,140,0.45)');
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const sprite = new THREE.CanvasTexture(canvas);

  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: '#ffd995',
      map: sprite,
      alphaTest: 0.012,
      size: 0.42,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.name = 'solar-wind-veil';
  const scratch = new THREE.Vector3();

  points.userData.update = (time) => {
    for (let i = 0; i < count; i += 1) {
      const cycle = ((time * 0.22 + phases[i] / (Math.PI * 2)) % 1 + 1) % 1;
      const r = minRadius + cycle * 9.5;
      const swirl = Math.sin(cycle * Math.PI) * 0.72;
      scratch.copy(directions[i]).multiplyScalar(r).addScaledVector(tangents[i], swirl);
      positions[i * 3] = scratch.x;
      positions[i * 3 + 1] = scratch.y;
      positions[i * 3 + 2] = scratch.z;
    }
    posAttr.needsUpdate = true;
  };
  return points;
}

/**
 * 昼侧平流动态云壳（移植自 solar-atlas/planet-atmosphere-material.ts）。
 * 严格以太阳世界位置判定昼夜遮罩，背阳面干净归零，晨昏线呈现暖红移过渡。
 */
export function createPlanetCloudEnvelope(radius, kind = 'earth') {
  const isEarth = kind === 'earth';
  const isJupiter = kind === 'jupiter';
  const isSaturn = kind === 'saturn';
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunWorldPos: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldN;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunWorldPos;
      varying vec3 vLocal;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldN;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm3(vec3 p) {
        float v = 0.0;
        v += noise3(p) * 0.58; p *= 2.03;
        v += noise3(p) * 0.27; p *= 2.01;
        v += noise3(p) * 0.10;
        return v;
      }
      void main() {
        float sunFace = dot(normalize(vWorldN), normalize(uSunWorldPos - vWorldPos));
        float litGate = smoothstep(-0.14, 0.38, sunFace);
        float termBand = exp(-pow((sunFace + 0.02) / 0.16, 2.0)) * 0.34;
        if (litGate <= 0.001 && termBand <= 0.004) discard;
        vec3 q = normalize(vLocal);
        float facing = max(dot(normalize(vNormalView), normalize(vViewDir)), 0.0);
        float rim = pow(1.0 - facing, 2.15);
        ${isEarth
          ? `float cA = fbm3(q * 7.2 + vec3(uTime * 0.018, 0.0, -uTime * 0.012));
             float cB = fbm3(q * 18.0 - vec3(2.0, 4.0, uTime * 0.03));
             float cloud = smoothstep(0.49, 0.70, cA * 0.72 + cB * 0.28);
             float alpha = (cloud * 0.26 + rim * 0.12) * litGate;
             vec3 col = mix(vec3(0.80, 0.91, 1.0), vec3(1.0, 0.46, 0.18), termBand * 0.72);`
          : isJupiter
            ? `float lat = asin(clamp(q.y, -1.0, 1.0));
               float shear = uTime * (0.010 + 0.006 * cos(lat * 2.0));
               float deck = 0.5 + 0.5 * sin(lat * 24.0 + fbm3(q * 4.8) * 4.2 + shear);
               float eddy = fbm3(q * 13.0 + vec3(shear * 1.7, -shear, 0.4));
               float cloud = smoothstep(0.42, 0.78, deck * 0.70 + eddy * 0.30);
               float alpha = (cloud * 0.045 + rim * 0.07) * litGate;
               vec3 col = mix(vec3(0.88, 0.74, 0.52), vec3(0.90, 0.52, 0.22), termBand * 0.62);`
            : isSaturn
              ? `float lat = asin(clamp(q.y, -1.0, 1.0));
                 float shear = uTime * (0.012 + 0.005 * cos(lat * 3.0));
                 float deck = 0.5 + 0.5 * sin(lat * 22.0 + fbm3(q * 4.2) * 3.1 + shear);
                 float haze = fbm3(q * 11.0 + vec3(shear * 1.3, 0.0, -shear * 0.7));
                 float cloud = smoothstep(0.40, 0.80, deck * 0.74 + haze * 0.26);
                 float alpha = (cloud * 0.08 + rim * 0.11) * litGate;
                 vec3 col = mix(vec3(0.94, 0.86, 0.68), vec3(0.92, 0.64, 0.36), termBand * 0.58);`
              : `float lat = asin(clamp(q.y, -1.0, 1.0));
               float drift = uTime * 0.018;
               float deck = 0.5 + 0.5 * sin(lat * 28.0 + fbm3(q * 5.4) * 5.0 + drift * 2.0);
               float veil = fbm3(vec3(q.x * 8.0 + drift, q.y * 18.0, q.z * 8.0 - drift));
               float cloud = smoothstep(0.38, 0.82, deck * 0.62 + veil * 0.38);
               float alpha = (cloud * 0.22 + rim * 0.15) * litGate;
               vec3 col = mix(vec3(1.0, 0.80, 0.48), vec3(0.96, 0.44, 0.16), termBand * 0.70);`
        }
        float outAlpha = clamp(alpha * (1.0 + termBand * 0.28), 0.0, 0.80);
        if (outAlpha < 0.002) discard;
        gl_FragColor = vec4(col, outAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 34), mat);
}

let observatoryGlbPromise = null;
function loadObservatoryGlb() {
  if (!observatoryGlbPromise) {
    const loader = new GLTFLoader();
    observatoryGlbPromise = loader.loadAsync('./assets/solar/deep-space-observatory.glb').catch(() => null);
  }
  return observatoryGlbPromise;
}

/**
 * 深空巡天观测站（L2 黄金六边形主镜观测站）：
 * 离线单文件版使用轻量程序化几何兜底；分块 Web 版异步升级为 Blender MCP 高精 GLB。
 */
export function createDeepSpaceObservatory(earthRadius = 1.96) {
  const group = new THREE.Group();
  group.name = 'deep-space-observatory';
  const baseScale = Math.max(0.14, earthRadius * 0.145);

  const fallback = new THREE.Group();
  fallback.name = 'observatory-fallback';
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f2c15a', metalness: 0.92, roughness: 0.20, emissive: '#3b2606', emissiveIntensity: 0.25 });
  const shieldMat = new THREE.MeshStandardMaterial({ color: '#b4c0d0', metalness: 0.82, roughness: 0.30, side: THREE.DoubleSide });
  const mirrorDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.08, 6), goldMat);
  mirrorDisk.rotation.x = Math.PI * 0.5;
  const shield = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.14, 4), shieldMat);
  shield.position.set(0, -0.48, 0);
  shield.rotation.y = Math.PI * 0.25;
  const bus = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), goldMat);
  bus.position.set(0, -0.25, -0.18);
  fallback.add(mirrorDisk, shield, bus);
  fallback.scale.setScalar(baseScale);
  group.add(fallback);

  if (isChunkedWebOrigin()) {
    loadObservatoryGlb().then((gltf) => {
      if (!gltf || !group.parent || group.getObjectByName('observatory-glb')) return;
      const root = gltf.scene.clone(true);
      root.name = 'observatory-glb';
      root.scale.setScalar(baseScale);
      root.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mat = obj.material;
          if (mat.isMeshStandardMaterial) {
            mat.metalness = Math.min(mat.metalness, 0.52);
            mat.roughness = Math.max(mat.roughness, 0.28);
            if (mat.color && (!mat.emissive || mat.emissive.getHex() === 0)) {
              mat.emissive = mat.color.clone().multiplyScalar(0.28);
              mat.emissiveIntensity = 0.65;
            }
          }
          mat.needsUpdate = true;
        }
      });
      fallback.visible = false;
      group.add(root);
    });
  }

  return group;
}
