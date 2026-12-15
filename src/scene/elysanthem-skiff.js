import * as THREE from 'three';
import { ELYSANTHEM_PALETTE } from './elysanthem-palette.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CORE_Y = 1.15;
const CORE_Z = 2.48;

// z, half-span, midline, dorsal rise, keel depth, wing dihedral
const HULL = [
  [-3.58, .027, .22, .021, .018, 0],
  [-3.28, .29, .21, .116, .083, 0],
  [-2.78, .56, .19, .252, .146, .016],
  [-2.12, .80, .17, .363, .188, .034],
  [-1.38, 1.45, .16, .423, .213, .092],
  [-.63, 2.44, .135, .405, .222, .166],
  [.10, 3.37, .11, .336, .219, .258],
  [.80, 3.86, .105, .290, .205, .331],
  [1.02, 3.92, .103, .269, .199, .331],
  [1.29, 3.68, .097, .247, .190, .293],
  [1.65, 2.84, .084, .233, .199, .206],
  [2.16, 2.19, .080, .220, .214, .108],
  [2.66, 1.81, .087, .190, .183, .043],
  [3.04, 1.27, .102, .151, .122, .012],
  [3.21, .023, .112, .040, .032, 0],
];

// The glass closes below the dorsal surface so only the raised glazing and its lip are exposed.
const CANOPY = [
  [-2.86, .018, .348, .008, .065],
  [-2.55, .202, .398, .12, .135],
  [-2.13, .365, .490, .205, .193],
  [-1.61, .495, .512, .345, .212],
  [-1.04, .547, .498, .433, .221],
  [-.46, .526, .435, .427, .214],
  [.13, .406, .347, .300, .185],
  [.65, .253, .266, .210, .130],
  [1.02, .015, .218, .030, .057],
];

function profile(stations, u) {
  const step = u * (stations.length - 1);
  const i = Math.min(Math.floor(step), stations.length - 2);
  const t = step - i;
  const b = stations[i];
  const c = stations[i + 1];
  const a = stations[Math.max(i - 1, 0)];
  const d = stations[Math.min(i + 2, stations.length - 1)];
  return b.map((b0, j) => {
    const c0 = c[j];
    if (j === 0) return THREE.MathUtils.lerp(b0, c0, t);
    return b0 + .5 * t * (c0 - a[j] + t * (
      2 * a[j] - 5 * b0 + 4 * c0 - d[j] + t * (3 * (b0 - c0) + d[j] - a[j])
    ));
  });
}

function airfoilPoint(stations, u, angle, xOrigin = 0) {
  const [z, width, mid, dorsal, keel, dihedral = 0] = profile(stations, u);
  const lateral = Math.cos(angle);
  const vertical = Math.sin(angle);
  const roundness = stations === HULL ? .22 + .78 * Math.pow(Math.abs(vertical), 3.6) : 1;
  return V(xOrigin + width * lateral,
    mid + Math.pow(Math.abs(lateral), 2.4) * dihedral + vertical * roundness * (vertical > 0 ? dorsal : keel), z);
}

