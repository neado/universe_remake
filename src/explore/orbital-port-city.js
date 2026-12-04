/**
 * Sci-fi arcology city instantiation, 1024px facade PBR atlas, PMREM orbital env,
 * and Fresnel segmented glazing for the biosphere habitat module.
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

  // Left half (u: 0..512): Pearlescent composite ceramic + champagne titanium trim.
  mCtx.fillStyle = '#dfe4eb';
  mCtx.fillRect(0, 0, 512, size);
  rCtx.fillStyle = '#575757'; // ~0.34 roughness
  rCtx.fillRect(0, 0, 512, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Right half (u: 512..1024): Reflective blue-cyan glass curtain wall + titanium mullions.
  mCtx.fillStyle = '#183752';
  mCtx.fillRect(512, 0, 512, size);
  rCtx.fillStyle = '#1f1f1f'; // ~0.12 glossy glass
  rCtx.fillRect(512, 0, 512, size);
  bCtx.fillStyle = '#686868';
  bCtx.fillRect(512, 0, 512, size);

  // Ceramic terrace floors, champagne titanium waistbands & warm under-eave strips.
  for (let y = 0; y < size; y += 64) {
    // Champagne titanium waistband
    mCtx.fillStyle = '#b4a895';
    mCtx.fillRect(0, y, 512, 10);
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, y, 512, 10);
    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(0, y, 512, 10);

    // Subtle recessed window band under terrace eaves
    mCtx.fillStyle = '#203245';
    mCtx.fillRect(0, y + 12, 512, 16);
    rCtx.fillStyle = '#242424';
    rCtx.fillRect(0, y + 12, 512, 16);
    for (let x = 8; x < 504; x += 24) {
      if (rnd() < 0.30) continue; // ~30% unlit rhythm
      eCtx.fillStyle = rnd() < 0.85 ? '#ffd488' : '#bceeff';
      eCtx.fillRect(x, y + 16, 16, 8);
    }
    // Panel vertical seams
    mCtx.fillStyle = '#aeb6c2';
    for (let x = 0; x < 512; x += 64) {
      mCtx.fillRect(x, y, 2, 64);
      bCtx.fillRect(x, y, 2, 64);
    }
  }

  // Curtain-wall mullions & 3000K / 6500K window grid on right half.
  for (let y = 0; y < size; y += 32) {
    mCtx.fillStyle = '#8b96a6';
    mCtx.fillRect(512, y, 512, 4);
    rCtx.fillStyle = '#525252';
    rCtx.fillRect(512, y, 512, 4);
    bCtx.fillStyle = '#c4c4c4';
    bCtx.fillRect(512, y, 512, 4);

    const isTechFloor = y % 256 === 0;
    for (let x = 520; x < 1016; x += 16) {
      if ((x - 512) % 64 === 0) {
        mCtx.fillStyle = '#9aa3b0';
        mCtx.fillRect(x - 2, y, 3, 32);
      }
      if (rnd() < 0.30) continue; // ~30% dark windows
      if (isTechFloor && rnd() < 0.55) {
        eCtx.fillStyle = '#9be8ff'; // 6500K cool accent
        eCtx.fillRect(x + 2, y + 10, 10, 4);
      } else {
        eCtx.fillStyle = rnd() < 0.88 ? '#ffd384' : '#ffe8b8'; // 3000K warm gold
        eCtx.fillRect(x + 2, y + 8, 9, 14);
      }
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

  // Deep space zenith -> subtle horizon glow -> azure planetary bounce below
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#040814');
  grad.addColorStop(0.45, '#0b182e');
  grad.addColorStop(0.55, '#1b4b7a');
  grad.addColorStop(0.75, '#2b6cb0');
  grad.addColorStop(1.0, '#133154');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Warm solar highlight lobe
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
        float spec = pow(max(dot(N, H), 0.0), 72.0) * 0.45;
        vec3 col = mix(vec3(0.45, 0.72, 0.90), vec3(0.78, 0.92, 1.0), fresnel) + vec3(1.0, 0.95, 0.86) * spec;
        float alpha = clamp(0.06 + fresnel * 0.42 + spec * 0.55, 0.05, 0.62);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createTreeCanopyGeometry(THREE) {
  const base = new THREE.IcosahedronGeometry(0.42, 1);
  const pos = base.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wobble = 1.0 + 0.18 * Math.sin(x * 7.0 + z * 5.0);
    pos.setXYZ(i, x * wobble, y * 0.85 + 0.36, z * wobble);
  }
  base.computeVertexNormals();
  return base;
}

export function populateOrbitalPortCity({
  THREE,
  complex,
  model,
  oc,
  axThree,
  tSideA,
  tSideB,
  facadeAtlas,
  animatedObjects,
}) {
  const protoGroup = model.getObjectByName('Port_CityPrototypes');
  const prototypes = {};
  if (protoGroup) {
    protoGroup.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const g = child.geometry.clone();
        g.computeBoundingBox();
        prototypes[child.name] = g;
      }
    });
    protoGroup.visible = false;
    if (protoGroup.parent) protoGroup.parent.remove(protoGroup);
  }

  const cityMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: facadeAtlas.map,
    roughnessMap: facadeAtlas.roughnessMap,
    bumpMap: facadeAtlas.bumpMap,
    bumpScale: 0.03,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: facadeAtlas.emissiveMap,
    emissiveIntensity: 0.78,
    metalness: 0.42,
    roughness: 0.45,
    envMapIntensity: 1.15,
  });

  const pavilionMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    map: facadeAtlas.map,
    emissive: new THREE.Color(0xffdfa6),
    emissiveIntensity: 0.32,
    metalness: 0.25,
    roughness: 0.28,
    envMapIntensity: 1.2,
  });

  const fallbackGeo = new THREE.CylinderGeometry(0.32, 0.48, 1.4, 8);
  fallbackGeo.translate(0, 0.7, 0);
  fallbackGeo.computeBoundingBox();

  const protoNames = [
    'Proto_ArchA_TerraceVilla',
    'Proto_ArchB_WingTower',
    'Proto_ArchC_GridDome',
    'Proto_ArchD_TwinBridge',
    'Proto_ArchE_WaterfrontPier',
    'Proto_ArchF_RelaySpire',
  ];

  // Collect per-prototype instance matrices across 3 terrace strips x 6 bays.
  // Hard clearance rule: all buildings & spire tips strictly stay at r >= 25.8
  // (keeping >= 1.8 units clear of the R = 24.0 central navigable corridor).
  const HARD_MIN_RADIUS = 25.8;
  const buckets = Object.fromEntries(protoNames.map((n) => [n, []]));
  const rnd = createSeededRng(20261204);
  const upVec = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();

  const pushInstance = (name, axPos, angle, baseR, sx, sy, sz, yawSpin = 0) => {
    const geom = prototypes[name] || fallbackGeo;
    const bb = geom.boundingBox;
    const protoH = Math.max(0.25, bb.max.y - bb.min.y);
    const maxAllowedH = Math.max(0.35, baseR - HARD_MIN_RADIUS);
    const clampedSy = Math.min(sy, maxAllowedH / protoH);

    const radDir = tSideA.clone().multiplyScalar(Math.cos(angle)).addScaledVector(tSideB, Math.sin(angle));
    const tanDir = tSideA.clone().multiplyScalar(-Math.sin(angle)).addScaledVector(tSideB, Math.cos(angle));
    const inward = radDir.clone().negate();

    const pos = oc.clone().addScaledVector(axThree, axPos).addScaledVector(radDir, baseR - bb.min.y * clampedSy);
    dummy.position.copy(pos);
    dummy.quaternion.setFromUnitVectors(upVec, inward);
    dummy.rotateOnAxis(upVec, yawSpin);
    dummy.scale.set(sx, clampedSy, sz);
    dummy.updateMatrix();
    buckets[name].push(dummy.matrix.clone());
  };

  for (let strip = 0; strip < 3; strip += 1) {
    const stripAngle = 0.52 + strip * ((Math.PI * 2) / 3) + 0.44;
    for (let bay = 0; bay < 6; bay += 1) {
      const near = 23.0 + bay * 16.4;
      const far = near + 13.3;

      // Zone 1: Waterfront Piers (Arch-E, 6 per bay x 18 = 108)
      for (let i = 0; i < 6; i += 1) {
        const axPos = near + 1.2 + (i + 0.35 * rnd()) * ((far - near - 2.4) / 6);
        const ang = stripAngle + 0.64 + rnd() * 0.05;
        pushInstance('Proto_ArchE_WaterfrontPier', axPos, ang, 33.42, 1.15 + rnd() * 0.4, 0.9 + rnd() * 0.35, 1.1 + rnd() * 0.4, 0);
      }

      // Zone 2: Mid-Terrace Villas & Grid Domes (Arch-A: 12/bay = 216, Arch-C: 6/bay = 108)
      for (let i = 0; i < 12; i += 1) {
        const axPos = near + 0.9 + rnd() * (far - near - 1.8);
        const ang = stripAngle + 0.16 + rnd() * 0.44;
        const baseR = ang < stripAngle + 0.46 ? 33.05 : 33.42;
        const sc = 1.05 + rnd() * 0.65;
        pushInstance('Proto_ArchA_TerraceVilla', axPos, ang, baseR, sc, 0.95 + rnd() * 0.65, sc, rnd() * Math.PI * 2);
      }
      for (let i = 0; i < 6; i += 1) {
        const axPos = near + 1.4 + rnd() * (far - near - 2.8);
        const ang = stripAngle + 0.22 + rnd() * 0.38;
        const baseR = ang < stripAngle + 0.46 ? 33.05 : 33.42;
        const sc = 1.0 + rnd() * 0.55;
        pushInstance('Proto_ArchC_GridDome', axPos, ang, baseR, sc, 0.9 + rnd() * 0.55, sc, rnd() * Math.PI * 2);
      }

      // Zone 3: Highland / Bay-Edge Towers, Twin Bridges & Relay Spires
      // (Arch-B: 7/bay = 126, Arch-D: 5/bay = 90, Arch-F: 4/bay = 72 -> Total 720 buildings)
      for (let i = 0; i < 7; i += 1) {
        const axPos = near + 1.0 + rnd() * (far - near - 2.0);
        const ang = stripAngle + 0.04 + rnd() * 0.22;
        const sc = 1.15 + rnd() * 0.55;
        pushInstance('Proto_ArchB_WingTower', axPos, ang, 33.20, sc, 1.35 + rnd() * 0.85, sc, rnd() * Math.PI * 2);
      }
      for (let i = 0; i < 5; i += 1) {
        const axPos = near + 1.2 + rnd() * (far - near - 2.4);
        const ang = stripAngle + 0.08 + rnd() * 0.24;
        const sc = 1.15 + rnd() * 0.5;
        pushInstance('Proto_ArchD_TwinBridge', axPos, ang, 33.20, sc, 1.25 + rnd() * 0.8, sc, rnd() * Math.PI);
      }
      for (let i = 0; i < 4; i += 1) {
        const axPos = i < 2 ? near + 0.7 + rnd() * 1.4 : far - 2.1 + rnd() * 1.4;
        const ang = stripAngle + 0.06 + rnd() * 0.34;
        const sc = 1.0 + rnd() * 0.45;
        pushInstance('Proto_ArchF_RelaySpire', axPos, ang, 33.25, sc, 1.35 + rnd() * 0.75, sc, rnd() * Math.PI * 2);
      }
    }
  }

  let totalBuildings = 0;
  for (const name of protoNames) {
    const matrices = buckets[name];
    totalBuildings += matrices.length;
    const geom = prototypes[name] || fallbackGeo;
    const inst = new THREE.InstancedMesh(geom, cityMat, matrices.length);
    for (let i = 0; i < matrices.length; i += 1) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    complex.add(inst);
  }

  // Hero Landmarks: 3 White Conical Atrium Pavilions + 12 Parabolic Maglev Skybridges
  const pavGeo = prototypes.Hero_AtriumPavilion || fallbackGeo;
  const pavInst = new THREE.InstancedMesh(pavGeo, pavilionMat, 3);
  const bridgeGeo = prototypes.Hero_MaglevSkybridge || fallbackGeo;
  const bridgeInst = new THREE.InstancedMesh(bridgeGeo, cityMat, 12);
  let bridgeIdx = 0;

  for (let strip = 0; strip < 3; strip += 1) {
    const stripAngle = 0.52 + strip * ((Math.PI * 2) / 3) + 0.44;
    // Central Atrium Pavilion in bay 2
    const pavAx = 23.0 + 2 * 16.4 + 6.65;
    const pavAng = stripAngle + 0.50;
    const pavRad = tSideA.clone().multiplyScalar(Math.cos(pavAng)).addScaledVector(tSideB, Math.sin(pavAng));
    const pavR = 32.9;
    const pavH = Math.max(0.5, pavGeo.boundingBox.max.y - pavGeo.boundingBox.min.y);
    const pavScale = Math.min(2.15, (pavR - HARD_MIN_RADIUS) / pavH);
    dummy.position.copy(oc).addScaledVector(axThree, pavAx).addScaledVector(pavRad, pavR);
    dummy.quaternion.setFromUnitVectors(upVec, pavRad.clone().negate());
    dummy.scale.set(2.15, pavScale, 2.15);
    dummy.updateMatrix();
    pavInst.setMatrixAt(strip, dummy.matrix);

    // Maglev Skybridges spanning canal in bays 1..4
    for (const bay of [1, 2, 3, 4]) {
      const bAx = 23.0 + bay * 16.4 + 6.55;
      const bAng = stripAngle + 0.78;
      const bRad = tSideA.clone().multiplyScalar(Math.cos(bAng)).addScaledVector(tSideB, Math.sin(bAng));
      const bTan = tSideA.clone().multiplyScalar(-Math.sin(bAng)).addScaledVector(tSideB, Math.cos(bAng));
      dummy.position.copy(oc).addScaledVector(axThree, bAx).addScaledVector(bRad, 33.15);
      const basisMat = new THREE.Matrix4().makeBasis(bTan, bRad.clone().negate(), axThree);
      dummy.quaternion.setFromRotationMatrix(basisMat);
      dummy.scale.set(2.2, 1.4, 1.5);
      dummy.updateMatrix();
      bridgeInst.setMatrixAt(bridgeIdx++, dummy.matrix);
    }
  }
  pavInst.instanceMatrix.needsUpdate = true;
  bridgeInst.instanceMatrix.needsUpdate = true;
  complex.add(pavInst);
  complex.add(bridgeInst);

  // 1,350 Tri-Color Tree Canopies (Deep Pine, Lush Broadleaf, Cherry Blossom Pink)
  const treeCount = 1350;
  const treeGeo = createTreeCanopyGeometry(THREE);
  const treeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04,
  });
  const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
  const palette = [
    new THREE.Color(0x1e5631),
    new THREE.Color(0x3f8f29),
    new THREE.Color(0x63b346),
    new THREE.Color(0xf2a7c3),
  ];
  for (let ti = 0; ti < treeCount; ti += 1) {
    const strip = ti % 3;
    const bay = Math.floor(ti / 3) % 6;
    const stripAngle = 0.52 + strip * ((Math.PI * 2) / 3) + 0.44;
    const near = 23.0 + bay * 16.4;
    const axPos = near + 0.5 + rnd() * 12.3;
    const ang = stripAngle + 0.08 + rnd() * 0.58;
    const baseR = ang < stripAngle + 0.48 ? 32.88 : 33.32;
    const radDir = tSideA.clone().multiplyScalar(Math.cos(ang)).addScaledVector(tSideB, Math.sin(ang));
    dummy.position.copy(oc).addScaledVector(axThree, axPos).addScaledVector(radDir, baseR);
    dummy.quaternion.setFromUnitVectors(upVec, radDir.clone().negate());
    const s = 0.65 + rnd() * 0.85;
    dummy.scale.set(s, s * (0.85 + rnd() * 0.45), s);
    dummy.updateMatrix();
    treeInst.setMatrixAt(ti, dummy.matrix);
    const colPick = rnd() < 0.18 ? palette[3] : palette[Math.floor(rnd() * 3)];
    treeInst.setColorAt(ti, colPick);
  }
  treeInst.instanceMatrix.needsUpdate = true;
  if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
  complex.add(treeInst);

  // 100 Micro Maglev Shuttle Light Streaks gliding along waterfront & skybridge lanes (r >= 31.8)
  const shuttleCount = 100;
  const shuttleGeo = new THREE.BoxGeometry(0.14, 0.10, 0.52);
  const shuttleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shuttleInst = new THREE.InstancedMesh(shuttleGeo, shuttleMat, shuttleCount);
  const shuttleTracks = [];
  for (let si = 0; si < shuttleCount; si += 1) {
    const strip = si % 3;
    const stripAngle = 0.52 + strip * ((Math.PI * 2) / 3) + 0.44;
    const isWarm = si % 2 === 0;
    shuttleInst.setColorAt(si, new THREE.Color(isWarm ? 0xffd47a : 0x7de2ff));
    shuttleTracks.push({
      stripAngle,
      laneAng: stripAngle + (isWarm ? 0.65 : 0.71) + (rnd() - 0.5) * 0.03,
      laneR: 32.2 + rnd() * 0.55,
      phase: rnd(),
      speed: (isWarm ? 1 : -1) * (0.045 + rnd() * 0.04),
    });
  }
  if (shuttleInst.instanceColor) shuttleInst.instanceColor.needsUpdate = true;
  complex.add(shuttleInst);

  const shuttleTime = { value: 0 };
  animatedObjects.push({
    set value(t) {
      shuttleTime.value = t;
      for (let si = 0; si < shuttleCount; si += 1) {
        const tr = shuttleTracks[si];
        const frac = (((tr.phase + t * tr.speed) % 1) + 1) % 1;
        const axPos = 23.0 + frac * 96.0;
        const radDir = tSideA.clone().multiplyScalar(Math.cos(tr.laneAng)).addScaledVector(tSideB, Math.sin(tr.laneAng));
        dummy.position.copy(oc).addScaledVector(axThree, axPos).addScaledVector(radDir, tr.laneR);
        const fwd = axThree.clone().multiplyScalar(tr.speed >= 0 ? 1 : -1);
        const basisMat = new THREE.Matrix4().makeBasis(
          tSideA.clone().multiplyScalar(-Math.sin(tr.laneAng)).addScaledVector(tSideB, Math.cos(tr.laneAng)),
          radDir.clone().negate(),
          fwd,
        );
        dummy.quaternion.setFromRotationMatrix(basisMat);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        shuttleInst.setMatrixAt(si, dummy.matrix);
      }
      shuttleInst.instanceMatrix.needsUpdate = true;
    },
    get value() {
      return shuttleTime.value;
    },
  });

  return { totalBuildings, treeCount, shuttleCount };
}
