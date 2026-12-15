import * as THREE from 'three';
import { createIoPelePlume } from './io-pele-plume.js';

/**
 * 卫星天文现象与地质活动模块（移植自 solar-atlas/satellite-activity-geometry.ts 与 mars-moon-geology.ts）。
 * 覆盖：
 * - 木卫一 Io 活火山羽流 + 硫化物颗粒流 + 木星 Io 等离子体环面
 * - 土卫二 Enceladus 南极虎纹裂隙冰喷泉 + 土星 E 环冰雾带
 * - 木卫三 Ganymede 磁层驱动极光椭圆
 * - 土卫六 Titan 厚重橙金色氮/甲烷光化学雾霾外大气壳
 * - 海卫一 Triton 南半球季节性氮冰间歇泉 + 薄氮边缘大气
 * - 木卫二 Europa 候选水汽羽流
 * - 火卫一 Phobos / 火卫二 Deimos 三轴不规则小行星椭球与 Stickney 撞击坑几何变形
 */

let sharedParticleTex = null;
function getParticleTexture() {
  if (sharedParticleTex) return sharedParticleTex;
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const d = Math.hypot(dx, dy);
      const a = 1 - THREE.MathUtils.smoothstep(d, 0.16, 0.5);
      const off = (y * size + x) * 4;
      data[off] = data[off + 1] = data[off + 2] = 255;
      data[off + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  sharedParticleTex = tex;
  return tex;
}

/**
 * 弯曲渐变锥体地质羽流（移植自 solar-atlas/createGeologicPlumeGeometry，带高度 UV 柔边消散）
 */
function createGeologicPlumeGeometry(baseRadius, height, baseColor, tipColor, radialSegs = 14, heightSegs = 16) {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const low = new THREE.Color(baseColor);
  const high = new THREE.Color(tipColor);

  for (let row = 0; row <= heightSegs; row += 1) {
    const t = row / heightSegs;
    const taper = Math.pow(Math.max(0, 1 - t), 0.52);
    const ventBloom = 0.25 + 0.75 * THREE.MathUtils.smoothstep(t, 0.015, 0.24);
    const width = baseRadius * Math.max(0.03, taper * ventBloom) * (1 + 0.04 * Math.sin(t * 21 + 0.4));
    const cx = height * (0.14 * Math.sin(t * 2.25) + 0.025 * Math.sin(t * 7.1)) * t;
    const cz = height * (0.09 * Math.sin(t * 3.1 + 0.3) + 0.02 * Math.sin(t * 8.4)) * t;
    const col = low.clone().lerp(high, THREE.MathUtils.smoothstep(t, 0.05, 1));
    for (let s = 0; s <= radialSegs; s += 1) {
      const a = (s / radialSegs) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * width, t * height, cz + Math.sin(a) * width);
      colors.push(col.r, col.g, col.b);
      uvs.push(s / radialSegs, t);
    }
  }
  const stride = radialSegs + 1;
  for (let row = 0; row < heightSegs; row += 1) {
    for (let s = 0; s < radialSegs; s += 1) {
      const a = row * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 喷口粒子流场：水汽、冰粒或硫磺火山灰沿局部法线喷射、扩散并循环。
 */
function createActivityParticleField(radius, height, count, colorHex, opacity, seed, spread = 2.2, pointScale = 0.30) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const lanes = new Float32Array(count);
  let state = seed >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    phases[i] = rand();
    lanes[i] = (rand() - 0.5) * 2;
  }
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);

  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: colorHex,
      map: getParticleTexture(),
      size: Math.max(0.004, radius * pointScale),
      transparent: true,
      alphaTest: 0.015,
      opacity,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;

  const update = (time) => {
    for (let i = 0; i < count; i += 1) {
      const age = (phases[i] + time * 0.75) % 1;
      const sp = radius * (0.18 + age * spread);
      const ang = i * 2.399963 + seed * 0.01;
      const drift = lanes[i] * radius * age * 0.68;
      positions[i * 3] = Math.cos(ang) * sp + drift;
      positions[i * 3 + 1] = height * age;
      positions[i * 3 + 2] = Math.sin(ang) * sp - drift * 0.35;
    }
    posAttr.needsUpdate = true;
  };
  update(0);
  points.userData.update = update;
  return points;
}

