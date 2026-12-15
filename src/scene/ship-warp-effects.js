import * as THREE from 'three';

// Canonical exploration ship faces -Z. The atlas cruiser adapts this local
// frame at its pivot, keeping both the compression cone and wakes in 3D.
export function createShipWarpEffects() {
  const fxGroup = new THREE.Group();
  fxGroup.name = 'Ship_AtmoDiveFx';
  fxGroup.visible = false;

  // 1. 舰首大气压缩等离子激波锥（穿云与高速俯冲时泛起暖金-冰蓝气动摩擦流光）
  const shockU = { uTime: { value: 0 }, uIntensity: { value: 0 } };
  const shockGeo = new THREE.ConeGeometry(2.75, 4.4, 36, 1, true);
  shockGeo.rotateX(-Math.PI * 0.5);
  shockGeo.translate(0, 0, -1.65);
  const shockMat = new THREE.ShaderMaterial({
    uniforms: shockU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        float tip = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.18, 1.0, vUv.y));
        float rim = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.7);
        float wave1 = 0.55 + 0.45 * sin(vUv.x * 25.13 + uTime * 9.0 + vUv.y * 12.0);
        float wave2 = 0.6 + 0.4 * sin(vUv.y * 28.0 - uTime * 16.0);
        vec3 col = mix(vec3(0.45, 0.82, 1.0), vec3(1.0, 0.68, 0.30), smoothstep(0.25, 0.88, vUv.y));
        float alpha = tip * (0.28 + 0.72 * rim) * wave1 * wave2 * uIntensity * 0.78;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shockMesh = new THREE.Mesh(shockGeo, shockMat);
  fxGroup.add(shockMesh);

  // 2. 双翼高速气动凝结拉烟带（俯冲压坡与桶滚时拖出柔和冰白气动流线）
  const trailU = { uTime: { value: 0 }, uIntensity: { value: 0 } };
  const trailMat = new THREE.ShaderMaterial({
    uniforms: trailU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float along = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.08, 1.0, vUv.y));
        float across = pow(max(0.0, sin(vUv.x * 3.14159265)), 1.8);
        float streak = 0.68 + 0.32 * sin(vUv.y * 22.0 - uTime * 18.0);
        vec3 col = mix(vec3(0.84, 0.94, 1.0), vec3(1.0, 0.88, 0.70), vUv.y * 0.45);
        float alpha = along * across * streak * uIntensity * 0.56;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const trailGeo = new THREE.PlaneGeometry(0.42, 13.5, 1, 8);
  trailGeo.rotateX(Math.PI * 0.5);
  trailGeo.translate(0, 0, 7.2);
  const trailLeft = new THREE.Mesh(trailGeo, trailMat);
  trailLeft.position.set(-1.75, 0.06, 0.35);
  const trailRight = new THREE.Mesh(trailGeo, trailMat);
  trailRight.position.set(1.75, 0.06, 0.35);
  fxGroup.add(trailLeft, trailRight);

  return { group: fxGroup, shockU, trailU };
}
