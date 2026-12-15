// Ship-relative deep field. Resolved galaxies keep their own spin axes.
// The destination itself belongs to the system scene, including the approach.
function createSeededRng(seedStart) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const dustNoise = `
  float hash(vec2 p) {
    vec3 p3 = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 u = fract(p);
    u = u * u * (3.0 - 2.0 * u);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + 1.0), u.x), u.y);
  }

  float fbm(vec2 p) {
    const mat2 octave = mat2(1.63, 1.23, -1.23, 1.63);
    float f = 0.0;
    float weight = 0.5;
    for (int i = 0; i < 5; i++) {
      f += weight * noise(p);
      p = octave * p + 4.73;
      weight *= 0.5;
    }
    return f;
  }

  // Resolve individual associations only while they cover a pixel.
  float knots(vec2 p) {
    float pixel = max(0.08, length(fwidth(p)) * 0.46);
    vec2 g = floor(p);
    vec2 d = fract(p) - 0.24 - 0.52 * vec2(hash(g), hash(g + 7.8));
    return smoothstep(0.72, 1.0, hash(g + 27.1)) *
      exp(-dot(d, d) / (pixel * pixel)) * min(1.0, 0.012 / (pixel * pixel));
  }
`;

function createGalaxyMaterial(THREE, kind) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: {
      uOpacity: { value: 0 }, uSeed: { value: 0 }, uKind: { value: kind },
    },
    vertexShader: `
      varying vec2 vPlane;
      varying vec2 vAxis;
      varying float vInclination;
      void main() {
        // Project the disk and round central bulge into the same viewing plane.
        vec3 centre = modelViewMatrix[3].xyz;
        vec3 sight = normalize(-centre);
        vec3 normal = normalize(modelViewMatrix[2].xyz);
        vec3 major = cross(sight, normal);
        if (length(major) < 0.0001) major = modelViewMatrix[0].xyz;
        major = normalize(major);
        vec3 minor = cross(sight, major);
        float diameter = length(modelViewMatrix[0].xyz);
        vAxis = vec2(dot(major, modelViewMatrix[0].xyz), dot(major, modelViewMatrix[1].xyz)) / diameter;
        vInclination = dot(normal, sight);
        vPlane = 2.0 * position.xy;
        vec3 p = centre + diameter * (major * position.x + minor * position.y);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uKind, uOpacity, uSeed;
      varying vec2 vPlane;
      varying vec2 vAxis;
      varying float vInclination;
      ${dustNoise}

      void main() {
        float h = sqrt(vInclination * vInclination + 0.0049);
        vec2 uv = vec2(vPlane.x, vPlane.y / h);
        vec2 p = mat2(vAxis, vec2(-vAxis.y, vAxis.x)) * uv;
        float elliptical = step(2.5, uKind);
        float edgeOn = 1.0 - smoothstep(0.10, 0.34, h);
        float barred = float(uKind == 1.0);
        float b = length(vPlane * vec2(1.0, mix(1.32, 1.08, h)));
        float r = length(p);
        float rad = mix(r, b, elliptical);
        float cutoff = 1.0 - smoothstep(0.62, 0.99, length(vPlane));
        if (cutoff < 0.001) discard;

        float warp = fbm(p * 6.0 + uSeed) - 0.5;
        float grain = fbm(p * 42.0 + 3.1 * uSeed);
        float winding = log(1.0 + 8.0 * max(0.0, r - 0.19 * barred));
        float phase = atan(p.y, p.x) - winding * (2.2 + 0.9 * fract(uSeed))
                    + 0.54 * warp + (1.0 - barred) * uSeed;
        float count = uKind == 2.0 ? 3.0 : 2.0;
        float wave = cos(count * phase + 0.46 * sin(phase + r * 9.0));
        float arm = smoothstep(0.24, 1.05, wave + warp * 1.4 + 0.50 * (grain - 0.5));
        float filaments = pow(max(0.0, cos(count * phase - 0.46 + warp * 0.7)), 5.0);
        float knotsMask = smoothstep(0.09, 0.23, r) * (1.0 - smoothstep(0.42, 0.94, r));
        float bar = barred * exp(-length(p * vec2(6.9, 36.0)));
        float bulge = exp(-b * mix(16.2, 8.4, max(edgeOn, elliptical)));
        bulge *= 1.0 + 0.17 * (fbm(vPlane * 38.0 + uSeed) - 0.5);
        float nucleus = 3.4 * exp(-b * 70.0);
        float diffuse = exp(-rad * 4.15) * (0.62 + grain * 0.8);
        float clusters = knots(p * 46.0 + uSeed) + 0.65 * knots(p * 95.0 - uSeed);
        float young = (0.10 + 0.90 * arm) * knotsMask * (0.5 + warp);
        vec3 old = vec3(1.0, 0.77, 0.52);
        vec3 light = old * (1.38 * bulge + bar + 0.32 * diffuse) + vec3(1.0, 0.93, 0.80) * nucleus;
        light += vec3(0.40, 0.61, 1.0) * (0.19 * diffuse + young * (0.12 + 0.72 * grain));
        light += (vec3(0.58, 0.77, 1.0) + vec3(1.5, 0.21, 0.25) * smoothstep(0.57, 0.81, grain))
                 * (0.13 * diffuse + young) * clusters * 4.6;
        // The near-side dust lane also absorbs the central spheroid when seen edge-on.
        float lane = exp(-abs(vPlane.y + 0.019 + 0.023 * warp) * 68.0) * (1.0 - smoothstep(0.46, 0.91, abs(vPlane.x)));
        float dust = (0.14 + 1.8 * filaments) * knotsMask * (1.12 - grain + warp);
        dust = mix(dust, lane * 3.8 + 0.35 * dust, edgeOn);
        light *= exp(-max(0.0, dust) * vec3(0.94, 1.22, 1.50));
        light += vec3(0.58, 0.68, 0.88) * exp(-b * 8.2) * 0.035;
        if (elliptical > 0.5) light = old * (1.25 * bulge + 0.10 * diffuse) + nucleus;
        float veil = clamp(bulge + 0.34 * diffuse + 0.26 * young + 0.28 * dust, 0.0, 1.0);
        gl_FragColor = vec4(max(light, vec3(0.0)), veil);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor *= cutoff * uOpacity;
      }
    `,
  });
}

function createNebulaMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: {
      uOpacity: { value: 0 }, uSeed: { value: 0 },
      uGas: { value: new THREE.Color() }, uDust: { value: new THREE.Color() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = 2.0 * uv - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSeed, uOpacity;
      uniform vec3 uGas, uDust;
      varying vec2 vUv;
      ${dustNoise}
      void main() {
        vec2 p = vUv * vec2(1.6, 1.0);
        float falloff = 1.0 - smoothstep(0.44, 0.99, length(vUv));
        if (falloff <= 0.001) discard;
        vec2 q = p + uSeed;
        vec2 flow = vec2(fbm(q * 2.3), fbm(q * 2.1 + 11.2)) - 0.5;
        float density = fbm(q * 4.6 + 2.3 * flow);
        float fine = fbm(q * 21.0 + 3.7 * flow);
        float height = p.y + flow.x * 1.65 + 0.42 * (density - 0.5) + 0.09 * (fine - 0.5);
        float rim = exp(-abs(height) * 25.0);
        float shell = exp(-abs(height) * 5.8);
        float gas = shell * pow(max(0.0, density + 0.38 * fine - 0.28), 2.0);
        float extinction = smoothstep(0.02, 0.23, -height) * smoothstep(0.28, 0.69, density);
        float stars = knots(q * 61.0) + 0.55 * knots(q * 134.0);
        vec3 cloud = mix(uGas, uDust, smoothstep(-0.25, 0.22, height + flow.y));
        vec3 light = cloud * (0.36 * gas + 0.037 * rim) + uGas * (0.008 * density);
        light += vec3(0.67, 0.80, 1.0) * (gas + 0.04) * stars;
        light *= (1.0 - 0.95 * extinction);
        gl_FragColor = vec4(light, 0.62 * extinction + 0.18 * shell);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor *= falloff * uOpacity;
      }
    `,
  });
}

// Small optical point-spread function, shared by all passing stars (pure DataTexture, zero DOM).
function createStarTexture(THREE) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const stops = [[0, 1], [0.033, 1], [0.067, 0.46], [0.15, 0.094], [0.36, 0.023], [1, 0]];
  const sampleAlpha = (r) => {
    if (r >= 1) return 0;
    for (let i = 0; i < stops.length - 1; i += 1) {
      const [r0, a0] = stops[i];
      const [r1, a1] = stops[i + 1];
      if (r <= r1) {
        const t = (r - r0) / Math.max(1e-6, r1 - r0);
        return a0 + (a1 - a0) * t;
      }
    }
    return 0;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const r = Math.hypot(dx, dy) * 2.0;
      const a = Math.round(sampleAlpha(r) * 255);
      const off = (y * size + x) * 4;
      data[off] = 255;
      data[off + 1] = 255;
      data[off + 2] = 255;
      data[off + 3] = a;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

// Lateral separation, elevation, distance, diameter, roll, inclination and shape.
// The sightline stays open for the real, orbiting destination during approach.
const GALAXIES = [
  [-535, 247, 980, 715, 0.43, 1.07, 0],
  [647, -203, 865, 385, -0.32, 1.43, 2],
  [367, 307, 1190, 255, -0.66, 0.58, 1],
  [-387, -207, 760, 110, 0.68, 0.39, 3],
  [833, 222, 960, 140, -0.65, 0.89, 0],
];

export class WarpCosmosField {
  constructor(THREE) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.group.name = 'Warp_ExternalCosmosParallax';
    this.group.visible = false;
    this._dummy = new THREE.Object3D();
    const rnd = createSeededRng(20261207);
    const plane = new THREE.PlaneGeometry(1, 1);
    this.galaxies = GALAXIES.map(([x, y, distance, size, roll, tilt, kind]) => {
      const mesh = new THREE.Mesh(plane, createGalaxyMaterial(THREE, kind));
      this.group.add(mesh);
      return { mesh, x, y, distance, size, roll, tilt, speed: 54 + 32 * rnd() };
    });

    this.nebulae = [];
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(plane, createNebulaMaterial(THREE));
      mesh.scale.set(920 - 72 * i, 470 - 32 * i, 1);
      this.group.add(mesh);
      this.nebulae.push({ mesh, speed: 104 + 11 * i });
    }

    const flare = createStarTexture(THREE);
    this._sharedPlaneGeo = plane;
    this._sharedFlareTex = flare;
    this.passingStars = [];
    const colors = [0xfff3df, 0xb9d8ff, 0xffd2a2, 0xe5f1ff, 0xffbb85];
    for (let i = 0; i < 48; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: flare, color: colors[i % colors.length], transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      const angle = rnd() * Math.PI * 2;
      const radius = 78 + rnd() * 247;
      sprite.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.84, -780 + rnd() * 980);
      const size = 5 + 26 * rnd() ** 2;
      sprite.scale.set(size, size, 1);
      this.group.add(sprite);
      this.passingStars.push({ sprite, speed: 185 + 135 * rnd() });
    }

    const starCount = 620;
    const starGeo = new THREE.BoxGeometry(0.088, 0.088, 1.0);
    this.dopplerStarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.dopplerStars = new THREE.InstancedMesh(starGeo, this.dopplerStarMat, starCount);
    this.dopplerStars.frustumCulled = false;
    this.dopplerStarData = [];

    const colBlueShift = new THREE.Color(0xbce4ff);
    const colPearl = new THREE.Color(0xfff5e0);
    const colAmberTrail = new THREE.Color(0xffc988);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < starCount; i += 1) {
      const tier = i % 3; // 0: near-mid fast, 1: mid, 2: far dense backdrop
      const ang = rnd() * Math.PI * 2;
      const rad = tier === 0
        ? (22 + rnd() * 58)
        : (tier === 1 ? (68 + rnd() * 145) : (190 + rnd() * 320));
      const z = -900 + rnd() * 1120;
      const speed = tier === 0
        ? (340 + rnd() * 180)
        : (tier === 1 ? (165 + rnd() * 105) : (58 + rnd() * 42));
      const baseLen = tier === 0 ? (4.8 + rnd() * 7.0) : (tier === 1 ? (2.6 + rnd() * 3.8) : (1.1 + rnd() * 1.4));
      const thickness = tier === 2 ? 1.55 : (tier === 1 ? 1.15 : 0.78);
      this.dopplerStarData.push({
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad * 0.82,
        z,
        speed,
        baseLen,
        thickness,
        tier,
      });
      // Cooler foreground streaks, warmer distant stars.
      if (tier === 0) tmpCol.copy(colBlueShift).lerp(colPearl, rnd() * 0.55);
      else if (tier === 1) tmpCol.copy(colPearl).lerp(colBlueShift, rnd() * 0.4);
      else tmpCol.copy(colPearl).lerp(colAmberTrail, rnd() * 0.45);
      this.dopplerStars.setColorAt(i, tmpCol);
    }
    if (this.dopplerStars.instanceColor) this.dopplerStars.instanceColor.needsUpdate = true;
    this.group.add(this.dopplerStars);
  }

  setDestinationProfile(systemId, colorHex, aspect) {
    // Seed the view per route. Keep the old stars warm and young stars blue
    // regardless of the target. Only the foreground gas picks up its tint.
    let seed = 237;
    for (const c of systemId) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
    const rnd = createSeededRng(seed);
    const handedness = rnd() > 0.5 ? -1 : 1;
    const elevationSign = rnd() < 0.52 ? -1 : 1;
    const narrow = Math.min(1, aspect / 1.2);
    // One dominant silhouette per passage. Keep the apparent disk round on
    // tall displays by changing the centre and diameter, never the axis ratio.
    const profile = seed % 4;
    const weights = [
      [1.13, 0.55, 0.52, 0.48, 0.50],
      [0.37, 1.57, 0.69, 0.74, 0.33],
      [0.53, 0.69, 2.30, 0.28, 0.42],
      [0.88, 0.42, 0.53, 1.35, 0.57],
    ][profile];
    const orient = (mesh, roll, tilt) => {
      // Use local coordinates even when the parent still has the last flight's pose.
      this._dummy.position.copy(mesh.position);
      this._dummy.lookAt(0, 0, 0);
      this._dummy.rotateZ(roll);
      this._dummy.rotateX(tilt);
      mesh.quaternion.copy(this._dummy.quaternion);
    };
    for (const [i, g] of this.galaxies.entries()) {
      const { mesh, x, y, distance, size, roll, tilt } = g;
      const height = (0.80 + 0.55 * rnd()) * (1.36 - 0.36 * narrow);
      mesh.position.set(handedness * narrow * x, elevationSign * y * height, -distance);
      mesh.scale.setScalar(size * weights[i] * Math.sqrt(narrow));
      const pitch = profile === 3 && i === 0 ? 0.41 : tilt;
      orient(mesh, handedness * roll + 0.95 * (rnd() - 0.5), pitch + (rnd() - 0.5) * (i === 1 ? 0.12 : 0.48));
      mesh.material.uniforms.uSeed.value = 2 + 26 * rnd();
    }

    const tint = new this.THREE.Color(colorHex);
    for (const [i, n] of this.nebulae.entries()) {
      const mesh = n.mesh;
      const side = (i % 2 ? 1 : -1) * handedness;
      const elevation = (i === 1 || i === 2 || i === 5 ? 1 : -1) * (190 + rnd() * 160);
      mesh.position.set(side * (255 + 215 * rnd()) * narrow, elevation * elevationSign, -990 + i * 117);
      orient(mesh, side * (rnd() - 0.5) * 1.8, 0.42 * (rnd() - 0.5));
      const u = mesh.material.uniforms;
      u.uSeed.value = rnd() * 28;
      u.uGas.value.setHex(i % 3 ? 0x759fd9 : 0xed887c).lerp(tint, 0.15);
      u.uDust.value.setHex(i % 3 ? 0xd49b6f : 0x6ba4cc);
    }
  }

  update(dt, shipPos, shipYaw, speedFactor, opacity) {
    this.group.visible = opacity > 0.003;
    if (!this.group.visible) return;
    this.group.position.copy(shipPos);
    this.group.rotation.set(0, shipYaw, 0);
    const step = Math.min(Math.max(dt, 0), 0.1);
    const vMul = Math.max(0.05, speedFactor);

    for (const g of this.galaxies) {
      g.mesh.position.z += g.speed * vMul * step;
      g.mesh.material.uniforms.uOpacity.value = opacity * 0.94;
    }
    for (const n of this.nebulae) {
      n.mesh.position.z += n.speed * vMul * step;
      n.mesh.material.uniforms.uOpacity.value = opacity * 0.86 *
        this.THREE.MathUtils.smoothstep(-n.mesh.position.z, 95, 295);
    }
    for (const ps of this.passingStars) {
      const position = ps.sprite.position;
      position.z += ps.speed * vMul * step;
      if (position.z > 190) position.z -= 980;
      const zFade = this.THREE.MathUtils.smoothstep(position.z, -790, -580);
      ps.sprite.material.opacity = opacity * zFade;
    }


    // Stretch the nearest stars along the current heading.
    this.dopplerStarMat.opacity = Math.min(0.92, opacity * 0.65);
    const stretchEnv = 0.25 + 0.75 * vMul;
    for (let i = 0; i < this.dopplerStarData.length; i += 1) {
      const s = this.dopplerStarData[i];
      s.z += s.speed * vMul * step;
      if (s.z > 210) s.z -= 1120;
      this._dummy.position.set(s.x, s.y, s.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(s.thickness, s.thickness, s.baseLen * stretchEnv);
      this._dummy.updateMatrix();
      this.dopplerStars.setMatrixAt(i, this._dummy.matrix);
    }
    this.dopplerStars.instanceMatrix.needsUpdate = true;
  }

  hide() {
    this.group.visible = false;
  }

  dispose() {
    this.group.visible = false;
    this._sharedPlaneGeo?.dispose?.();
    this._sharedFlareTex?.dispose?.();
    for (const g of this.galaxies) g.mesh.material?.dispose?.();
    for (const n of this.nebulae) n.mesh.material?.dispose?.();
    for (const ps of this.passingStars) ps.sprite.material?.dispose?.();
    this.dopplerStars?.geometry?.dispose?.();
    this.dopplerStarMat?.dispose?.();
  }
}
