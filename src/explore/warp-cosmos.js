/**
 * Macro-Scale External-Universe Parallax Warp Field ("Interstellar Bullet-Train Window").
 *
 * Instead of trapping the starship inside an opaque CGI tunnel, this renders a multi-depth
 * external cosmos streaming rapidly and straight past the ship along its travel vector:
 *   - Far Macro Cosmos (depth 300..1400, lateral 260..720): Resolved spiral galaxies &
 *     grand filamentary nebula clouds gliding past steadily with low angular drift
 *     (like distant mountains seen from a high-speed train).
 *   - Mid Passing Cosmos (depth 90..760, lateral 70..235): Luminous star clusters,
 *     optical passing stars with diffraction cross-flares, and Doppler-shifted deep starfield.
 *   - Near Relativistic Slipstream (depth 20..260, lateral 16..68): Fine pearl-gold &
 *     ice-sapphire speed filaments framing peripheral vision without blocking the forward view.
 *
 * Zero per-frame heap allocations; all transforms update pre-allocated buffers.
 */

function createSeededRng(seedStart = 314159) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Procedural resolved spiral galaxy ShaderMaterial (warm ivory-gold bulge + logarithmic arms + sapphire dust).
 */
function createSpiralGalaxyMaterial(THREE, { tintA, tintB, armTightness, tilt, seed }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0 },
      uTintA: { value: new THREE.Color(tintA) },
      uTintB: { value: new THREE.Color(tintB) },
      uArmTight: { value: armTightness },
      uTilt: { value: tilt },
      uSeed: { value: seed },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uTintA;
      uniform vec3 uTintB;
      uniform float uArmTight;
      uniform float uTilt;
      uniform float uSeed;
      varying vec2 vUv;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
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
        if (uOpacity <= 0.002) discard;
        // Project disk with inclination uTilt
        vec2 p = vec2(vUv.x, vUv.y / max(0.28, uTilt));
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float logR = log(max(r, 0.035));
        float spiralPhase = ang * 2.0 - logR * uArmTight + uSeed;
        float arm = pow(0.5 + 0.5 * cos(spiralPhase), 2.4);
        float subArm = pow(0.5 + 0.5 * cos(spiralPhase * 2.0 + 1.2), 3.0) * 0.45;
        float clump = 0.65 + 0.35 * noise2(p * 11.0 + uSeed);

        float core = exp(-r * r * 18.0) * 1.15;
        float bulge = exp(-r * 5.2) * 0.58;
        float disk = exp(-r * 2.45) * (0.20 + (arm + subArm) * 0.85) * clump;
        float edgeFade = smoothstep(1.0, 0.42, r);

        vec3 col = mix(uTintB, uTintA, clamp(core + bulge * 0.9, 0.0, 1.0));
        col += vec3(1.0, 0.96, 0.86) * core * 0.55;

        float alpha = clamp((core + bulge + disk) * edgeFade * uOpacity * 0.88, 0.0, 0.92);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Procedural filamentary cosmic nebula ribbon ShaderMaterial (macro-scale deep sky clouds).
 */
function createCosmicNebulaMaterial(THREE, { colorCore, colorEdge, seed }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0 },
      uColorCore: { value: new THREE.Color(colorCore) },
      uColorEdge: { value: new THREE.Color(colorEdge) },
      uSeed: { value: seed },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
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
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.08 + vec2(1.7, -1.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpacity <= 0.002) discard;
        float r = length(vUv * vec2(0.82, 1.25));
        if (r > 1.0) discard;
        float w = fbm(vUv * 2.6 + vec2(uSeed, -uSeed * 0.7));
        float fil = fbm(vUv * 4.4 + vec2(w * 1.8, -w * 1.4));
        float ridge = smoothstep(0.32, 0.84, fil);
        float mask = pow(1.0 - smoothstep(0.15, 1.0, r), 1.7);
        vec3 col = mix(uColorEdge, uColorCore, ridge);
        float alpha = clamp((0.12 + ridge * 0.55) * mask * uOpacity * 0.52, 0.0, 0.58);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Optical star diffraction flare texture for passing mid-field star systems.
 */
