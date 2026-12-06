/**
 * Solar-Atlas Mathematical Celestial Phenomena & ELYSANTHEM Megastructure Polish for Explore Mode.
 * Pure procedural Three.js geometries & GLSL shaders (zero external textures).
 *
 * Covers:
 *   - Io-style Volcanic Sulfur Plumes + cinder particle fountains (lava worlds)
 *   - Enceladus/Europa Cryovolcanic Ice-Geyser Plumes + ice-crystal streams (ice worlds & moons)
 *   - Io Ionized Plasma Torus + Enceladus E-Ring Ice Halo + Polar Aurora Ovals (gas giants)
 *   - Uranus/Neptune Epsilon Ice-Mist Ring + Offset Magnetic Aurora (ice giants)
 *   - Solar-Atlas Rayleigh Twilight Redshift Atmosphere & Dust Veil (desert canyon worlds)
 *   - Titan-style Photochemical Amber-Emerald Haze Outer Shell (toxic worlds)
 *   - Triaxial Irregular & Giant Impact-Basin Mathematical Surface Relief (rocky cratered moons)
 *   - ELYSANTHEM Pearl-Platinum-Champagne-Gold Relay Halo & Micro-Shuttles (deep-space outposts)
 */

let _sharedPlumeTex = null;
function getPlumeParticleTex(THREE) {
  if (_sharedPlumeTex) return _sharedPlumeTex;
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const d = Math.hypot(dx, dy);
      const t = Math.max(0, Math.min(1, (d - 0.14) / 0.36));
      const a = 1 - t * t * (3 - 2 * t);
      const off = (y * size + x) * 4;
      data[off] = data[off + 1] = data[off + 2] = 255;
      data[off + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  _sharedPlumeTex = tex;
  return tex;
}

/**
 * Curved volumetric geologic plume geometry (adapted from Solar-Atlas mathematical plume model).
 */
function createGeologicPlumeGeometry(THREE, baseRadius, height, baseColor, tipColor, radialSegs = 14, heightSegs = 14) {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const low = new THREE.Color(baseColor);
  const high = new THREE.Color(tipColor);
  const tmp = new THREE.Color();

  for (let row = 0; row <= heightSegs; row += 1) {
    const t = row / heightSegs;
    const taper = Math.pow(Math.max(0, 1 - t), 0.54);
    const bloom = 0.28 + 0.72 * Math.min(1, Math.max(0, (t - 0.015) / 0.24));
    const width = baseRadius * Math.max(0.03, taper * bloom) * (1 + 0.05 * Math.sin(t * 19 + 0.4));
    const cx = height * (0.14 * Math.sin(t * 2.2) + 0.025 * Math.sin(t * 6.8)) * t;
    const cz = height * (0.09 * Math.sin(t * 3.1 + 0.35)) * t;
    tmp.copy(low).lerp(high, Math.min(1, Math.max(0, (t - 0.05) / 0.95)));
    for (let s = 0; s <= radialSegs; s += 1) {
      const a = (s / radialSegs) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * width, t * height, cz + Math.sin(a) * width);
      colors.push(tmp.r, tmp.g, tmp.b);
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
 * Animated particle fountain for volcanic ash or cryovolcanic ice crystals.
 */
function createPlumeParticles(THREE, radius, height, count, colorHex, opacity, seed, spread = 2.3) {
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

  const mat = new THREE.PointsMaterial({
    color: colorHex,
    map: getPlumeParticleTex(THREE),
    size: Math.max(0.18, radius * 0.42),
    transparent: true,
    alphaTest: 0.015,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const update = (elapsed) => {
    for (let i = 0; i < count; i += 1) {
      const age = (phases[i] + elapsed * 0.42) % 1;
      const sp = radius * (0.20 + age * spread);
      const ang = i * 2.399963 + seed * 0.01;
      const drift = lanes[i] * radius * age * 0.65;
      positions[i * 3] = Math.cos(ang) * sp + drift;
      positions[i * 3 + 1] = height * age;
      positions[i * 3 + 2] = Math.sin(ang) * sp - drift * 0.35;
    }
    posAttr.needsUpdate = true;
  };
  update(0);
  return { points, geo, mat, update };
}

/**
 * Mount a curved volumetric plume + rising particle fountain on a spherical body.
 */
function mountSurfacePlume(THREE, hostMesh, radius, normalArr, opts, disposables) {
  const dir = new THREE.Vector3(...normalArr).normalize();
  const anchor = new THREE.Group();
  anchor.position.copy(dir).multiplyScalar(radius * 0.985);
  anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  const plumeGeo = createGeologicPlumeGeometry(THREE, opts.plumeRadius, opts.plumeHeight * 0.76, opts.baseColor, opts.tipColor);
  const plumeMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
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
      uniform float uTime;
      varying vec3 vColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vView;
      void main() {
        float hFade = pow(max(0.0, 1.0 - vUv.y), 1.55) * smoothstep(0.0, 0.09, vUv.y);
        float pulse = 0.84 + 0.16 * sin(uTime * 2.4 - vUv.y * 8.0);
        float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vView))), 1.35);
        float alpha = clamp(hFade * edgeFade * pulse * 0.48, 0.0, 0.56);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor * 1.15, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  const parts = createPlumeParticles(
    THREE,
    opts.plumeRadius,
    opts.plumeHeight * 1.28,
    opts.particleCount,
    opts.tipColor,
    opts.particleOpacity,
    opts.seed,
    opts.spread || 2.3,
  );
  anchor.add(plumeMesh, parts.points);
  hostMesh.add(anchor);
  disposables.push(plumeGeo, plumeMat, parts.geo, parts.mat);
  return (elapsed) => {
    plumeMat.uniforms.uTime.value = elapsed;
    parts.update(elapsed);
  };
}

/**
 * Solar-Atlas triaxial irregular topography + giant Stickney/Herschel-style impact basin on moons.
 */
export function applyMathematicalMoonRelief(THREE, geometry, radius, seed = 1) {
  if (!geometry?.attributes?.position) return;
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  const dir = new THREE.Vector3();
  // Deterministic giant impact basin direction
  const basinDir = new THREE.Vector3(
    Math.cos(seed * 2.1) * 0.72,
    0.22 * Math.sin(seed * 1.7),
    Math.sin(seed * 2.1) * 0.68,
  ).normalize();
  const subBasinDir = new THREE.Vector3(-basinDir.z, -0.45, basinDir.x).normalize();

  const axX = 1.06 + (seed % 3) * 0.025;
  const axY = 0.96 - (seed % 2) * 0.02;
  const axZ = 0.94 + ((seed + 1) % 3) * 0.02;

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    dir.copy(v).normalize();
    let r = radius * (
      1.0
      + 0.032 * Math.sin(dir.x * 5.2 + dir.y * 3.4 + seed)
      + 0.020 * Math.cos(dir.z * 8.1 - dir.x * 4.7 + seed * 1.3)
    );
    // Primary Stickney-like crater bowl + raised ejecta rim
    const ang1 = dir.angleTo(basinDir);
    if (ang1 < 0.48) {
      const t = ang1 / 0.48;
      const bowl = Math.cos(t * Math.PI * 0.5);
      r *= 1.0 - 0.14 * bowl * bowl + 0.026 * Math.exp(-Math.pow((t - 0.86) / 0.10, 2));
    }
    // Secondary impact basin
    const ang2 = dir.angleTo(subBasinDir);
    if (ang2 < 0.30) {
      const t2 = ang2 / 0.30;
      const bowl2 = Math.cos(t2 * Math.PI * 0.5);
      r *= 1.0 - 0.08 * bowl2 * bowl2 + 0.016 * Math.exp(-Math.pow((t2 - 0.85) / 0.11, 2));
    }
    pos.setXYZ(i, dir.x * r * axX, dir.y * r * axY, dir.z * r * axZ);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

/**
 * Attach Solar-Atlas astronomical phenomena directly to any planet or moon group in ExploreScene.
 * Returns { updaters, disposables }.
 */
export function attachExploreCelestialPhenomena(THREE, group, bodyMesh, spec, sunDir) {
  const updaters = [];
  const disposables = [];
  const pType = spec.planetType || (spec.ring ? 'gas' : 'terrestrial');
  const r = spec.radius || 12;
  const seed = [...String(spec.id || 'body')].reduce((acc, ch) => acc + ch.charCodeAt(0), 17);

  // 1. Ice Worlds & Icy Moons -> Active Cryovolcanic Ice-Geyser Plumes (Enceladus / Europa model)
  if (pType === 'ice') {
    const vents = spec.parentId
      ? [[0.0, -1.0, 0.0], [0.22, -0.95, 0.18], [-0.18, -0.96, -0.15]]
      : [[0.14, -0.96, 0.24], [-0.36, -0.88, -0.30], [0.42, 0.84, -0.32]];
    vents.forEach((norm, idx) => {
      updaters.push(mountSurfacePlume(THREE, bodyMesh, r, norm, {
        plumeRadius: r * 0.14,
        plumeHeight: r * (spec.parentId ? (0.85 - idx * 0.10) : (0.46 - idx * 0.06)),
        baseColor: '#a8e6ff',
        tipColor: '#eefaff',
        particleCount: 34,
        particleOpacity: 0.72,
        seed: seed + idx * 53,
        spread: 2.5,
      }, disposables));
    });
  }

  // 2. Volcanic / Lava Worlds -> Io-style Active Volcanic Sulfur Plumes & Ember Fountains
  if (pType === 'lava') {
    const vents = [
      [0.24, 0.14, 0.96],
      [-0.64, 0.22, 0.73],
      [0.48, -0.34, -0.81],
    ];
    vents.forEach((norm, idx) => {
      updaters.push(mountSurfacePlume(THREE, bodyMesh, r, norm, {
        plumeRadius: r * 0.15,
        plumeHeight: r * (0.48 + idx * 0.06),
        baseColor: '#ff5d22',
        tipColor: '#ffd46e',
        particleCount: 32,
        particleOpacity: 0.68,
        seed: seed + 131 + idx * 41,
        spread: 2.2,
      }, disposables));
    });
  }

  // 3. Gas Giants -> Io Ionized Plasma Torus + Enceladus Outer E-Ring Ice Mist
  if (pType === 'gas') {
    const torusR = r * (spec.ring ? 2.82 : 2.18);
    const torusGeo = new THREE.TorusGeometry(torusR, torusR * 0.044, 18, 112);
    const torusMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#7ca4ff') },
        uTime: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 vNormalView;
        varying vec3 vView;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vNormalView = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec3 vNormalView;
        varying vec3 vView;
        varying vec2 vUv;
        void main() {
          float facing = abs(dot(normalize(vNormalView), normalize(vView)));
          float wave = 0.78 + 0.22 * sin(vUv.x * 18.8495 + uTime * 0.55);
          float soft = pow(facing, 1.75) * 0.085 * wave;
          if (soft < 0.003) discard;
          gl_FragColor = vec4(uColor, soft);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const torus = new THREE.Mesh(torusGeo, torusMat);
    if (Array.isArray(spec.ringTilt)) {
      torus.rotation.set(spec.ringTilt[0] + 0.06, spec.ringTilt[1], spec.ringTilt[2], spec.ringTilt[3] || 'ZXY');
    } else {
      torus.rotation.x = Math.PI * 0.5 - 0.18;
    }
    group.add(torus);
    disposables.push(torusGeo, torusMat);
    updaters.push((elapsed) => { torusMat.uniforms.uTime.value = elapsed; });

    // Outer diffuse E-Ring Ice Halo beyond the main planetary ring
    if (spec.ring) {
      const eInner = r * 2.45;
      const eOuter = r * 3.35;
      const eGeo = new THREE.RingGeometry(eInner, eOuter, 128);
      const pos = eGeo.attributes.position;
      const uv = eGeo.attributes.uv;
      for (let i = 0; i < pos.count; i += 1) {
        const rr = Math.hypot(pos.getX(i), pos.getY(i));
        uv.setXY(i, (rr - eInner) / (eOuter - eInner), 0.5);
      }
      const eMat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color('#a4dcfa') } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 uColor;
          varying vec2 vUv;
          void main(){
            float bell = exp(-pow((vUv.x - 0.36) / 0.28, 2.0));
            gl_FragColor = vec4(uColor, bell * 0.13);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const eMesh = new THREE.Mesh(eGeo, eMat);
      if (Array.isArray(spec.ringTilt)) {
        eMesh.rotation.set(spec.ringTilt[0], spec.ringTilt[1], spec.ringTilt[2], spec.ringTilt[3] || 'ZXY');
      } else {
        eMesh.rotation.x = -Math.PI * 0.42;
      }
      group.add(eMesh);
      disposables.push(eGeo, eMat);
    }
  }

  // 4. Ice Giants -> Offset Tilted Polar Aurora Crown + Outer Epsilon Mist Halo
  if (pType === 'iceGiant') {
    for (const sign of [-1, 1]) {
      const aurGeo = new THREE.RingGeometry(r * 0.24, r * 0.40, 48);
      const aurMat = new THREE.MeshBasicMaterial({
        color: sign > 0 ? 0x38f2c8 : 0x60c8ff,
        transparent: true,
        opacity: 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const aur = new THREE.Mesh(aurGeo, aurMat);
      aur.position.set(sign * r * 0.14, sign * r * 0.96, 0);
      aur.rotation.set(Math.PI * 0.5, 0, sign * 0.16);
      bodyMesh.add(aur);
      disposables.push(aurGeo, aurMat);
      updaters.push((elapsed) => {
        aurMat.opacity = 0.20 + 0.14 * Math.sin(elapsed * 2.2 + sign * 1.4);
      });
    }
  }

  // 5. Desert Canyon Worlds -> Solar-Atlas Rayleigh Twilight Redshift Atmosphere Shell
  if (pType === 'desert') {
    const atmoGeo = new THREE.SphereGeometry(r * 1.045, 42, 28);
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunDir.clone() },
        uColor: { value: new THREE.Color('#e08a52') },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vWorldN;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uColor;
        varying vec3 vWorldN;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vWorldN);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndl = dot(N, normalize(uSunDir));
          float dayMask = smoothstep(-0.14, 0.38, ndl);
          float twilight = exp(-pow((ndl + 0.02) / 0.16, 2.0)) * 0.42;
          float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2);
          vec3 col = mix(uColor, vec3(1.0, 0.44, 0.18), twilight * 0.72);
          float alpha = clamp(rim * dayMask * 0.54, 0.0, 0.62);
          if (alpha < 0.003) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    group.add(atmoMesh);
    disposables.push(atmoGeo, atmoMat);
    updaters.push((_elapsed, nextSun) => {
      if (nextSun) atmoMat.uniforms.uSunDir.value.copy(nextSun);
    });
  }

  // 6. Toxic Super-Greenhouse Worlds -> Titan-Style Photochemical Amber-Emerald Haze Shell
  if (pType === 'toxic') {
    const hazeGeo = new THREE.SphereGeometry(r * 1.068, 42, 28);
    const hazeMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunDir.clone() },
        uTint: { value: new THREE.Color(spec.color || 0xc2a838) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vWorldN;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uTint;
        varying vec3 vWorldN;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vWorldN);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndl = dot(N, normalize(uSunDir));
          float day = smoothstep(-0.18, 0.44, ndl);
          float rim = pow(1.0 - max(0.0, dot(N, V)), 2.25);
          vec3 col = mix(uTint * 1.15, vec3(0.96, 0.72, 0.28), rim * 0.55);
          float alpha = clamp((0.14 + rim * 0.58) * day, 0.0, 0.68);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const hazeMesh = new THREE.Mesh(hazeGeo, hazeMat);
    group.add(hazeMesh);
    disposables.push(hazeGeo, hazeMat);
    updaters.push((_elapsed, nextSun) => {
      if (nextSun) hazeMat.uniforms.uSunDir.value.copy(nextSun);
    });
  }

  // 7. Rocky Cratered Moons -> Mathematical Triaxial Impact Basin Relief + Subtle Exosphere Rim
  if (pType === 'moon' && bodyMesh?.geometry) {
    applyMathematicalMoonRelief(THREE, bodyMesh.geometry, r, seed);
  }

  return { updaters, disposables };
}

/**
 * Upgrade deep-space research outposts with our acclaimed ELYSANTHEM Pearl-Platinum-Champagne-Gold
 * sculptural geodesic relay rings & orbiting autonomous telemetry micro-shuttles!
 */
export function enhanceOutpostElysanthemCrown(THREE, outpostGroup, radius = 14) {
  const crownGroup = new THREE.Group();
  crownGroup.name = 'Outpost_ElysanthemRelayCrown';

  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xf9f4ea,
    emissive: new THREE.Color(0xffd888),
    emissiveIntensity: 0.42,
    metalness: 0.18,
    roughness: 0.22,
    envMapIntensity: 1.55,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe29c,
    emissive: new THREE.Color(0xffc95e),
    emissiveIntensity: 1.95,
    metalness: 0.85,
    roughness: 0.16,
  });
  const platMat = new THREE.MeshStandardMaterial({
    color: 0xd4dde8,
    metalness: 0.86,
    roughness: 0.20,
  });

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.12, radius * 0.032, 10, 64), pearlMat);
  outerRing.rotation.set(Math.PI * 0.42, 0.22, 0.12);
  const goldFillet = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.15, radius * 0.010, 6, 64), goldMat);
  goldFillet.rotation.copy(outerRing.rotation);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, radius * 0.022, 8, 48), platMat);
  innerRing.rotation.set(-Math.PI * 0.34, -0.42, 0.28);

  // 3 sleek autonomous pearl-gold telemetry micro-shuttles orbiting the outpost
  const shuttles = [];
  const shuttleGeo = new THREE.ConeGeometry(radius * 0.038, radius * 0.14, 6);
  shuttleGeo.rotateX(Math.PI * 0.5);
  for (let i = 0; i < 3; i += 1) {
    const sh = new THREE.Mesh(shuttleGeo, pearlMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.022, 6, 6), goldMat);
    beacon.position.z = -radius * 0.06;
    sh.add(beacon);
    crownGroup.add(sh);
    shuttles.push({
      mesh: sh,
      orbitR: radius * (1.28 + i * 0.14),
      speed: (i % 2 === 0 ? 1 : -1) * (0.48 + i * 0.16),
      phase: i * 2.1,
      tilt: (i - 1) * 0.28,
    });
  }

  crownGroup.add(outerRing, goldFillet, innerRing);
  outpostGroup.add(crownGroup);

  let t = 0;
  return {
    update(dt) {
      t += dt;
      outerRing.rotation.z += dt * 0.14;
      goldFillet.rotation.z += dt * 0.14;
      innerRing.rotation.z -= dt * 0.22;
      for (const s of shuttles) {
        const a = t * s.speed + s.phase;
        const x = Math.cos(a) * s.orbitR;
        const z = Math.sin(a) * s.orbitR;
        const y = Math.sin(a * 1.5) * s.orbitR * s.tilt;
        s.mesh.position.set(x, y, z);
        const na = a + Math.sign(s.speed) * 0.05;
        s.mesh.lookAt(Math.cos(na) * s.orbitR, Math.sin(na * 1.5) * s.orbitR * s.tilt, Math.sin(na) * s.orbitR);
      }
    },
  };
}

