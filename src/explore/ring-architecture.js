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

  // Warm mutton-fat pearl-ivory silk base gradient
  const grad = gm.createLinearGradient(0, 0, 0, sz);
  grad.addColorStop(0.0, '#fbf6ec');
  grad.addColorStop(0.45, '#f2eadb');
  grad.addColorStop(1.0, '#eae0ce');
  gm.fillStyle = grad;
  gm.fillRect(0, 0, sz, sz);

  gr.fillStyle = '#3b3b3b'; // ~0.23 lustrous satin ceramic
  gr.fillRect(0, 0, sz, sz);

  ge.fillStyle = '#120f0a';
  ge.fillRect(0, 0, sz, sz);

  // Subtle brushed titanium panel seams (phi-spaced horizontal ribs)
  const phiSteps = [32, 84, 168, 256, 344, 428, 480];
  for (const y of phiSteps) {
    gm.fillStyle = '#d8ccb8';
    gm.fillRect(0, y, sz, 3);
    gr.fillStyle = '#626262';
    gr.fillRect(0, y, sz, 3);

    // Razor-thin champagne-gold harmonic inlay beneath major seams
    gm.fillStyle = '#e8cf96';
    gm.fillRect(0, y + 3, sz, 2);
    ge.fillStyle = 'rgba(255, 224, 150, 0.72)';
    ge.fillRect(0, y + 3, sz, 2);
  }

  // Subtle vertical geodesic hairline ribs
  for (let x = 0; x < sz; x += 64) {
    gm.fillStyle = 'rgba(196, 184, 166, 0.55)';
    gm.fillRect(x, 0, 2, sz);
    gr.fillStyle = '#505050';
    gr.fillRect(x, 0, 2, sz);
  }

  // Gentle mathematical harmonic wave inlays (echoing outer shell harmonic curves)
  gm.strokeStyle = 'rgba(226, 194, 126, 0.55)';
  gm.lineWidth = 1.6;
  ge.strokeStyle = 'rgba(255, 222, 142, 0.65)';
  ge.lineWidth = 1.4;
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

  // Pearl-ivory exoskeleton ribs
  gm.fillStyle = '#f4ede0';
  gm.fillRect(0, 0, sz, sz);
  gr.fillStyle = '#404040';
  gr.fillRect(0, 0, sz, sz);
  ge.fillStyle = '#050403';
  ge.fillRect(0, 0, sz, sz);

  // Deep sapphire-obsidian vertical glazing bays
  for (let x = 0; x < sz; x += 64) {
    const gBay = gm.createLinearGradient(x + 14, 0, x + 50, 0);
    gBay.addColorStop(0.0, '#0c1f35');
    gBay.addColorStop(0.5, '#16385c');
    gBay.addColorStop(1.0, '#0a1b2e');
    gm.fillStyle = gBay;
    gm.fillRect(x + 14, 0, 36, sz);

    gr.fillStyle = '#141414'; // specular glass
    gr.fillRect(x + 14, 0, 36, sz);

    // Champagne-gold hairline framing
    gm.fillStyle = '#dbc08c';
    gm.fillRect(x + 12, 0, 2, sz);
    gm.fillRect(x + 50, 0, 2, sz);
  }

  // Horizontal pearl-platinum floor plates + restrained warm backlit atrium bands
  for (let y = 0; y < sz; y += 32) {
    const isMajor = (y % 128) === 0;
    gm.fillStyle = isMajor ? '#f7f1e5' : '#dfd7c8';
    gm.fillRect(0, y, sz, isMajor ? 8 : 5);
    gr.fillStyle = isMajor ? '#383838' : '#4a4a4a';
    gr.fillRect(0, y, sz, isMajor ? 8 : 5);

    if (isMajor) {
      ge.fillStyle = 'rgba(255, 224, 154, 0.55)';
      ge.fillRect(0, y + 7, sz, 2);
    }

    for (let x = 16; x < sz; x += 64) {
      if (rnd() < 0.28) continue;
      const isCoolAtrium = rnd() < 0.14;
      ge.fillStyle = isCoolAtrium ? 'rgba(165, 224, 255, 0.78)' : 'rgba(255, 218, 138, 0.88)';
      ge.fillRect(x + 2, y + 12, 28, 4);
      if (rnd() > 0.45) {
        ge.fillStyle = 'rgba(255, 232, 178, 0.42)';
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

  const pearlSilkMat = new THREE.MeshStandardMaterial({
    color: 0xfbf6ec,
    map: pearlTex.map,
    roughnessMap: pearlTex.roughnessMap,
    emissive: new THREE.Color(0xffda8c),
    emissiveMap: pearlTex.emissiveMap,
    emissiveIntensity: 0.72,
    metalness: 0.16,
    roughness: 0.24,
    envMapIntensity: 1.55,
  });
  injectPearlRimShader(pearlSilkMat, 'Arch_PearlHarmonic_Rim_v3', { rimStrength: 0.40, aoHeight: 0.22 });

  const facadeBladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: facadeTex.map,
    roughnessMap: facadeTex.roughnessMap,
    emissive: new THREE.Color(0xffe0a0),
    emissiveMap: facadeTex.emissiveMap,
    emissiveIntensity: 1.12,
    metalness: 0.34,
    roughness: 0.32,
    envMapIntensity: 1.62,
  });
  injectPearlRimShader(facadeBladeMat, 'Arch_FacadeBlade_Rim_v3', { rimStrength: 0.30, aoHeight: 0.26 });

  const platinumMat = new THREE.MeshStandardMaterial({
    color: 0xd6dee8,
    emissive: new THREE.Color(0x28364a),
    emissiveIntensity: 0.16,
    metalness: 0.86,
    roughness: 0.20,
    envMapIntensity: 1.68,
  });

  const sapphireGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e2c4e,
    emissive: new THREE.Color(0x0c2440),
    emissiveIntensity: 0.45,
    metalness: 0.72,
    roughness: 0.07,
    clearcoat: 0.96,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85,
  });

  const champagneGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffe29c,
    emissive: new THREE.Color(0xffc95e),
    emissiveIntensity: 2.15,
    metalness: 0.84,
    roughness: 0.16,
    envMapIntensity: 1.45,
  });

  const waterMirrorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a6292,
    emissive: new THREE.Color(0x073452),
    emissiveIntensity: 0.42,
    metalness: 0.28,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    envMapIntensity: 1.92,
  });

  const emeraldTerraceMat = new THREE.MeshStandardMaterial({
    color: 0x166842,
    emissive: new THREE.Color(0x072617),
    emissiveIntensity: 0.20,
    roughness: 0.74,
    metalness: 0.04,
  });

  const viaductGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9bd4ff,
    emissive: new THREE.Color(0x3a82c4),
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 1.0,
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
        vec3 foothill = vec3(0.14, 0.34, 0.19);
        vec3 rockCol = vec3(0.42, 0.39, 0.36);
        vec3 snowCol = vec3(0.95, 0.96, 0.98);
        vec3 alp = mix(foothill, rockCol, smoothstep(0.18, 0.72, vAlpineY));
        alp = mix(alp, snowCol, smoothstep(1.05, 1.55, vAlpineY));
        diffuseColor.rgb = alp;`,
      );
  };
  snowRockMat.customProgramCacheKey = () => 'Alpine_SnowRock_Grad_v1';

  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb8583c,
    emissive: new THREE.Color(0x2e120a),
    emissiveIntensity: 0.14,
    roughness: 0.68,
    metalness: 0.05,
  });

  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd9c2a3,
    emissive: new THREE.Color(0x3a2c1c),
    emissiveIntensity: 0.16,
    roughness: 0.72,
    metalness: 0.04,
  });

  const foliageAutumnMat = new THREE.MeshStandardMaterial({
    color: 0xc98a2e,
    emissive: new THREE.Color(0x3a2208),
    emissiveIntensity: 0.18,
    roughness: 0.74,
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

    // Twin swept platinum sky-bridges linking the two towers
    for (const by of [0.88, 1.48]) {
      platinum.push(xform(new THREE.BoxGeometry(0.96, 0.09, 0.24), { ty: by }));
      gold.push(xform(new THREE.BoxGeometry(0.94, 0.022, 0.27), { ty: by - 0.045 }));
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
  // 6. Arch_StarportTerminal: Cantilevered Crescent Orbital Starport & Landing Apron
  // Swept starship-style gull-wing hangars + illuminated circular landing pad + mooring arms
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const gold = [];

    // Monumental circular landing apron & chamfered base
    pearl.push(xform(new THREE.CylinderGeometry(2.15, 2.38, 0.16, 28), { ty: 0.02 }));
    platinum.push(xform(new THREE.CylinderGeometry(1.72, 1.80, 0.06, 28), { ty: 0.11 }));
    // Concentric golden-ratio docking guide rings
    gold.push(xform(new THREE.TorusGeometry(1.62, 0.022, 5, 36), { rx: Math.PI / 2, ty: 0.15 }));
    gold.push(xform(new THREE.TorusGeometry(1.00, 0.018, 5, 28), { rx: Math.PI / 2, ty: 0.15 }));
    gold.push(xform(new THREE.TorusGeometry(0.42, 0.016, 5, 20), { rx: Math.PI / 2, ty: 0.15 }));

    // Twin swept gull-wing pearl-silk terminal canopies flanking the landing apron
    for (const side of [-1, 1]) {
      const wingPts = [];
      for (let s = 0; s <= 12; s += 1) {
        const u = s / 12;
        const a = side * (Math.PI * 0.16 + u * Math.PI * 0.68);
        const r = 1.96 - 0.18 * Math.sin(u * Math.PI);
        const y = 0.24 + 0.68 * Math.sin(u * Math.PI);
        wingPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      }
      pearl.push(createAeroRibbonGeometry(THREE, wingPts, {
        tubularSegments: 18,
        width: 0.56,
        thickness: 0.085,
        taperEnds: 0.52,
        radialSegments: 8,
      }));
      // Recessed sapphire passenger lounge under canopy
      const loungePts = wingPts.map((p) => new THREE.Vector3(p.x * 0.96, Math.max(0.18, p.y - 0.18), p.z * 0.96));
      glass.push(createAeroRibbonGeometry(THREE, loungePts, {
        tubularSegments: 14,
        width: 0.34,
        thickness: 0.18,
        taperEnds: 0.45,
        radialSegments: 6,
      }));
      // Brushed platinum cantilevered mooring arm extending inward over pad
      const armPts = [
        new THREE.Vector3(0, 0.42, side * 1.90),
        new THREE.Vector3(0, 0.58, side * 1.42),
        new THREE.Vector3(0, 0.48, side * 0.96),
      ];
      platinum.push(createAeroRibbonGeometry(THREE, armPts, {
        tubularSegments: 8,
        width: 0.16,
        thickness: 0.06,
        taperEnds: 0.65,
        radialSegments: 6,
      }));
      gold.push(xform(new THREE.BoxGeometry(0.12, 0.03, 0.55), { ty: 0.155, tz: side * 1.32 }));
    }

    // Sleek cantilevered crescent flight-control tower at north edge
    const ctlPts = [
      new THREE.Vector3(1.88, 0.08, 0),
      new THREE.Vector3(2.02, 0.72, 0),
      new THREE.Vector3(1.76, 1.32, 0),
    ];
    pearl.push(createAeroRibbonGeometry(THREE, ctlPts, {
      tubularSegments: 10,
      width: 0.36,
      thickness: 0.14,
      taperEnds: 0.7,
      radialSegments: 6,
    }));
    glass.push(xform(new THREE.CylinderGeometry(0.24, 0.18, 0.18, 12), { tx: 1.72, ty: 1.32 }));
    gold.push(xform(new THREE.TorusGeometry(0.26, 0.015, 5, 20), { rx: Math.PI / 2, tx: 1.72, ty: 1.42 }));

    archetypes.Arch_StarportTerminal = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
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
  // 10. Arch_ThermalFinArray: Rim-Edge Heat Rejection Fin Array & Atmospheric Pressurizer
  // Placed along north/south life-support rim bands
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const glass = [];
    const gold = [];

    // Grounded chamfered engineering plinth
    pearl.push(xform(new THREE.BoxGeometry(2.60, 0.18, 1.35), { ty: 0.09 }));
    platinum.push(xform(new THREE.BoxGeometry(2.36, 0.10, 1.12), { ty: 0.22 }));

    // 6 aligned slanted fluid-dynamic heat-rejection fins (alternating pearl & satin platinum)
    for (let i = 0; i < 6; i += 1) {
      const fx = -1.0 + i * 0.40;
      const finGeo = xform(new THREE.BoxGeometry(0.08, 0.92, 0.96), {
        tx: fx,
        ty: 0.66,
        rz: -0.24,
      });
      if (i % 2 === 0) pearl.push(finGeo);
      else platinum.push(finGeo);
      // Champagne-gold structural anchor clip at fin crest
      gold.push(xform(new THREE.BoxGeometry(0.11, 0.05, 0.88), { tx: fx - 0.11, ty: 1.11 }));
    }

    // Twin ice-blue cooling conduit manifolds running through the fin array
    for (const tz of [-0.36, 0.36]) {
      glass.push(xform(new THREE.CylinderGeometry(0.11, 0.11, 2.48, 12), { rz: Math.PI / 2, ty: 0.56, tz }));
    }
    // End-cap atmospheric pressurizer drums
    for (const sx of [-1.22, 1.22]) {
      platinum.push(xform(new THREE.CylinderGeometry(0.24, 0.28, 0.56, 12), { tx: sx, ty: 0.46 }));
      gold.push(xform(new THREE.TorusGeometry(0.26, 0.018, 5, 16), { rx: Math.PI / 2, tx: sx, ty: 0.68 }));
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

    // Flowing turquoise canal bed + twin pearl embankments + platinum lock piers
    water.push(xform(new THREE.BoxGeometry(2.60, 0.06, 0.88), { ty: 0.06 }));
    for (const sz of [-0.56, 0.56]) {
      pearl.push(xform(new THREE.BoxGeometry(2.64, 0.24, 0.24), { ty: 0.12, tz: sz }));
      platinum.push(xform(new THREE.BoxGeometry(0.32, 0.44, 0.34), { tx: -1.12, ty: 0.22, tz: sz }));
      platinum.push(xform(new THREE.BoxGeometry(0.32, 0.44, 0.34), { tx: 1.12, ty: 0.22, tz: sz }));
    }

    // Ice-blue arched glass vault canopy spanning the canal
    glass.push(xform(new THREE.CylinderGeometry(0.62, 0.62, 2.36, 16, 1, true, 0, Math.PI), {
      rz: Math.PI / 2,
      rx: -Math.PI / 2,
      ty: 0.20,
    }));

    // 5 champagne-gold structural rib arches + spine ridge beam
    for (let i = 0; i < 5; i += 1) {
      const gx = -1.04 + i * 0.52;
      gold.push(xform(new THREE.TorusGeometry(0.64, 0.022, 6, 16, Math.PI), {
        tx: gx,
        ty: 0.20,
        ry: Math.PI / 2,
      }));
    }
    gold.push(xform(new THREE.BoxGeometry(2.38, 0.035, 0.045), { ty: 0.84 }));

    archetypes.Arch_HydroCanalGate = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, platinum), kind: 'platinum' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 13. Geo_AlpineRidge: Sculpted Multi-Peak Snow-Capped Alpine Mountain Ridge
  // Embedded cliffside pearl-jade observation domes & warm golden windows ("civilization hidden in nature")
  // ---------------------------------------------------------------------------
  {
    const snowRock = [];
    const foliage = [];
    const pearl = [];
    const glass = [];
    const gold = [];
    const peaks = [
      { tx: 0.0, tz: 0.0, r: 1.55, h: 2.15, segs: 7, ry: 0.2 },
      { tx: -1.15, tz: 0.35, r: 1.15, h: 1.58, segs: 6, ry: 0.8 },
      { tx: 1.18, tz: -0.28, r: 1.22, h: 1.72, segs: 6, ry: 1.4 },
      { tx: -0.35, tz: -0.92, r: 0.95, h: 1.24, segs: 6, ry: 2.1 },
      { tx: 0.52, tz: 0.88, r: 0.92, h: 1.18, segs: 6, ry: 2.8 },
    ];
    for (const pk of peaks) {
      snowRock.push(xform(new THREE.ConeGeometry(pk.r, pk.h, pk.segs), {
        tx: pk.tx,
        ty: pk.h * 0.5,
        tz: pk.tz,
        ry: pk.ry,
      }));
    }
    // Embedded cliffside pearl-glass observation windows & warm golden indoor glow on mid-slope rock faces
    const cliffWindows = [
      { tx: 0.48, ty: 0.78, tz: 0.62, ry: 0.65, w: 0.42 },
      { tx: -0.52, ty: 0.86, tz: 0.50, ry: -0.78, w: 0.36 },
      { tx: 1.12, ty: 0.58, tz: 0.36, ry: 1.05, w: 0.32 },
      { tx: -1.06, ty: 0.56, tz: -0.22, ry: -1.85, w: 0.30 },
    ];
    for (const cw of cliffWindows) {
      pearl.push(xform(new THREE.CylinderGeometry(cw.w * 0.58, cw.w * 0.68, 0.14, 10), { tx: cw.tx, ty: cw.ty, tz: cw.tz, ry: cw.ry }));
      glass.push(xform(new THREE.BoxGeometry(cw.w, 0.09, 0.22), { tx: cw.tx, ty: cw.ty + 0.02, tz: cw.tz, ry: cw.ry }));
      gold.push(xform(new THREE.BoxGeometry(cw.w * 0.78, 0.032, 0.24), { tx: cw.tx, ty: cw.ty + 0.02, tz: cw.tz, ry: cw.ry }));
    }
    // Foothill conifer belt skirting the mountain base
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const rad = 1.48 + (i % 2) * 0.32;
      foliage.push(xform(new THREE.ConeGeometry(0.24, 0.42, 6), {
        tx: Math.cos(a) * rad,
        ty: 0.21,
        tz: Math.sin(a) * rad,
      }));
    }
    archetypes.Geo_AlpineRidge = [
      { geometry: mergeBufferGeos(THREE, snowRock), kind: 'snowRock' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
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
  // 15. Arch_PastoralVillage: Warm Pastoral Countryside Hamlet
  // 4 pitched-roof terracotta cottages + silo/barn + glass greenhouse
  // ---------------------------------------------------------------------------
  {
    const warmWood = [];
    const terracotta = [];
    const glass = [];
    const foliage = [];
    const gold = [];

    const cottages = [
      { tx: -0.58, tz: -0.35, w: 0.56, h: 0.34, d: 0.42, ry: 0.18 },
      { tx: 0.52, tz: -0.28, w: 0.62, h: 0.38, d: 0.44, ry: -0.32 },
      { tx: -0.36, tz: 0.54, w: 0.50, h: 0.32, d: 0.38, ry: 0.55 },
      { tx: 0.46, tz: 0.52, w: 0.46, h: 0.30, d: 0.36, ry: -0.15 },
    ];
    for (const c of cottages) {
      warmWood.push(xform(new THREE.BoxGeometry(c.w, c.h, c.d), { tx: c.tx, ty: c.h * 0.5, tz: c.tz, ry: c.ry }));
      // Pitched terracotta gable roof (4-sided pyramid stretched to house footprint)
      terracotta.push(xform(new THREE.ConeGeometry(Math.max(c.w, c.d) * 0.74, 0.26, 4), {
        tx: c.tx,
        ty: c.h + 0.13,
        tz: c.tz,
        ry: c.ry + Math.PI / 4,
      }));
      // Warm lit window strip
      gold.push(xform(new THREE.BoxGeometry(c.w * 0.62, 0.08, c.d * 1.02), { tx: c.tx, ty: c.h * 0.52, tz: c.tz, ry: c.ry }));
    }
    // Village silo & mini greenhouse
    warmWood.push(xform(new THREE.CylinderGeometry(0.18, 0.20, 0.58, 10), { tx: 0.02, ty: 0.29, tz: -0.68 }));
    terracotta.push(xform(new THREE.ConeGeometry(0.22, 0.20, 10), { tx: 0.02, ty: 0.68, tz: -0.68 }));
    glass.push(xform(new THREE.CylinderGeometry(0.22, 0.22, 0.58, 10, 1, false, 0, Math.PI), {
      rz: Math.PI / 2,
      rx: -Math.PI / 2,
      tx: 0.0,
      ty: 0.04,
      tz: 0.05,
    }));
    foliage.push(xform(new THREE.DodecahedronGeometry(0.22, 1), { tx: -0.96, ty: 0.22, tz: 0.18, sy: 0.78 }));
    foliage.push(xform(new THREE.DodecahedronGeometry(0.18, 1), { tx: 0.94, ty: 0.18, tz: 0.12, sy: 0.78 }));

    archetypes.Arch_PastoralVillage = [
      { geometry: mergeBufferGeos(THREE, warmWood), kind: 'warmWood' },
      { geometry: mergeBufferGeos(THREE, terracotta), kind: 'terracotta' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 16. Arch_TerracedFarm: Stepped Agricultural Terraces & Arched Bio-Greenhouse
  // ---------------------------------------------------------------------------
  {
    const warmWood = [];
    const foliage = [];
    const foliageAutumn = [];
    const glass = [];
    const gold = [];

    // 3 stepped hillside farm terraces
    for (let i = 0; i < 3; i += 1) {
      const y = 0.06 + i * 0.14;
      const w = 2.15 - i * 0.42;
      const d = 1.45 - i * 0.26;
      warmWood.push(xform(new THREE.BoxGeometry(w, 0.10, d), { ty: y, tz: -i * 0.18 }));
      const crop = i === 1 ? foliageAutumn : foliage;
      crop.push(xform(new THREE.BoxGeometry(w * 0.90, 0.06, d * 0.84), { ty: y + 0.07, tz: -i * 0.18 }));
    }
    // Arched ecological glass greenhouse on the upper terrace
    glass.push(xform(new THREE.CylinderGeometry(0.32, 0.32, 1.02, 12, 1, false, 0, Math.PI), {
      rz: Math.PI / 2,
      rx: -Math.PI / 2,
      ty: 0.42,
      tz: -0.36,
    }));
    for (const gx of [-0.42, 0.0, 0.42]) {
      gold.push(xform(new THREE.TorusGeometry(0.33, 0.014, 5, 12, Math.PI), { tx: gx, ty: 0.42, tz: -0.36, ry: Math.PI / 2 }));
    }

    archetypes.Arch_TerracedFarm = [
      { geometry: mergeBufferGeos(THREE, warmWood), kind: 'warmWood' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, foliageAutumn), kind: 'foliageAutumn' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 17. Arch_BalconyResidence: Tiered Waterfront Curved Pearl Apartment with Green Balconies
  // Eliminates monotonous white blocks: recessed azure glazing + balcony foliage + warm window glow
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const foliage = [];
    const gold = [];

    const floors = 5;
    for (let f = 0; f < floors; f += 1) {
      const y = 0.08 + f * 0.34;
      const rx = 1.05 - f * 0.09;
      const rz = 0.68 - f * 0.05;
      // Curved pearl balcony slab
      pearl.push(xform(new THREE.CylinderGeometry(rx, rx * 1.03, 0.08, 18), { ty: y, sz: rz / rx }));
      // Recessed deep-azure window band
      glass.push(xform(new THREE.CylinderGeometry(rx * 0.84, rx * 0.84, 0.24, 16), { ty: y + 0.16, sz: rz / rx }));
      // Warm interior amber window glow accent strip
      gold.push(xform(new THREE.TorusGeometry(rx * 0.86, 0.015, 4, 18), { rx: Math.PI / 2, ty: y + 0.14, sz: rz / rx }));
      // Balcony planter greenery rim
      foliage.push(xform(new THREE.TorusGeometry(rx * 0.96, 0.036, 5, 16, Math.PI * 1.35), {
        rx: Math.PI / 2,
        ty: y + 0.07,
        ry: f * 0.55,
        sz: rz / rx,
      }));
    }
    // Sculpted pearl roof crown + penthouse halo
    pearl.push(xform(new THREE.CylinderGeometry(0.56, 0.64, 0.10, 16), { ty: 0.08 + floors * 0.34, sz: 0.68 }));
    gold.push(xform(new THREE.TorusGeometry(0.58, 0.016, 5, 18), { rx: Math.PI / 2, ty: 0.14 + floors * 0.34, sz: 0.68 }));

    archetypes.Arch_BalconyResidence = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, glass), kind: 'glass' },
      { geometry: mergeBufferGeos(THREE, foliage), kind: 'foliage' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 18. Arch_SuspensionBridge: Slender Oceanic Pearl-and-Gold Cable-Stayed Sky Bridge
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const platinum = [];
    const gold = [];

    // Ultra-slender elevated pearl-platinum light deck spanning X in [-2.8, +2.8]
    platinum.push(xform(new THREE.BoxGeometry(5.60, 0.055, 0.38), { ty: 0.44 }));
    pearl.push(xform(new THREE.BoxGeometry(5.64, 0.042, 0.48), { ty: 0.39 }));
    for (const sz of [-0.21, 0.21]) {
      gold.push(xform(new THREE.BoxGeometry(5.60, 0.024, 0.018), { ty: 0.48, tz: sz }));
    }

    // Twin slender curved pearl pylons at X = -1.35 and +1.35
    for (const px of [-1.35, 1.35]) {
      for (const pz of [-0.24, 0.24]) {
        pearl.push(xform(new THREE.CylinderGeometry(0.036, 0.072, 2.25, 8), { tx: px, ty: 1.12, tz: pz }));
      }
      pearl.push(xform(new THREE.BoxGeometry(0.10, 0.07, 0.52), { tx: px, ty: 1.72 }));
      gold.push(xform(new THREE.TorusGeometry(0.26, 0.018, 5, 16, Math.PI), { tx: px, ty: 2.22, ry: Math.PI / 2 }));

      for (const dir of [-1, 1]) {
        for (let k = 1; k <= 3; k += 1) {
          const deckX = px + dir * (k * 0.42);
          for (const pz of [-0.20, 0.20]) {
            const p0 = new THREE.Vector3(px, 2.12 - k * 0.09, pz);
            const p1 = new THREE.Vector3(deckX, 0.47, pz);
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
    const water = [];
    const gold = [];

    // Levitating circular pearl basin & azure mirror pool at ty = 1.45
    pearl.push(xform(new THREE.CylinderGeometry(1.18, 0.72, 0.16, 24), { ty: 1.42 }));
    water.push(xform(new THREE.CylinderGeometry(1.02, 1.02, 0.06, 24), { ty: 1.50 }));
    gold.push(xform(new THREE.TorusGeometry(1.12, 0.025, 6, 28), { rx: Math.PI / 2, ty: 1.52 }));

    // Dual tilted interlocking pearl-silk halo rings embracing the sanctuary
    pearl.push(xform(new THREE.TorusGeometry(1.42, 0.065, 8, 32), { rx: 0.48, rz: 0.32, ty: 1.85 }));
    pearl.push(xform(new THREE.TorusGeometry(1.16, 0.052, 8, 28), { rx: -0.52, rz: -0.36, ty: 1.92 }));

    // Central suspended golden quasicrystal core (octahedral wireframe + glowing singularity)
    gold.push(xform(new THREE.OctahedronGeometry(0.24, 0), { ty: 2.05 }));
    gold.push(xform(new THREE.TorusGeometry(0.46, 0.016, 5, 20), { rx: Math.PI / 2, ty: 2.05 }));
    gold.push(xform(new THREE.TorusGeometry(0.46, 0.016, 5, 20), { ry: Math.PI / 3, ty: 2.05 }));

    archetypes.Arch_FloatingSanctuary = [
      { geometry: mergeBufferGeos(THREE, pearl), kind: 'pearl' },
      { geometry: mergeBufferGeos(THREE, water), kind: 'water' },
      { geometry: mergeBufferGeos(THREE, gold), kind: 'gold' },
    ];
  }

  // ---------------------------------------------------------------------------
  // 20. Arch_MonolithSpire: Ultra-Slender Sculptural Pearl-Silk Monolith Sky Spire
  // Solitary monumental spire at select harmonic crossings (zero urban clutter)
  // ---------------------------------------------------------------------------
  {
    const pearl = [];
    const glass = [];
    const gold = [];

    // Slender deep-sapphire glass inner needle
    glass.push(xform(new THREE.CylinderGeometry(0.055, 0.24, 4.90, 9), { ty: 2.45 }));

    // Three graceful swept pearl-silk wings converging to a razor sky needle
    for (let k = 0; k < 3; k += 1) {
      const baseA = (k / 3) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 6; s += 1) {
        const u = s / 6;
        const a = baseA + u * 0.45;
        const r = 0.42 * (1 - 0.84 * Math.pow(u, 1.15));
        pts.push(new THREE.Vector3(Math.cos(a) * r, u * 5.25, Math.sin(a) * r));
      }
      pearl.push(createAeroRibbonGeometry(THREE, pts, {
        tubularSegments: 16,
        width: 0.14,
        thickness: 0.042,
        taperEnds: 0.18,
        radialSegments: 6,
      }));
    }

    // Twin delicate floating golden halo rings + champagne apex spire
    gold.push(xform(new THREE.TorusGeometry(0.32, 0.016, 5, 20), { rx: Math.PI / 2, ty: 2.10 }));
    gold.push(xform(new THREE.TorusGeometry(0.22, 0.014, 5, 18), { rx: Math.PI / 2, ty: 3.65 }));
    gold.push(xform(new THREE.CylinderGeometry(0.008, 0.032, 1.45, 6), { ty: 5.38 }));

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

  // 4. Grand Central Sanctum Ceremonial Dais & 6 Radial Sky-Arches (225.9 km, theta = 0)
  const sanctumGroup = new THREE.Group();
  sanctumGroup.position.set(R_IN, kmToAx(225.9), 0);
  sanctumGroup.quaternion.setFromUnitVectors(upVec, new THREE.Vector3(-1, 0, 0));

  const daisOuter = new THREE.Mesh(
    xform(new THREE.CylinderGeometry(6.8, 7.6, 0.22, 48), { ty: 0.04 }),
    materials.pearl,
  );
  const daisInner = new THREE.Mesh(
    xform(new THREE.CylinderGeometry(4.4, 4.9, 0.20, 36), { ty: 0.16 }),
    materials.platinum,
  );
  const daisGoldA = new THREE.Mesh(
    xform(new THREE.TorusGeometry(6.85, 0.045, 6, 48), { rx: Math.PI / 2, ty: 0.16 }),
    materials.gold,
  );
  const daisGoldB = new THREE.Mesh(
    xform(new THREE.TorusGeometry(4.45, 0.036, 6, 40), { rx: Math.PI / 2, ty: 0.27 }),
    materials.gold,
  );
  sanctumGroup.add(daisOuter, daisInner, daisGoldA, daisGoldB);

  // 6 ceremonial sweeping pearl-silk radial sky-arches radiating from the Central Sanctum dais
  const radialPearl = [];
  const radialGold = [];
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts = [];
    for (let s = 0; s <= 12; s += 1) {
      const u = s / 12;
      const r = 4.6 + u * 5.6;
      const y = 0.20 + 1.55 * Math.sin(u * Math.PI);
      pts.push(new THREE.Vector3(ca * r, y, sa * r));
    }
    radialPearl.push(createAeroRibbonGeometry(THREE, pts, {
      tubularSegments: 16,
      width: 0.36,
      thickness: 0.075,
      taperEnds: 0.58,
      radialSegments: 6,
    }));
    const gPts = pts.map((p) => new THREE.Vector3(p.x, p.y + 0.048, p.z));
    radialGold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts), 14, 0.016, 4, false));
  }
  sanctumGroup.add(
    new THREE.Mesh(mergeBufferGeos(THREE, radialPearl), materials.pearl),
    new THREE.Mesh(mergeBufferGeos(THREE, radialGold), materials.gold),
  );
  infraGroup.add(sanctumGroup);

  ringRoot.add(infraGroup);
  return {
    infraGroup,
    pylonCount: pylonMatrices.length,
    viaductCount: axialViaductAngles.length,
    spineCount: spineBandsKm.length,
  };
}
