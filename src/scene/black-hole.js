import * as THREE from 'three';

export function createRelativisticBlackHole(coreRadius = 5.2, diskOuter = 21.0) {
  const group = new THREE.Group();

  // 事件视界黑核
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(coreRadius, 56, 40),
    new THREE.MeshBasicMaterial({ color: 0x000000 })
  );
  group.add(core);

  // 相对论光子环（菲涅尔边缘细亮环，始终面向视角的爱因斯坦环感）
  const photonSphereMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float rim = pow(1.0 - ndv, 4.8);
        float innerRing = exp(-pow((ndv - 0.14) * 14.0, 2.0)) * 0.85;
        float shimmer = 0.90 + 0.10 * sin(atan(vLocalPos.y, vLocalPos.x) * 6.0 - uTime * 2.2);
        vec3 col = mix(vec3(0.96, 0.62, 0.30), vec3(1.0, 0.93, 0.82), clamp(innerRing + rim * 0.5, 0.0, 1.0));
        float alpha = clamp((rim * 0.88 + innerRing * 0.72) * shimmer, 0.0, 0.96);
        gl_FragColor = vec4(col * 1.25, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const photonSphere = new THREE.Mesh(new THREE.SphereGeometry(coreRadius * 1.12, 56, 40), photonSphereMat);
  group.add(photonSphere);

  // 引力透镜弯曲的上下吸积光晕弧（柔滑渐变 Shader 取代硬边 Torus）
  const lensArcMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        float r = length(vPos.xy);
        float angle = atan(vPos.y, vPos.x);
        float radial = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.85);
        float arcFade = pow(abs(sin(angle)), 0.75);
        float streak = 0.78 + 0.22 * sin(angle * 8.0 + uTime * 1.9 + r * 0.7);
        vec3 col = mix(vec3(0.88, 0.52, 0.26), vec3(1.0, 0.88, 0.68), 1.0 - vUv.y);
        gl_FragColor = vec4(col * streak, radial * arcFade * 0.42);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lensHalo = new THREE.Mesh(new THREE.RingGeometry(coreRadius * 1.04, coreRadius * 2.15, 96, 4), lensArcMat);
  lensHalo.rotation.y = 0.12;
  group.add(lensHalo);

  // 主吸积盘：螺旋湍流 + 多普勒相对论增亮 + 内缘光子高亮
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: coreRadius * 1.08 },
      uSpan: { value: diskOuter - coreRadius * 1.08 },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uInner;
      uniform float uSpan;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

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
        float r = length(vLocalPos.xy);
        float rNorm = clamp((r - uInner) / uSpan, 0.0, 1.0);
        if (rNorm <= 0.0 || rNorm >= 1.0) discard;

        float angle = atan(vLocalPos.y, vLocalPos.x);
        float omega = 1.95 / (0.32 + rNorm * 1.1);
        float spiral = angle + 9.2 / (r * 0.26 + 0.5) - uTime * omega;
        float rings = noise(vec2(r * 1.55, spiral * 2.0)) * 0.55
          + noise(vec2(r * 4.1, spiral * 4.0)) * 0.30
          + noise(vec2(r * 8.5, spiral * 6.0)) * 0.15;
        float isco = exp(-pow((rNorm - 0.06) * 18.0, 2.0)) * 0.65;
        float density = smoothstep(0.0, 0.07, rNorm) * pow(1.0 - rNorm, 1.8) * (0.42 + 0.85 * smoothstep(0.20, 0.86, rings)) + isco;

        vec3 tangentWorld = normalize(mat3(modelMatrix) * normalize(vec3(-vLocalPos.y, vLocalPos.x, 0.0)));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float doppler = dot(tangentWorld, viewDir);
        float beamBoost = pow(1.0 + doppler * 0.52, 2.2);

        vec3 hotInner = vec3(1.0, 0.90, 0.72);
        vec3 midOrange = vec3(0.95, 0.58, 0.26);
        vec3 outerRed = vec3(0.58, 0.22, 0.14);
        vec3 baseCol = mix(hotInner, midOrange, smoothstep(0.04, 0.38, rNorm));
        baseCol = mix(baseCol, outerRed, smoothstep(0.38, 0.92, rNorm));
        baseCol = mix(baseCol, vec3(0.84, 0.93, 1.0), smoothstep(0.12, 0.92, doppler) * (1.0 - rNorm * 0.65));

        gl_FragColor = vec4(baseCol * beamBoost * (0.82 + 0.62 * (1.0 - rNorm)), clamp(density * (0.58 + 0.44 * beamBoost), 0.0, 0.96));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const disk = new THREE.Mesh(new THREE.RingGeometry(coreRadius * 1.08, diskOuter, 144, 12), diskMat);
  disk.rotation.set(Math.PI * 0.44, -0.14, 0);
  group.add(disk);

  // 微弱相对论极轴喷流（柔滑透明 Shader）
  const jetMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.6);
        float along = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 2.2);
        float pulse = 0.8 + 0.2 * sin(vUv.y * 14.0 - uTime * 3.5);
        vec3 col = mix(vec3(0.52, 0.78, 1.0), vec3(0.88, 0.94, 1.0), 1.0 - vUv.y);
        gl_FragColor = vec4(col, edge * along * pulse * 0.22);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const sign of [-1, 1]) {
    const jetGeo = new THREE.CylinderGeometry(coreRadius * 0.72, coreRadius * 0.12, diskOuter * 1.15, 24, 1, true);
    jetGeo.translate(0, diskOuter * 0.58, 0);
    const jet = new THREE.Mesh(jetGeo, jetMat);
    if (sign < 0) jet.rotation.z = Math.PI;
    jet.rotation.x = -0.14;
    group.add(jet);
  }

  // 共享时钟代理，让外部更新 clockUniform.value 时同步驱动所有着色器
  const clockUniform = {
    get value() { return diskMat.uniforms.uTime.value; },
    set value(v) {
      diskMat.uniforms.uTime.value = v;
      photonSphereMat.uniforms.uTime.value = v;
      lensArcMat.uniforms.uTime.value = v;
      jetMat.uniforms.uTime.value = v;
    },
  };

  return { group, clockUniform };
}
