/**
 * Planetary Living Atmosphere Engine (Phase D - Track 2)
 *
 * Replaces static rigid-body rotating cloud spheres with GPU-driven living atmospheres:
 *   1. createDynamicCloudShell   : Differential zonal jets + FBM domain-warped cyclones + twilight sunset scatter + nocturnal lightning
 *   2. createAtmosphereLimbShell : BackSide low-orbit Rayleigh/Mie horizon veil (zero plastic rim)
 *   3. createPolarAuroraShell    : Polar geomagnetic emerald/ice-blue undulating aurora curtains (|y| in [0.86, 0.985])
 *   4. PLANET_DYNAMIC_CLOUD_SHADOW_GLSL & getAnimatedPlanetUniformsPatch : Co-phased surface cloud shadows & gas giant shear helper
 */

const SHARED_NOISE_GLSL = /* glsl */ `
float paHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float paNoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = paHash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = paHash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = paHash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = paHash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = paHash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = paHash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = paHash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = paHash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float paFbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * paNoise3(p);
    p = p * 2.04 + vec3(13.7, -7.3, 5.1);
    a *= 0.5;
  }
  return v;
}

vec3 paRotateY(vec3 p, float ang) {
  float c = cos(ang);
  float s = sin(ang);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

// Gentle differential zonal drift (isotropic-friendly, zero zebra-stripe shearing)
float paZonalJetAngle(float latY, float t, float speedScale) {
  return t * (0.018 + 0.014 * cos(latY * 2.2)) * speedScale;
}

// Local large-scale cyclonic swirl around a storm eye on the unit sphere
vec3 paLocalSwirl(vec3 p, vec3 eyeDir, float radius, float strength) {
  vec3 diff = p - eyeDir;
  float d = length(diff);
  float mask = smoothstep(radius, 0.0, d);
  float ang = mask * mask * strength;
  vec3 tangent = cross(eyeDir, p);
  float tLen = length(tangent);
  if (tLen < 1e-4) return p;
  tangent /= tLen;
  vec3 bitangent = normalize(cross(eyeDir, tangent));
  vec3 proj = p - eyeDir * dot(p, eyeDir);
  float c = cos(ang);
  float s = sin(ang);
  vec3 rotated = eyeDir * dot(p, eyeDir) + (proj * c + cross(eyeDir, proj) * s);
  return normalize(rotated);
}
`;

function resolvePlanetKind(planetType) {
  const t = String(planetType || 'terrestrial').toLowerCase();
  if (t === 'gas' || t === 'icegiant' || t === 'ice_giant') return 1;
  if (t === 'toxic' || t === 'venus' || t === 'volcanic') return 2;
  if (t === 'ice' || t === 'frozen') return 3;
  return 0; // terrestrial / ecumenopolis / ocean
}

function toVec3(THREE, sunDir) {
  if (sunDir && sunDir.isVector3) return sunDir.clone().normalize();
  if (Array.isArray(sunDir) && sunDir.length >= 3) {
    return new THREE.Vector3(sunDir[0], sunDir[1], sunDir[2]).normalize();
  }
  return new THREE.Vector3(1, 0.2, 0.5).normalize();
}

/**
 * 1. Dynamic Living Cloud Shell
 * @param {object} THREE
 * @param {{ radius: number, sunDir?: any, planetType?: string, variant?: number, baseColor?: number|string }} opts
 * @returns {{ mesh: any, material: any, update: (elapsed: number, sunDir?: any) => void }}
 */
