/**
 * ELYSANTHEM Hyper-Future Ring-Surface Architecture & Megastructure Infrastructure Library.
 * Unified strictly with the acclaimed Ring Outer Shell (Ring_PearlShell) and
 * Trefoil Quasicrystal Starship (Starship_PearlSilk) aesthetic:
 *   - Mutton-fat pearl-ivory ceramic silk with mathematical golden-ratio harmonic seams
 *   - Satin brushed platinum-titanium structural ribs & elevated maglev guideways
 *   - Deep reflective sapphire-obsidian curtain glazing (MeshPhysicalMaterial)
 *   - Restrained warm champagne-gold edge inlays & harmonic halo rings
 *   - Clean negative space, grounded chamfered plinths, zero spiky needles or noisy blobs
 */

function createSeededRng(seedStart = 9187) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Safely merge indexed / non-indexed BufferGeometries into one single draw-call geometry,
 * guaranteeing consistent position, normal, and uv attributes and disposing temp clones.
 */
export function mergeBufferGeos(THREE, rawGeos) {
  const normalized = [];
  let totalVerts = 0;
  for (const g0 of rawGeos) {
    if (!g0 || !g0.attributes?.position) continue;
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    totalVerts += count;
    normalized.push(g);
  }
  if (totalVerts === 0) {
    const empty = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    return empty;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let offset = 0;
  for (const g of normalized) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    positions.set(p.array, offset * 3);
    normals.set(n.array, offset * 3);
    uvs.set(u.array, offset * 2);
    offset += p.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Create a sculpted lofted mesh between stacked closed rings of Vector3 points.
 * Ring indices should be ordered consistently around +Y so outward normals point away from axis.
 */
function createLoftGeometry(THREE, rings, { capTop = true, capBottom = false } = {}) {
  const numRings = rings.length;
  if (numRings < 2) return null;
  const segs = rings[0].length;
  const pos = [];
  const uvs = [];

  const pushTri = (a, b, c, ua, va, ub, vb, uc, vc) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(ua, va, ub, vb, uc, vc);
  };

  for (let r = 0; r < numRings - 1; r += 1) {
    const ringA = rings[r];
    const ringB = rings[r + 1];
    const vA = r / (numRings - 1);
    const vB = (r + 1) / (numRings - 1);
    for (let s = 0; s < segs; s += 1) {
      const sNext = (s + 1) % segs;
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const p00 = ringA[s];
      const p10 = ringA[sNext];
      const p01 = ringB[s];
      const p11 = ringB[sNext];
      // Outward CCW winding when rings advance counter-clockwise in XZ around +Y
      pushTri(p00, p01, p11, u0, vA, u0, vB, u1, vB);
      pushTri(p00, p11, p10, u0, vA, u1, vB, u1, vA);
    }
  }

  if (capTop) {
    const topRing = rings[numRings - 1];
    const center = new THREE.Vector3();
    for (const p of topRing) center.add(p);
    center.divideScalar(segs);
    for (let s = 0; s < segs; s += 1) {
      const sNext = (s + 1) % segs;
      pushTri(topRing[s], center, topRing[sNext], 0.5, 1.0, 0.5, 0.5, 0.5, 1.0);
    }
  }

  if (capBottom) {
    const botRing = rings[0];
    const center = new THREE.Vector3();
    for (const p of botRing) center.add(p);
    center.divideScalar(segs);
    for (let s = 0; s < segs; s += 1) {
      const sNext = (s + 1) % segs;
      pushTri(botRing[sNext], center, botRing[s], 0.5, 0.0, 0.5, 0.5, 0.5, 0.0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a smooth flattened aerodynamic ribbon swept along a 3D Catmull-Rom curve.
 * Mirrors the signature pearl-silk wave ribbons of the Starship & ELYSANTHEM outer shell.
 */
function createAeroRibbonGeometry(THREE, ctrlPoints, {
  tubularSegments = 24,
  width = 0.24,
  thickness = 0.055,
  taperEnds = 0.45,
  radialSegments = 8,
} = {}) {
  const curve = new THREE.CatmullRomCurve3(ctrlPoints);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const rings = [];
  const upHint = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const u = i / tubularSegments;
    curve.getPointAt(u, pt);
    const tang = frames.tangents[i];
    // Stabilize frame relative to vertical axis so ribbons never twist unpredictably
    side.crossVectors(tang, upHint);
    if (side.lengthSq() < 1e-4) {
      side.copy(frames.binormals[i]);
    } else {
      side.normalize();
    }
    normal.crossVectors(side, tang).normalize();

    const env = taperEnds + (1.0 - taperEnds) * Math.sin(u * Math.PI);
    const hw = width * 0.5 * env;
    const ht = thickness * 0.5 * (0.65 + 0.35 * Math.sin(u * Math.PI));

    const ring = [];
    for (let j = 0; j < radialSegments; j += 1) {
      const a = (j / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Diamond-beveled airfoil profile (sleek tapered edges)
      const px = pt.x + side.x * ca * hw + normal.x * sa * ht;
      const py = pt.y + side.y * ca * hw + normal.y * sa * ht;
      const pz = pt.z + side.z * ca * hw + normal.z * sa * ht;
      ring.push(new THREE.Vector3(px, py, pz));
    }
    rings.push(ring);
  }
  return createLoftGeometry(THREE, rings, { capTop: true, capBottom: true });
}

/**
 * Create procedural PBR textures matching the acclaimed Outer Ring Shell (Ring_PearlShell)
 * & Player Starship (Starship_PearlSilk): warm mutton-fat pearl ceramic + fine champagne-gold
 * harmonic seams + deep sapphire curtain glazing.
 */
function createPearlHarmonicTextures(THREE) {
  const sz = 512;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cEmi = document.createElement('canvas');
  cMap.width = cRough.width = cEmi.width = sz;
  cMap.height = cRough.height = cEmi.height = sz;
  const gm = cMap.getContext('2d');
  const gr = cRough.getContext('2d');
  const ge = cEmi.getContext('2d');

  // Warm mutton-fat pearl-ivory ceramic base gradient (unified with Starship & Ring Shell)
  const grad = gm.createLinearGradient(0, 0, 0, sz);
  grad.addColorStop(0.0, '#f2ece1');
  grad.addColorStop(0.48, '#ebe4d8');
  grad.addColorStop(1.0, '#e3dacb');
  gm.fillStyle = grad;
  gm.fillRect(0, 0, sz, sz);

  gr.fillStyle = '#565656'; // ~0.34 satin pearl ceramic
  gr.fillRect(0, 0, sz, sz);

  ge.fillStyle = '#0e0b06';
  ge.fillRect(0, 0, sz, sz);

  // Subtle ceramic panel seams (phi-spaced horizontal ribs)
  const phiSteps = [32, 84, 168, 256, 344, 428, 480];
  for (const y of phiSteps) {
    gm.fillStyle = '#d6ccbc';
    gm.fillRect(0, y, sz, 3);
    gr.fillStyle = '#686868';
    gr.fillRect(0, y, sz, 3);

    // Razor-thin brushed champagne-gold harmonic inlay beneath major seams
    gm.fillStyle = '#e2c07a';
    gm.fillRect(0, y + 3, sz, 2);
    ge.fillStyle = 'rgba(201, 154, 72, 0.52)';
    ge.fillRect(0, y + 3, sz, 2);
  }

  // Subtle vertical geodesic hairline ribs
  for (let x = 0; x < sz; x += 64) {
    gm.fillStyle = 'rgba(206, 196, 180, 0.50)';
    gm.fillRect(x, 0, 2, sz);
    gr.fillStyle = '#606060';
    gr.fillRect(x, 0, 2, sz);
  }

  // Gentle mathematical harmonic wave inlays (echoing outer shell harmonic curves)
  gm.strokeStyle = 'rgba(226, 192, 122, 0.52)';
  gm.lineWidth = 1.5;
  ge.strokeStyle = 'rgba(201, 154, 72, 0.45)';
  ge.lineWidth = 1.2;
  for (let band = 0; band < 3; band += 1) {
    const baseY = 120 + band * 136;
    gm.beginPath();
    ge.beginPath();
    for (let x = 0; x <= sz; x += 8) {
      const y = baseY + Math.sin((x / sz) * Math.PI * 4 + band * 1.1) * 18;
      if (x === 0) {
        gm.moveTo(x, y);
        ge.moveTo(x, y);
      } else {
        gm.lineTo(x, y);
        ge.lineTo(x, y);
      }
    }
    gm.stroke();
    ge.stroke();
  }

  const wrap = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(cMap, true),
    roughnessMap: wrap(cRough, false),
    emissiveMap: wrap(cEmi, true),
  };
}

/**
 * Architectural hyper-future tower curtain-wall atlas:
 * Swept ivory-pearl vertical mullions framing recessed sapphire-obsidian glass bays
 * with delicate warm champagne-gold spandrel lighting (zero loud cyberpunk neon).
 */
function createHyperFacadeTextures(THREE) {
  const sz = 512;
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cEmi = document.createElement('canvas');
  cMap.width = cRough.width = cEmi.width = sz;
  cMap.height = cRough.height = cEmi.height = sz;
  const gm = cMap.getContext('2d');
  const gr = cRough.getContext('2d');
  const ge = cEmi.getContext('2d');
  const rnd = createSeededRng(42407);

  // Pearl-ivory ceramic exoskeleton ribs (zero dark industrial walls)
  gm.fillStyle = '#ebe4d8';
  gm.fillRect(0, 0, sz, sz);
  gr.fillStyle = '#565656';
  gr.fillRect(0, 0, sz, sz);
  ge.fillStyle = '#080a0c';
  ge.fillRect(0, 0, sz, sz);

  // Translucent celadon-azure glazed bays (unified with crystal sky-blue glass palette)
  for (let x = 0; x < sz; x += 64) {
    const gBay = gm.createLinearGradient(x + 14, 0, x + 50, 0);
    gBay.addColorStop(0.0, '#7eb8d6');
    gBay.addColorStop(0.5, '#a8dcf2');
    gBay.addColorStop(1.0, '#82bcd8');
    gm.fillStyle = gBay;
    gm.fillRect(x + 14, 0, 36, sz);

    gr.fillStyle = '#242424'; // crisp glazed finish
    gr.fillRect(x + 14, 0, 36, sz);

    // Brushed champagne-gold hairline framing
    gm.fillStyle = '#e2c07a';
    gm.fillRect(x + 12, 0, 2, sz);
    gm.fillRect(x + 50, 0, 2, sz);
  }

  // Horizontal pearl ceramic floor bands + restrained warm gold / soft sky-blue backlit spandrels
  for (let y = 0; y < sz; y += 32) {
    const isMajor = (y % 128) === 0;
    gm.fillStyle = isMajor ? '#f0e9dc' : '#e2d9ca';
    gm.fillRect(0, y, sz, isMajor ? 8 : 5);
    gr.fillStyle = isMajor ? '#4e4e4e' : '#5a5a5a';
    gr.fillRect(0, y, sz, isMajor ? 8 : 5);

    if (isMajor) {
      ge.fillStyle = 'rgba(201, 154, 72, 0.48)';
      ge.fillRect(0, y + 7, sz, 2);
    }

    for (let x = 16; x < sz; x += 64) {
      if (rnd() < 0.30) continue;
      const isCoolAtrium = rnd() < 0.38;
      ge.fillStyle = isCoolAtrium ? 'rgba(130, 198, 232, 0.52)' : 'rgba(226, 192, 122, 0.56)';
      ge.fillRect(x + 2, y + 12, 28, 4);
      if (rnd() > 0.50) {
        ge.fillStyle = 'rgba(210, 234, 248, 0.32)';
        ge.fillRect(x + 5, y + 19, 22, 3);
      }
    }
  }

  const wrap = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: wrap(cMap, true),
    roughnessMap: wrap(cRough, false),
    emissiveMap: wrap(cEmi, true),
  };
}

/**
 * Inject grounded base AO + Starship/OuterShell tri-directional warm gold Fresnel rim.
 */
function injectPearlRimShader(mat, cacheKey, { rimStrength = 0.40, aoHeight = 0.24 } = {}) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vArchLocalY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvArchLocalY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vArchLocalY;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float archAO = mix(0.80, 1.0, smoothstep(0.0, ${aoHeight.toFixed(2)}, vArchLocalY));
        diffuseColor.rgb *= archAO;
        float archCrown = smoothstep(0.45, 2.2, vArchLocalY) * 0.14;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.84), archCrown);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 pN = normalize(vNormal);
        vec3 pV = normalize(vViewPosition);
        float pRim = pow(1.0 - clamp(abs(dot(pN, pV)), 0.0, 1.0), 2.15);
        float pTri = 0.55 + 0.45 * (abs(pN.x) * 0.34 + abs(pN.y) * 0.42 + abs(pN.z) * 0.24);
        gl_FragColor.rgb += vec3(1.0, 0.91, 0.70) * pRim * pTri * ${rimStrength.toFixed(2)};
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => cacheKey;
}

