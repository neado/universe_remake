import * as THREE from 'three';

/**
 * 丝状发射星云 Shader 材质（Domain-Warped FBM 电离细丝 + 暗尘卷遮蔽，取代径向渐变圆斑贴片）
 */
function createFilamentNebulaMat(primaryHex, secondaryHex, opacity = 0.55, seed = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPrimary: { value: new THREE.Color(primaryHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
      uOpacity: { value: opacity },
      uSeed: { value: seed },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 scale = vec3(
          length(modelMatrix[0].xyz),
          length(modelMatrix[1].xyz),
          1.0
        );
        mvCenter.xy += position.xy * scale.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;

      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        return noise2(p) * 0.52 + noise2(p * 2.13 + 3.7) * 0.27
          + noise2(p * 4.41 - 1.9) * 0.14 + noise2(p * 8.7 + 5.1) * 0.07;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        vec2 q = vec2(fbm(p * 2.4 + uSeed), fbm(p * 2.4 + vec2(4.2, -2.8) + uSeed));
        float ridge = 1.0 - abs(fbm(p * 3.1 + q * 1.65) * 2.0 - 1.0);
        float filaments = pow(clamp(ridge, 0.0, 1.0), 2.3);
        float dustRift = smoothstep(0.46, 0.78, fbm(p * 3.6 - q * 1.1 + 7.3));
        float envelope = exp(-r * r * 3.8) * (1.0 - smoothstep(0.62, 1.0, r));
        float core = exp(-r * r * 14.0) * 0.42;
        float density = (filaments * (1.0 - dustRift * 0.65) + core) * envelope;
        if (density < 0.005) discard;
        vec3 col = mix(uPrimary, uSecondary, clamp(q.x * 0.85 + core, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(density * uOpacity, 0.0, 0.72));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * 细丝状超新星遗迹激波壳 Shader（撕裂角向同步辐射细丝，替代生硬 RingGeometry 圆圈）
 */
function createRemnantShockMat(colorHex, opacity = 0.56, seed = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uSeed: { value: seed },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 scale = vec3(
          length(modelMatrix[0].xyz),
          length(modelMatrix[1].xyz),
          1.0
        );
        mvCenter.xy += position.xy * scale.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;

      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float warp = noise2(vec2(cos(ang) * 3.0 + uSeed, sin(ang) * 3.0)) * 0.14;
        float shell = exp(-pow((r - 0.58 + warp) / 0.095, 2.0));
        float filament = pow(0.5 + 0.5 * sin(ang * 13.0 + noise2(p * 6.0 + uSeed) * 5.0), 2.2);
        float pulsarWind = exp(-r * r * 12.0) * 0.55;
        float alpha = (shell * (0.35 + 0.65 * filament) + pulsarWind) * (1.0 - smoothstep(0.76, 1.0, r));
        if (alpha < 0.005) discard;
        vec3 col = mix(uColor, vec3(0.95, 0.98, 1.0), pulsarWind * 0.6);
        gl_FragColor = vec4(col, clamp(alpha * uOpacity, 0.0, 0.78));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * 银晕球状星团 Shader（King-Profile 致密核 + 离散点星粒感，告别模糊黄圆斑）
 */
function createGlobularClusterMat(seed = 1.0) {
  return new THREE.ShaderMaterial({
    uniforms: { uSeed: { value: seed } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 scale = vec3(
          length(modelMatrix[0].xyz),
          length(modelMatrix[1].xyz),
          1.0
        );
        mvCenter.xy += position.xy * scale.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform float uSeed;
      varying vec2 vUv;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float king = 1.0 / pow(1.0 + (r * 4.2) * (r * 4.2), 1.65);
        float sparkle = step(0.84, hash2(floor(vUv * 42.0) + uSeed)) * exp(-r * 2.8);
        float alpha = clamp((king * 0.72 + sparkle * 0.55) * (1.0 - smoothstep(0.7, 1.0, r)), 0.0, 0.85);
        if (alpha < 0.004) discard;
        vec3 col = mix(vec3(0.92, 0.72, 0.46), vec3(1.0, 0.95, 0.86), king);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * 05 银河系内部天体与天文现象（电影级去圆斑贴片版本）：
 * 1. 人马座 A*（Sgr A*）银心黑洞暗核与相对论透镜光子环
 * 2. FBM 丝状电离发射星云（M42 猎户座、船底座 η、天鹅座 X、礁湖 M8）
 * 3. 撕裂激波丝状超新星遗迹（蟹状 M1 / 面纱星云）
 * 4. 脉冲星软边等离磁极喷流束
 * 5. King-Profile 银晕球状星团
 */
export function createMilkyWayPhenomena(galaxyStructure, seed = 'ATLAS-7') {
  const group = new THREE.Group();
  const unitPlane = new THREE.PlaneGeometry(1, 1);

  const makeBillboard = (mat, w, h) => {
    const m = new THREE.Mesh(unitPlane, mat);
    m.scale.set(w, h, 1);
    m.frustumCulled = false;
    return m;
  };

  // 1. 人马座 A*（Sgr A*）
  const sgrA = new THREE.Group();
  const sgrCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0x020204 })
  );
  const sgrRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 2.25, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffcf8a, side: THREE.DoubleSide, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  sgrRing.rotation.x = Math.PI * 0.42;
  const einsteinArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.06, 8, 48, Math.PI * 1.15),
    new THREE.MeshBasicMaterial({
      color: 0xffe4b8, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  sgrA.add(sgrCore, sgrRing, einsteinArc);
  group.add(sgrA);

  // 2. 河内丝状发射星云
  const nebulae = [
    { pos: [36, 1.2, 36], size: 10.5, c1: '#e0608c', c2: '#8ec4ff', op: 0.56, seed: 1.7 },
    { pos: [-26, 0.8, 42], size: 13.0, c1: '#d85888', c2: '#ffd4a8', op: 0.50, seed: 4.3 },
    { pos: [44, 0.6, 12], size: 11.2, c1: '#48b8d8', c2: '#a8e2ff', op: 0.48, seed: 7.9 },
    { pos: [16, -0.9, 28], size: 9.0, c1: '#dc6896', c2: '#f6c8a8', op: 0.46, seed: 11.2 },
    { pos: [-46, 0.4, -22], size: 12.0, c1: '#cf5a8a', c2: '#9ac2eb', op: 0.44, seed: 15.6 },
  ];
  for (const n of nebulae) {
    const mesh = makeBillboard(createFilamentNebulaMat(n.c1, n.c2, n.op, n.seed), n.size, n.size * 0.78);
    mesh.position.set(...n.pos);
    group.add(mesh);
  }

  // 3. 激波丝状超新星遗迹
  const remnants = [
    { pos: [46, 1.4, 44], r: 3.4, seed: 2.1 },
    { pos: [-38, -1.1, 14], r: 4.0, seed: 6.4 },
    { pos: [18, 1.6, -42], r: 3.6, seed: 9.8 },
  ];
  for (const rem of remnants) {
    const shock = makeBillboard(createRemnantShockMat('#66dcff', 0.62, rem.seed), rem.r * 2.0, rem.r * 2.0);
    shock.position.set(...rem.pos);
    group.add(shock);
  }

  // 4. 脉冲星（软边渐变等离子辐射束，无几何硬边圆锥）
  const pulsars = [];
  const pulsarSpecs = [
    { pos: [28, 1.5, 42], speed: 4.2 },
    { pos: [-32, -1.2, -34], speed: 5.4 },
  ];
  const beamGeo = new THREE.CylinderGeometry(0.42, 0.04, 7.2, 16, 1, true);
  beamGeo.translate(0, 3.6, 0);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#7ceeff') } },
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
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float softEdge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.8);
        float axial = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.85);
        gl_FragColor = vec4(uColor, softEdge * axial * 0.44);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const spec of pulsarSpecs) {
    const pNode = new THREE.Group();
    pNode.position.set(...spec.pos);
    const star = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xe8fbff })
    );
    const b1 = new THREE.Mesh(beamGeo, beamMat);
    const b2 = new THREE.Mesh(beamGeo, beamMat);
    b2.rotation.z = Math.PI;
    pNode.add(star, b1, b2);
    pNode.rotation.z = 0.55;
    group.add(pNode);
    pulsars.push({ node: pNode, speed: spec.speed });
  }

  // 5. King-Profile 银晕球状星团
  const globularCoords = [
    [-18, 18, 14], [24, -19, -16], [-32, -16, 26], [12, 22, -28],
    [38, 15, 22], [-42, 17, -18], [8, -24, 34], [-14, -22, -36],
  ];
  globularCoords.forEach(([gx, gy, gz], idx) => {
    const gc = makeBillboard(createGlobularClusterMat(idx * 3.1 + 0.7), 4.8, 4.8);
    gc.position.set(gx, gy, gz);
    group.add(gc);
  });

  galaxyStructure.add(group);

  return function updatePhenomena(dt) {
    for (const p of pulsars) {
      p.node.rotation.y += dt * p.speed;
    }
    sgrRing.rotation.z += dt * 0.45;
  };
}