export function createDynamicCloudShell(THREE, {
  radius,
  sunDir,
  planetType = 'terrestrial',
  variant = 0,
  baseColor = 0xffffff,
} = {}) {
  const kind = resolvePlanetKind(planetType);
  const shellScale = kind === 1 ? 1.008 : (kind === 2 ? 1.015 : 1.012);
  const geo = new THREE.SphereGeometry(radius * shellScale, 64, 48);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: toVec3(THREE, sunDir) },
    uKind: { value: kind },
    uVariant: { value: Number(variant) || 0 },
    uBaseColor: { value: new THREE.Color(baseColor) },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vLocalDir;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main() {
      vLocalDir = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform float uKind;
    uniform float uVariant;
    uniform vec3 uBaseColor;
    varying vec3 vLocalDir;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;

    ${SHARED_NOISE_GLSL}

    void main() {
      vec3 dir = normalize(vLocalDir);
      vec3 wn = normalize(vWorldNormal);
      vec3 sunD = normalize(uSunDir);
      vec3 viewD = normalize(cameraPosition - vWorldPos);

      float isGas = step(0.5, uKind) * step(uKind, 1.5);
      float isToxic = step(1.5, uKind) * step(uKind, 2.5);
      float isIce = step(2.5, uKind);

      float speedScale = mix(1.0, 1.55, isGas);
      speedScale = mix(speedScale, 1.15, isToxic);
      speedScale = mix(speedScale, 0.55, isIce);

      // Gentle longitude differential rotation (zero harsh horizontal banding)
      float jetAng = paZonalJetAngle(dir.y, uTime, speedScale);
      vec3 sheared = paRotateY(dir, jetAng);

      // 3 large-scale soft local cyclonic swirls for organic satellite-view fronts & typhoons
      if (isGas < 0.5 && isIce < 0.5) {
        vec3 eye1 = paRotateY(normalize(vec3(0.76, 0.34, 0.55)), uTime * 0.022 + uVariant * 1.7);
        vec3 eye2 = paRotateY(normalize(vec3(-0.68, -0.38, 0.62)), uTime * 0.019 + uVariant * 2.9);
        vec3 eye3 = paRotateY(normalize(vec3(0.18, 0.52, -0.83)), uTime * 0.016 + uVariant * 4.1);
        sheared = paLocalSwirl(sheared, eye1, 0.52, 1.35);
        sheared = paLocalSwirl(sheared, eye2, 0.48, -1.25);
        sheared = paLocalSwirl(sheared, eye3, 0.44, 1.10);
      }

      // Isotropic 3D spherical FBM + soft domain warping for fluffy velvet cumulus & wispy fronts
      vec3 seedOff = vec3(uVariant * 3.17, uVariant * 1.91, uVariant * 2.53);
      vec3 pScale = mix(vec3(2.85, 2.85, 2.85), vec3(2.2, 4.2, 2.2), isGas);
      vec3 qPos = sheared * pScale + seedOff;

      float w1 = paFbm3(qPos * 0.85 + vec3(uTime * 0.012, -uTime * 0.008, uTime * 0.010));
      vec3 warp = vec3(
        paFbm3(qPos * 0.9 + vec3(w1 * 0.85, 2.3, -1.7)),
        paFbm3(qPos * 0.9 + vec3(-1.9, w1 * 0.85, 3.1)),
        paFbm3(qPos * 0.9 + vec3(2.7, -2.1, w1 * 0.85))
      ) - 0.5;

      float swirl = paFbm3(qPos + warp * mix(0.95, 1.35, isGas) + vec3(0.0, uTime * 0.006, 0.0));
      float detail = paNoise3(qPos * 2.3 + warp * 1.2 - vec3(uTime * 0.015, 0.0, 0.0));
      float rawCloud = swirl * 0.76 + detail * 0.24;

      // Cloud density shaping: generous clear gaps revealing oceans & continents beneath
      float density = smoothstep(0.47, 0.78, rawCloud);
      if (isGas > 0.5) {
        // Broad, low-contrast soft zonal bands blended with curling FBM turbulence (no zebra stripes)
        float bands = 0.5 + 0.5 * sin(dir.y * 8.5 + warp.y * 2.6 + uVariant * 1.8);
        density = smoothstep(0.34, 0.82, rawCloud * 0.78 + bands * 0.18) * 0.62;
      } else if (isToxic > 0.5) {
        // 降低毒雾云壳遮挡浓度，让底层翡翠/硫磺气旋地貌通透呈现
        density = smoothstep(0.36, 0.78, rawCloud) * 0.50;
      } else if (isIce > 0.5) {
        density = smoothstep(0.56, 0.86, rawCloud) * 0.40;
      }

      if (density < 0.015) discard;

      // Solar illumination + Rayleigh twilight sunset fire-clouds on terminator [-0.12, 0.24]
      float ndotl = dot(wn, sunD);
      float dayFactor = smoothstep(-0.14, 0.32, ndotl);
      float twilight = smoothstep(-0.14, 0.04, ndotl) * (1.0 - smoothstep(0.04, 0.26, ndotl));

      vec3 colDay = uBaseColor;
      if (isToxic > 0.5) {
        // 毒雾高云与星球实际色相融合，消除泛白土黄死板遮罩
        colDay = mix(uBaseColor * 0.92, mix(uBaseColor, vec3(0.96, 0.88, 0.58), 0.48), rawCloud);
      } else if (isIce > 0.5) {
        colDay = mix(vec3(0.80, 0.91, 1.0), vec3(0.96, 0.99, 1.0), rawCloud);
      } else if (isGas > 0.5) {
        colDay = mix(uBaseColor * 0.88, vec3(1.0, 0.96, 0.88), rawCloud);
      } else {
        colDay = mix(vec3(0.92, 0.95, 0.99), vec3(1.0, 0.99, 0.97), rawCloud);
      }

      vec3 twilightCol = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.72, 0.38), rawCloud);
      vec3 nightCol = vec3(0.025, 0.045, 0.085);

      vec3 finalCol = mix(nightCol, colDay, dayFactor);
      finalCol += twilightCol * twilight * (0.58 + 0.42 * density);

      // Subtle horizon limb brightening for orbital flyby depth
      float fresnel = pow(1.0 - clamp(abs(dot(wn, viewD)), 0.0, 1.0), 2.4);
      finalCol += mix(vec3(0.55, 0.78, 1.0), twilightCol, twilight) * fresnel * (0.14 + 0.24 * dayFactor);

      // Nocturnal Lightning deep inside thick night-side storm cells
      float nightMask = smoothstep(-0.08, -0.28, ndotl);
      if (nightMask > 0.01 && density > 0.58 && isIce < 0.5) {
        vec3 cell = floor(sheared * 18.0 + seedOff);
        float cellRand = paHash31(cell);
        float pulse = fract(uTime * (0.35 + cellRand * 0.45) + cellRand * 19.7);
        float flash = exp(-pow((pulse - 0.06) / 0.018, 2.0)) * step(0.82, cellRand);
        float stormMask = smoothstep(0.58, 0.82, density);
        finalCol += vec3(0.55, 0.82, 1.0) * flash * stormMask * nightMask * 1.65;
      }

      float alpha = clamp(density * mix(0.88, 0.96, dayFactor), 0.0, 0.94);
      gl_FragColor = vec4(finalCol, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'PlanetaryDynamicCloudShell';
  mesh.renderOrder = 2;

  return {
    mesh,
    material,
    update(elapsed, nextSunDir) {
      uniforms.uTime.value = elapsed;
      if (nextSunDir) uniforms.uSunDir.value.copy(toVec3(THREE, nextSunDir));
    },
  };
}