/** 将羽流锥体与粒子喷发场锚定到卫星球面指定法线方向。 */
function mountVentPlume(parentMesh, radius, normalVec, options) {
  const { plumeRadius, plumeHeight, baseColor, tipColor, particleCount, particleOpacity, seed, spread } = options;
  const dir = new THREE.Vector3(...normalVec).normalize();
  const anchor = new THREE.Group();
  anchor.position.copy(dir).multiplyScalar(radius * 0.992);
  anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  const plumeGeo = createGeologicPlumeGeometry(plumeRadius, plumeHeight * 0.72, baseColor, tipColor);
  const plumeMat = new THREE.ShaderMaterial({
    vertexShader: `
      attribute vec3 color;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vColor = color;
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        float hFade = pow(max(0.0, 1.0 - vUv.y), 1.65) * smoothstep(0.0, 0.10, vUv.y);
        float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vView))), 1.45);
        float alpha = clamp(hFade * edgeFade * 0.42, 0.0, 0.48);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(vColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  const particles = createActivityParticleField(plumeRadius, plumeHeight * 1.25, particleCount, tipColor, particleOpacity, seed, spread);
  anchor.add(plumeMesh, particles);
  parentMesh.add(anchor);
  return particles.userData.update;
}

/**
 * 为火卫一/火卫二赋予真实三轴不规则小行星形态（含 Phobos Stickney 巨型撞击坑）。
 */
export function applyIrregularMoonGeometry(geometry, moonId, radius) {
  if (moonId !== 'phobos' && moonId !== 'deimos') return;
  const axes = moonId === 'phobos' ? [1.22, 0.98, 0.84] : [1.18, 0.95, 0.86];
  const stickneyDir = new THREE.Vector3(-0.72, 0.16, 0.67).normalize();
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    let r = radius * (
      1.0
      + 0.08 * Math.sin(dir.x * 5.2 + dir.y * 3.1)
      + 0.05 * Math.cos(dir.z * 7.4 - dir.x * 4.3)
    );
    if (moonId === 'phobos') {
      const ang = dir.angleTo(stickneyDir);
      if (ang < 0.56) {
        const t = ang / 0.56;
        const bowl = Math.cos(t * Math.PI * 0.5);
        r *= 1.0 - 0.24 * bowl * bowl + 0.03 * Math.exp(-Math.pow((t - 0.86) / 0.10, 2));
      }
    }
    pos.setXYZ(i, dir.x * r * axes[0], dir.y * r * axes[1], dir.z * r * axes[2]);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();

  // SphereGeometry duplicates its UV seam and poles. After displacement,
  // smooth only those coincident normals, without welding UVs or the crater.
  if (moonId !== 'phobos' || geometry.type !== 'SphereGeometry') return;
  const { widthSegments, phiLength, thetaStart, thetaLength } = geometry.parameters;
  if (phiLength !== 2 * Math.PI || thetaStart !== 0 || thetaLength !== Math.PI) return;
  const stride = Math.max(3, Math.floor(widthSegments)) + 1;
  const normal = geometry.attributes.normal;
  const sum = new THREE.Vector3();
  for (let row = 0; row < pos.count; row += stride) {
    const pole = row === 0 || row === pos.count - stride;
    const step = pole ? 1 : stride - 1;
    sum.set(0, 0, 0);
    for (let i = row; i < row + stride; i += step) sum.add(v.fromBufferAttribute(normal, i));
    sum.normalize();
    for (let i = row; i < row + stride; i += step) normal.setXYZ(i, sum.x, sum.y, sum.z);
  }
}

/**
 * 木星 Io 硫等离子体环面（环绕木卫一轨道的淡紫青辉光等离子体带）
 */
export function createIoPlasmaTorus(orbitalRadius) {
  const geo = new THREE.TorusGeometry(orbitalRadius, orbitalRadius * 0.048, 20, 128);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#7d9eff') } },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(vView)));
        float soft = pow(facing, 1.8) * 0.095;
        gl_FragColor = vec4(uColor, soft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const torus = new THREE.Mesh(geo, mat);
  torus.rotation.x = Math.PI / 2 - Math.asin(0.16);
  torus.name = 'io-plasma-torus';
  return torus;
}

/**
 * 土星 E 环（源自土卫二南极冰喷泉的稀薄淡蓝外冰雾环）
 */
export function createSaturnERingMesh(enceladusOrbitRadius) {
  const innerR = enceladusOrbitRadius * 0.82;
  const outerR = enceladusOrbitRadius * 1.48;
  const geo = new THREE.RingGeometry(innerR, outerR, 128);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#9ad8f4') } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float t = vUv.x;
        float bell = exp(-pow((t - 0.34) / 0.28, 2.0));
        gl_FragColor = vec4(uColor, bell * 0.14);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2 + Math.asin(0.16);
  mesh.name = 'saturn-e-ring';
  return mesh;
}

/**
 * 为卫星挂载天文活动与氛围壳层（火山羽流、南极冰喷泉、磁层极光、厚氮雾霾壳）。
 */
export function attachSatellitePhenomena(moon, moonMesh, radius, naturalIo = false) {
  const updaters = [];

  if (naturalIo) {
    const pele = createIoPelePlume(radius, moonMesh.material?.uniforms?.uLight);
    moonMesh.add(pele.mesh);
    moonMesh.userData.updateIoPlume = pele.update;
  } else if (moon.id === 'io') {
    const anchors = [
      [0.18, 0.08, 0.98],
      [-0.52, 0.16, 0.83],
      [0.42, -0.28, 0.86],
    ];
    anchors.forEach((norm, idx) => {
      updaters.push(mountVentPlume(moonMesh, radius, norm, {
        plumeRadius: radius * 0.18,
        plumeHeight: radius * (0.68 + idx * 0.10),
        baseColor: '#ff5d22',
        tipColor: '#ffd46a',
        particleCount: 36,
        particleOpacity: 0.72,
        seed: 101 + idx * 37,
        spread: 2.3,
      }));
    });
  } else if (moon.id === 'enceladus') {
    const jets = [
      [0.0, -1.0, 0.0],
      [0.18, -0.96, 0.14],
      [-0.16, -0.97, -0.12],
    ];
    jets.forEach((norm, idx) => {
      updaters.push(mountVentPlume(moonMesh, radius, norm, {
        plumeRadius: radius * 0.16,
        plumeHeight: radius * (0.95 - idx * 0.12),
        baseColor: '#b8ecff',
        tipColor: '#eefaff',
        particleCount: 44,
        particleOpacity: 0.78,
        seed: 307 + idx * 41,
        spread: 2.6,
      }));
    });
  } else if (moon.id === 'europa') {
    updaters.push(mountVentPlume(moonMesh, radius, [0.12, -0.95, 0.28], {
      plumeRadius: radius * 0.12,
      plumeHeight: radius * 0.48,
      baseColor: '#98d8f0',
      tipColor: '#dcf6ff',
      particleCount: 22,
      particleOpacity: 0.42,
      seed: 509,
      spread: 2.0,
    }));
  } else if (moon.id === 'triton') {
    updaters.push(mountVentPlume(moonMesh, radius, [0.0, -0.80, 0.60], {
      plumeRadius: radius * 0.13,
      plumeHeight: radius * 0.62,
      baseColor: '#7a8a9c',
      tipColor: '#c4d4e8',
      particleCount: 28,
      particleOpacity: 0.52,
      seed: 701,
      spread: 1.9,
    }));
  } else if (moon.id === 'ganymede') {
    // One curved shell for both poles. Break the oval into soft curtains
    // and attenuate it on the sunlit side.
    const aurMat = new THREE.ShaderMaterial({
      uniforms: {
        uLight: moonMesh.material?.uniforms?.uLight ?? { value: new THREE.Vector3(1, 0, 0) },
        uTime: { value: 0 },
      },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vPole, vWorldN;
        void main() {
          vPole = normal;
          vWorldN = mat3(modelMatrix)*normal;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 vPole, vWorldN;
        uniform vec3 uLight;
        uniform float uTime;
        void main() {
          vec3 p = normalize(vPole);
          if(abs(p.y)<.79) discard;
          vec2 cap = (p.xz + vec2(.052,-.042)*p.y)*vec2(.93,1.11);
          float a = atan(cap.y,cap.x+.00001), t = uTime*.21;
          float d = length(cap)-.345+.034*sin(3.*a+t)+.012*sin(8.*a-t);
          float arc = exp(-d*d*517.)*(.52+.48*cos(4.*a+.76*sin(11.*a+t)-t));
          float fringe = .64+.36*sin(a*29.+2.*sin(a*7.)+d*34.+t);
          float night = 1.-smoothstep(-.23,.56,dot(normalize(vWorldN),normalize(uLight)));
          float opacity = arc*(.13+.44*night)*fringe;
          if(opacity<.003) discard;
          gl_FragColor = vec4(mix(vec3(.04,.39,.58),vec3(.09,.88,.56),fringe),opacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const aur = new THREE.Mesh(new THREE.SphereGeometry(radius*1.009, 72, 48), aurMat);
    aur.name = 'ganymede-polar-aurora';
    moonMesh.add(aur);
    updaters.push(t => { aurMat.uniforms.uTime.value = t; });
  } else if (moon.id === 'titan') {
    // 厚重橙金色氮甲烷光化学雾霾外大气壳
    const hazeMat = new THREE.ShaderMaterial({
      uniforms: { uLight: moonMesh.material?.uniforms?.uLight ?? { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: `
        varying vec3 vNormalView;
        varying vec3 vView;
        varying vec3 vWorldN;
        void main() {
          vNormalView = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          vWorldN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uLight;
        varying vec3 vNormalView;
        varying vec3 vView;
        varying vec3 vWorldN;
        void main() {
          float ndl = dot(normalize(vWorldN), normalize(uLight));
          float day = smoothstep(-0.18, 0.42, ndl);
          float facing = clamp(dot(normalize(vNormalView),normalize(vView)),0.,1.);
          float rim = pow(1.-facing,2.2);
          float alpha = (.15+.61*rim)*day*smoothstep(0.,.22,facing);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(mix(vec3(.84,.41,.12),vec3(.54,.69,.92),rim), alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const haze = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.034, 80, 56), hazeMat);
    haze.name = 'titan-methane-haze';
    moonMesh.userData.hasLimbHaze = true;
    moonMesh.add(haze);
  }

  if (updaters.length > 0) {
    moonMesh.userData.updatePhenomena = (time) => {
      for (const fn of updaters) fn(time);
    };
  }
}
