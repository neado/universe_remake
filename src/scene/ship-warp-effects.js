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

  // 2. Twin azurite engine wakes. Each plume is a narrow, curved 3D ribbon;
  // animated transverse phase gives it a restrained corkscrew without noise.
  const trailU = { uTime: { value: 0 }, uIntensity: { value: 0 } };
  const trailMat = new THREE.ShaderMaterial({
    uniforms: trailU,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float t = uv.y;
        float phase = t * 15.0 - uTime * 2.6;
        p.x *= (0.60 + 1.35 * t) * (0.93 + 0.07 * cos(phase));
        p.x += sin(t * 5.4 + uTime * 0.48) * t * t * 0.34;
        p.x += cos(phase) * t * 0.075;
        p.y += sin(phase) * t * 0.11;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float t = vUv.y;
        float phase = t * 26.0 - uTime * 6.8;
        float x = 2.0 * vUv.x - 1.0;
        float envelope = smoothstep(0.0, 0.045, t) * (1.0 - smoothstep(0.13, 1.0, t));
        float edge = 1.0 - smoothstep(0.16, 1.0, abs(x));
        float curl = sin(phase + 0.45*sin(phase*.67 + x*5.)) * t;
        float filament = exp(-12.0*abs(x-.44*curl))+.58*exp(-18.0*abs(x+.34*curl+.17));
        float mist = (.64+.36*sin(phase*.73+x*5.+curl))*edge;
        vec3 col = mix(vec3(.025,.21,.55),vec3(.13,.77,.94),min(1.0,filament));
        col = mix(vec3(.96,.56,.2),col,smoothstep(0.0,.15,t));
        float alpha = envelope * edge * (.36*mist + .54*filament) * uIntensity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const trailGeo = new THREE.PlaneGeometry(0.72, 13.5, 2, 36);
  trailGeo.rotateX(Math.PI * 0.5);
  trailGeo.translate(0, 0, 7.2);
  const trailLeft = new THREE.Mesh(trailGeo, trailMat);
  trailLeft.position.set(-0.82, 0.04, 0.2);
  trailLeft.rotation.z = -.46;
  const trailRight = new THREE.Mesh(trailGeo, trailMat);
  trailRight.position.set(0.82, 0.04, 0.2);
  trailRight.rotation.z = .46;
  fxGroup.add(trailLeft, trailRight);

  return { group: fxGroup, shockU, trailU };
}