/**
 * 2. Low-Orbit Atmosphere Limb Scattering Shell (BackSide Rayleigh/Mie horizon veil)
 * @param {object} THREE
 * @param {{ radius: number, sunDir?: any, planetType?: string, variant?: number, atmoTint?: number|string }} opts
 * @returns {{ mesh: any, material: any, update: (elapsed: number, sunDir?: any) => void }}
 */
export function createAtmosphereLimbShell(THREE, {
  radius,
  sunDir,
  planetType = 'terrestrial',
  variant = 0,
  atmoTint,
  baseColor,
} = {}) {
  const kind = resolvePlanetKind(planetType);
  const scaleMap = [1.052, 1.064, 1.058, 1.042];
  const shellScale = scaleMap[kind] || 1.052;
  const shellR = radius * shellScale;
  const geo = new THREE.SphereGeometry(shellR, 64, 48);

  const defaultTints = [0x4ba6ff, 0x7cb8ff, 0xe8a448, 0x8ad8ff];
  let tintColor;
  if (atmoTint !== undefined) {
    tintColor = new THREE.Color(atmoTint);
  } else if (baseColor !== undefined && (kind === 1 || kind === 2)) {
    // 气态/冰巨星与浓雾星按星球实际色相柔和调配散射晕，消除热木星/琥珀巨星套冷蓝边的违和感
    tintColor = new THREE.Color(defaultTints[kind]).lerp(new THREE.Color(baseColor), 0.64);
  } else {
    tintColor = new THREE.Color(defaultTints[kind]);
  }

  const isIceGiant = /icegiant|neptune|uranus/i.test(String(planetType || ''));
  const isWaterWorld = /ocean|eyeball/i.test(String(planetType || ''));
  let twilightColor;
  if (isIceGiant) {
    // 冰巨星甲烷大气瑞利散射偏清冷青蓝，消除极边违和的橙红火烧云细边
    twilightColor = new THREE.Color(0x66c2ff).lerp(tintColor, 0.45);
  } else if (isWaterWorld) {
    // 海洋与眼球水世界保持清澈冷青暮光过渡，避免南北极轮廓出现暗红硬丝
    twilightColor = new THREE.Color(0x88b8f0).lerp(new THREE.Color(0xe29874), 0.32);
  } else if (kind === 1 && baseColor !== undefined) {
    twilightColor = new THREE.Color(0xff6b35).lerp(tintColor, 0.55);
  } else {
    twilightColor = new THREE.Color(kind === 2 ? 0xff9238 : 0xff6b35);
  }

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: toVec3(THREE, sunDir) },
    uAtmoColor: { value: tintColor },
    uTwilightColor: { value: twilightColor },
    // Opt in only the tidally locked ice-ocean climate. Share one shader program.
    uIceSeaGround: { value: /^eyeball$/i.test(planetType) ? 1 / shellScale : 0 },
    uVariant: { value: Number(variant) || 0 },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uAtmoColor;
    uniform vec3 uTwilightColor;
    uniform float uIceSeaGround;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;

    void main() {
      vec3 wn = normalize(vWorldNormal);
      vec3 viewD = normalize(cameraPosition - vWorldPos);
      vec3 sunD = normalize(uSunDir);

      float scatter;
      if (uIceSeaGround > 0.0) {
        // A BackSide hit is on the far wall. Light the closest point along
        // the ray instead; its radius is measured in units of shell radius.
        vec3 tangent = wn - dot(wn, viewD) * viewD;
        float impact = length(tangent);
        wn = tangent / max(impact, 1e-5);
        float height = clamp((impact - uIceSeaGround) / (1.0 - uIceSeaGround), 0.0, 1.0);
        scatter = 0.48 * exp2(-5.1 * height) * (1.0 - smoothstep(0.64, 1.0, height));
      } else {
        float vdn = clamp(abs(dot(wn, viewD)), 0.0, 1.0);
        float outerSoft = smoothstep(0.0, 0.16, vdn);
        float limb = pow(1.0 - vdn, 3.4) * smoothstep(0.0, 0.28, vdn);
        float outerHalo = pow(1.0 - vdn, 6.0) * 0.28 * outerSoft;
        scatter = clamp(limb * 1.28 + outerHalo, 0.0, 1.0);
      }

      float ndotl = dot(wn, sunD);
      float dayMask = smoothstep(-0.22, 0.36, ndotl);
      float twilight = smoothstep(-0.20, 0.04, ndotl) * (1.0 - smoothstep(0.04, 0.28, ndotl));
      float forwardMie = pow(max(0.0, dot(-viewD, sunD)), 5.0) * 0.28;

      vec3 col = mix(uAtmoColor * 0.35, uAtmoColor, dayMask);
      col = mix(col, uTwilightColor, twilight * 0.65);
      col += vec3(1.0, 0.86, 0.62) * forwardMie * (0.35 + 0.65 * twilight);

      float sunlight = 0.64 * dayMask + 0.32 * twilight;
      if (uIceSeaGround > 0.0) {
        // SRC_ALPHA, ONE applies the envelope once. No light on the deep night side.
        gl_FragColor = vec4(col, scatter * sunlight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return;
      }
      // Preserve the existing exposure of all other climates.
      float alpha = scatter * (0.012 + sunlight);
      if (alpha < 0.003) discard;
      gl_FragColor = vec4(col * alpha, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'PlanetaryAtmosphereLimbShell';
  mesh.renderOrder = 3;

  return {
    mesh,
    material,
    update(elapsed, nextSunDir) {
      uniforms.uTime.value = elapsed;
      if (nextSunDir) uniforms.uSunDir.value.copy(toVec3(THREE, nextSunDir));
    },
  };
}

/**
 * 3. Polar Geomagnetic Aurora Curtain Shell (|vP.y| in [0.86, 0.985])
 * @param {object} THREE
 * @param {{ radius: number, sunDir?: any, planetType?: string }} opts
 * @returns {{ mesh: any, material: any, update: (elapsed: number, sunDir?: any) => void }}
 */
export function createPolarAuroraShell(THREE, {
  radius,
  sunDir,
  planetType = 'terrestrial',
} = {}) {
  const kind = resolvePlanetKind(planetType);
  const geo = new THREE.SphereGeometry(radius * 1.028, 64, 40);

  const isIceGiant = String(planetType || '').toLowerCase() === 'icegiant';
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: toVec3(THREE, sunDir) },
    uPrimaryColor: { value: new THREE.Color(isIceGiant ? 0x3ef2d0 : (kind === 1 ? 0x56d8ff : 0x3ef2a8)) },
    uSecondaryColor: { value: new THREE.Color(isIceGiant ? 0x5ec8ff : (kind === 1 ? 0x9b7cff : 0x48c9ff)) },
    uMagAxis: { value: isIceGiant ? new THREE.Vector3(0.36, 0.91, 0.20).normalize() : new THREE.Vector3(0, 1, 0) },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vP;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main() {
      vP = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    precision highp float;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uPrimaryColor;
    uniform vec3 uSecondaryColor;
    uniform vec3 uMagAxis;
    varying vec3 vP;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;

    ${SHARED_NOISE_GLSL}

    void main() {
      float absY = abs(dot(normalize(vP), normalize(uMagAxis)));
      // Polar auroral oval band strictly in [0.85, 0.985] along magnetic axis (supports tilted ice-giant magnetosphere)
      float polarBand = smoothstep(0.85, 0.91, absY) * (1.0 - smoothstep(0.955, 0.985, absY));
      if (polarBand < 0.005) discard;

      float lon = atan(vP.z, vP.x);
      float wave1 = sin(lon * 6.0 + uTime * 0.55 + sin(lon * 3.0 - uTime * 0.25) * 1.4);
      float wave2 = sin(lon * 11.0 - uTime * 0.82 + absY * 18.0);
      float curtain = smoothstep(-0.25, 0.85, wave1 * 0.55 + wave2 * 0.45);
      float shimmer = paNoise3(vec3(vP.x * 9.0, vP.z * 9.0, uTime * 0.35));

      vec3 wn = normalize(vWorldNormal);
      float ndotl = dot(wn, normalize(uSunDir));
      // Vivid on night side, delicate veil on day side
      float nightBoost = mix(0.92, 0.16, smoothstep(-0.20, 0.28, ndotl));

      vec3 col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.89, 0.97, absY) * 0.7 + shimmer * 0.3);
      float intensity = polarBand * curtain * (0.45 + 0.55 * shimmer) * nightBoost * 0.72;
      if (intensity < 0.008) discard;

      gl_FragColor = vec4(col * intensity, intensity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'PlanetaryPolarAuroraShell';
  mesh.renderOrder = 4;

  return {
    mesh,
    material,
    update(elapsed, nextSunDir) {
      uniforms.uTime.value = elapsed;
      if (nextSunDir) uniforms.uSunDir.value.copy(toVec3(THREE, nextSunDir));
    },
  };
}

/**
 * 4. Co-phased Surface Cloud Shadow & Gas Giant Shear GLSL Patch
 * Inject into existing planet surface fragment shaders alongside uTime & uSunDir.
 */
export const PLANET_DYNAMIC_CLOUD_SHADOW_GLSL = /* glsl */ `
// --- Phase D Dynamic Cloud Shadow & Gas Shear Helper ---
float paSurfHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float paSurfNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(paSurfHash(i), paSurfHash(i + vec3(1,0,0)), f.x),
        mix(paSurfHash(i + vec3(0,1,0)), paSurfHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(paSurfHash(i + vec3(0,0,1)), paSurfHash(i + vec3(1,0,1)), f.x),
        mix(paSurfHash(i + vec3(0,1,1)), paSurfHash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}
vec3 paApplyZonalShear(vec3 unitDir, float t, float speedScale) {
  float ang = t * (0.018 + 0.014 * cos(unitDir.y * 2.2)) * speedScale;
  float c = cos(ang);
  float s = sin(ang);
  return vec3(c * unitDir.x + s * unitDir.z, unitDir.y, -s * unitDir.x + c * unitDir.z);
}
float paSampleCloudShadow(vec3 unitDir, vec3 sunDir, float t, float strength) {
  vec3 shifted = normalize(unitDir + sunDir * 0.016);
  vec3 sheared = paApplyZonalShear(shifted, t, 1.0);
  float n = paSurfNoise(sheared * 2.85 + vec3(t * 0.012, 0.0, 0.0)) * 0.68
          + paSurfNoise(sheared * 5.8 - vec3(0.0, t * 0.008, 0.0)) * 0.32;
  float mask = smoothstep(0.48, 0.78, n);
  return 1.0 - mask * clamp(strength, 0.0, 0.38);
}
`;

/**
 * Returns uniform definitions & updater for injecting co-phased dynamic cloud shadows into planet surface shaders.
 */
export function getAnimatedPlanetUniformsPatch(THREE, sunDir) {
  const uniforms = {
    uAtmoTime: { value: 0 },
    uAtmoSunDir: { value: toVec3(THREE, sunDir) },
    uCloudShadowStrength: { value: 0.28 },
  };
  return {
    uniforms,
    glslHelper: PLANET_DYNAMIC_CLOUD_SHADOW_GLSL,
    update(elapsed, nextSunDir) {
      uniforms.uAtmoTime.value = elapsed;
      if (nextSunDir) uniforms.uAtmoSunDir.value.copy(toVec3(THREE, nextSunDir));
    },
  };
}