function createStarFlareTex(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 54);
  g.addColorStop(0.0, 'rgba(255,255,252,1.0)');
  g.addColorStop(0.14, 'rgba(255,244,218,0.85)');
  g.addColorStop(0.42, 'rgba(180,218,255,0.22)');
  g.addColorStop(1.0, 'rgba(120,180,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.save();
  ctx.translate(64, 64);
  for (let k = 0; k < 2; k += 1) {
    ctx.rotate(Math.PI / 2);
    const lg = ctx.createLinearGradient(-56, 0, 56, 0);
    lg.addColorStop(0.0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.46, 'rgba(255,246,220,0.52)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    lg.addColorStop(0.54, 'rgba(255,246,220,0.52)');
    lg.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(-56, -1.2, 112, 2.4);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WarpCosmosField {
  constructor(THREE) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.group.name = 'Warp_ExternalCosmosParallax';
    this.group.visible = false;

    const rnd = createSeededRng(20261207);
    this._dummy = new THREE.Object3D();
    this._scaleVec = new THREE.Vector3();
    this._targetTint = new THREE.Color(0xfff2dc);

    // -------------------------------------------------------------------------
    // Layer 1: Far Macro Spiral Galaxies (slow stately lateral parallax, 0 drift)
    // -------------------------------------------------------------------------
    this.galaxies = [];
    const galPalettes = [
      { tintA: 0xffe8b8, tintB: 0x5ba8e8 }, // Andromeda ivory-sapphire
      { tintA: 0xffd59a, tintB: 0x7c8cf0 }, // Golden-violet barred spiral
      { tintA: 0xfff0d4, tintB: 0x4fc3d9 }, // Pearl-teal whirlpool
      { tintA: 0xfde2a8, tintB: 0x94a3b8 }, // Silver-champagne lenticular
    ];
    const galGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 12; i += 1) {
      const pal = galPalettes[i % galPalettes.length];
      const mat = createSpiralGalaxyMaterial(THREE, {
        tintA: pal.tintA,
        tintB: pal.tintB,
        armTightness: 3.2 + rnd() * 2.8,
        tilt: 0.34 + rnd() * 0.56,
        seed: rnd() * 12.0,
      });
      const mesh = new THREE.Mesh(galGeo, mat);
      // Place strictly outside the ship's center corridor so galaxies glide cleanly past on flanks/sky
      const ang = (i / 12) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
      const lateralR = 290 + rnd() * 440;
      const z = -1350 + (i / 12) * 1650 + (rnd() - 0.5) * 90;
      const sz = 115 + rnd() * 145;
      mesh.scale.set(sz, sz, 1);
      mesh.position.set(Math.cos(ang) * lateralR, Math.sin(ang) * lateralR * 0.72, z);
      mesh.rotation.z = rnd() * Math.PI * 2;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.galaxies.push({
        mesh,
        mat,
        x: mesh.position.x,
        y: mesh.position.y,
        z,
        speed: 42 + rnd() * 26, // Macro-scale speed: visibly sweeping past, never frantic
        rollZ: mesh.rotation.z,
      });
    }

    // -------------------------------------------------------------------------
    // Layer 2: Far-to-Mid Filamentary Cosmic Nebulae Clouds
    // -------------------------------------------------------------------------
    this.nebulae = [];
    const nebPalettes = [
      { core: 0x7bc8f6, edge: 0x162b4d },
      { core: 0xf6cf88, edge: 0x3b2616 },
      { core: 0x93a8f8, edge: 0x1b1c44 },
      { core: 0x6dd5ce, edge: 0x0e2a36 },
      { core: 0xf4b692, edge: 0x361822 },
    ];
    for (let i = 0; i < 18; i += 1) {
      const pal = nebPalettes[i % nebPalettes.length];
      const mat = createCosmicNebulaMaterial(THREE, {
        colorCore: pal.core,
        colorEdge: pal.edge,
        seed: rnd() * 18.0,
      });
      const mesh = new THREE.Mesh(galGeo, mat);
      const ang = (i / 18) * Math.PI * 2 + (rnd() - 0.5) * 0.4;
      const lateralR = 165 + rnd() * 340;
      const z = -1150 + (i / 18) * 1450;
      const sx = 190 + rnd() * 240;
      const sy = 110 + rnd() * 150;
      mesh.scale.set(sx, sy, 1);
      mesh.position.set(Math.cos(ang) * lateralR, Math.sin(ang) * lateralR * 0.78, z);
      mesh.rotation.z = (rnd() - 0.5) * Math.PI;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.nebulae.push({
        mesh,
        mat,
        x: mesh.position.x,
        y: mesh.position.y,
        z,
        speed: 92 + rnd() * 54,
        rollZ: mesh.rotation.z,
      });
    }

    // -------------------------------------------------------------------------
    // Layer 3: Mid-Distance Passing Star Systems (Optical Diffraction Stars)
    // -------------------------------------------------------------------------
    this.passingStars = [];
    const flareTex = createStarFlareTex(THREE);
    const starColors = [0xfff4dc, 0xbfe2ff, 0xffe0a3, 0xd8f0ff, 0xffcaa0];
    for (let i = 0; i < 34; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: flareTex,
        color: starColors[i % starColors.length],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const ang = rnd() * Math.PI * 2;
      const lateralR = 62 + Math.pow(rnd(), 0.72) * 185;
      const z = -780 + rnd() * 980;
      const baseScale = 14 + rnd() * 26;
      sp.position.set(Math.cos(ang) * lateralR, Math.sin(ang) * lateralR * 0.78, z);
      sp.scale.set(baseScale, baseScale, 1);
      sp.frustumCulled = false;
      this.group.add(sp);
      this.passingStars.push({
        sprite: sp,
        mat,
        x: sp.position.x,
        y: sp.position.y,
        z,
        baseScale,
        speed: 195 + rnd() * 145, // Crisp passing speed like mid-distance landmarks from a bullet train
      });
    }

    // -------------------------------------------------------------------------
    // Layer 4: Relativistic Deep Starfield with Authentic Doppler Shift
    // (Blueshift ahead -> Warm Ivory abeam -> Soft Amber trailing)
    // -------------------------------------------------------------------------
    const starCount = 620;
    const starGeo = new THREE.BoxGeometry(0.18, 0.18, 1.0);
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
      const baseLen = tier === 0 ? (6.5 + rnd() * 9.0) : (tier === 1 ? (2.6 + rnd() * 3.8) : (1.1 + rnd() * 1.4));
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
      // Initial relativistic spectral distribution
      if (tier === 0) tmpCol.copy(colBlueShift).lerp(colPearl, rnd() * 0.55);
      else if (tier === 1) tmpCol.copy(colPearl).lerp(colBlueShift, rnd() * 0.4);
      else tmpCol.copy(colPearl).lerp(colAmberTrail, rnd() * 0.45);
      this.dopplerStars.setColorAt(i, tmpCol);
    }
    if (this.dopplerStars.instanceColor) this.dopplerStars.instanceColor.needsUpdate = true;
    this.group.add(this.dopplerStars);
  }

  /**
   * Set subtle destination spectral color tint so the approaching horizon hints at the target star system.
   */
  setDestinationTint(colorHex = 0xfff2dc) {
    this._targetTint.setHex(colorHex);
  }

  /**
   * Update all 4 external-universe parallax layers smoothly along ship heading.
   * @param {number} dt Frame delta seconds
   * @param {THREE.Vector3} shipPos World ship position
   * @param {number} shipYaw World ship yaw (radians; ship forward is (-sin(yaw), 0, -cos(yaw)))
   * @param {number} speedFactor Normalized hyper-velocity in [0..1] (ramps up in charging, 1 in streaking, ramps down in exit)
   * @param {number} opacity Master visibility envelope in [0..1]
   * @param {THREE.Camera} camera Active camera for orienting macro galaxy/nebula billboards cleanly
   */
  update(dt, shipPos, shipYaw, speedFactor, opacity, camera) {
    if (opacity <= 0.003) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.group.position.copy(shipPos);
    this.group.rotation.set(0, shipYaw, 0);

    const step = Math.min(Math.max(dt || 0.016, 0), 0.1);
    const vMul = Math.max(0.05, speedFactor);
    const camPos = camera?.position;

    // 1. Far Macro Spiral Galaxies (sweep along +Z in ship local frame because ship flies toward -Z)
    for (let i = 0; i < this.galaxies.length; i += 1) {
      const g = this.galaxies[i];
      g.z += g.speed * vMul * step;
      if (g.z > 320) g.z -= 1680;
      g.mesh.position.set(g.x, g.y, g.z);
      if (camPos) {
        g.mesh.lookAt(camPos);
        g.mesh.rotateZ(g.rollZ);
      }
      // Smooth distance depth fade at far entry & near pass behind camera
      const zFade = Math.min(1, Math.max(0, (g.z + 1360) / 360)) * Math.min(1, Math.max(0, (310 - g.z) / 220));
      g.mat.uniforms.uOpacity.value = opacity * zFade * 0.92;
    }

    // 2. Macro Filamentary Cosmic Nebulae Clouds
    for (let i = 0; i < this.nebulae.length; i += 1) {
      const n = this.nebulae[i];
      n.z += n.speed * vMul * step;
      if (n.z > 280) n.z -= 1460;
      n.mesh.position.set(n.x, n.y, n.z);
      if (camPos) {
        n.mesh.lookAt(camPos);
        n.mesh.rotateZ(n.rollZ);
      }
      const zFade = Math.min(1, Math.max(0, (n.z + 1180) / 320)) * Math.min(1, Math.max(0, (260 - n.z) / 210));
      n.mat.uniforms.uOpacity.value = opacity * zFade * 0.85;
    }

    // 3. Mid-Distance Passing Star Systems (Optical Stars)
    for (let i = 0; i < this.passingStars.length; i += 1) {
      const ps = this.passingStars[i];
      ps.z += ps.speed * vMul * step;
      if (ps.z > 190) ps.z -= 980;
      ps.sprite.position.set(ps.x, ps.y, ps.z);
      const zFade = Math.min(1, Math.max(0, (ps.z + 790) / 200)) * Math.min(1, Math.max(0, (180 - ps.z) / 140));
      ps.mat.opacity = opacity * zFade * 0.88;
    }

    // 4. Relativistic Deep Starfield (speed-elongated streaks — crisp near, star-like far!)
    this.dopplerStarMat.opacity = Math.min(0.92, opacity * 0.88);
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
}
