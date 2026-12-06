/**
 * 28,000 x 700 km (Width:Diameter = 1:40, D:L = 40:1) Rotating Habitat Ring inner-wall city & module instantiator.
 * World scale: 1 unit = 10 km (R_IN = 1390, L = 70 -> -35..+35 along ringRoot local Y).
 * Strictly follows golden-ratio (phi ~ 1.618) axial skyline spacing across 700 km width:
 *   86.3 km (-26.37), 139.5 km (-21.05), 225.9 km (-12.41),
 *   366.8 km (+1.68), 511.9 km (+16.19), 596.9 km (+24.69), 653.3 km (+30.33).
 */

function createSeededRng(seedStart = 7919) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function createSciFiFacadeAtlas(THREE) {
  const size = 1024;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cEmi = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = cEmi.width = size;
  cMap.height = cRough.height = cBump.height = cEmi.height = size;

  const mCtx = cMap.getContext('2d');
  const rCtx = cRough.getContext('2d');
  const bCtx = cBump.getContext('2d');
  const eCtx = cEmi.getContext('2d');
  const rnd = createSeededRng(13371);

  mCtx.fillStyle = '#ece6db';
  mCtx.fillRect(0, 0, 512, size);
  rCtx.fillStyle = '#4c4c4c';
  rCtx.fillRect(0, 0, 512, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = '#183752';
  mCtx.fillRect(512, 0, 512, size);
  rCtx.fillStyle = '#1f1f1f';
  rCtx.fillRect(512, 0, 512, size);
  bCtx.fillStyle = '#686868';
  bCtx.fillRect(512, 0, 512, size);

  for (let y = 0; y < size; y += 64) {
    mCtx.fillStyle = '#cbb999';
    mCtx.fillRect(0, y, 512, 8);
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(0, y, 512, 8);
    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(0, y, 512, 8);

    mCtx.fillStyle = '#203245';
    mCtx.fillRect(0, y + 10, 512, 14);
    for (let x = 8; x < 504; x += 24) {
      if (rnd() < 0.30) continue;
      eCtx.fillStyle = rnd() < 0.85 ? '#ffd488' : '#bceeff';
      eCtx.fillRect(x, y + 14, 14, 6);
    }
  }

  for (let y = 0; y < size; y += 32) {
    mCtx.fillStyle = '#9ba5b4';
    mCtx.fillRect(512, y, 512, 3);
    for (let x = 520; x < 1016; x += 16) {
      if (rnd() < 0.32) continue;
      eCtx.fillStyle = rnd() < 0.82 ? '#ffd384' : '#9be8ff';
      eCtx.fillRect(x + 2, y + 8, 9, 12);
    }
  }

  const wrap = (canvas, isSRGB) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: wrap(cMap, true),
    roughnessMap: wrap(cRough, false),
    bumpMap: wrap(cBump, false),
    emissiveMap: wrap(cEmi, true),
  };
}

export function createOrbitalSpaceEnv(THREE, renderer) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#040814');
  grad.addColorStop(0.45, '#0b182e');
  grad.addColorStop(0.55, '#1b4b7a');
  grad.addColorStop(0.75, '#2b6cb0');
  grad.addColorStop(1.0, '#133154');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sunGrad = ctx.createRadialGradient(w * 0.25, h * 0.28, 2, w * 0.25, h * 0.28, 68);
  sunGrad.addColorStop(0.0, 'rgba(255, 246, 224, 1.0)');
  sunGrad.addColorStop(0.22, 'rgba(255, 224, 175, 0.72)');
  sunGrad.addColorStop(1.0, 'rgba(255, 210, 150, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  pmrem.dispose();
  return target.texture;
}

export function createFresnelGlazingMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.78, 0.48, 0.41).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndv = abs(dot(N, V));
        float fresnel = pow(1.0 - ndv, 3.0);
        vec3 H = normalize(V + uSunDir);
        float spec = pow(max(dot(N, H), 0.0), 72.0) * 0.42;
        vec3 col = mix(vec3(0.45, 0.72, 0.90), vec3(0.84, 0.94, 1.0), fresnel) + vec3(1.0, 0.95, 0.86) * spec;
        float alpha = clamp(0.03 + fresnel * 0.28 + spec * 0.45, 0.02, 0.42);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createTreeCanopyGeometry(THREE) {
  const base = new THREE.IcosahedronGeometry(0.18, 1);
  const pos = base.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wobble = 1.0 + 0.16 * Math.sin(x * 9.0 + z * 7.0);
    pos.setXYZ(i, x * wobble, y * 0.8 + 0.15, z * wobble);
  }
  base.computeVertexNormals();
  return base;
}