/**
 * Build the unified ELYSANTHEM PBR material palette matching Outer Ring Shell & Starship.
 */
export function createRingArchitectureMaterials(THREE) {
  const pearlTex = createPearlHarmonicTextures(THREE);
  const facadeTex = createHyperFacadeTextures(THREE);

  // 羊脂珠白陶瓷主体（严格对齐三叶准晶飞船与白玉巨环）
  const pearlSilkMat = new THREE.MeshStandardMaterial({
    color: 0xebe4d8,
    map: pearlTex.map,
    roughnessMap: pearlTex.roughnessMap,
    emissive: new THREE.Color(0xc99a48),
    emissiveMap: pearlTex.emissiveMap,
    emissiveIntensity: 0.28,
    metalness: 0.36,
    roughness: 0.34,
    envMapIntensity: 1.38,
  });
  injectPearlRimShader(pearlSilkMat, 'Arch_PearlHarmonic_Rim_v4', { rimStrength: 0.28, aoHeight: 0.22 });

  // 白玉陶瓷 × 天青琉璃高层幕墙（彻底消除暗黑立面与过曝窗口）
  const facadeBladeMat = new THREE.MeshStandardMaterial({
    color: 0xebe4d8,
    map: facadeTex.map,
    roughnessMap: facadeTex.roughnessMap,
    emissive: new THREE.Color(0xc99a48),
    emissiveMap: facadeTex.emissiveMap,
    emissiveIntensity: 0.32,
    metalness: 0.36,
    roughness: 0.34,
    envMapIntensity: 1.40,
  });
  injectPearlRimShader(facadeBladeMat, 'Arch_FacadeBlade_Rim_v4', { rimStrength: 0.24, aoHeight: 0.24 });

  // 暖珠白拉丝铂金结构肋（告别冷硬工业灰铁）
  const platinumMat = new THREE.MeshStandardMaterial({
    color: 0xe9e0d3,
    emissive: new THREE.Color(0x9a8970),
    emissiveIntensity: 0.10,
    metalness: 0.46,
    roughness: 0.30,
    envMapIntensity: 1.42,
  });

  // 晶莹淡天青琉璃幕墙（清澈通透不发黑）
  const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9cd4ee,
    emissive: new THREE.Color(0x3b82b6),
    emissiveIntensity: 0.24,
    metalness: 0.24,
    roughness: 0.14,
    clearcoat: 0.88,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.38,
  });

  // 拉丝香槟金丝镶边与环拱（温和克制，绝不刺眼过曝）
  const champagneGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe2c07a,
    emissive: new THREE.Color(0xc99a48),
    emissiveIntensity: 0.34,
    metalness: 0.78,
    roughness: 0.24,
    envMapIntensity: 1.40,
  });

  // 清澈天青水镜（与淡天青琉璃呼应，避免死黑）
  const waterMirrorMat = new THREE.MeshPhysicalMaterial({
    color: 0x52b0d4,
    emissive: new THREE.Color(0x216288),
    emissiveIntensity: 0.24,
    metalness: 0.22,
    roughness: 0.07,
    clearcoat: 0.96,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  });

  const emeraldTerraceMat = new THREE.MeshStandardMaterial({
    color: 0x26744e,
    emissive: new THREE.Color(0x0b2a1c),
    emissiveIntensity: 0.16,
    roughness: 0.72,
    metalness: 0.04,
  });

  const viaductGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9cd4ee,
    emissive: new THREE.Color(0x3b82b6),
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.26,
    roughness: 0.14,
    metalness: 0.24,
    clearcoat: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const snowRockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04,
  });
  snowRockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAlpineY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpineY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAlpineY;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 foothill = vec3(0.16, 0.36, 0.22);
        vec3 rockCol = vec3(0.52, 0.50, 0.47);
        vec3 snowCol = vec3(0.95, 0.95, 0.96);
        vec3 alp = mix(foothill, rockCol, smoothstep(0.18, 0.72, vAlpineY));
        alp = mix(alp, snowCol, smoothstep(1.05, 1.55, vAlpineY));
        diffuseColor.rgb = alp;`,
      );
  };
  snowRockMat.customProgramCacheKey = () => 'Alpine_SnowRock_Grad_v2';

  // 兼容旧键名：彻底移除土黄砖红，回退为暖羊脂珠白陶瓷
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xe9e0d3,
    emissive: new THREE.Color(0xc99a48),
    emissiveIntensity: 0.12,
    roughness: 0.34,
    metalness: 0.36,
  });

  // 仅用于自然林地树干的克制浅桦木色（建筑原型不再使用）
  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: 0xc8bba8,
    emissive: new THREE.Color(0x2d2419),
    emissiveIntensity: 0.10,
    roughness: 0.76,
    metalness: 0.04,
  });

  // 雅致克制的浅香槟秋叶色（告别高饱和土橘）
  const foliageAutumnMat = new THREE.MeshStandardMaterial({
    color: 0xc4a25a,
    emissive: new THREE.Color(0x382a10),
    emissiveIntensity: 0.14,
    roughness: 0.72,
    metalness: 0.04,
  });

  return {
    pearl: pearlSilkMat,
    facade: facadeBladeMat,
    platinum: platinumMat,
    glass: sapphireGlassMat,
    gold: champagneGoldMat,
    water: waterMirrorMat,
    foliage: emeraldTerraceMat,
    viaductGlass: viaductGlassMat,
    snowRock: snowRockMat,
    terracotta: terracottaMat,
    warmWood: warmWoodMat,
    foliageAutumn: foliageAutumnMat,
  };
}

/**
 * Helper to translate/rotate/scale a geometry in place and return it.
 */
function xform(geo, { tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  if (tx || ty || tz) geo.translate(tx, ty, tz);
  return geo;
}

/**
 * Build all 8 procedural sculptural hyper-future architectural archetypes.
 * Every archetype sits grounded at y = -0.06 (embedded cleanly in R_IN) and grows along +Y (inward).
 * Returns map: archetypeName -> Array<{ geometry, kind }>.
 */
export function buildRingArchitectureArchetypes(THREE) {
  const archetypes = {};

  // ---------------------------------------------------------------------------
  // 1. Arch_TrefoilSanctum: Trefoil Quasicrystal Civic Citadel (Hero & Secondary Centers)
  // Echoes the acclaimed Player Starship & Central Landmark three-wing pearl-silk geometry!
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const gold = [];

    // Grounded stepped circular pearl-ceramic plinth
    pearl.push(xform(new THREE.CylinderGeometry(1.75, 1.98, 0.20, 24), { ty: 0.04 }));
    platinum.push(xform(new THREE.CylinderGeometry(1.42, 1.56, 0.14, 24), { ty: 0.18 }));
    gold.push(xform(new THREE.TorusGeometry(1.76, 0.028, 6, 36), { rx: Math.PI / 2, ty: 0.14 }));

    // Recessed faceted sapphire-glass sanctuary dome at center
    const domeRings = [];
    const dSegs = 12;
    for (let lv = 0; lv < 5; lv += 1) {
      const u = lv / 4;
      const r = 0.82 * Math.cos(u * Math.PI * 0.46) + 0.06;
      const y = 0.22 + u * 0.88;
      domeRings.push(Array.from({ length: dSegs }, (_, i) => {
        const a = (i / dSegs) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      }));
    }
    glass.push(createLoftGeometry(THREE, domeRings, { capTop: true, capBottom: false }));

    // 3 interlocking sweeping pearl-silk ribbon arches rising gracefully over the core
    for (let k = 0; k < 3; k += 1) {
      const a0 = (k / 3) * Math.PI * 2;
      const a1 = a0 + Math.PI * 0.86;
      const pts = [];
      for (let s = 0; s <= 12; s += 1) {
        const u = s / 12;
        const ang = a0 + (a1 - a0) * u;
        const rad = 1.64 - 0.92 * Math.sin(u * Math.PI);
        const y = 0.12 + 2.15 * Math.pow(Math.sin(u * Math.PI), 0.92);
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
      }
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 22,
        width: 0.38,
        thickness: 0.075,
        taperEnds: 0.55,
        radialSegments: 8,
      }));
      // Hairline gold crest spine along each arch
      const goldPts = pts.map((p) => new THREE.Vector3(p.x * 1.01, p.y + 0.045, p.z * 1.01));
      gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(goldPts), 18, 0.014, 4, false));
    }

    // Suspended tilted harmonic champagne-gold halo rings + glowing quasicrystal core
    gold.push(xform(new THREE.TorusGeometry(0.66, 0.022, 6, 32), { rx: Math.PI * 0.35, rz: 0.32, ty: 1.48 }));
    gold.push(xform(new THREE.TorusGeometry(0.52, 0.018, 6, 28), { rx: -Math.PI * 0.32, rz: -0.44, ty: 1.48 }));
    gold.push(xform(new THREE.OctahedronGeometry(0.24, 0), { ty: 1.48 }));

    archetypes.Arch_TrefoilSanctum = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 2. Arch_CrescentSpire: Aerodynamic Swept-Blade Mega-Tower (Primary Skyline)
  // Starship-inspired curved airfoil fins wrapping a sapphire curtain-wall core + halo crown
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const facade = [];
    const platinum = [];
    const gold = [];

    const H = 3.15;
    // Grounded flared chamfered podium base
    pearl.push(xform(new THREE.CylinderGeometry(0.62, 0.82, 0.26, 12), { ty: 0.07 }));
    platinum.push(xform(new THREE.CylinderGeometry(0.52, 0.60, 0.16, 12), { ty: 0.24 }));

    // Sculpted gently twisted aerodynamic curtain-wall core (truncated top — NO needle!)
    const segs = 12;
    const coreRings = [];
    for (let lv = 0; lv < 7; lv += 1) {
      const u = lv / 6;
      const y = 0.22 + u * (H * 0.90);
      const taper = 1.0 - 0.56 * Math.pow(u, 1.15);
      const swell = 1.0 + 0.12 * Math.sin(u * Math.PI);
      const rx = 0.44 * taper * swell;
      const rz = 0.31 * taper * swell;
      const twist = u * 0.48;
      coreRings.push(Array.from({ length: segs }, (_, i) => {
        const a = (i / segs) * Math.PI * 2 + twist;
        return new THREE.Vector3(Math.cos(a) * rx, y, Math.sin(a) * rz);
      }));
    }
    facade.push(createLoftGeometry(THREE, coreRings, { capTop: true, capBottom: false }));

    // 3 sculpted external pearl-silk aerodynamic blade fins curving up into a truncated crown
    for (let k = 0; k < 3; k += 1) {
      const aBase = (k / 3) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 10; s += 1) {
        const u = s / 10;
        const a = aBase + u * 0.52;
        const rad = 0.56 * (1.0 - 0.58 * Math.pow(u, 1.08)) + 0.06 * Math.sin(u * Math.PI);
        pts.push(new THREE.Vector3(Math.cos(a) * rad, 0.06 + u * H, Math.sin(a) * rad));
      }
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 16,
        width: 0.16,
        thickness: 0.055,
        taperEnds: 0.48,
        radialSegments: 6,
      }));
    }

    // Cantilevered truncated halo crown + mid-height platinum sky-terrace ring
    pearl.push(xform(new THREE.TorusGeometry(0.24, 0.048, 8, 20), { rx: Math.PI * 0.44, ty: H * 0.96 }));
    platinum.push(xform(new THREE.TorusGeometry(0.39, 0.036, 6, 20), { rx: Math.PI / 2, ty: H * 0.54 }));
    gold.push(xform(new THREE.TorusGeometry(0.27, 0.015, 5, 20), { rx: Math.PI * 0.44, ty: H * 0.99 }));
    gold.push(xform(new THREE.TorusGeometry(0.42, 0.012, 5, 20), { rx: Math.PI / 2, ty: H * 0.55 }));
    gold.push(xform(new THREE.TorusGeometry(0.63, 0.016, 5, 20), { rx: Math.PI / 2, ty: 0.21 }));

    archetypes.Arch_CrescentSpire = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, facade), kind: 'facade' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 3. Arch_TwinBladeTower: Dual Golden-Ratio Sail Towers + Elevated Sky-Bridges
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const facade = [];
    const platinum = [];
    const gold = [];

    // Unified elliptic podium plinth
    pearl.push(xform(new THREE.CylinderGeometry(0.86, 1.02, 0.22, 16), { sx: 1.25, sz: 0.80, ty: 0.05 }));
    gold.push(xform(new THREE.TorusGeometry(0.88, 0.016, 5, 24), { rx: Math.PI / 2, sx: 1.25, sz: 0.80, ty: 0.17 }));

    const buildSail = (offsetX, height, leanSign) => {
      const rings = [];
      const fSegs = 10;
      for (let lv = 0; lv < 6; lv += 1) {
        const u = lv / 5;
        const y = 0.14 + u * height;
        const rx = (0.32 - 0.12 * u) * (1.0 + 0.08 * Math.sin(u * Math.PI));
        const rz = (0.44 - 0.18 * u);
        const shiftX = offsetX + leanSign * 0.14 * Math.sin(u * Math.PI * 0.85);
        rings.push(Array.from({ length: fSegs }, (_, i) => {
          const a = (i / fSegs) * Math.PI * 2;
          return new THREE.Vector3(shiftX + Math.cos(a) * rx, y, Math.sin(a) * rz);
        }));
      }
      facade.push(createLoftGeometry(THREE, rings, { capTop: true, capBottom: false }));

      // Sweeping pearl-ceramic outer armor spine backing each sail
      const spinePts = [];
      for (let s = 0; s <= 8; s += 1) {
        const u = s / 8;
        const sx = offsetX + leanSign * (0.31 - 0.08 * u + 0.14 * Math.sin(u * Math.PI * 0.85));
        spinePts.push(new THREE.Vector3(sx, 0.10 + u * (height + 0.18), 0));
      }
      pearl.push(createAeroRibbonGeometry(THREE, spinePts, {
        tubularSegments: 14,
        width: 0.34,
        thickness: 0.075,
        taperEnds: 0.55,
        radialSegments: 6,
      }));
    };

    buildSail(-0.46, 2.75, -1);
    buildSail(0.46, 1.82, 1); // Golden-ratio height partner (1.82 / 2.75 ≈ 0.66)

    // Twin graceful parabolic sky-bridges linking the two towers
    for (const by of [0.88, 1.48]) {
      const bPts = [
        new THREE.Vector3(-0.46, by - 0.04, 0),
        new THREE.Vector3(0.0, by + 0.06, 0),
        new THREE.Vector3(0.46, by - 0.04, 0),
      ];
      platinum.push(createAeroRibbonGeometry(THREE, bPts, {
        tubularSegments: 10,
        width: 0.24,
        thickness: 0.065,
        taperEnds: 0.88,
        radialSegments: 6,
      }));
      const gPts = bPts.map((p) => new THREE.Vector3(p.x, p.y - 0.036, p.z));
      gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts), 10, 0.014, 4, false));
    }

    archetypes.Arch_TwinBladeTower = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, facade), kind: 'facade' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 4. Arch_TerracedPavilion: Stepped-Facet Golden-Ratio Civic Pavilion (Mid-Rise Fabric)
  // Clean luxury sci-fi stepped white ceramic eaves + recessed sapphire glazing + gold cove trim
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const platinum = [];
    const gold = [];

    const tiers = [
      { r: 1.05, h: 0.24, y: 0.06, sx: 1.24, sz: 0.88, rot: 0.0 },
      { r: 0.82, h: 0.24, y: 0.36, sx: 1.18, sz: 0.84, rot: 0.26 },
      { r: 0.58, h: 0.22, y: 0.66, sx: 1.12, sz: 0.82, rot: 0.52 },
    ];
    for (const t of tiers) {
      // Recessed sapphire glass drum
      glass.push(xform(new THREE.CylinderGeometry(t.r * 0.86, t.r * 0.88, t.h * 0.92, 14), {
        sx: t.sx, sz: t.sz, ry: t.rot, ty: t.y + t.h * 0.42,
      }));
      // Sweeping cantilevered pearl-silk terrace roof slab
      pearl.push(xform(new THREE.CylinderGeometry(t.r * 0.96, t.r * 1.08, 0.09, 14), {
        sx: t.sx, sz: t.sz, ry: t.rot, ty: t.y + t.h,
      }));
      // Hairline champagne-gold cove lighting strip beneath each cantilevered eave
      gold.push(xform(new THREE.TorusGeometry(t.r * 0.98, 0.014, 5, 22), {
        rx: Math.PI / 2, sx: t.sx, sz: t.sz, ry: t.rot, ty: t.y + t.h - 0.04,
      }));
    }
    // Grounded skirt + platinum crown ring
    pearl.push(xform(new THREE.CylinderGeometry(1.06, 1.18, 0.16, 14), { sx: 1.24, sz: 0.88, ty: 0.01 }));
    platinum.push(xform(new THREE.TorusGeometry(0.42, 0.032, 6, 18), { rx: Math.PI / 2, ty: 0.94 }));

    archetypes.Arch_TerracedPavilion = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 5. Arch_SkyArchConcourse: Sweeping Pearl-Silk Ribbon Sky-Bridge & Transit Arch
  // Interlocks across boulevards and plazas, unifying the skyline!
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const gold = [];

    const span = 2.6;
    // Two parallel sculpted pearl-silk arch ribs sweeping gracefully over a transit avenue
    for (const sideZ of [-0.42, 0.42]) {
      const pts = [];
      for (let s = 0; s <= 14; s += 1) {
        const u = s / 14;
        const x = -span + u * span * 2;
        const y = -0.04 + 1.42 * Math.sin(u * Math.PI);
        const z = sideZ * (1.0 - 0.34 * Math.sin(u * Math.PI));
        pts.push(new THREE.Vector3(x, y, z));
      }
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 20,
        width: 0.26,
        thickness: 0.068,
        taperEnds: 0.65,
        radialSegments: 6,
      }));
      // Flush champagne-gold flow inlay on arch crest
      const gPts = pts.map((p) => new THREE.Vector3(p.x, p.y + 0.042, p.z));
      gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts), 16, 0.013, 4, false));
    }

    // Elevated brushed-platinum concourse roadway + panoramic sapphire sky-canopy
    const deckPts = [];
    for (let s = 0; s <= 12; s += 1) {
      const u = s / 12;
      const x = -span * 0.92 + u * span * 1.84;
      const y = 0.24 + 0.86 * Math.sin(u * Math.PI);
      deckPts.push(new THREE.Vector3(x, y, 0));
    }
    platinum.push(createAeroRibbonGeometry(THREE, deckPts, {
      tubularSegments: 16,
      width: 0.62,
      thickness: 0.06,
      taperEnds: 0.85,
      radialSegments: 6,
    }));
    const glassPts = deckPts.map((p) => new THREE.Vector3(p.x, p.y + 0.06, p.z));
    glass.push(createAeroRibbonGeometry(THREE, glassPts, {
      tubularSegments: 14,
      width: 0.42,
      thickness: 0.08,
      taperEnds: 0.80,
      radialSegments: 6,
    }));

    // Grounded aerodynamic anchor abutments at both ends
    for (const sx of [-span, span]) {
      pearl.push(xform(new THREE.CylinderGeometry(0.32, 0.48, 0.24, 10), { tx: sx, ty: 0.06, sz: 1.45 }));
    }

    archetypes.Arch_SkyArchConcourse = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // The civic interchange and smaller terminals share one section. X points
  // along the ring axis, Z along the approach lane. Keep the centre open.
  function smoothGallery(profile) {
    // Shared vertices keep the grazing highlight continuous around the lip.
    // Each pointed end is capped, outside the main reflection.
    const sides = profile[0].length;
    const geo = new THREE.BufferGeometry().setFromPoints(profile.flat());
    const indices = [];
    for (let i = 0; i < profile.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const a = i * sides + k, b = i * sides + (k + 1) % sides;
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
    const end = (profile.length - 1) * sides;
    for (let k = 1; k < sides - 1; k++) {
      indices.push(0, k, k + 1, end, end + k + 1, end + k);
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function twinArcHall(hub) {
    const pearl = [], platinum = [], glass = [], gold = [];
    const length = hub ? 7.6 : 4.65;
    for (const side of [-1, 1]) {
      const roof = [], glazing = [], sill = [], deck = [], lip = [];
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const bow = Math.sin(Math.PI * t);
        const sweep = Math.pow(bow, 0.72);
        const z = length * (2 * t - 1 + side * 0.105);
        const x = side * (1.48 + (hub ? 1.22 : 0.72) * sweep);
        const half = 0.055 + (hub ? 0.76 : 0.60) * sweep;
        // The two roofs crest at different stations. On the tall hall the
        // gallery lifts clear of the waterfront, then lands at either end.
        const arch = bow * bow * (1 + side * 0.43 * Math.cos(t * Math.PI));
        const rise = hub ? (side > 0 ? 4.9 : 3.15) : (side > 0 ? 1.15 : 0.81);
        const y = 0.29 + 0.08 + rise * arch;
        const lower = 0.28 + (hub ? rise * 0.84 * arch : 0);
        const tilt = side * (hub ? 0.32 : 0.14) * bow;
        const section = (mid, w, h, bank) => {
          const ring = [];
          for (let j = 0; j < 16; ++j) {
            const a = j * Math.PI / 8;
            const dx = w * Math.cos(a);
            ring.push(new THREE.Vector3(x + dx, mid - h * Math.sin(a) + bank * dx, z));
          }
          return ring;
        };
        roof.push(section(y, half, 0.046 + 0.14 * sweep, tilt));
        glazing.push(section((y + lower) / 2, half * 0.82, (y - lower) / 2 + 0.018, tilt));
        sill.push(section(lower, half * 0.93, 0.042 + 0.066 * sweep, tilt));
        deck.push(section(0.1, half * 1.03, 0.18, 0));
        if (i >= 4 && i <= 44) {
          const dx = -side * half * 0.91;
          lip.push(new THREE.Vector3(x + dx, y + tilt * dx + (0.046 + 0.14 * sweep) * 0.42, z));
        }
      }
      for (const [profile, batch] of [[roof, pearl], [sill, pearl], [glazing, glass], [deck, platinum]]) {
        batch.push(smoothGallery(profile));
      }
      gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 48, hub ? 0.021 : 0.015, 6, false));
    }
    if (!hub) {
      platinum.push(xform(new THREE.CylinderGeometry(1.96, 2.04, 0.20, 64), { sz: 2.65, ty: 0.12 }));
      for (const side of [-1, 1]) {
        gold.push(xform(new THREE.SphereGeometry(1, 16, 8), { tx: side * 1.34, ty: 0.22, sx: 0.023, sy: 0.018, sz: 3.43 }));
      }
    }
    return [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }
  archetypes.Hero_CentralLandmark = twinArcHall(true);
  archetypes.Arch_StarportTerminal = twinArcHall(false);

  // 7. Arch_HarmonicVault: Quasicrystal Field & Fusion Energy Pavilion
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const gold = [];

    // Stepped hexagonal grounded plinth
    pearl.push(xform(new THREE.CylinderGeometry(1.52, 1.72, 0.22, 6), { ty: 0.05 }));
    platinum.push(xform(new THREE.CylinderGeometry(1.18, 1.32, 0.14, 12), { ty: 0.18 }));

    // 6 sculpted pearl-ceramic containment petals arching inward
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pts = [
        new THREE.Vector3(ca * 1.46, 0.10, sa * 1.46),
        new THREE.Vector3(ca * 1.24, 0.78, sa * 1.24),
        new THREE.Vector3(ca * 0.68, 1.38, sa * 0.68),
      ];
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 10,
        width: 0.34,
        thickness: 0.068,
        taperEnds: 0.55,
        radialSegments: 6,
      }));
    }

    // Recessed sapphire containment core + twin interlocking golden field rings
    glass.push(xform(new THREE.SphereGeometry(0.62, 16, 12), { ty: 0.78 }));
    gold.push(xform(new THREE.TorusGeometry(0.84, 0.024, 6, 32), { rx: Math.PI * 0.38, ry: 0.4, ty: 0.86 }));
    gold.push(xform(new THREE.TorusGeometry(0.74, 0.020, 6, 28), { rx: -Math.PI * 0.34, ry: -0.5, ty: 0.86 }));
    gold.push(xform(new THREE.TorusGeometry(1.54, 0.022, 5, 24), { rx: Math.PI / 2, ty: 0.16 }));

    archetypes.Arch_HarmonicVault = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 8. Arch_ReflectingSanctuary: Architectural Water-Mirror & Curated Botanical Terrace
  // Replaces crude eco-donuts and scattered random green icosahedron blobs!
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const water = [];
    const foliage = [];
    const gold = [];

    // Stepped outer amphitheater ring in warm pearl-ivory
    pearl.push(xform(new THREE.TorusGeometry(1.62, 0.16, 8, 32), { rx: Math.PI / 2, sy: 0.42, ty: 0.06 }));
    pearl.push(xform(new THREE.CylinderGeometry(1.76, 1.88, 0.10, 32), { ty: -0.02 }));
    gold.push(xform(new THREE.TorusGeometry(1.48, 0.018, 5, 32), { rx: Math.PI / 2, ty: 0.11 }));

    // Calm mirror-smooth sapphire reflecting water basin
    water.push(xform(new THREE.CylinderGeometry(1.44, 1.44, 0.04, 32), { ty: 0.045 }));

    // Tightly curated concentric botanical terrace ring (clean geometric landscaping)
    foliage.push(xform(new THREE.TorusGeometry(1.24, 0.13, 6, 28), { rx: Math.PI / 2, sy: 0.34, ty: 0.075 }));

    // Arched pearl-and-platinum pedestrian sky-bridge spanning the water mirror
    const bridgePts = [
      new THREE.Vector3(-1.52, 0.10, 0),
      new THREE.Vector3(-0.68, 0.24, 0),
      new THREE.Vector3(0, 0.29, 0),
      new THREE.Vector3(0.68, 0.24, 0),
      new THREE.Vector3(1.52, 0.10, 0),
    ];
    platinum.push(createAeroRibbonGeometry(THREE, bridgePts, {
      tubularSegments: 14,
      width: 0.20,
      thickness: 0.036,
      taperEnds: 0.78,
      radialSegments: 6,
    }));
    // Minimalist sculptural pearl-and-gold lotus halo floating above basin center
    pearl.push(xform(new THREE.TorusGeometry(0.32, 0.042, 6, 20), { rx: Math.PI * 0.42, ty: 0.42 }));
    gold.push(xform(new THREE.TorusGeometry(0.24, 0.014, 5, 20), { rx: -Math.PI * 0.36, ty: 0.46 }));

    archetypes.Arch_ReflectingSanctuary = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 9. Arch_CondensationTower: Atmospheric Mist Condensation & Hydro-Cycle Tower
  // Placed at sinusoidal circulation nodes: 8-petal pearl water basin + 3 swept silk wings + ice-blue water core + gold aerosol crown
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const water = [];
    const gold = [];

    // 8-petal pearl purification basin plinth + turquoise holding pool
    pearl.push(xform(new THREE.CylinderGeometry(1.18, 1.32, 0.14, 16), { ty: 0.07 }));
    water.push(xform(new THREE.CylinderGeometry(1.02, 1.02, 0.05, 24), { ty: 0.14 }));
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      pearl.push(xform(new THREE.TorusGeometry(0.42, 0.065, 6, 14, Math.PI), {
        tx: Math.cos(a) * 0.88,
        ty: 0.16,
        tz: Math.sin(a) * 0.88,
        ry: -a,
        rx: 0.35,
      }));
    }

    // 3 gracefully converging pearl-silk condensation wings spiraling upward
    for (let k = 0; k < 3; k += 1) {
      const ba = (k / 3) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 6; s += 1) {
        const u = s / 6;
        const r = 0.92 * (1.0 - 0.62 * Math.pow(u, 0.9)) + 0.08 * Math.sin(u * Math.PI);
        const ang = ba + u * 0.65;
        pts.push(new THREE.Vector3(Math.cos(ang) * r, 0.16 + u * 2.45, Math.sin(ang) * r));
      }
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 16,
        width: 0.24,
        thickness: 0.055,
        taperEnds: 0.38,
        radialSegments: 6,
      }));
    }

    // Vertical ice-blue hydro-core column + platinum pressure collars
    glass.push(xform(new THREE.CylinderGeometry(0.18, 0.28, 2.35, 14), { ty: 1.32 }));
    for (const ry of [0.75, 1.48, 2.18]) {
      const rad = 0.56 - ry * 0.11;
      platinum.push(xform(new THREE.TorusGeometry(rad, 0.028, 6, 20), { rx: Math.PI / 2, ty: ry }));
    }

    // Champagne-gold aerosol spray crown rings + summit emitter node
    gold.push(xform(new THREE.TorusGeometry(0.54, 0.022, 6, 24), { rx: Math.PI / 2, ty: 2.58 }));
    gold.push(xform(new THREE.TorusGeometry(0.36, 0.016, 5, 20), { rx: Math.PI / 2, ty: 2.74 }));
    gold.push(xform(new THREE.OctahedronGeometry(0.11, 0), { ty: 2.86 }));

    archetypes.Arch_CondensationTower = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 10. Arch_ThermalFinArray: Sculpted Hyperbolic-Blade Thermal Array & Pressurizer
  // Mathematical swept pearl airfoil fins + crystal azure cooling conduits + champagne-gold harmonic rings
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const gold = [];

    // Chamfered elliptical pearl-ceramic plinth
    pearl.push(xform(new THREE.CylinderGeometry(1.38, 1.52, 0.18, 16), { sx: 1.0, sz: 0.54, ty: 0.09 }));
    platinum.push(xform(new THREE.CylinderGeometry(1.22, 1.30, 0.10, 16), { sx: 1.0, sz: 0.50, ty: 0.22 }));
    gold.push(xform(new THREE.TorusGeometry(1.34, 0.016, 5, 24), { rx: Math.PI / 2, sz: 0.52, ty: 0.20 }));

    // 6 sweeping hyperbolic pearl & warm-platinum aerodynamic radiator blades
    for (let i = 0; i < 6; i += 1) {
      const fx = -0.95 + i * 0.38;
      const finPts = [
        new THREE.Vector3(fx + 0.08, 0.24, -0.44),
        new THREE.Vector3(fx - 0.04, 0.72, 0.0),
        new THREE.Vector3(fx - 0.12, 1.12, 0.0),
      ];
      const blade = createAeroRibbonGeometry(THREE, finPts, {
        tubularSegments: 10,
        width: 0.78,
        thickness: 0.055,
        taperEnds: 0.52,
        radialSegments: 6,
      });
      if (i % 2 === 0) pearl.push(blade);
      else platinum.push(blade);
      // Champagne-gold harmonic crest wire along each fin
      gold.push(xform(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 6), { rx: Math.PI / 2, tx: fx - 0.12, ty: 1.14 }));
    }

    // Twin crystal azure cooling conduit manifolds running through the fin array
    for (const tz of [-0.34, 0.34]) {
      glass.push(xform(new THREE.CylinderGeometry(0.11, 0.11, 2.42, 14), { rz: Math.PI / 2, ty: 0.56, tz }));
    }
    // Rotationally symmetric end-cap atmospheric pressurizer domes
    for (const sx of [-1.20, 1.20]) {
      pearl.push(xform(new THREE.CylinderGeometry(0.22, 0.30, 0.54, 14), { tx: sx, ty: 0.45 }));
      glass.push(xform(new THREE.SphereGeometry(0.20, 12, 8), { tx: sx, ty: 0.74 }));
      gold.push(xform(new THREE.TorusGeometry(0.28, 0.018, 5, 18), { rx: Math.PI / 2, tx: sx, ty: 0.68 }));
    }

    archetypes.Arch_ThermalFinArray = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 11. Arch_BotanicalTerrace: Waterfront Stepped Ecological Park & Arched Pavilion Bridge
  // Surrounds turquoise lakes & greenway corridors
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const foliage = [];
    const water = [];
    const gold = [];

    // Stepped curved pearl viewing terraces (2 asymmetric tiers)
    pearl.push(xform(new THREE.CylinderGeometry(1.52, 1.64, 0.12, 24), { ty: 0.06 }));
    pearl.push(xform(new THREE.CylinderGeometry(1.08, 1.20, 0.12, 22), { tx: -0.18, ty: 0.18, tz: 0.10 }));
    pearl.push(xform(new THREE.TorusGeometry(1.50, 0.055, 6, 28), { rx: Math.PI / 2, ty: 0.13 }));

    // Layered emerald foliage terraces & sculpted canopy clusters
    foliage.push(xform(new THREE.TorusGeometry(1.26, 0.15, 6, 24), { rx: Math.PI / 2, sy: 0.42, ty: 0.15 }));
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const r = 0.88 + (i % 2) * 0.26;
      foliage.push(xform(new THREE.DodecahedronGeometry(0.20 + (i % 2) * 0.05, 1), {
        tx: Math.cos(a) * r,
        ty: 0.28 + (i % 2) * 0.07,
        tz: Math.sin(a) * r,
        sy: 0.65,
      }));
    }

    // Central miniature mirror-water reflecting pool
    water.push(xform(new THREE.CylinderGeometry(0.72, 0.72, 0.04, 24), { tx: 0.14, ty: 0.13, tz: -0.06 }));

    // Delicate champagne-gold arched waterfront footbridge & gazebo halo
    const bridgePts = [
      new THREE.Vector3(-0.78, 0.15, -0.06),
      new THREE.Vector3(-0.28, 0.34, -0.06),
      new THREE.Vector3(0.14, 0.40, -0.06),
      new THREE.Vector3(0.56, 0.34, -0.06),
      new THREE.Vector3(1.06, 0.15, -0.06),
    ];
    gold.push(createAeroRibbonGeometry(THREE, bridgePts, {
      tubularSegments: 14,
      width: 0.14,
      thickness: 0.026,
      taperEnds: 0.65,
      radialSegments: 5,
    }));
    pearl.push(xform(new THREE.TorusGeometry(0.34, 0.036, 6, 20), { rx: Math.PI / 2, tx: 0.14, ty: 0.64, tz: -0.06 }));
    gold.push(xform(new THREE.TorusGeometry(0.38, 0.014, 5, 20), { rx: Math.PI / 2, tx: 0.14, ty: 0.64, tz: -0.06 }));

    archetypes.Arch_BotanicalTerrace = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 12. Arch_HydroCanalGate: Gold-Ribbed Glass-Vaulted Canal Aqueduct & Lock Gate
  // Connects adjacent turquoise lakes across the 360-deg closed-loop hydro network
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const water = [];
    const gold = [];

    // Flowing azure canal bed + sculpted chamfered pearl embankments + cylindrical lock pylons
    water.push(xform(new THREE.BoxGeometry(2.60, 0.06, 0.88), { ty: 0.06 }));
    for (const sz of [-0.58, 0.58]) {
      pearl.push(xform(new THREE.CylinderGeometry(0.14, 0.18, 2.64, 8), { rz: Math.PI / 2, ty: 0.12, tz: sz }));
      for (const sx of [-1.14, 1.14]) {
        platinum.push(xform(new THREE.CylinderGeometry(0.16, 0.22, 0.48, 12), { tx: sx, ty: 0.24, tz: sz }));
        gold.push(xform(new THREE.TorusGeometry(0.19, 0.015, 5, 16), { rx: Math.PI / 2, tx: sx, ty: 0.44, tz: sz }));
      }
    }

    // Crystal celadon-azure arched glass vault canopy spanning the canal
    glass.push(xform(new THREE.CylinderGeometry(0.62, 0.62, 2.36, 18, 1, true, 0, Math.PI), {
      rz: Math.PI / 2,
      rx: -Math.PI / 2,
      ty: 0.20,
    }));

    // 5 champagne-gold structural rib arches + slender cylindrical spine ridge
    for (let i = 0; i < 5; i += 1) {
      const gx = -1.04 + i * 0.52;
      gold.push(xform(new THREE.TorusGeometry(0.64, 0.020, 6, 18, Math.PI), {
        tx: gx,
        ty: 0.20,
        ry: Math.PI / 2,
      }));
    }
    gold.push(xform(new THREE.CylinderGeometry(0.020, 0.020, 2.38, 6), { rz: Math.PI / 2, ty: 0.84 }));

    archetypes.Arch_HydroCanalGate = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 13. Geo_AlpineRidge: Broad Asymmetric Organic Mountain Massif (no repetitive sharp cones or glowing boxes)
  // ---------------------------------------------------------------------------
  {
    const snowRock = [];
    const foliage = [];
    // Broad overlapping organic ridge lobes with asymmetric heights and softer slopes
    const peaks = [
      { tx: 0.0, tz: 0.0, rTop: 0.28, rBot: 2.35, h: 1.65, segs: 9, ry: 0.2, sx: 1.35, sz: 0.88 },
      { tx: -1.45, tz: 0.42, rTop: 0.22, rBot: 1.72, h: 1.18, segs: 8, ry: 0.9, sx: 1.15, sz: 0.92 },
      { tx: 1.52, tz: -0.35, rTop: 0.25, rBot: 1.85, h: 1.32, segs: 8, ry: 1.7, sx: 1.25, sz: 0.85 },
      { tx: -0.42, tz: -1.05, rTop: 0.18, rBot: 1.42, h: 0.86, segs: 7, ry: 2.4, sx: 1.10, sz: 0.95 },
      { tx: 0.68, tz: 1.02, rTop: 0.16, rBot: 1.36, h: 0.78, segs: 7, ry: 3.1, sx: 1.18, sz: 0.88 },
    ];
    for (const pk of peaks) {
      snowRock.push(xform(new THREE.CylinderGeometry(pk.rTop, pk.rBot, pk.h, pk.segs), {
        tx: pk.tx,
        ty: pk.h * 0.46,
        tz: pk.tz,
        ry: pk.ry,
        sx: pk.sx,
        sz: pk.sz,
      }));
    }
    // Natural foothill conifer belt blending mountain base into surrounding terrain
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const rad = 2.05 + (i % 3) * 0.36;
      foliage.push(xform(new THREE.ConeGeometry(0.32, 0.42, 6), {
        tx: Math.cos(a) * rad,
        ty: 0.18,
        tz: Math.sin(a) * rad,
      }));
    }
    archetypes.Geo_AlpineRidge = [
      { geometry: mergeBufferGeos(THREE, snowRock), kind: 'snowRock' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 14. Geo_ForestCluster: Multi-Tone Old-Growth Conifer & Broadleaf Woodland Cluster
  // Rich deep fir-green, moss-green & delicate autumn-gold woodland accents
  // ---------------------------------------------------------------------------
  {
    const foliage = [];
    const foliageAutumn = [];
    const warmWood = [];
    const trees = [
      { tx: 0.0, tz: 0.0, h: 0.96, r: 0.36, pine: true, autumn: false },
      { tx: -0.54, tz: 0.30, h: 0.78, r: 0.30, pine: true, autumn: false },
      { tx: 0.50, tz: 0.36, h: 0.66, r: 0.31, pine: false, autumn: true },
      { tx: -0.36, tz: -0.48, h: 0.64, r: 0.30, pine: false, autumn: false },
      { tx: 0.56, tz: -0.40, h: 0.84, r: 0.31, pine: true, autumn: false },
      { tx: 0.06, tz: 0.64, h: 0.56, r: 0.26, pine: true, autumn: false },
      { tx: -0.70, tz: -0.18, h: 0.62, r: 0.27, pine: true, autumn: false },
      { tx: 0.24, tz: -0.68, h: 0.54, r: 0.24, pine: false, autumn: true },
    ];
    for (const tr of trees) {
      warmWood.push(xform(new THREE.CylinderGeometry(0.036, 0.052, 0.24, 5), { tx: tr.tx, ty: 0.12, tz: tr.tz }));
      const target = tr.autumn ? foliageAutumn : foliage;
      if (tr.pine) {
        target.push(xform(new THREE.ConeGeometry(tr.r, tr.h * 0.68, 6), { tx: tr.tx, ty: 0.24 + tr.h * 0.30, tz: tr.tz }));
        target.push(xform(new THREE.ConeGeometry(tr.r * 0.76, tr.h * 0.54, 6), { tx: tr.tx, ty: 0.24 + tr.h * 0.56, tz: tr.tz }));
        target.push(xform(new THREE.ConeGeometry(tr.r * 0.48, tr.h * 0.42, 6), { tx: tr.tx, ty: 0.24 + tr.h * 0.78, tz: tr.tz }));
      } else {
        target.push(xform(new THREE.DodecahedronGeometry(tr.r, 1), { tx: tr.tx, ty: 0.24 + tr.r * 0.82, tz: tr.tz, sy: 0.80 }));
      }
    }
    archetypes.Geo_ForestCluster = [
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, foliageAutumn), kind: 'foliageAutumn' },
      { geometry: mergeBufferGeos(THREE, warmWood), kind: 'warmWood' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 15. Arch_PastoralVillage: Geodesic Pearl-Ceramic Eco-Hamlet (Golden-Ratio Domes)
  // Replaces terracotta cottages with mathematically proportioned geodesic pearl shells,
  // azure glazed clerestories, and delicate champagne-gold equatorial rings
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const foliage = [];
    const gold = [];

    // Unified curved garden terrace plinth
    pearl.push(xform(new THREE.CylinderGeometry(1.18, 1.30, 0.10, 24), { ty: 0.04 }));
    gold.push(xform(new THREE.TorusGeometry(1.20, 0.014, 5, 28), { rx: Math.PI / 2, ty: 0.09 }));

    // 4 golden-ratio scaled geodesic pearl-ceramic eco-domes arranged in harmonic balance
    const domes = [
      { tx: -0.54, tz: -0.32, r: 0.36, h: 0.24 },
      { tx: 0.50, tz: -0.26, r: 0.42, h: 0.28 },
      { tx: -0.34, tz: 0.50, r: 0.30, h: 0.20 },
      { tx: 0.44, tz: 0.48, r: 0.26, h: 0.18 },
    ];
    for (const d of domes) {
      // Chamfered circular ceramic base + azure panoramic clerestory band
      pearl.push(xform(new THREE.CylinderGeometry(d.r * 0.96, d.r * 1.06, d.h * 0.55, 16), { tx: d.tx, ty: 0.08 + d.h * 0.27, tz: d.tz }));
      glass.push(xform(new THREE.CylinderGeometry(d.r * 0.88, d.r * 0.88, d.h * 0.48, 16), { tx: d.tx, ty: 0.08 + d.h * 0.72, tz: d.tz }));
      // Sculpted geodesic pearl dome cap (flattened hemisphere)
      pearl.push(xform(new THREE.SphereGeometry(d.r * 0.96, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), {
        tx: d.tx,
        ty: 0.08 + d.h * 0.92,
        tz: d.tz,
        sy: 0.62,
      }));
      // Delicate champagne-gold equatorial ring & summit oculus halo
      gold.push(xform(new THREE.TorusGeometry(d.r * 0.97, 0.013, 5, 20), { rx: Math.PI / 2, tx: d.tx, ty: 0.08 + d.h * 0.94, tz: d.tz }));
      gold.push(xform(new THREE.TorusGeometry(d.r * 0.32, 0.011, 5, 14), { rx: Math.PI / 2, tx: d.tx, ty: 0.08 + d.h * 0.92 + d.r * 0.56, tz: d.tz }));
    }

    // Central geodesic crystal-azure ecological greenhouse dome + vertical gold ribs
    glass.push(xform(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), { tx: 0.02, ty: 0.08, tz: 0.04, sy: 0.85 }));
    for (let k = 0; k < 3; k += 1) {
      gold.push(xform(new THREE.TorusGeometry(0.33, 0.011, 4, 16, Math.PI), { tx: 0.02, ty: 0.08, tz: 0.04, ry: (k / 3) * Math.PI }));
    }

    // Curated emerald canopy accents flanking the hamlet
    foliage.push(xform(new THREE.DodecahedronGeometry(0.22, 1), { tx: -0.96, ty: 0.22, tz: 0.18, sy: 0.78 }));
    foliage.push(xform(new THREE.DodecahedronGeometry(0.18, 1), { tx: 0.94, ty: 0.18, tz: 0.12, sy: 0.78 }));
    foliage.push(xform(new THREE.DodecahedronGeometry(0.16, 1), { tx: 0.02, ty: 0.18, tz: -0.78, sy: 0.75 }));

    archetypes.Arch_PastoralVillage = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 16. Arch_TerracedFarm: Golden-Ratio Contour Pearl Terraces & Vaulted Bio-Conservatory
  // Replaces boxy wooden steps with curved mathematical contour rings & azure geodesic glass vault
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const foliage = [];
    const foliageAutumn = [];
    const glass = [];
    const gold = [];

    // 3 concentric elliptical contour terraces scaled by golden progression
    for (let i = 0; i < 3; i += 1) {
      const y = 0.06 + i * 0.14;
      const rx = 1.18 - i * 0.24;
      const rz = 0.82 - i * 0.15;
      const tz = -i * 0.14;
      pearl.push(xform(new THREE.CylinderGeometry(rx, rx * 1.06, 0.10, 22), { ty: y, tz, sz: rz / rx }));
      gold.push(xform(new THREE.TorusGeometry(rx * 1.01, 0.013, 5, 24), { rx: Math.PI / 2, ty: y + 0.045, tz, sz: rz / rx }));
      const crop = i === 1 ? foliageAutumn : foliage;
      crop.push(xform(new THREE.CylinderGeometry(rx * 0.90, rx * 0.92, 0.055, 20), { ty: y + 0.068, tz, sz: rz / rx }));
    }
    // Arched crystal-azure ecological glass conservatory on the upper terrace
    glass.push(xform(new THREE.CylinderGeometry(0.32, 0.32, 0.98, 14, 1, false, 0, Math.PI), {
      rz: Math.PI / 2,
      rx: -Math.PI / 2,
      ty: 0.42,
      tz: -0.28,
    }));
    for (const gx of [-0.42, 0.0, 0.42]) {
      gold.push(xform(new THREE.TorusGeometry(0.335, 0.014, 5, 16, Math.PI), { tx: gx, ty: 0.42, tz: -0.28, ry: Math.PI / 2 }));
    }
    pearl.push(xform(new THREE.CylinderGeometry(0.08, 0.12, 0.14, 10), { tx: -0.50, ty: 0.48, tz: -0.28 }));
    pearl.push(xform(new THREE.CylinderGeometry(0.08, 0.12, 0.14, 10), { tx: 0.50, ty: 0.48, tz: -0.28 }));

    archetypes.Arch_TerracedFarm = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, foliageAutumn), kind: 'foliageAutumn' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 17. Arch_BalconyResidence: Low-Rise Pearl-Jade Coastal Pavilion Terrace (harmonious with natural ring)
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const foliage = [];
    const gold = [];

    const floors = 3;
    for (let f = 0; f < floors; f += 1) {
      const y = 0.08 + f * 0.36;
      const rx = 1.12 - f * 0.14;
      const rz = 0.78 - f * 0.08;
      // Wide flowing pearl-jade cantilevered eave slab (dominant luminous white silhouette)
      pearl.push(xform(new THREE.CylinderGeometry(rx, rx * 1.05, 0.12, 18), { ty: y, sz: rz / rx }));
      // Luminous celadon-azure panoramic glass band
      glass.push(xform(new THREE.CylinderGeometry(rx * 0.80, rx * 0.80, 0.22, 16), { ty: y + 0.17, sz: rz / rx }));
      // Delicate champagne-gold eave filigree trim
      gold.push(xform(new THREE.TorusGeometry(rx * 0.96, 0.016, 4, 18), { rx: Math.PI / 2, ty: y + 0.06, sz: rz / rx }));
      // Lush terrace greenery rim
      foliage.push(xform(new THREE.TorusGeometry(rx * 0.89, 0.042, 5, 16, Math.PI * 1.45), {
        rx: Math.PI / 2,
        ty: y + 0.09,
        ry: f * 0.7,
        sz: rz / rx,
      }));
    }
    // Sculpted domed pearl skylight pavilion roof + golden crown ring
    pearl.push(xform(new THREE.CylinderGeometry(0.42, 0.72, 0.18, 18), { ty: 0.12 + floors * 0.36, sz: 0.72 }));
    gold.push(xform(new THREE.TorusGeometry(0.68, 0.018, 5, 18), { rx: Math.PI / 2, ty: 0.08 + floors * 0.36, sz: 0.72 }));

    archetypes.Arch_BalconyResidence = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 18. Arch_SuspensionBridge: Catenary-Arched Pearl-and-Gold Cable-Stayed Sky Bridge
  // Graceful arched ribbon deck + twin parabolic pearl pylon arches + symmetric golden stay fans
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const gold = [];

    // Gently arched aerodynamic deck spanning X in [-2.8, +2.8]
    const deckPts = [];
    for (let s = 0; s <= 12; s += 1) {
      const u = s / 12;
      const x = -2.8 + u * 5.6;
      const y = 0.36 + 0.16 * Math.sin(u * Math.PI);
      deckPts.push(new THREE.Vector3(x, y, 0));
    }
    pearl.push(createAeroRibbonGeometry(THREE, deckPts, {
      tubularSegments: 18,
      width: 0.48,
      thickness: 0.055,
      taperEnds: 0.88,
      radialSegments: 6,
    }));
    platinum.push(createAeroRibbonGeometry(THREE, deckPts.map((p) => new THREE.Vector3(p.x, p.y + 0.032, p.z)), {
      tubularSegments: 16,
      width: 0.34,
      thickness: 0.028,
      taperEnds: 0.90,
      radialSegments: 6,
    }));
    for (const sz of [-0.21, 0.21]) {
      const railPts = deckPts.map((p) => new THREE.Vector3(p.x, p.y + 0.055, sz));
      gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 16, 0.011, 4, false));
    }

    // Twin graceful parabolic pearl pylon arches at X = -1.35 and +1.35
    for (const px of [-1.35, 1.35]) {
      const archPts = [];
      for (let s = 0; s <= 12; s += 1) {
        const u = s / 12;
        const t = (u - 0.5) * 2.0; // -1..+1
        const z = t * 0.34;
        const y = 0.02 + 2.24 * (1.0 - t * t);
        archPts.push(new THREE.Vector3(px, y, z));
      }
      pearl.push(createAeroRibbonGeometry(THREE, archPts, {
        tubularSegments: 16,
        width: 0.11,
        thickness: 0.068,
        taperEnds: 0.80,
        radialSegments: 6,
      }));
      gold.push(xform(new THREE.TorusGeometry(0.22, 0.016, 5, 18), { ry: Math.PI / 2, tx: px, ty: 2.26 }));

      for (const dir of [-1, 1]) {
        for (let k = 1; k <= 3; k += 1) {
          const deckX = px + dir * (k * 0.42);
          const uDeck = (deckX + 2.8) / 5.6;
          const deckY = 0.40 + 0.16 * Math.sin(Math.max(0, Math.min(1, uDeck)) * Math.PI);
          for (const pz of [-0.18, 0.18]) {
            const p0 = new THREE.Vector3(px, 2.12 - k * 0.10, pz * 0.45);
            const p1 = new THREE.Vector3(deckX, deckY, pz);
            const diff = p1.clone().sub(p0);
            const len = diff.length();
            const mid = p0.clone().add(p1).multiplyScalar(0.5);
            const cyl = new THREE.CylinderGeometry(0.007, 0.007, len, 4);
            const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
            cyl.applyQuaternion(quat);
            cyl.translate(mid.x, mid.y, mid.z);
            gold.push(cyl);
          }
        }
      }
    }

    archetypes.Arch_SuspensionBridge = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 19. Arch_FloatingSanctuary: Levitating Pearl Water-Mirror Sanctuary & Quasicrystal Core
  // Minimalist high-tech monument hovering above bays & river deltas
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const water = [];
    const gold = [];

    // Levitating circular pearl basin & azure mirror pool at ty = 1.45
    pearl.push(xform(new THREE.CylinderGeometry(1.18, 0.72, 0.16, 24), { ty: 1.42 }));
    water.push(xform(new THREE.CylinderGeometry(1.02, 1.02, 0.06, 24), { ty: 1.50 }));
    gold.push(xform(new THREE.TorusGeometry(1.12, 0.022, 6, 28), { rx: Math.PI / 2, ty: 1.52 }));

    // Dual tilted interlocking pearl-silk halo rings embracing the sanctuary
    pearl.push(xform(new THREE.TorusGeometry(1.42, 0.062, 8, 32), { rx: 0.48, rz: 0.32, ty: 1.85 }));
    pearl.push(xform(new THREE.TorusGeometry(1.16, 0.050, 8, 28), { rx: -0.52, rz: -0.36, ty: 1.92 }));

    // Central suspended crystal-azure quasicrystal icosahedron core + orthogonal golden gimbal rings
    glass.push(xform(new THREE.IcosahedronGeometry(0.28, 0), { ty: 2.05 }));
    gold.push(xform(new THREE.TorusGeometry(0.46, 0.016, 5, 24), { rx: Math.PI / 2, ty: 2.05 }));
    gold.push(xform(new THREE.TorusGeometry(0.46, 0.016, 5, 24), { ry: Math.PI / 3, ty: 2.05 }));

    archetypes.Arch_FloatingSanctuary = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 20. Arch_MonolithSpire: ELYSANTHEM Celestial Tri-Ribbon Pearl-Gold Pavilion Tower
  // Replaces harsh dark needle with graceful pearl-jade sweeping arches & suspended golden quasicrystal crown
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const gold = [];

    // Stepped circular pearl-jade lotus podium + luminous celadon glass atrium core
    pearl.push(xform(new THREE.CylinderGeometry(0.88, 1.08, 0.22, 24), { ty: 0.11 }));
    pearl.push(xform(new THREE.CylinderGeometry(0.66, 0.82, 0.18, 22), { ty: 0.31 }));
    gold.push(xform(new THREE.TorusGeometry(0.92, 0.022, 5, 24), { rx: Math.PI / 2, ty: 0.22 }));
    glass.push(xform(new THREE.CylinderGeometry(0.28, 0.44, 2.35, 14), { ty: 1.52 }));

    // Three graceful wide pearl-jade sweeping ribbon arches cradling an open crown
    for (let k = 0; k < 3; k += 1) {
      const baseA = (k / 3) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 10; s += 1) {
        const u = s / 10;
        const a = baseA + u * 0.68;
        const bulge = Math.sin(u * Math.PI) * 0.26;
        const r = 0.78 * (1 - 0.68 * Math.pow(u, 0.92)) + bulge;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.28 + u * 3.15, Math.sin(a) * r));
      }
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 18,
        width: 0.26,
        thickness: 0.068,
        taperEnds: 0.32,
        radialSegments: 6,
      }));
    }

    // Elevated pearl-jade sky ring terrace at mid-height + suspended dual-ring golden quasicrystal crown
    pearl.push(xform(new THREE.TorusGeometry(0.58, 0.055, 8, 24), { rx: Math.PI / 2, ty: 1.95 }));
    gold.push(xform(new THREE.TorusGeometry(0.64, 0.018, 5, 24), { rx: Math.PI / 2, ty: 1.95 }));
    gold.push(xform(new THREE.TorusGeometry(0.52, 0.020, 6, 24), { rx: 0.52, rz: 0.36, ty: 3.62 }));
    gold.push(xform(new THREE.TorusGeometry(0.42, 0.018, 6, 22), { rx: -0.58, rz: -0.32, ty: 3.62 }));
    gold.push(xform(new THREE.OctahedronGeometry(0.18, 0), { ty: 3.62 }));

    archetypes.Arch_MonolithSpire = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  return archetypes;
}

/**
 * Build Ring-Scale Megastructure Transit Infrastructure:
 *  - Circumferential elevated pearl-platinum maglev spines & twin rim edge-rails (360 deg)
 *  - Sculpted viaduct support pylons anchoring rails flush to R_IN
 *  - Axial cross-ring translucent vacuum viaducts spanning the full 700 km width
 *  - Grand Central Sanctum stepped dais & 6 radial ceremonial sky-arches
 */
export function buildRingTransitInfrastructure({
  THREE,
  ringRoot,
  materials,
  R_IN = 1390.0,
  kmToAx,
  spineBandsKm,
  axialViaductAngles,
}) {
  const infraGroup = new THREE.Group();
  infraGroup.name = 'Ring_Megastructure_Infrastructure';

  // 1. Circumferential Elevated Maglev Spines & Rim Edge-Rails (full 360 deg rings)
  const railElev = 0.82;
  const railRadius = R_IN - railElev;
  const deckGeo = new THREE.TorusGeometry(railRadius, 0.14, 6, 256);
  deckGeo.rotateX(Math.PI / 2);
  const goldRailGeo = new THREE.TorusGeometry(railRadius - 0.11, 0.026, 5, 256);
  goldRailGeo.rotateX(Math.PI / 2);

  for (const band of spineBandsKm) {
    const y = kmToAx(band.km);
    const deck = new THREE.Mesh(deckGeo, band.isRim ? materials.pearl : materials.platinum);
    deck.position.y = y;
    infraGroup.add(deck);

    const rail = new THREE.Mesh(goldRailGeo, materials.gold);
    rail.position.y = y;
    infraGroup.add(rail);
  }

  // 2. Sculpted Aerodynamic Support Pylons anchoring the elevated spines flush to R_IN
  const pylonPearlGeo = mergeBufferGeos(THREE, [
    xform(new THREE.CylinderGeometry(0.14, 0.28, railElev + 0.16, 8), { ty: (railElev - 0.06) * 0.5 }),
    xform(new THREE.BoxGeometry(0.54, 0.10, 0.28), { ty: railElev - 0.06 }),
  ]);
  const pylonGoldGeo = xform(new THREE.BoxGeometry(0.56, 0.025, 0.30), { ty: railElev - 0.01 });

  const pylonMatrices = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();
  const radDir = new THREE.Vector3();
  const inward = new THREE.Vector3();
  const pylonsPerRing = 96;
  for (const band of spineBandsKm) {
    const axY = kmToAx(band.km);
    for (let k = 0; k < pylonsPerRing; k += 1) {
      const ang = (k / pylonsPerRing) * Math.PI * 2;
      // Keep direct Central Landmark apron open
      if (Math.abs(band.km - 225.9) < 8 && (ang < 0.008 || ang > Math.PI * 2 - 0.008)) continue;
      radDir.set(Math.cos(ang), 0, Math.sin(ang));
      inward.copy(radDir).negate();
      dummy.position.copy(radDir).multiplyScalar(R_IN).setY(axY);
      dummy.quaternion.setFromUnitVectors(upVec, inward);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylonMatrices.push(dummy.matrix.clone());
    }
  }
  const pylonInst = new THREE.InstancedMesh(pylonPearlGeo, materials.pearl, pylonMatrices.length);
  const pylonGoldInst = new THREE.InstancedMesh(pylonGoldGeo, materials.gold, pylonMatrices.length);
  for (let i = 0; i < pylonMatrices.length; i += 1) {
    pylonInst.setMatrixAt(i, pylonMatrices[i]);
    pylonGoldInst.setMatrixAt(i, pylonMatrices[i]);
  }
  pylonInst.instanceMatrix.needsUpdate = true;
  pylonGoldInst.instanceMatrix.needsUpdate = true;
  infraGroup.add(pylonInst, pylonGoldInst);

  // 3. Axial Cross-Ring Translucent Vacuum Viaducts (spanning 700 km width -34..+34)
  const tubeElev = 1.65;
  const tubeRadius = R_IN - tubeElev;
  const tubeLen = 68.0;
  const axialTubeGeo = new THREE.CylinderGeometry(0.24, 0.24, tubeLen, 10, 1, true);
  const axialSpineGeo = new THREE.CylinderGeometry(0.032, 0.032, tubeLen, 5, 1, true);
  const tubeInst = new THREE.InstancedMesh(axialTubeGeo, materials.viaductGlass, axialViaductAngles.length);
  const spineInst = new THREE.InstancedMesh(axialSpineGeo, materials.gold, axialViaductAngles.length);

  // Ribbed pearl collars & rim portal buttresses along each axial viaduct
  const collarGeo = new THREE.TorusGeometry(0.28, 0.045, 6, 14);
  collarGeo.rotateX(Math.PI / 2);
  const portalGeo = mergeBufferGeos(THREE, [
    xform(new THREE.CylinderGeometry(0.55, 0.85, 0.35, 10), { ty: 0.12 }),
    xform(new THREE.TorusGeometry(0.54, 0.08, 6, 16), { ty: tubeElev, ry: Math.PI / 2 }),
  ]);
  const collarCount = axialViaductAngles.length * 13;
  const collarInst = new THREE.InstancedMesh(collarGeo, materials.pearl, collarCount);
  const portalInst = new THREE.InstancedMesh(portalGeo, materials.pearl, axialViaductAngles.length * 2);

  let collarIdx = 0;
  let portalIdx = 0;
  for (let i = 0; i < axialViaductAngles.length; i += 1) {
    const ang = axialViaductAngles[i];
    const cx = Math.cos(ang);
    const sz = Math.sin(ang);

    dummy.position.set(cx * tubeRadius, 0, sz * tubeRadius);
    dummy.quaternion.identity();
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tubeInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx * (tubeRadius + 0.22), 0, sz * (tubeRadius + 0.22));
    dummy.updateMatrix();
    spineInst.setMatrixAt(i, dummy.matrix);

    for (let c = 0; c < 13; c += 1) {
      const y = -32.0 + (c / 12) * 64.0;
      dummy.position.set(cx * tubeRadius, y, sz * tubeRadius);
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      collarInst.setMatrixAt(collarIdx, dummy.matrix);
      collarIdx += 1;
    }

    // Anchor portals at north & south rim ends (y = -33.5 and +33.5)
    for (const endY of [-33.5, 33.5]) {
      radDir.set(cx, 0, sz);
      inward.copy(radDir).negate();
      dummy.position.copy(radDir).multiplyScalar(R_IN).setY(endY);
      dummy.quaternion.setFromUnitVectors(upVec, inward);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      portalInst.setMatrixAt(portalIdx, dummy.matrix);
      portalIdx += 1;
    }
  }
  tubeInst.instanceMatrix.needsUpdate = true;
  spineInst.instanceMatrix.needsUpdate = true;
  collarInst.instanceMatrix.needsUpdate = true;
  portalInst.instanceMatrix.needsUpdate = true;
  infraGroup.add(tubeInst, spineInst, collarInst, portalInst);

  ringRoot.add(infraGroup);
  return {
    infraGroup,
    pylonCount: pylonMatrices.length,
    viaductCount: axialViaductAngles.length,
    spineCount: spineBandsKm.length,
  };
}