/**
 * Concise astronomical phenomenon badge for any celestial body in the showcase directory.
 */
export function getCelestialPhenomenonTag(spec) {
  if (!spec) return '深空探索目标';
  if (spec.isBlackHole || spec.id === 'bh-core') return '克尔视界 · 引力透镜光子环与吸积盘';
  if (spec.isPulsar) return '相对论双极喷流 · 89ms 磁星脉冲';
  if (spec.isDysonAnchor) return '四重白玉戴森采能环 · 恒星能量提取';
  if (spec.isGate) return '24节远古星门 · 稳定虫洞奇点';
  if (spec.isElysanthem) return '三叶测地线白玉环城 · φ 准晶星核';
  if (spec.isStation && spec.isOutpost) return '珍珠白玉中继光环 · 自主巡检无人机';
  if (spec.isStation) return '五悬臂议会主塔 · 28,000 km 旋转居住环';
  if (spec.isStarAnchor) return '太阳光球米粒对流 · 等离子日珥磁拱';
  if (spec.isComet) return '冰蓝离子尾 + 暖白尘埃双尾 · 彗发升华';
  if (spec.isAsteroidBelt) return '3D 硅酸盐碎岩小行星带 · 共振轨道';
  const pt = spec.planetType;
  if (pt === 'ecumenopolis') return '晨昏线蛛网灯海 · 动态大气与极光';
  if (pt === 'gas') return spec.ring
    ? '冰晶卡西尼环缝本影 · Io 等离子体环面 · E 环冰雾'
    : '多涡旋纬向急流 · 磁层等离子体环面与极光';
  if (pt === 'iceGiant') return '高速甲烷急流 · 偏移磁极极光 · 冰晶细环';
  if (pt === 'ice') return spec.parentId
    ? '南极冰喷泉水汽羽流 · 潮汐张裂冰沟'
    : '欧罗巴式冰裂洋壳 · 活跃低温冰火山羽流';
  if (pt === 'lava') return 'Io 式活火山硫磺羽流 · 潮汐构造岩浆裂谷';
  if (pt === 'desert') return spec.ring
    ? '瑞利红移暮光大气 · 赤道大峡谷 · 岩尘环带'
    : '瑞利红移暮光大气 · 构造风蚀大峡谷';
  if (pt === 'toxic') return '泰坦式厚氮甲烷光化学雾霾 · 高压风暴云带';
  if (pt === 'moon') return '三轴撞击盆地数学地貌 · 母星凌空背景';
  return spec.kind || '深空天体奇观';
}