export function populateOrbitalPortCity({
  THREE,
  ringRoot,
  model,
  facadeAtlas,
  animatedObjects,
}) {
  const R_IN = 1390.0;
  const kmToAx = (km) => (km - 350.0) / 10.0; // 0..700 km -> -35..+35

  const protoGroup = model.getObjectByName('Port_CityPrototypes');
  const prototypes = {};
  if (protoGroup) {
    for (const child of [...protoGroup.children]) {
      const baseName = child.name;
      const parts = [];
      child.traverse((sub) => {
        if (sub.isMesh && sub.geometry) {
          const g = sub.geometry.clone();
          g.computeBoundingBox();
          const mName = sub.material?.name || '';
          let kind = 'pearl';
          if (mName.includes('HangarWarm') || mName.includes('Gold')) kind = 'gold';
          else if (mName.includes('EcoWater')) kind = 'water';
          else if (mName.includes('EcoFoliage')) kind = 'foliage';
          else if (mName.includes('AzureGlass')) kind = 'glass';
          parts.push({ geometry: g, kind });
        }
      });
      if (parts.length > 0) prototypes[baseName] = parts;
    }
    protoGroup.visible = false;
    if (protoGroup.parent) protoGroup.parent.remove(protoGroup);
  }

  // Luxury four-tone architectural PBR facade atlas (ivory ribs + deep azure glass + fine amber window bands)
  const mkLuxuryFacadeAtlas = () => {
    const sz = 512;
    const cCol = document.createElement('canvas');
    const cEmi = document.createElement('canvas');
    const cRgh = document.createElement('canvas');
    cCol.width = cEmi.width = cRgh.width = sz;
    cCol.height = cEmi.height = cRgh.height = sz;
    const gc = cCol.getContext('2d');
    const ge = cEmi.getContext('2d');
    const gr = cRgh.getContext('2d');

    // Base ivory-pearl structural frame
    gc.fillStyle = '#f3ece0';
    gc.fillRect(0, 0, sz, sz);
    gr.fillStyle = '#484848'; // ~0.28 satin pearl
    gr.fillRect(0, 0, sz, sz);
    ge.fillStyle = '#060504';
    ge.fillRect(0, 0, sz, sz);

    // Deep azure reflective curtain-wall bays separated by ivory ribs
    for (let x = 0; x < sz; x += 64) {
      // Deep sea-blue glass bay
      const glassGrad = gc.createLinearGradient(x + 12, 0, x + 52, 0);
      glassGrad.addColorStop(0.0, '#133352');
      glassGrad.addColorStop(0.5, '#1d4d78');
      glassGrad.addColorStop(1.0, '#112c47');
      gc.fillStyle = glassGrad;
      gc.fillRect(x + 12, 0, 40, sz);

      gr.fillStyle = '#181818'; // glossy glass (~0.09 roughness)
      gr.fillRect(x + 12, 0, 40, sz);

      // Champagne-gold vertical trim fillets flanking ivory ribs
      gc.fillStyle = '#d4b886';
      gc.fillRect(x + 10, 0, 2, sz);
      gc.fillRect(x + 52, 0, 2, sz);
    }

    // Horizontal floor spandrels & fine warm amber window strips
    for (let y = 0; y < sz; y += 32) {
      gc.fillStyle = '#ebe2d3';
      gc.fillRect(0, y, sz, 6);
      gr.fillStyle = '#505050';
      gr.fillRect(0, y, sz, 6);

      // Subtle warm amber lit floor band
      for (let x = 14; x < sz; x += 64) {
        if (((x + y * 3) % 7) !== 0) {
          ge.fillStyle = ((x * 5 + y) % 11 === 0) ? '#a6e3ff' : '#ffd280';
          ge.fillRect(x, y + 12, 36, 4);
        }
      }
    }

    const wrap = (cv, srgb) => {
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return { map: wrap(cCol, true), emissiveMap: wrap(cEmi, true), roughnessMap: wrap(cRgh, false) };
  };
  const luxuryAtlas = mkLuxuryFacadeAtlas();

  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xf9f4eb,
    emissive: new THREE.Color(0xffe2a8),
    emissiveIntensity: 0.20,
    metalness: 0.16,
    roughness: 0.22,
    envMapIntensity: 1.52,
  });

  // Grounded AO + ELYSANTHEM mutton-fat pearl-jade tri-directional warm gold Fresnel rim (aligned with Starship)
  pearlMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vPortLocalY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPortLocalY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPortLocalY;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float hAO = mix(0.82, 1.0, smoothstep(0.0, 0.18, vPortLocalY));
        diffuseColor.rgb *= hAO;
        float crownMix = smoothstep(0.25, 0.68, vPortLocalY) * 0.22;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.94, 0.80), crownMix);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 jadeN = normalize(vNormal);
        vec3 jadeV = normalize(vViewPosition);
        float jadeRim = pow(1.0 - clamp(abs(dot(jadeN, jadeV)), 0.0, 1.0), 2.15);
        gl_FragColor.rgb += vec3(1.0, 0.92, 0.72) * jadeRim * 0.38;
        #include <dithering_fragment>`,
      );
  };
  pearlMat.customProgramCacheKey = () => 'Port_PearlJade_Rim_v2';

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b5d8c,
    emissive: new THREE.Color(0x062840),
    emissiveIntensity: 0.35,
    metalness: 0.22,
    roughness: 0.08,
    clearcoat: 0.90,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.65,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x1e7a48,
    emissive: new THREE.Color(0x0c331e),
    emissiveIntensity: 0.22,
    roughness: 0.78,
    metalness: 0.02,
  });

  const azureGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x10365c,
    emissive: new THREE.Color(0x0b2542),
    emissiveIntensity: 0.48,
    metalness: 0.74,
    roughness: 0.09,
    clearcoat: 0.92,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.75,
  });

  // Bespoke silk mutton-fat pearl-jade + micro-pave diamond golden geodesic filigree (aligned with Starship)
  const mkLandmarkSilkMat = () => {
    const cBase = document.createElement('canvas');
    cBase.width = 1024;
    cBase.height = 256;
    const gb = cBase.getContext('2d');
    const cEmi = document.createElement('canvas');
    cEmi.width = 1024;
    cEmi.height = 256;
    const ge = cEmi.getContext('2d');

    // Warm lustrous mutton-fat pearl-jade silk base gradient (zero dull grey)
    const bgGrad = gb.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0.0, '#fbf6ec');
    bgGrad.addColorStop(0.5, '#f2e9da');
    bgGrad.addColorStop(1.0, '#fbf6ec');
    gb.fillStyle = bgGrad;
    gb.fillRect(0, 0, 1024, 256);

    ge.fillStyle = '#241f18';
    ge.fillRect(0, 0, 1024, 256);

    // Focused micro-pave diamond geodesic filigree on the mid-arc crest fading seamlessly into pure pearl jade
    for (let pass = 0; pass < 2; pass += 1) {
      const step = pass === 0 ? 22 : 11;
      const alpha = pass === 0 ? 0.76 : 0.36;
      const lw = pass === 0 ? 1.15 : 0.62;
      ge.lineWidth = lw;
      gb.lineWidth = lw;
      for (let i = -14; i < 110; i += 1) {
        const x = i * step;
        const uNorm = Math.max(0, Math.min(1, (x + 56) / 1024));
        const du = Math.min(uNorm, 1.0 - uNorm);
        const crestEnv = Math.exp(-((du / 0.165) ** 2));
        if (crestEnv < 0.04) continue;
        ge.strokeStyle = `rgba(255, 218, 134, ${(alpha * crestEnv).toFixed(3)})`;
        gb.strokeStyle = `rgba(232, 190, 108, ${(alpha * 0.48 * crestEnv).toFixed(3)})`;
        ge.beginPath(); ge.moveTo(x, 16); ge.lineTo(x + 128, 240); ge.stroke();
        ge.beginPath(); ge.moveTo(x + 128, 16); ge.lineTo(x, 240); ge.stroke();
        gb.beginPath(); gb.moveTo(x, 16); gb.lineTo(x + 128, 240); gb.stroke();
        gb.beginPath(); gb.moveTo(x + 128, 16); gb.lineTo(x, 240); gb.stroke();
      }
    }
    // Micro-pave diamond star sparks nestled at crest intersections
    for (let x = 0; x <= 1024; x += 22) {
      const uNorm = x / 1024;
      const du = Math.min(uNorm, 1.0 - uNorm);
      const env = Math.exp(-((du / 0.145) ** 2));
      if (env < 0.05) continue;
      const rGrad = ge.createRadialGradient(x, 128, 0.4, x, 128, 6.5 * env + 1);
      rGrad.addColorStop(0, `rgba(255, 248, 218, ${(0.96 * env).toFixed(3)})`);
      rGrad.addColorStop(1, 'rgba(255, 204, 102, 0)');
      ge.fillStyle = rGrad;
      ge.beginPath(); ge.arc(x, 128, 7.5, 0, Math.PI * 2); ge.fill();
    }
    // Razor-thin refined champagne-gold edge trim
    ge.fillStyle = 'rgba(255, 228, 158, 0.62)';
    ge.fillRect(0, 0, 1024, 4);
    ge.fillRect(0, 252, 1024, 4);

    const tBase = new THREE.CanvasTexture(cBase);
    tBase.colorSpace = THREE.SRGBColorSpace;
    tBase.wrapS = THREE.RepeatWrapping;
    tBase.wrapT = THREE.RepeatWrapping;
    tBase.anisotropy = 16;
    const tEmi = new THREE.CanvasTexture(cEmi);
    tEmi.colorSpace = THREE.SRGBColorSpace;
    tEmi.wrapS = THREE.RepeatWrapping;
    tEmi.wrapT = THREE.RepeatWrapping;
    tEmi.anisotropy = 16;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfaf5ec,
      map: tBase,
      emissive: new THREE.Color(0xffd885),
      emissiveMap: tEmi,
      emissiveIntensity: 1.24,
      metalness: 0.18,
      roughness: 0.21,
      envMapIntensity: 1.55,
    });
    // Inject Starship-identical tri-directional warm gold Fresnel rim
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 jadeN = normalize(vNormal);
        vec3 jadeV = normalize(vViewPosition);
        float jadeRim = pow(1.0 - clamp(abs(dot(jadeN, jadeV)), 0.0, 1.0), 2.1);
        gl_FragColor.rgb += vec3(1.0, 0.92, 0.72) * jadeRim * 0.42;
        #include <dithering_fragment>`,
      );
    };
    mat.customProgramCacheKey = () => 'Landmark_PearlJade_Rim_v2';
    return mat;
  };
  const landmarkSilkMat = mkLandmarkSilkMat();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe29c,
    emissive: new THREE.Color(0xffc95e),
    emissiveIntensity: 2.45,
    metalness: 0.82,
    roughness: 0.16,
  });

  // Golden-Ratio (phi = 1.618) Concentric Geodesic Plaza Mandala beneath the Central Landmark
  const mkGoldenPlazaMandala = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256;
    const cy = 256;
    const phi = 1.61803398875;

    // Soft central golden radiance that fades completely before canvas edge
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 232);
    rg.addColorStop(0.0, 'rgba(255, 228, 155, 0.34)');
    rg.addColorStop(0.32, 'rgba(255, 196, 98, 0.14)');
    rg.addColorStop(0.75, 'rgba(130, 185, 240, 0.04)');
    rg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 512, 512);

    // Concentric phi-ratio rings: R, R/phi, R/phi^2, R/phi^3
    const radii = [220, 220 / phi, 220 / (phi * phi), 220 / (phi * phi * phi)];
    radii.forEach((r, idx) => {
      ctx.strokeStyle = idx === 0 ? 'rgba(255, 212, 128, 0.42)' : 'rgba(255, 224, 150, 0.72)';
      ctx.lineWidth = idx === 1 ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 12-fold geodesic radial transit rays + 36 fine angular tick marks
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(255, 226, 152, 0.65)' : 'rgba(255, 206, 118, 0.28)';
      ctx.lineWidth = k % 3 === 0 ? 1.6 : 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * radii[3], cy + Math.sin(a) * radii[3]);
      ctx.lineTo(cx + Math.cos(a) * radii[0], cy + Math.sin(a) * radii[0]);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(24.0, 24.0);
    // Align plane normal along inward (-X) at theta=0 on inner wall
    geo.rotateY(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(R_IN - 0.08, kmToAx(225.9), 0.0);
    return mesh;
  };
  ringRoot.add(mkGoldenPlazaMandala());

  // Radiant 8-point golden starflare sprite + warm PointLight at the Central Landmark quasicrystal core
  const mkStarflareTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 86);
    grad.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
    grad.addColorStop(0.16, 'rgba(255, 232, 165, 0.86)');
    grad.addColorStop(0.45, 'rgba(255, 190, 90, 0.22)');
    grad.addColorStop(0.78, 'rgba(255, 160, 50, 0.03)');
    grad.addColorStop(1.0, 'rgba(255, 160, 50, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.save();
    ctx.translate(128, 128);
    for (let k = 0; k < 4; k += 1) {
      ctx.rotate(Math.PI / 4);
      const rg = ctx.createLinearGradient(-102, 0, 102, 0);
      rg.addColorStop(0.0, 'rgba(255,220,140,0)');
      rg.addColorStop(0.46, 'rgba(255,240,190,0.62)');
      rg.addColorStop(0.5, 'rgba(255,255,250,0.96)');
      rg.addColorStop(0.54, 'rgba(255,240,190,0.62)');
      rg.addColorStop(1.0, 'rgba(255,220,140,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(-102, k % 2 === 0 ? -2.0 : -1.0, 204, k % 2 === 0 ? 4.0 : 2.0);
    }
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const landmarkFlare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mkStarflareTex(),
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  landmarkFlare.position.set(R_IN - 2.35, kmToAx(225.9), 0.0);
  landmarkFlare.scale.set(8.6, 8.6, 1);
  ringRoot.add(landmarkFlare);

  // Nested vertex starflare sprites on Mod_1_CentralLandmark quasicrystal core (child-parent resonance with player starship)
  const landmarkStarTex = mkStarflareTex();
  const landmarkCoreCenter = new THREE.Vector3(R_IN - 2.35, kmToAx(225.9), 0.0);
  const landmarkVertexFlares = [];
  const goldenRatio = (1.0 + Math.sqrt(5.0)) * 0.5;
  for (let v = 0; v < 10; v += 1) {
    const phi = Math.acos(1.0 - (2.0 * (v + 0.5)) / 10.0);
    const theta = Math.PI * 2 * v / goldenRatio;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: landmarkStarTex,
      color: v % 2 === 0 ? 0xffe4a8 : 0xfff3d4,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const rad = 1.65;
    sp.position.set(
      landmarkCoreCenter.x + Math.sin(phi) * Math.cos(theta) * rad * 0.55,
      landmarkCoreCenter.y + Math.cos(phi) * rad,
      landmarkCoreCenter.z + Math.sin(phi) * Math.sin(theta) * rad,
    );
    sp.scale.set(1.35, 1.35, 1);
    ringRoot.add(sp);
    landmarkVertexFlares.push({ sprite: sp, phase: v * 0.63, baseScale: 1.25 + (v % 3) * 0.28 });
  }
  const landmarkLight = new THREE.PointLight(0xffd078, 38, 34, 1.45);
  landmarkLight.position.set(R_IN - 2.5, kmToAx(225.9), 0.0);
  ringRoot.add(landmarkLight);

  const fallbackGeo = new THREE.BoxGeometry(0.4, 0.6, 0.4);
  fallbackGeo.translate(0, 0.3, 0);

  const moduleNames = [
    'Mod_1_CentralLandmark',
    'Mod_2_TransitHub',
    'Mod_3_ShipTerminal',
    'Mod_4_ServiceNode',
    'Mod_A_FusionPlant',
    'Mod_B_ThermalStation',
    'Mod_C_LogisticsNode',
    'Proto_UrbanTower',
    'Proto_UrbanBlock',
    'Proto_SpireCenter',
    'Proto_EcoRingPark',
  ];

  const buckets = Object.fromEntries(moduleNames.map((n) => [n, []]));
  const rnd = createSeededRng(20261205);
  const upVec = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();

  // Place module at ringRoot local coords: (R_IN * cos(ang), axY, R_IN * sin(ang)), +Y pointing inward
  const pushModule = (name, axKm, angle, sx = 1, sy = 1, sz = 1, yawSpin = 0) => {
    const axY = kmToAx(axKm);
    const radDir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const inward = radDir.clone().negate();
    dummy.position.copy(radDir).multiplyScalar(R_IN).setY(axY);
    dummy.quaternion.setFromUnitVectors(upVec, inward);
    dummy.rotateOnAxis(upVec, yawSpin);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    buckets[name].push(dummy.matrix.clone());
  };

  // 1. Single Global Central Civic-Energy Landmark at 225.9 km, theta = 0.0
  pushModule('Mod_1_CentralLandmark', 225.9, 0.0, 1.35, 1.35, 1.35, 0.0);

  // 2. Golden-ratio axial hubs & sector modules distributed around 48 sectors (360 deg)
  const sectors = 48;
  for (let s = 0; s < sectors; s += 1) {
    const ang = (s / sectors) * Math.PI * 2;
    const isMainSector = s === 0;

    // 86.3 km: Secondary Center alpha
    pushModule('Mod_2_TransitHub', 86.3, ang, 1.25, 1.45, 1.25, 0);
    // 139.5 km: Transport Hub A + Inner-Wall Ship Terminal (player berth at s=0)
    pushModule('Mod_3_ShipTerminal', 139.5, ang, 1.15, 1.15, 1.15, Math.PI * 0.5);
    // 225.9 km: Fusion Power Plants & Ship Terminals flanking main belt
    if (!isMainSector) {
      pushModule(s % 2 === 0 ? 'Mod_A_FusionPlant' : 'Mod_3_ShipTerminal', 225.9, ang, 1.15, 1.15, 1.15, ang);
    }
    // 366.8 km: Transport Hub B
    pushModule('Mod_2_TransitHub', 366.8, ang, 1.15, 1.25, 1.15, 0);
    // 511.9 km: Secondary Center beta
    pushModule('Mod_A_FusionPlant', 511.9, ang, 1.35, 1.45, 1.35, 0);
    // 596.9 km: Transport Hub C + Logistics Isolation Node
    pushModule('Mod_C_LogisticsNode', 596.9, ang, 1.2, 1.1, 1.2, 0);
    // 653.3 km: Secondary Center gamma + Service Node
    pushModule('Mod_4_ServiceNode', 653.3, ang, 1.2, 1.2, 1.2, 0);

    // Axial-end thermal management stations (21 km and 679 km)
    if (s % 2 === 0) {
      pushModule('Mod_B_ThermalStation', 21.0, ang, 1.1, 1.1, 1.1, 0);
      pushModule('Mod_B_ThermalStation', 679.0, ang, 1.1, 1.1, 1.1, Math.PI);
    }
  }

  // 3. Dense 700 km Golden-Ratio Urban Skyline (9,600 sculptural pearl buildings + 180 eco-park rings across full 360 deg!)
  const skylineCenters = [
    { km: 86.3, w: 34.0, hScale: 2.1 },
    { km: 225.9, w: 52.0, hScale: 3.1 },
    { km: 511.9, w: 46.0, hScale: 2.4 },
    { km: 644.0, w: 32.0, hScale: 1.8 },
  ];

  // Secondary golden-ratio spire centers around full 360 deg ring
  for (let s = 0; s < 36; s += 1) {
    const ang = (s / 36) * Math.PI * 2;
    pushModule('Proto_SpireCenter', 86.3, ang, 1.25, 1.55, 1.25, ang);
    pushModule('Proto_SpireCenter', 511.9, ang, 1.35, 1.85, 1.35, ang + 0.5);
    pushModule('Proto_SpireCenter', 644.0, ang, 1.10, 1.30, 1.10, ang + 1.0);
  }

  // 6 golden-symmetric hero eco-park oasis rings flanking Central Landmark (225.9 km, theta=0)
  const heroEcoOffsets = [
    { dAx: -82, dAng: -0.0052, sc: 3.15 },
    { dAx: 82,  dAng: -0.0052, sc: 3.15 },
    { dAx: -82, dAng: 0.0052,  sc: 2.95 },
    { dAx: 82,  dAng: 0.0052,  sc: 2.95 },
    { dAx: 0,   dAng: -0.0092, sc: 3.35 },
    { dAx: 0,   dAng: 0.0092,  sc: 3.35 },
  ];
  for (const h of heroEcoOffsets) {
    const wrapped = (h.dAng + Math.PI * 2) % (Math.PI * 2);
    pushModule('Proto_EcoRingPark', 225.9 + h.dAx, wrapped, h.sc, 1.0, h.sc, rnd() * Math.PI * 2);
  }

  // Remaining 214 aperiodic golden-angle eco-park oasis rings across 700 km width & 360 deg (scales 1.2..3.4, non-repeating)
  const goldenAngle = Math.PI * (3.0 - Math.sqrt(5.0));
  for (let e = 0; e < 214; e += 1) {
    const u = (e + 0.5) / 214;
    const axKm = 62.0 + ((e * 0.61803398875 + rnd() * 0.14) % 1.0) * 576.0;
    const ang = (u * Math.PI * 2 + e * goldenAngle * 0.13 + (rnd() - 0.5) * 0.08 + Math.PI * 2) % (Math.PI * 2);
    // Preserve breathing room around central landmark (225.9 km, theta=0), terminal (139.5 km, theta=0), and central golden spine
    if (Math.abs(axKm - 225.9) < 12.0) continue;
    if (Math.abs(axKm - 225.9) < 62.0 && (ang < 0.012 || ang > Math.PI * 2 - 0.012)) continue;
    if (Math.abs(axKm - 139.5) < 34.0 && (ang < 0.006 || ang > Math.PI * 2 - 0.006)) continue;
    const sc = 1.2 + Math.pow(rnd(), 1.35) * 2.2;
    pushModule('Proto_EcoRingPark', axKm, ang, sc, 1.0, sc, rnd() * Math.PI * 2);
  }

  // ~4,500 sculptural towers & elliptic podium pavilions (~5,200 total port instances)
  // High-density around primary sector & dive corridor, evenly distributed across full 360 deg
  for (let i = 0; i < 4500; i += 1) {
    let axKm;
    let ang;
    if (i < 950) {
      const rKm = 52.0 + Math.sqrt((i + 1) / 950) * 310.0;
      const phiA = i * goldenAngle;
      axKm = 225.9 + Math.cos(phiA) * rKm * 0.92;
      ang = (Math.sin(phiA) * rKm) / (R_IN * 10.0);
      if (axKm < 48.0 || axKm > 652.0) continue;
    } else if (i < 2200) {
      axKm = 52.0 + rnd() * 596.0;
      ang = -0.35 + rnd() * 0.78;
    } else {
      axKm = 48.0 + rnd() * 604.0;
      ang = rnd() * Math.PI * 2;
    }
    const wrappedAng = (ang + Math.PI * 2) % (Math.PI * 2);
    // Grand golden plaza & boulevard breathing room around Central Landmark, Ship Terminal & central axis
    if (Math.abs(axKm - 225.9) < 88.0 && (wrappedAng < 0.013 || wrappedAng > Math.PI * 2 - 0.013)) continue;
    if (Math.abs(axKm - 225.9) < 7.5 && (wrappedAng < 0.045 || wrappedAng > Math.PI * 2 - 0.045)) continue;
    if (Math.abs(axKm - 139.5) < 38.0 && (wrappedAng < 0.0055 || wrappedAng > Math.PI * 2 - 0.0055)) continue;

    let envH = 0.72 + rnd() * 0.68;
    for (const c of skylineCenters) {
      const d = (axKm - c.km) / c.w;
      envH += c.hScale * 0.60 * Math.exp(-d * d);
    }
    const protoPick = rnd() < 0.48 ? 'Proto_UrbanTower' : 'Proto_UrbanBlock';
    const scXZ = 0.95 + rnd() * 0.95;
    pushModule(protoPick, axKm, wrappedAng, scXZ, Math.min(1.62, envH * 0.80), scXZ, rnd() * Math.PI * 2);
  }

  // Zonal 4-tone architectural palette: warm ivory champagne, pearl white, cool titanium, translucent azure
  const archZonePalette = {
    warm: new THREE.Color(0xfbf1dd),
    pearl: new THREE.Color(0xf3f5f8),
    cool: new THREE.Color(0xc4daf2),
    azure: new THREE.Color(0xa8cde8),
  };

  let totalModules = 0;
  for (const name of moduleNames) {
    const matrices = buckets[name];
    if (!matrices.length) continue;
    totalModules += matrices.length;
    const parts = prototypes[name] || [{ geometry: fallbackGeo, kind: 'pearl' }];
    const isUrban = name === 'Proto_UrbanTower' || name === 'Proto_UrbanBlock';
    for (const part of parts) {
      let mat = pearlMat;
      if (part.kind === 'gold') mat = goldMat;
      else if (part.kind === 'water') mat = waterMat;
      else if (part.kind === 'foliage') mat = foliageMat;
      else if (part.kind === 'glass') mat = azureGlassMat;
      else if (name === 'Mod_1_CentralLandmark' || name === 'Proto_SpireCenter') mat = landmarkSilkMat;

      const inst = new THREE.InstancedMesh(part.geometry, mat, matrices.length);
      for (let i = 0; i < matrices.length; i += 1) {
        inst.setMatrixAt(i, matrices[i]);
        if (isUrban && part.kind === 'pearl') {
          const axY = matrices[i].elements[13]; // local Y along 700 km width (-35..+35)
          const axDist = Math.abs(axY);
          const pick = (i * 7 + Math.floor((axY + 35) * 3)) % 6;
          let col = archZonePalette.pearl;
          if (axDist < 12.0) {
            col = pick < 3 ? archZonePalette.warm : archZonePalette.pearl;
          } else if (axDist > 23.0) {
            col = pick < 3 ? archZonePalette.cool : archZonePalette.azure;
          } else {
            col = pick === 0 ? archZonePalette.warm : (pick < 3 ? archZonePalette.azure : (pick < 5 ? archZonePalette.cool : archZonePalette.pearl));
          }
          inst.setColorAt(i, col);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      ringRoot.add(inst);
    }
  }

  // Restrained warm/cool zonal fill lights near Central Landmark & main sector (keeps outer space pure black)
  const warmSectorFill = new THREE.PointLight(0xffd79a, 2.2, 190, 1.4);
  warmSectorFill.position.set(R_IN - 22.0, kmToAx(225.9), 0.0);
  ringRoot.add(warmSectorFill);

  const coolSectorFill = new THREE.PointLight(0x7cc4fa, 1.5, 220, 1.4);
  coolSectorFill.position.set(R_IN - 35.0, kmToAx(420.0), 32.0);
  ringRoot.add(coolSectorFill);

  // 4. Bounded eco-park vegetation pockets (~1,600 canopies)
  const treeGeo = createTreeCanopyGeometry(THREE);
  const treeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });
  const treeCount = 1600;
  const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
  const treeColors = [new THREE.Color(0x1f5c34), new THREE.Color(0x2f7d44), new THREE.Color(0x4a9b5c)];
  for (let i = 0; i < treeCount; i += 1) {
    const axKm = 84.0 + rnd() * 532.0;
    const ang = rnd() * Math.PI * 2;
    const radDir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
    dummy.position.copy(radDir).multiplyScalar(R_IN - 0.02).setY(kmToAx(axKm));
    dummy.quaternion.setFromUnitVectors(upVec, radDir.clone().negate());
    const sc = 0.8 + rnd() * 0.9;
    dummy.scale.set(sc, sc * 0.85, sc);
    dummy.updateMatrix();
    treeInst.setMatrixAt(i, dummy.matrix);
    treeInst.setColorAt(i, treeColors[i % treeColors.length]);
  }
  treeInst.instanceMatrix.needsUpdate = true;
  if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
  ringRoot.add(treeInst);

  // 5. Three-tier elongated light-streak traffic arteries (ground spine, elevated arc, landmark skyrail)
  const moteGeo = new THREE.BoxGeometry(0.10, 0.05, 1.35);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const moteCount = 210;
  const moteInst = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  const moteStates = [];
  const moteWarm = new THREE.Color(0xffdf9a);
  const moteIce = new THREE.Color(0x88dcff);
  let moteTime = 0;
  for (let i = 0; i < moteCount; i += 1) {
    const layer = i % 3; // 0: ground main spine (0.35), 1: elevated arc (1.25), 2: landmark skyrail (3.25)
    const isAxial = layer === 0 ? (i % 6 === 0) : (layer === 1 && i % 2 === 0);
    const dir = rnd() > 0.5 ? 1 : -1;
    moteStates.push({
      layer,
      isAxial,
      elev: layer === 0 ? 0.35 : (layer === 1 ? 1.25 : 3.25),
      axKm: layer === 2 ? (185.0 + rnd() * 82.0) : (64.0 + rnd() * 572.0),
      ang: layer === 2 ? ((rnd() - 0.5) * 0.055) : rnd() * Math.PI * 2,
      speed: dir * (layer === 2 ? (0.008 + rnd() * 0.012) : (0.014 + rnd() * 0.024)),
      orbitPhase: rnd() * Math.PI * 2,
    });
    moteInst.setColorAt(i, (i % 5 < 3) ? moteWarm : moteIce);
  }
  if (moteInst.instanceColor) moteInst.instanceColor.needsUpdate = true;
  ringRoot.add(moteInst);

  if (Array.isArray(animatedObjects)) {
    animatedObjects.push({
      update(dt) {
        moteTime += dt;
        // Sub-beacon vertex starflare breathing on Central Landmark quasicrystal core
        for (let v = 0; v < landmarkVertexFlares.length; v += 1) {
          const vf = landmarkVertexFlares[v];
          const pulse = 0.72 + 0.36 * Math.sin(moteTime * 2.1 + vf.phase);
          vf.sprite.material.opacity = 0.48 + 0.40 * Math.sin(moteTime * 2.1 + vf.phase);
          const sc = vf.baseScale * pulse;
          vf.sprite.scale.set(sc, sc, 1);
        }
        for (let i = 0; i < moteCount; i += 1) {
          const st = moteStates[i];
          if (st.layer === 2) {
            st.orbitPhase += st.speed * 18.0 * dt;
            st.axKm = 225.9 + Math.cos(st.orbitPhase) * 34.0;
            st.ang = Math.sin(st.orbitPhase) * 0.014;
          } else if (st.isAxial) {
            st.axKm += st.speed * 780.0 * dt;
            if (st.axKm > 662.0) st.axKm = 38.0;
            if (st.axKm < 38.0) st.axKm = 662.0;
          } else {
            st.ang += st.speed * dt;
          }
          const radDir = new THREE.Vector3(Math.cos(st.ang), 0, Math.sin(st.ang));
          dummy.position.copy(radDir).multiplyScalar(R_IN - st.elev).setY(kmToAx(st.axKm));
          dummy.quaternion.setFromUnitVectors(upVec, radDir.clone().negate());
          if (st.isAxial) dummy.rotateOnAxis(upVec, Math.PI * 0.5);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          moteInst.setMatrixAt(i, dummy.matrix);
        }
        moteInst.instanceMatrix.needsUpdate = true;
      },
    });
  }

  return {
    buildings: totalModules,
    trees: treeCount,
    maglevMotes: moteCount,
    ringRadius: R_IN,
    axialLength: 70.0,
  };
}