// All rounds advance counterclockwise looking down the path. A single mesh carries
// both wing tips, upper and lower skin, plus end caps.
function closedSweep(segments, sides, at, region = () => 0) {
  const positions = [];
  const faces = [[], []];
  const roundVertices = (segments + 1) * sides;
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < sides; j++) positions.push(...at(i / segments, j / sides * TAU).toArray());
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + (j + 1) % sides;
      const c = b + sides;
      const d = a + sides;
      faces[region(j)].push(a, b, c, a, c, d);
    }
  }
  for (const [index, end] of [[0, 0], [roundVertices - sides, 1]]) {
    const center = V(0, 0, 0);
    for (let j = 0; j < sides; j++) center.add(at(end, j / sides * TAU));
    const cap = positions.length / 3;
    positions.push(...center.divideScalar(sides).toArray());
    for (let j = 0; j < sides; j++) {
      const a = index + j;
      const b = index + (j + 1) % sides;
      faces[0].push(cap, end ? a : b, end ? b : a);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces.flat());
  if (faces[1].length) {
    geometry.addGroup(0, faces[0].length, 0);
    geometry.addGroup(faces[0].length, faces[1].length, 1);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addMesh(group, geometry, material, name) {
  const model = new THREE.Mesh(geometry, material);
  model.name = name;
  model.castShadow = true;
  model.receiveShadow = true;
  group.add(model);
  return model;
}

function piping(group, points, radius, material, name) {
  const path = new THREE.CatmullRomCurve3(points);
  return addMesh(group, new THREE.TubeGeometry(path, points.length * 2, radius, 6, false), material, name);
}

function hullTrim(stations, side, start, end, angleAt) {
  return Array.from({ length: 36 }, (_, i) => {
    const t = i / 35;
    const angle = angleAt(t);
    const p = airfoilPoint(stations, THREE.MathUtils.lerp(start, end, t), side === 1 ? angle : Math.PI - angle);
    p.y += .012;
    return p;
  });
}

function petalFrame(index, layer, t) {
  const phase = Math.PI / 2 + index * TAU / 3;
  const centerAt = (u) => {
    const wave = Math.sin(Math.PI * u);
    const radius = .59 + .79 * Math.pow(Math.max(0, wave), .84) + .079 * u + layer * .17;
    const theta = phase - .83 + 1.74 * u + layer * .105;
    const x = radius * 1.37 * Math.cos(theta);
    const y = radius * .70 * Math.sin(theta);
    return V(x, CORE_Y + y, CORE_Z - .88 * y + .32 * (u - .5) - layer * .21);
  };
  const center = centerAt(t);
  const tangent = centerAt(t + .001).sub(centerAt(t - .001)).normalize();
  const radial = V(center.x / 1.37, (center.y - CORE_Y) / .70, -.54 * (center.y - CORE_Y));
  const twist = .53 * Math.sin(TAU * t - .42) + layer * .15;
  const across = radial.addScaledVector(tangent, -radial.dot(tangent)).normalize().applyAxisAngle(tangent, twist);
  const normal = tangent.clone().cross(across).normalize();
  const taper = Math.pow(Math.sin(Math.PI * t), .61);
  return {
    center, across, normal,
    width: .021 + (layer ? .119 : .237) * taper,
    thickness: .010 + (layer ? .027 : .049) * taper,
  };
}

function addCrown(root, pearl, coldPearl, gold, goldShadow) {
  for (let i = 0; i < 3; i++) {
    for (let layer = 0; layer < 2; layer++) {
      const frames = Array.from({ length: 49 }, (_, j) => petalFrame(i, layer, j / 48));
      const geometry = closedSweep(48, 12, (t, angle) => {
        const { center, across, normal, width, thickness } = frames[Math.round(t * 48)];
        return center.clone().addScaledVector(across, width * Math.cos(angle))
          .addScaledVector(normal, thickness * Math.sin(angle));
      });
      addMesh(root, geometry, layer ? coldPearl : pearl, `ElysanthemPetal${i + 1}Layer${layer + 1}`);
      for (const edge of [-1, 1]) {
        const points = frames.filter((_, j) => j % 2 === 0).map(({ center, across, width }) =>
          center.clone().addScaledVector(across, edge * width * .99));
        piping(root, points, layer ? .011 : .018, layer ? goldShadow : gold, 'CrownChampagneEdge');
      }
    }
  }
}

function starGeometry() {
  const positions = [];
  const colors = [];
  const bright = new THREE.Color('#d3ffff');
  const teal = new THREE.Color('#29c8fc');
  const deep = new THREE.Color('#113f9b');
  const colorFor = (p) => p.length() < .37 ? deep : (Math.abs(p.x * p.y * p.z) > .015 ? bright : teal);
  const triangle = (a, b, c, brightness) => {
    for (const p of [a, b, c]) {
      positions.push(...p.toArray());
      colors.push(...colorFor(p).clone().multiplyScalar(brightness).toArray());
    }
  };
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const axes = [V(.51 * x, 0, 0), V(0, .51 * y, 0), V(0, 0, .51 * z)];
    if (x * y * z < 0) [axes[1], axes[2]] = [axes[2], axes[1]];
    const direction = V(x, y, z).normalize();
    const peak = direction.clone().multiplyScalar(.63);
    const facets = axes.map((p) => p.clone().lerp(direction.clone().multiplyScalar(.17), .53));
    for (let side = 0; side < 3; side++) {
      const next = (side + 1) % 3;
      triangle(axes[side], axes[next], facets[next], .85 - side * .10);
      triangle(axes[side], facets[next], facets[side], .85 - side * .10);
      triangle(facets[side], facets[next], peak, 1.25 - side * .27);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const NACELLE = [
  [.72, .026, -.015, .025, .019],
  [1.05, .173, -.02, .126, .121],
  [1.47, .283, -.058, .217, .210],
  [1.98, .324, -.047, .263, .245],
  [2.51, .305, -.028, .271, .237],
  [2.97, .293, -.013, .270, .238],
  [3.28, .285, -.012, .248, .226],
  [3.40, .224, -.010, .190, .175],
];

// Geometry references for related surface models. Keep the flight assembly intact.
export { closedSweep as skiffSweep, starGeometry as skiffStar };
export function skiffPetalFrame(index, layer, t) {
  const f = petalFrame(index, layer, t);
  f.center.y -= CORE_Y;
  f.center.z -= CORE_Z;
  return f;
}

// Separate instances keep disposal and runtime lighting independent across models.
// 严格对齐新版双弧星港（Twin-Arc Starport）四色材质规范（冷珠白陶瓷 / 深海蓝玻璃 / 高光香槟细金 / 暖琥珀微灯）
export function createSkiffFinishes() {
  const pearl = new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.pearlColor,
    emissive: ELYSANTHEM_PALETTE.pearlEmissive,
    emissiveIntensity: 0.24,
    roughness: 0.24,
    metalness: 0.14,
    clearcoat: 0.68,
    clearcoatRoughness: 0.14,
  });
  const coldPearl = new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.coldPearlColor,
    emissive: '#1e3450',
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.22,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.goldColor,
    emissive: ELYSANTHEM_PALETTE.goldEmissive,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.82,
  });
  const goldShadow = new THREE.MeshStandardMaterial({
    color: '#c47f34',
    emissive: '#311806',
    emissiveIntensity: 0.24,
    roughness: 0.26,
    metalness: 0.78,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: ELYSANTHEM_PALETTE.subframeColor,
    roughness: 0.28,
    metalness: 0.44,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: ELYSANTHEM_PALETTE.azureGlassColor,
    emissive: ELYSANTHEM_PALETTE.azureGlassEmissive,
    emissiveIntensity: 0.42,
    roughness: 0.11,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const cyan = new THREE.MeshBasicMaterial({ color: ELYSANTHEM_PALETTE.guideCyanColor, toneMapped: false });
  const warm = new THREE.MeshBasicMaterial({ color: ELYSANTHEM_PALETTE.warmWindowColor, toneMapped: false });
  const hot = new THREE.MeshBasicMaterial({ color: '#d8fcff', toneMapped: false });
  return { pearl, coldPearl, gold, goldShadow, dark, glass, cyan, warm, hot };
}

// Three unchanged contact centres; only the exposed load path is remodelled.
// The blade takes its broad side/narrow lip from the carrier, but terminates
// at a replaceable wide shoe, not at a floating ring.
function addLandingSupports(gear, pearl, coldPearl, gold, dark) {
  const outerFace = closedSweep(12, 12, (t, a) => {
    const spread = Math.sin(Math.PI * t);
    return V(.057 + .084 * spread + (.073 + .040 * spread) * Math.cos(a),
      -.510 + .477 * t, .080 * (1 - t) - (.047 + .026 * spread) * Math.sin(a));
  });
  const shoe = closedSweep(24, 16, (t, a) => {
    const taper = Math.sin(Math.PI * t) ** .62;
    const edgeLift = .018 * (2 * t - 1) ** 4;
    return V((.027 + .170 * taper) * Math.cos(a),
      edgeLift + .043 * taper * Math.sin(a), -.314 + .628 * t);
  }, (j) => j >= 8 ? 1 : 0);

  for (const [x, z, yaw] of [[-.98, 1.35, Math.PI], [.98, 1.35, 0], [0, -2.38, Math.PI / 2]]) {
    // Matte visible piston, behind a wide pearl flexure instead of a second glowing tube.
    const leg = addMesh(gear, new THREE.CylinderGeometry(.066, .045, .415, 10), dark, 'LandingStrut');
    leg.position.set(x, -.319, z);
    const collar = addMesh(gear, new THREE.CylinderGeometry(.071, .060, .075, 12), gold, 'LandingStrutCollar');
    collar.position.set(x, -.453, z);
    const blade = addMesh(gear, outerFace, pearl, 'LandingSupportRibbon');
    blade.position.set(x, 0, z);
    blade.rotation.y = yaw;
    const foot = addMesh(gear, shoe, [coldPearl, dark], 'LandingContactPad');
    foot.position.set(x, -.537, z);
  }
}

export function createElysanthemSkiff(detail = 'full', billboardGlow) {
  const root = new THREE.Group();
  root.name = 'ElysanthemDescentSkiff';
  const { pearl, coldPearl, gold, goldShadow, dark, glass, cyan, hot } = createSkiffFinishes();

  const hull = closedSweep(70, 72, (t, angle) => airfoilPoint(HULL, t, angle),
    (j) => (j >= 40 && j < 68 ? 1 : 0));
  addMesh(root, hull, [pearl, coldPearl], 'ContinuousPearlWingbody');
  addMesh(root, closedSweep(42, 40, (t, angle) => airfoilPoint(CANOPY, t, angle)), glass, 'InsetPanoramicCanopy');

  for (const side of [-1, 1]) {
    piping(root, hullTrim(HULL, side, .045, .94, (t) => .82 - .59 * Math.sin(Math.PI * t)), .020, gold,
      'ChampagneWingFillet');
    piping(root, hullTrim(HULL, side, .32, .78, (t) => .095 + .12 * Math.sin(Math.PI * t)), .010, goldShadow,
      'WingtipEtch');
    piping(root, hullTrim(CANOPY, side, .045, .96, () => .32), .017, gold,
      'CockpitFlushBezel');

    const x = 1.51 * side;
    addMesh(root, closedSweep(30, 32, (t, angle) => airfoilPoint(NACELLE, t, angle, x)),
      pearl, 'IntegratedDriveNacelle');
    const profile = [[.15, .10], [.202, .10], [.245, .045], [.257, -.064], [.225, -.116], [.163, -.106], [.15, .10]];
    const nozzle = addMesh(root, new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 28),
      dark, 'RecessedIonNozzle');
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(x, -.009, 3.423);
    for (const [radius, section, material, offset] of [
      [.218, .018, gold, .068], [.151, .013, cyan, .079], [.083, .011, hot, .064],
    ]) {
      const ring = addMesh(root, new THREE.TorusGeometry(radius, section, 7, 36), material, 'IonNozzleAnnulus');
      ring.position.set(x, -.009, 3.423 + offset);
    }
    piping(root, [
      V(side * 1.76, .19, 2.65), V(side * 1.52, .30, 2.49), V(side * 1.25, .43, 2.29),
      V(side * 1.06, .54, 2.18), V(side * .97, .61, 2.22),
    ], .088, pearl, 'CrownWingRootBrace');
  }

  addCrown(root, pearl, coldPearl, gold, goldShadow);
  const heart = new THREE.Group();
  heart.name = 'SuspendedCyanStarHeart';
  heart.position.set(0, CORE_Y, CORE_Z);
  root.add(heart);
  const crystal = new THREE.Mesh(starGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  crystal.name = 'MultiAxisCrystalCore';
  heart.add(crystal);

  // Broken orbital rails leave the lobes and the core individually readable.
  for (const angle of [Math.PI / 6, Math.PI / 6 + TAU / 3, Math.PI / 6 + 2 * TAU / 3]) {
    const arc = addMesh(heart, new THREE.TorusGeometry(.56, .009, 5, 24, .91), cyan, 'CoreFieldArc');
    arc.rotation.set(.52, -.22, angle);
  }

  const gear = new THREE.Group();
  gear.name = 'LandingGear';
  root.add(gear);
  addLandingSupports(gear, pearl, coldPearl, gold, dark);

  const engines = [];
  let coreHalo;
  if (typeof billboardGlow === 'function') {
    for (const side of [-1, 1]) {
      const exhaust = billboardGlow('#63d5ff', .94, .82, .72);
      exhaust.position.set(side * 1.51, -.009, 3.55);
      exhaust.name = 'SkiffIonExhaust';
      root.add(exhaust);
      engines.push(exhaust);
    }
    coreHalo = billboardGlow('#2ba8ff', 1.38, 1.38, .72);
    coreHalo.position.set(0, CORE_Y, CORE_Z);
    coreHalo.name = 'CyanStarBloom';
    root.add(coreHalo);
  }

  root.userData.engines = engines;
  root.userData.setDetail = (nextDetail) => { gear.visible = nextDetail === 'full'; };
  root.userData.setDetail(detail);
  root.userData.animate = (timeSeconds, throttle01 = 0, reduced = false) => {
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
    const pulse = Math.sin(t * 2.2);
    const thrust = THREE.MathUtils.clamp(throttle01, 0, 1);
    heart.rotation.set(.16 + Math.sin(t * .42) * .12, .34 + t * (reduced ? .24 : .61), t * .12);
    heart.scale.setScalar(1 + pulse * (reduced ? .01 : .025));
    if (coreHalo) coreHalo.material.uniforms.uOpacity.value = .63 + pulse * (reduced ? .04 : .13);
    for (const exhaust of engines) exhaust.material.uniforms.uOpacity.value = .36 + thrust * .62;
  };
  return root;
}
