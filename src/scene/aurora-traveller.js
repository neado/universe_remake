import * as THREE from 'three';
import { createSkiffFinishes } from './elysanthem-skiff.js';
import { createPoseDriver } from './aurora-locomotion.js';
import { createSuitBadge } from './aurora-inlay.js';
import { seam, wrapFairing } from './aurora-suit-trim.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const THIGH = 0.395;
const SHIN = 0.425;
const HIP_HEIGHT = 0.90;
const SIDES = [-1, 1];

const finish = createSkiffFinishes();
const materials = {
  ceramic: finish.pearl,
  steel: finish.coldPearl,
  graphite: finish.dark,
  // 关节内衬对齐双弧星港深海蓝内壁基调，与冷珠白陶瓷和香槟细金形成统一文明质感
  flex: new THREE.MeshStandardMaterial({ color:'#14253a', roughness:.46, metalness:.24 }),
  joint: new THREE.MeshStandardMaterial({ color:'#38506b', roughness:.40, metalness:.28,
    emissive:'#132842', emissiveIntensity:.26 }),
  champagne: finish.gold,
  canopy: finish.glass,
  ion: finish.cyan,
  warm: finish.warm,
  bright: finish.hot,
  plume: new THREE.MeshBasicMaterial({
    color: '#31cbff', transparent: true, opacity: 0.38,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }),
};

function pivot(parent, name, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function piece(geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

// Closed elliptical loft. Stations are ordered from bottom to top:
// [height, half-width, half-depth, fore/aft center, optional sideways center].
function shell(stations, segments = 16, exponent = 0.79) {
  const positions = [], uv = [], indices = [];
  for (let row = 0; row < stations.length; row++) {
    const [y, width, depth, z, offset = 0] = stations[row];
    for (let column = 0; column < segments; column++) {
      const heading = TAU * column / segments;
      const lateral = Math.sin(heading);
      const longitudinal = Math.cos(heading);
      positions.push(
        offset + width * Math.sign(lateral) * Math.abs(lateral) ** exponent,
        y,
        z - depth * Math.sign(longitudinal) * Math.abs(longitudinal) ** exponent,
      );
      uv.push(column / segments, row / (stations.length - 1));
      if (row > 0) {
        const a = (row - 1) * segments + column;
        const b = (row - 1) * segments + (column + 1) % segments;
        indices.push(a, a + segments, b, b, a + segments, b + segments);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function plate(points, thickness, chamfer) {
  const contour = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(contour, {
    depth: thickness, bevelEnabled: true, bevelThickness: chamfer, bevelSize: chamfer, bevelSegments: 2,
  });
  geometry.translate(0, 0, -thickness / 2);
  return geometry;
}

function fitArmor(group, parts) {
  const batches = new Map();
  for (const part of parts) {
    const batch = batches.get(part.material) ?? [];
    batch.push(part);
    batches.set(part.material, batch);
  }
  for (const [material, batch] of batches) {
    if (batch.length === 1) {
      group.add(batch[0]);
      continue;
    }
    const geometries = batch.map(mesh => {
      mesh.updateMatrix();
      return (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry).applyMatrix4(mesh.matrix);
    });
    group.add(new THREE.Mesh(mergeGeometries(geometries), material));
    for (const geometry of new Set([...geometries, ...batch.map(mesh => mesh.geometry)])) geometry.dispose();
  }
}

const helmetStations = [
  [-0.142, 0.002, 0.002, 0.011], [-0.121, 0.111, 0.105, 0.007],
  [-0.079, 0.151, 0.155, -0.004], [-0.020, 0.179, 0.176, -0.007],
  [0.057, 0.187, 0.183, -0.009], [0.129, 0.177, 0.171, 0.002],
  [0.184, 0.155, 0.149, 0.014], [0.225, 0.103, 0.107, 0.030],
  [0.244, 0.002, 0.002, 0.034],
];

function canopyPoint(u, v, seal) {
  const centered = u * 2 - 1;
  const angle = centered * (seal ? 1.54 : 1.48);
  const side = Math.abs(centered) ** 2.1;
  const y = THREE.MathUtils.lerp(-0.067 + side * 0.104, 0.144 - side * 0.083, v)
    + (seal ? (v - 0.5) * 0.019 : 0);
  const upper = helmetStations.findIndex(([height]) => height >= y);
  const [y0, x0, depth0, center0] = helmetStations[upper - 1];
  const [y1, x1, depth1, center1] = helmetStations[upper];
  const t = (y - y0) / (y1 - y0);
  const lift = seal ? 0.006 : 0.012;
  const sine = Math.sin(angle);
  return new THREE.Vector3(
    (THREE.MathUtils.lerp(x0, x1, t) + lift) * Math.sign(sine) * Math.abs(sine) ** 0.79,
    y,
    THREE.MathUtils.lerp(center0, center1, t) - (THREE.MathUtils.lerp(depth0, depth1, t) + lift) * Math.cos(angle) ** 0.79,
  );
}

function canopy(seal = false) {
  const positions = [], uv = [], indices = [];
  const columns = 28, rows = 9;
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const u = column / columns, v = row / rows;
      positions.push(...canopyPoint(u, v, seal).toArray());
      uv.push(u, v);
      if (row > 0 && column > 0) {
        const d = row * (columns + 1) + column;
        const a = d - columns - 2;
        indices.push(a, d - 1, a + 1, a + 1, d - 1, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeHelmet(torso) {
  const head = pivot(torso, 'Canopy', 0, 0.785, 0.014);
  head.scale.set(.885,.925,.975);
  const visorRail = (v, radius, finish) => piece(seam(Array.from({ length: 23 }, (_, i) => {
    const point = canopyPoint(.023 + .954 * i / 22, v, true);
    point.z -= .004;
    return point;
  }), radius), finish);
  const parts = [
    piece(shell(helmetStations, 32), materials.ceramic),
    piece(canopy(true), materials.flex),
    piece(canopy(), materials.canopy),
    visorRail(1, .0022, materials.champagne),
  ];
  fitArmor(head, parts);
  return head;
}

// Lock the pelvic ring to the leg roots. A short intermediate joint shares
// the motion between that ring and the sternum, leaving room for a deep tuck.
function buildTorso(frame, torso) {
  const girdle = pivot(frame, 'Pelvic ring');
  const lumbar = pivot(frame, 'Lumbar flexure');
  const pelvis = [
    [-.123,.019,.023,.009],[-.101,.116,.085,.006],[-.054,.172,.113,.011],
    [.008,.186,.115,.012],[.051,.171,.109,.012],[.092,.139,.092,.011],
    [.105,.099,.080,.010],
  ];
  const belt = [piece(shell(pelvis,32,.88),materials.ceramic)];
  const joint = [
    [-.005,.126,.091,.012],[.043,.154,.104,.011],[.094,.146,.099,.009],
    [.144,.143,.105,.008],[.197,.151,.112,.007],[.25,.163,.112,.007],
    [.293,.153,.097,.008],
  ];
  const abs = [piece(shell(joint,32,.92),materials.joint)];
  const chest = [
    [.157,.073,.075,.014],[.188,.132,.105,.010],[.237,.158,.122,.008],
    [.313,.187,.137,.006],[.406,.207,.145,.005],[.471,.214,.146,.008],
    [.520,.207,.135,.014],[.568,.176,.116,.017],[.604,.122,.093,.014],
    [.626,.095,.082,.012],
  ];
  const armor = [
    piece(shell(chest,40,.9),materials.ceramic),
    piece(shell([[.574,.094,.085,.011],[.602,.112,.098,.010],
      [.633,.113,.098,.010],[.656,.099,.085,.011],[.700,.083,.072,.013]],32),materials.flex),
    piece(shell([[.588,.114,.096,.013],[.607,.129,.105,.015],[.634,.123,.106,.012],
      [.644,.113,.10,.010]],32),materials.steel)
  ];
  // Two inlaid curves sweep from the collar to the ribs. Leave the
  // sternum, abdomen and shoulder caps free of overlapping plates.
  for (const side of SIDES) {
    const intake = wrapFairing(chest,
      [[.249,.19],[.375,1.2],[.553,.97],[.566,.24]],
      [[.248,.19],[.358,.87],[.485,.70],[.563,.24]],.9,.004,.004,side);
    armor.push(piece(intake.geometry,materials.canopy),
      piece(intake.edge(.00165,.31,2,15),materials.champagne));
  }
  fitArmor(girdle,belt);
  fitArmor(lumbar,abs);
  fitArmor(torso,armor);
  const badge = createSuitBadge(finish);
  badge.position.set(-.088,.445,-.134);
  badge.rotation.set(-.012,Math.PI+.28,0,'YXZ');
  torso.add(badge);
  return lumbar;
}

// The backbone carries the two vectoring nozzles. Each shoulder blade is
// driven by its own humerus, so the centre stays still during arm recovery.
function makeFlightPack(torso) {
  const pack = pivot(torso, 'Twin flight cells', 0, .391, .143);
  const column = [
    [-.238,.014,.009,-.038],[-.219,.058,.031,-.025],[-.175,.081,.049,-.012],
    [-.122,.097,.061,-.007],[-.065,.092,.065,-.004],[.009,.073,.063,-.004],
    [.078,.060,.054,-.009],[.144,.074,.053,-.019],[.191,.100,.043,-.032],
    [.218,.071,.029,-.039],[.229,.006,.006,-.043],
  ];
  const parts = [
    piece(shell(column,32,.9),materials.steel),
    piece(shell([
      [-.196,.003,.003,.019],[-.145,.041,.019,.035],[-.058,.052,.022,.043],
      [.038,.050,.024,.040],[.124,.032,.019,.027],[.193,.002,.006,.011],
    ],28,.91),materials.ceramic),
    piece(shell([
      [-.147,.002,.003,.056],[-.079,.021,.009,.062],[.015,.025,.010,.062],
      [.091,.016,.009,.054],[.155,.002,.003,.040],
    ],28,.96),materials.canopy),
  ];
  // One flush, tapered status slit moves with the service cover. Scale
  // the mesh locally so a second traveller never inherits its thrust state.
  const indicator = piece(shell([
    [-.052,.0004,.0003,0],[-.030,.0038,.001,0],[0,.0052,.0014,0],
    [.030,.0038,.001,0],[.052,.0004,.0003,0],
  ],12),materials.warm,0,-.013,.072);
  indicator.name = 'Thrust indicator';
  pack.add(indicator);
  const blades = [], jets = [];
  for (const side of SIDES) {
    const blade = pivot(pack,'Scapula',side*.088,.102,.002);
    // A matched pair of long tapering flight shells. The narrow return
    // edge frames the central service channel without a second casing.
    const profile = [
      [-.245,.002,.004,.045,-.052],[-.198,.023,.032,.038,-.020],
      [-.131,.044,.049,.023,.016],[-.052,.059,.059,.012,.038],
      [.026,.055,.056,.010,.045],[.080,.041,.044,.007,.029],
      [.114,.022,.026,-.009,-.008],[.129,.002,.003,-.021,-.057],
    ];
    const edge = wrapFairing(profile,
      [[-.208,3.56],[-.109,4.12],[.026,4.20],[.108,3.67]],
      [[-.208,3.56],[-.109,3.71],[.026,3.80],[.108,3.67]],.9,.002,.0016,side);
    fitArmor(blade,[
      piece(shell(profile.map(([y,w,d,z,x])=>[y,w,d,z,side*x]),32,.9),materials.ceramic),
      piece(edge.geometry,materials.canopy),
      piece(edge.edge(.0012,.35,3,15),materials.champagne),
    ]);
    blades.push(blade);
    const mount = pivot(pack,'Vector nozzle',side*.085,-.081,.020);
    const housing = [
      [-.104,.031,.034,.015,.009],[-.096,.037,.039,.015,.009],
      [-.062,.044,.046,.019,.012],[-.011,.037,.043,.019,.012],
      [.032,.026,.032,.016,.006],[.070,.004,.005,.008,-.006],
    ];
    const shroud = piece(shell(housing.map(([y,w,d,z,x])=>[y,w,d,z,side*x]),28,.95),materials.ceramic);
    const throat = piece(new THREE.CylinderGeometry(.032,.028,.018,24),materials.graphite,side*.009,-.109,.015);
    const rim = piece(new THREE.TorusGeometry(.031,.0032,6,28),materials.champagne,side*.009,-.104,.015);
    rim.rotation.x = Math.PI/2;
    const lens = piece(new THREE.CircleGeometry(.025,20),materials.canopy,side*.009,-.1185,.015);
    lens.rotation.x = Math.PI/2;
    mount.add(shroud,throat,rim,lens);
    const jet = pivot(mount,'Ion plume',side*.009,-.119,.015);
    const outer = piece(new THREE.ConeGeometry(.027,.45,14,1,true),materials.plume,0,-.225,0);
    const inner = piece(new THREE.ConeGeometry(.016,.16,12,1,true),materials.bright,0,-.08,0);
    outer.rotation.z = inner.rotation.z = Math.PI;
    jet.add(outer,inner);
    jet.visible = false;
    jets.push(jet);
  }
  fitArmor(pack,parts);
  return { blades, jets, indicator };
}

function buildLeg(frame, side) {
  const hip = pivot(frame, 'Hip', side * 0.139);
  const knee = pivot(hip, 'Knee', 0, -THIGH);
  const ankle = pivot(knee, 'Ankle', 0, -SHIN);
  const thigh = [
    [-.409,.056,.063,.005,0],[-.361,.063,.069,.003,-.002],
    [-.291,.068,.076,.004,-.004],[-.206,.080,.089,.010,-.008],
    [-.137,.090,.098,.012,-.017],[-.073,.093,.098,.017,-.025],
    [-.012,.088,.081,.019,-.033],[.043,.035,.046,.015,-.05],
  ];
  fitArmor(hip, [
    piece(shell(thigh.map(([y,w,d,z,x])=>[y,w,d,z,x*side]),32),materials.ceramic),
  ]);
  const shin = [
    [-.425,.043,.051,.005],[-.370,.044,.052,.012],[-.308,.049,.056,.017],
    [-.238,.066,.074,.023],[-.171,.077,.088,.027],[-.116,.080,.086,.021],
    [-.079,.071,.072,.016],[-.033,.053,.056,.008],
  ];
  const shinPanel = wrapFairing(shin,
    [[-.408,.07],[-.266,-.45],[-.107,-.77],[-.052,.66]],
    [[-.406,.09],[-.317,1.68],[-.136,1.78],[-.051,.68]], .79,.006,.020,side);
  const patella = pivot(knee,'Patella glide');
  patella.add(piece(shell([
    [-.073,.003,.004,-.033],[-.060,.033,.023,-.039],[-.039,.052,.036,-.046],
    [.002,.062,.046,-.044],[.034,.055,.038,-.039],[.057,.035,.026,-.030],
    [.065,.003,.005,-.022],
  ],28,.89),materials.ceramic));
  fitArmor(knee, [
    piece(new THREE.SphereGeometry(.058,24,16),materials.joint,0,0,.003),
    piece(shell(shin, 28), materials.ceramic), piece(shinPanel.geometry, materials.ceramic),
  ]);
  const instep = [
    [-0.053, 0.071, 0.141, -0.053], [-0.033, 0.080, 0.141, -0.051],
    [-0.007, 0.063, 0.116, -0.047], [0.032, 0.050, 0.081, -0.007],
    [0.060, 0.002, 0.004, 0.008],
  ];
  fitArmor(ankle, [
    piece(shell([
      [-0.079, 0.003, 0.003, -0.045], [-0.078, 0.079, 0.142, -0.052],
      [-0.067, 0.076, 0.150, -0.054], [-0.056, 0.074, 0.142, -0.053], [-0.045, 0.003, 0.003, -0.054],
    ], 20, 0.56), materials.flex),
    piece(shell(instep, 24, .61), materials.ceramic),
  ]);
  return { hip, knee, ankle, patella };
}

function buildArm(torso, side, identity) {
  const shoulder = pivot(torso, 'Shoulder', side * 0.232, 0.530, 0.011);
  const elbow = pivot(shoulder, 'Elbow', 0, -0.288);
  const wrist = pivot(elbow, 'Wrist', 0, -0.244, -0.015);
  const upperArm = [
    [-.293,.040,.039,.006],[-.259,.046,.046,.005],
    [-.194,.053,.058,.010],[-.124,.063,.069,.016,.006],
    [-.073,.070,.084,.013,.010],[-.035,.076,.093,.014,.012],
    [.006,.079,.100,.012,.011],[.044,.069,.088,.016,.004],
    [.067,.056,.067,.021,-.010],[.080,.032,.041,.018,-.028],
    [.086,.003,.004,.022,-.034],
  ];
  // A swept shoulder cap leaves the posterior deltoid free to rotate.
  const mantle = wrapFairing(upperArm,
    [[-.024,-.35],[.124,.30],[.085,1.51],[.031,2.89]],
    [[-.027,-.35],[-.102,.34],[-.139,2.01],[.028,2.89]], .79,.004,.015,side);
  fitArmor(shoulder, [
    piece(shell(upperArm.map(([y, w, d, z, x = 0]) => [y, w, d, z, x * side]), 28), materials.ceramic),
    piece(mantle.geometry,materials.ceramic),
    piece(mantle.edge(.0018),materials.canopy),
    piece(shell([
      [-.322,.002,.004,.009],[-.309,.038,.040,.014],[-.282,.050,.055,.020],
      [-.251,.052,.042,.019],[-.223,.028,.029,.014],[-.216,.003,.004,.012],
    ],20,.95),materials.joint),
  ]);
  const forearm = [
    [-0.251, 0.035, 0.040, -0.013], [-0.220, 0.048, 0.044, -0.012],
    [-0.140, 0.056, 0.059, 0.005], [-0.069, 0.064, 0.064, 0.009],
    [-0.026, 0.058, 0.053, 0.014], [0.008, 0.011, 0.020, 0.016],
  ];
  const guard = wrapFairing(forearm,
    [[-.228, .41], [-.172, -.82], [-.095, -.71], [-.058, .72]],
    [[-.228, .46], [-.197, 1.46], [-.078, 1.70], [-.057, .74]], .79, .007, .019, side);
  fitArmor(elbow, [
    piece(shell(forearm, 24), materials.ceramic),
    piece(guard.geometry, materials.ceramic),
  ]);
  const gloveArmor = [
    piece(shell([
      [-0.088, 0.018, 0.015, -0.028], [-0.069, 0.036, 0.032, -0.032],
      [-0.037, 0.041, 0.034, -0.024], [-0.009, 0.035, 0.030, -0.007],
      [0.012, 0.023, 0.024, 0.002],
    ], 16), materials.flex),
    piece(shell([
      [-0.076, 0.004, 0.004, 0.005], [-0.063, 0.035, 0.012, -0.002], [-0.043, 0.043, 0.015, 0.001],
      [-0.022, 0.029, 0.010, 0.013], [-0.008, 0.003, 0.004, 0.014],
    ], 14), materials.ceramic, side * 0.004, 0, -0.049),
  ];
  const thumb = piece(new THREE.CapsuleGeometry(0.014, 0.034, 4, 8), materials.flex, -side * 0.034, -0.041, -0.041);
  thumb.rotation.z = side * -0.36;
  gloveArmor.push(thumb);
  for (const x of [-0.024, -0.005, 0.015, 0.031]) {
    const knuckle = piece(new THREE.SphereGeometry(0.009, 8, 6), materials.steel, side * x, -0.059 + x * 0.13, -0.065);
    knuckle.scale.set(0.79, 1.17, 0.61);
    gloveArmor.push(knuckle);
  }
  fitArmor(wrist, gloveArmor);

  if (side === -1) {
    const cuff = pivot(elbow, 'Wrist survey scanner', -0.076, -0.164, -0.005);
    cuff.rotation.y = -Math.PI / 2;
    fitArmor(cuff, [
      piece(plate([
        [-0.038, -0.048], [-0.046, 0.015], [-0.027, 0.047], [0.027, 0.047], [0.046, 0.015], [0.038, -0.048],
      ], 0.014, 0.007), materials.graphite),
      piece(plate([
        [-0.022, -0.023], [-0.024, 0.016], [0, 0.031], [0.024, 0.016], [0.022, -0.023],
      ], 0.006, 0.002), materials.steel, 0, 0, 0.015),
      piece(plate([
        [-0.013, -0.017], [-0.016, 0.013], [0, 0.023], [0.016, 0.013], [0.013, -0.017],
      ], 0.004, 0.002), identity, 0, 0, 0.020),
    ]);
  }
  return { shoulder, elbow, wrist };
}

/** Articulated surface survey suit. Local -Z is forward and y=0 is the ground. */
export function createAuroraTraveller(accent = '#dcb989', role = 'surveyor') {
  const root = new THREE.Group();
  root.name = `Aurora traveller (${role})`;
  const identity = new THREE.MeshBasicMaterial({ color: accent, toneMapped: false });
  const frame = pivot(root, 'Pelvis', 0, HIP_HEIGHT, 0);
  const torso = pivot(frame, 'Gimbaled torso');
  const lumbar = buildTorso(frame,torso);
  const helmet = makeHelmet(torso);
  const { blades, jets, indicator } = makeFlightPack(torso);
  const legs = SIDES.map(side => buildLeg(frame, side));
  const arms = SIDES.map(side => buildArm(torso, side, identity));
  root.userData.animate = createPoseDriver(root, frame, torso, helmet, arms, legs, { lumbar, blades, jets, indicator },
    HIP_HEIGHT, THIGH, SHIN, materials.flex);
  root.userData.animate();
  return root;
}
