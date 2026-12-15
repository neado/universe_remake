import * as THREE from 'three';
import {
  SUPERGALACTIC_CLUSTERS, supergalacticToScene, localGroupScenePositions,
} from '../data/observational-catalog.js';
import {
  buildObservableUniverse, createFlowTracers, createResolvedGalaxies, createSpacetimeCurvatureWell,
} from './deep-field-upgrades.js';
import { buildLocalBubbleNeighborhood } from './local-neighborhood.js';
import { buildOrionArmScene } from './orion-arm.js';

const TAU = Math.PI * 2;

function fieldLines(paths, color, opacity) {
  const xyz = [];
  for (const path of paths) {
    for (let i = 1; i < path.length; i += 1) xyz.push(...path[i - 1], ...path[i]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color, opacity, transparent: true, depthWrite: false,
  }));
}

// The anchors below describe illustrative structures in a common 3D frame.
function fieldComposition(scene, name, pixelRatio) {
  const field = new THREE.Group();
  field.name = name;
  field.rotation.y = 0.49;
  field.userData.pixelRatio = pixelRatio;
  scene.add(field);
  return field;
}

function fieldCurve(anchors) {
  return new THREE.CatmullRomCurve3(anchors.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
}

function fieldScatter(random) {
  return random() + random() + random() - 1.5;
}

function fieldFilaments(field, random, paths, colors, opacity, pointScale, starPoints) {
  const points = [];
  const center = new THREE.Vector3();
  for (const { anchors, width, population, weight = 1, height = 0.7 } of paths) {
    const curve = fieldCurve(anchors);
    const phase = random() * TAU;
    for (let i = 0; i < population; i += 1) {
      const t = random();
      const fleck = random();
      const bend = .56 + Math.sin(t * 11 + phase) ** 2 * .51;
      const taper = .44 + Math.sin(t * Math.PI) * .56;
      const spread = width * bend * taper * (fleck < .19 ? 2.0 : 1);
      const density = .62 + Math.sin(t * 29 + phase) ** 2 * .38;
      curve.getPointAt(t, center);
      points.push({
        x: center.x + fieldScatter(random) * spread,
        y: center.y + fieldScatter(random) * spread * height,
        z: center.z + fieldScatter(random) * spread,
        size: fleck < .19 ? 6 + random() * 6 : .62 + random() ** 3 * 2.16,
        opacity: weight * density * (fleck < .19 ? .045 : .61 + random() * .37),
        color: colors[Math.floor(random() * colors.length)],
      });
    }
  }
  field.add(starPoints(points, pointScale, opacity, field.userData.pixelRatio));
}

function fieldHalo(field, [x, y, z], color, width, height, opacity, billboardGlow) {
  const halo = billboardGlow(color, width, height, opacity);
  halo.position.set(x, y, z);
  field.add(halo);
}

function boundedSupergalactic(clusterKey, centerMpc, scale, maxRadius = 122) {
  const c = SUPERGALACTIC_CLUSTERS[clusterKey];
  const raw = supergalacticToScene(c.sgx, c.sgy, c.sgz, scale, centerMpc);
  const len = Math.hypot(raw[0], raw[1], raw[2]);
  if (len <= maxRadius || len < 1e-6) return raw;
  // Soft radial compression beyond ~0.72 * maxRadius keeps true 3D Supergalactic direction intact
  const threshold = maxRadius * 0.72;
  const compressed = threshold + (maxRadius - threshold) * Math.tanh((len - threshold) / maxRadius);
  const factor = compressed / len;
  return [raw[0] * factor, raw[1] * factor, raw[2] * factor];
}

export function getAttractorNodes() {
  const center = [-42, 0, -4];
  const scale = 1.48;
  return {
    norma: boundedSupergalactic('norma', center, scale, 122),
    centaurus: boundedSupergalactic('centaurus', center, scale, 122),
    hydra: boundedSupergalactic('hydra', center, scale, 122),
    virgo: boundedSupergalactic('virgo', center, scale, 122),
    milkyWay: boundedSupergalactic('milky-way', center, scale, 122),
    shapley: boundedSupergalactic('shapley', center, scale, 122),
  };
}

export function getBasinNodes() {
  const center = [-15, 0, 0];
  const scale = 1.25;
  return {
    milkyWay: boundedSupergalactic('milky-way', center, scale, 122),
    virgo: boundedSupergalactic('virgo', center, scale, 122),
    centaurus: boundedSupergalactic('centaurus', center, scale, 122),
    hydra: boundedSupergalactic('hydra', center, scale, 122),
    norma: boundedSupergalactic('norma', center, scale, 122),
    perseus: boundedSupergalactic('perseus-pisces', center, scale, 122),
    shapley: boundedSupergalactic('shapley', center, scale, 124),
    repeller: boundedSupergalactic('dipole-repeller', center, scale, 124),
  };
}

export function getSuperclusterNodes() {
  const v = SUPERGALACTIC_CLUSTERS.virgo;
  const center = [v.sgx, v.sgy, v.sgz];
  const scale = 2.35;
  return {
    virgo: boundedSupergalactic('virgo', center, scale, 116),
    milkyWay: boundedSupergalactic('milky-way', center, scale, 116),
    fornax: boundedSupergalactic('fornax', center, scale, 116),
    centaurus: boundedSupergalactic('centaurus', center, scale, 116),
    hydra: boundedSupergalactic('hydra', center, scale, 116),
    coma: boundedSupergalactic('coma', center, scale, 116),
    perseus: boundedSupergalactic('perseus-pisces', center, scale, 116),
  };
}

function midPoint(a, b, lift = [0, 0, 0]) {
  return [(a[0] + b[0]) * 0.5 + lift[0], (a[1] + b[1]) * 0.5 + lift[1], (a[2] + b[2]) * 0.5 + lift[2]];
}

function galaxyClouds(field, random, clouds, defaultProfile = 'basin-groups') {
  const entries = [];
  // 真实哈勃/韦布深空场低饱和天文色谱（清透钢蓝/银白旋涡 + 奶油金/古铜椭圆）
  const spiralPalette = ['#a4c4e8', '#c6d8f0', '#96b6dc', '#d4dce8', '#b4c6e2'];
  const ellipticalPalette = ['#f0d8b2', '#e4c498', '#f5e4c8', '#d8b68e'];
  for (const { center: [cx, cy, cz], spread, count, size, profile = defaultProfile } of clouds) {
    for (let i = 0; i < count; i += 1) {
      const x = cx + fieldScatter(random) * spread[0];
      const y = cy + fieldScatter(random) * spread[1];
      const z = cz + fieldScatter(random) * spread[2];
      const roll = random();
      let type = 0;
      if (profile === 'elliptical-cluster') {
        type = roll < 0.50 ? 2
          : roll < 0.66 ? 3
            : roll < 0.76 ? 7
              : roll < 0.88 ? 1
                : roll < 0.95 ? 0 : 5;
      } else if (profile === 'spiral-groups') {
        type = roll < 0.26 ? 0
          : roll < 0.48 ? 1
            : roll < 0.68 ? 4
              : roll < 0.80 ? 3
                : roll < 0.88 ? 6
                  : roll < 0.94 ? 5
                    : roll < 0.97 ? 7 : 2;
      } else {
        type = roll < 0.22 ? 0
          : roll < 0.42 ? 1
            : roll < 0.58 ? 4
              : roll < 0.74 ? 2
                : roll < 0.85 ? 3
                  : roll < 0.91 ? 6
                    : roll < 0.96 ? 7 : 5;
      }
      const isWarmType = type === 2 || (type === 3 && random() < 0.55);
      const color = isWarmType
        ? ellipticalPalette[Math.floor(random() * ellipticalPalette.length)]
        : spiralPalette[Math.floor(random() * spiralPalette.length)];
      entries.push({
        x, y, z,
        size: size * (0.82 + random() ** 1.65 * 2.15),
        opacity: 0.60 + random() * 0.38,
        color,
        angle: random() * TAU,
        tilt: type === 2 ? 0.55 + random() * 0.45 : 0.28 + random() * 0.72,
        type,
      });
    }
  }
  field.add(createResolvedGalaxies(entries, field.userData.pixelRatio, 5.6, 0.94));
}

function dwarfSatelliteClouds(field, random, dwarfs, starPoints) {
  const points = [];
  for (const { center: [cx, cy, cz], radius, kind, count, bar = false, ellipticity = [1, 0.72, 1], coreBoost = false } of dwarfs) {
    const isIrr = kind === 'irregular';
    for (let i = 0; i < count; i += 1) {
      const inBar = bar && i < count * 0.36;
      const inTarantula = bar && i >= count * 0.36 && i < count * 0.46;
      const r = Math.pow(random(), coreBoost ? 2.1 : isIrr ? 0.78 : 1.55) * radius;
      const theta = random() * TAU;
      const phi = Math.acos(2 * random() - 1);
      let x, y, z;
      if (inBar) {
        const bx = (random() - 0.5) * radius * 1.15;
        const bz = (random() - 0.5) * radius * 0.28;
        x = cx + bx * 0.85 - bz * 0.45;
        y = cy + (random() - 0.5) * radius * 0.18;
        z = cz + bx * 0.45 + bz * 0.85;
      } else if (inTarantula) {
        x = cx + radius * 0.38 + (random() - 0.5) * 2.2;
        y = cy + (random() - 0.5) * 1.4;
        z = cz + radius * 0.22 + (random() - 0.5) * 2.2;
      } else {
        x = cx + Math.sin(phi) * Math.cos(theta) * r * (isIrr ? 1.35 : ellipticity[0]);
        y = cy + Math.cos(phi) * r * (isIrr ? 0.52 : ellipticity[1]);
        z = cz + Math.sin(phi) * Math.sin(theta) * r * ellipticity[2];
      }
      const hii = inTarantula || (isIrr && random() < 0.16);
      const cloud = i % 6 === 0;
      points.push({
        x, y, z,
        size: inTarantula ? 4.2 : cloud ? (isIrr ? 5.6 : 4.2) : (0.45 + random() ** 2 * 1.45),
        opacity: (inTarantula ? 0.42 : cloud ? 0.08 : 0.48 + random() * 0.42) * (1 - (r / radius) * 0.42),
        color: hii ? '#f588b6' : isIrr ? (random() < 0.65 ? '#9ed2ff' : '#e6f0ff') : (random() < 0.72 ? '#f6ddb6' : '#e6cfa8'),
      });
    }
  }
  field.add(starPoints(points, 2.6, 0.90, field.userData.pixelRatio));
}

function localSpiral(field, random, {
  center, radius, tilt, bar, color, population,
  arms = 2, dustRing = 0, innerRing = 0, hiiRate = 19, bulgeFrac = 0.15, lopsided = 0, ngc604 = false,
}, starPoints) {
  const galaxyGroup = new THREE.Group();
  galaxyGroup.position.set(...center);
  galaxyGroup.rotation.set(...tilt, 'YXZ');
  const points = [];
  for (let i = 0; i < population; i += 1) {
    const roll = random();
    const bulge = roll > (1 - bulgeFrac);
    const isOuterRing = dustRing > 0 && !bulge && roll >= 0.48 && roll < 0.72;
    const isInnerRing = innerRing > 0 && !bulge && roll >= 0.36 && roll < 0.48;
    const arm = !bulge && !isOuterRing && !isInnerRing && roll < 0.80;
    const r = bulge
      ? random() ** 1.75 * .24
      : isOuterRing
        ? dustRing + (random() - 0.5) * 0.072
        : isInnerRing
          ? innerRing + (random() - 0.5) * 0.058
          : .11 + random() ** .86 * .89;
    const armIdx = i % arms;
    const isMajorArm = arms === 4 ? (armIdx === 0 || armIdx === 2) : true;
    const branch = (armIdx / arms) * TAU;
    const pitch = arms >= 4 ? 4.7 : arms === 3 ? 3.8 : 6.6;
    const scatterSpread = (.15 + r * .44) * (isMajorArm ? 0.85 : 1.25);
    const a = (isOuterRing || isInnerRing || !arm)
      ? random() * TAU
      : branch + (r - .13) * pitch + fieldScatter(random) * scatterSpread;
    const lop = 1 + lopsided * Math.cos(a - 0.7);
    const x = Math.cos(a) * r * lop * (bulge ? bar : 1);
    const z = Math.sin(a) * r * lop * (bulge ? .66 : 1);
    const height = fieldScatter(random) * (bulge ? .14 : .052);
    const cloud = i % 5 === 0;
    const hii = !bulge && !cloud && (isOuterRing ? i % Math.max(9, Math.floor(hiiRate * 0.7)) === 0 : i % hiiRate === 0);
    points.push({
      x: x * radius, y: height * radius, z: z * radius,
      size: cloud ? (bulge ? 10.2 : 5.4) : hii ? 2.6 : .52 + random() ** 3 * (arm ? 1.55 : 2.3),
      opacity: (cloud ? .068 : .50 + random() * .40) * (1 - r * .42) * (isMajorArm ? 1.05 : 0.82),
      color: bulge ? '#ffeac4' : hii ? '#f48ab4' : (isOuterRing || isInnerRing) ? '#8ec4ff' : i % 3 === 0 ? '#9cc4f4' : color,
    });
  }
  if (ngc604) {
    for (let k = 0; k < 24; k += 1) {
      points.push({
        x: (0.48 + (random() - 0.5) * 0.08) * radius,
        y: (random() - 0.5) * 0.04 * radius,
        z: (-0.34 + (random() - 0.5) * 0.08) * radius,
        size: k < 4 ? 5.2 : 2.1 + random() * 1.4,
        opacity: k < 4 ? 0.36 : 0.82,
        color: k % 2 === 0 ? '#ff78b0' : '#8ef0ff',
      });
    }
  }
  const disk = starPoints(points, 2.75, .90, field.userData.pixelRatio);
  galaxyGroup.add(disk);
  field.add(galaxyGroup);
  return disk;
}

function deepCosmicWeb(field, random, { starPoints, billboardGlow }) {
  return buildObservableUniverse(field, random, field.userData.pixelRatio, {
    fieldCurve,
    fieldLines,
    fieldHalo: (f, pos, col, w, h, op) => fieldHalo(f, pos, col, w, h, op, billboardGlow),
    starPoints,
  });
}

function deepAttractor(field, random, { starPoints, billboardGlow }) {
  const nodes = getAttractorNodes();
  const center = nodes.norma;
  const corridors = [
    { anchors: [nodes.milkyWay, nodes.virgo, nodes.centaurus, center], width: 11.2, population: 2050 },
    { anchors: [nodes.hydra, midPoint(nodes.hydra, nodes.centaurus, [0, 6, 4]), center], width: 9.6, population: 1480, weight: .86 },
    { anchors: [center, midPoint(center, nodes.shapley, [-8, 8, -4]), nodes.shapley], width: 10.6, population: 1720, weight: .88 },
    { anchors: [[center[0] + 68, center[1] - 26, center[2] + 54], midPoint(center, [center[0] + 68, center[1] - 26, center[2] + 54], [6, 4, -8]), center], width: 8.8, population: 1280, weight: .78 },
    { anchors: [[center[0] - 48, center[1] + 44, center[2] + 42], midPoint(center, [center[0] - 48, center[1] + 44, center[2] + 42], [-6, -4, 6]), center], width: 7.4, population: 960, weight: .64 },
  ];
  fieldFilaments(field, random, corridors, ['#6f8ec2', '#97b2d4', '#d4c8be', '#e2b88b'], .88, 2.55, starPoints);
  galaxyClouds(field, random, [
    { center, spread: [25, 14, 21], count: 165, size: 1.24, profile: 'elliptical-cluster' },
    { center: nodes.centaurus, spread: [20, 12, 16], count: 66, size: .84, profile: 'elliptical-cluster' },
    { center: nodes.hydra, spread: [17, 11, 15], count: 54, size: .74, profile: 'elliptical-cluster' },
    { center: nodes.shapley, spread: [24, 14, 18], count: 78, size: .92, profile: 'elliptical-cluster' },
    { center: nodes.virgo, spread: [16, 10, 12], count: 44, size: .66, profile: 'basin-groups' },
  ], 'elliptical-cluster');
  fieldHalo(field, center, '#ffdfae', 120, 84, .29, billboardGlow);
  fieldHalo(field, [center[0] + 4, center[1] + 2, center[2] - 2], '#fff0cc', 46, 36, .35, billboardGlow);
  fieldHalo(field, nodes.centaurus, '#94aedc', 74, 48, .25, billboardGlow);
  fieldHalo(field, nodes.shapley, '#e6b88e', 88, 56, .26, billboardGlow);
  field.add(createSpacetimeCurvatureWell(center, 52, 0x7c7a8e, 19, 0.042));
  return createFlowTracers(field, corridors, random, { color: 0xf4cfa0, perCurve: 18, speed: 0.095, size: 3.4, opacity: 0.40 });
}

function deepBasin(field, random, { starPoints, billboardGlow }) {
  const n = getBasinNodes();
  const ribbons = [
    {
      anchors: [n.perseus, midPoint(n.perseus, n.milkyWay, [8, -6, 10]), n.milkyWay, n.virgo, n.centaurus, n.norma],
      width: 8.5, population: 1960, height: .43,
    },
    { anchors: [n.hydra, midPoint(n.hydra, n.norma, [-4, 6, 4]), n.norma], width: 7.4, population: 1080, weight: .88 },
    { anchors: [n.norma, midPoint(n.norma, n.shapley, [-8, 6, -6]), n.shapley], width: 8.0, population: 1180, weight: .85 },
    { anchors: [n.repeller, midPoint(n.repeller, n.perseus, [4, 12, -14]), n.perseus], width: 6.4, population: 880, weight: .68 },
    { anchors: [n.virgo, midPoint(n.virgo, n.hydra, [-10, 4, -8]), n.hydra], width: 6.8, population: 920, weight: .78 },
  ];
  const featherStreams = [];
  for (const { anchors } of ribbons) {
    const baseCurve = fieldCurve(anchors);
    for (let strand = -1; strand <= 1; strand += 1) {
      const pts = baseCurve.getPoints(40).map((p, idx) => {
        const taper = Math.sin((idx / 40) * Math.PI);
        return [p.x + strand * 2.1 * taper, p.y + strand * 0.85 * taper, p.z - strand * 1.7 * taper];
      });
      featherStreams.push(pts);
    }
  }
  field.add(fieldLines(featherStreams, '#6bc8d8', 0.16));

  const divideCurve = fieldCurve([
    [n.perseus[0] - 25, n.perseus[1] + 18, n.perseus[2] - 26],
    midPoint(n.perseus, n.virgo, [12, 18, -14]),
    midPoint(n.virgo, n.norma, [8, 22, 16]),
    [n.norma[0] - 24, n.norma[1] - 12, n.norma[2] + 34],
  ]).getPoints(64).map(point => point.toArray());
  field.add(fieldLines([divideCurve.slice(4, 24), divideCurve.slice(34, 56)], '#56889e', .15));

  fieldFilaments(field, random, ribbons, ['#6eb8d4', '#a8deec', '#72ccd0', '#dfd2be'], .96, 2.55, starPoints);
  galaxyClouds(field, random, [
    { center: n.milkyWay, spread: [14, 9, 14], count: 44, size: .66, profile: 'spiral-groups' },
    { center: n.virgo, spread: [16, 10, 14], count: 52, size: .74, profile: 'elliptical-cluster' },
    { center: n.centaurus, spread: [15, 9, 14], count: 48, size: .70, profile: 'elliptical-cluster' },
    { center: n.norma, spread: [18, 11, 16], count: 72, size: .84, profile: 'elliptical-cluster' },
    { center: n.shapley, spread: [20, 12, 16], count: 64, size: .82, profile: 'elliptical-cluster' },
    { center: n.perseus, spread: [17, 10, 14], count: 46, size: .68, profile: 'basin-groups' },
  ], 'basin-groups');
  const arrows = ribbons.slice(0, 4).map(({ anchors }, index) => {
    const path = fieldCurve(anchors);
    const t = index === 0 ? .76 : .58;
    const tip = path.getPointAt(t);
    const direction = path.getTangentAt(t);
    const tail = tip.clone().addScaledVector(direction, -5.5);
    const flank = direction.cross(THREE.Object3D.DEFAULT_UP).normalize();
    return [tail.clone().addScaledVector(flank, 2.0).toArray(), tip.toArray(), tail.addScaledVector(flank, -2.0).toArray()];
  });
  fieldHalo(field, n.milkyWay, '#84d8e4', 66, 46, .20, billboardGlow);
  fieldHalo(field, n.norma, '#ffe0b4', 96, 64, .34, billboardGlow);
  fieldHalo(field, n.shapley, '#f0c496', 84, 54, .26, billboardGlow);
  fieldHalo(field, n.perseus, '#7abce0', 68, 46, .20, billboardGlow);
  field.add(fieldLines(arrows, '#a6dce0', .52));
  return createFlowTracers(field, ribbons, random, { color: 0x90e4ec, perCurve: 16, speed: 0.09, size: 3.3, opacity: 0.36 });
}

function deepSupercluster(field, random, { starPoints, billboardGlow }) {
  const n = getSuperclusterNodes();
  const main = n.virgo;
  const local = n.milkyWay;
  const fornax = n.fornax;
  const centaurus = n.centaurus;
  const hydra = n.hydra;
  const coma = n.coma;
  const perseus = n.perseus;
  const filaments = [
    { anchors: [coma, midPoint(coma, main, [-6, 4, 8]), main, midPoint(main, local, [4, 2, 4]), local], width: 7.0, population: 1580 },
    { anchors: [local, midPoint(local, fornax, [-8, -6, 6]), fornax], width: 6.4, population: 1080, weight: .80 },
    { anchors: [main, midPoint(main, centaurus, [-10, 6, -6]), centaurus, hydra], width: 6.8, population: 1320, weight: .82 },
    { anchors: [local, midPoint(local, perseus, [12, 8, -10]), perseus], width: 6.4, population: 980, weight: .68 },
    { anchors: [centaurus, midPoint(centaurus, fornax, [6, -12, 8]), fornax], width: 5.2, population: 720, weight: .54 },
  ];
  fieldFilaments(field, random, filaments, ['#7ea2cc', '#a4bce0', '#96bed4', '#e0bfa0'], .82, 2.55, starPoints);
  galaxyClouds(field, random, [
    { center: main, spread: [26, 13, 21], count: 146, size: 1.22, profile: 'elliptical-cluster' },
    { center: coma, spread: [20, 12, 18], count: 82, size: .98, profile: 'elliptical-cluster' },
    { center: local, spread: [16, 10, 13], count: 52, size: .78, profile: 'spiral-groups' },
    { center: fornax, spread: [18, 10, 15], count: 56, size: .80, profile: 'elliptical-cluster' },
    { center: centaurus, spread: [20, 10, 15], count: 62, size: .84, profile: 'elliptical-cluster' },
    { center: hydra, spread: [17, 11, 14], count: 42, size: .70, profile: 'basin-groups' },
    { center: perseus, spread: [18, 10, 18], count: 44, size: .70, profile: 'spiral-groups' },
  ]);
  fieldHalo(field, main, '#ffdcb2', 94, 72, .48, billboardGlow);
  fieldHalo(field, main, '#fff2d8', 36, 28, .48, billboardGlow);
  const m87Jet = fieldLines([
    [main, [main[0] - 11, main[1] + 7, main[2] + 6]],
    [main, [main[0] + 6, main[1] - 4, main[2] - 3]],
  ], '#8ce6ff', 0.68);
  field.add(m87Jet);
  fieldHalo(field, coma, '#d4c9be', 70, 56, .32, billboardGlow);
  fieldHalo(field, centaurus, '#9ebce0', 68, 42, .25, billboardGlow);
  fieldHalo(field, local, '#8cc4d8', 58, 38, .22, billboardGlow);
  field.add(createSpacetimeCurvatureWell(main, 46, 0x5882a6, 16, 0.04));
  return createFlowTracers(field, filaments.slice(0, 4), random, { color: 0xe6d2b4, perCurve: 10, speed: 0.055, size: 2.8, opacity: 0.28 });
}

function deepLocalGroup(field, random, { starPoints, billboardGlow }) {
  const lg = localGroupScenePositions();
  const { milkyWay, andromeda, triangulum, lmc, smc, m32, m110, ngc6822 } = lg;
  const mwDisk = localSpiral(field, random, {
    center: milkyWay, radius: 36, tilt: [0.19, .53, .17], bar: 2.35, color: '#d4c2ae',
    population: 3100, arms: 4, bulgeFrac: 0.18, hiiRate: 17,
  }, starPoints);
  const m31Disk = localSpiral(field, random, {
    center: andromeda, radius: 44, tilt: [.91, .66, -.41], bar: 1.22, color: '#cfd5e0',
    population: 3400, arms: 2, innerRing: 0.34, dustRing: 0.62, bulgeFrac: 0.23, hiiRate: 20,
  }, starPoints);
  const m33Disk = localSpiral(field, random, {
    center: triangulum, radius: 17.5, tilt: [-.32, .28, .31], bar: 1.0, color: '#9cc8e8',
    population: 920, arms: 3, bulgeFrac: 0.04, lopsided: 0.16, hiiRate: 10, ngc604: true,
  }, starPoints);
  dwarfSatelliteClouds(field, random, [
    { center: lmc, radius: 10.5, kind: 'irregular', count: 280, bar: true },
    { center: smc, radius: 7.0, kind: 'irregular', count: 150, ellipticity: [1.4, 0.6, 0.85] },
    { center: m32, radius: 5.4, kind: 'elliptical', count: 180, coreBoost: true },
    { center: m110, radius: 8.4, kind: 'elliptical', count: 190, ellipticity: [1.55, 0.65, 0.85] },
    { center: ngc6822, radius: 8.0, kind: 'irregular', count: 140 },
    { center: [milkyWay[0] - 42, milkyWay[1] + 8, milkyWay[2] - 28], radius: 6.5, kind: 'elliptical', count: 95 },
    { center: [andromeda[0] + 24, andromeda[1] - 18, andromeda[2] - 22], radius: 6.5, kind: 'elliptical', count: 95 },
    { center: [triangulum[0] - 22, triangulum[1] - 14, triangulum[2] + 26], radius: 6.0, kind: 'elliptical', count: 85 },
  ], starPoints);
  fieldHalo(field, milkyWay, '#ffe4be', 68, 52, .42, billboardGlow);
  fieldHalo(field, milkyWay, '#fff5e0', 24, 20, .45, billboardGlow);
  fieldHalo(field, andromeda, '#ffe4be', 74, 44, .42, billboardGlow);
  fieldHalo(field, andromeda, '#fff5e0', 28, 20, .45, billboardGlow);
  fieldHalo(field, triangulum, '#a6c8ec', 36, 28, .24, billboardGlow);
  fieldHalo(field, lmc, '#b2d0ee', 18, 13, .18, billboardGlow);
  const relVec = new THREE.Vector3(
    andromeda[0] - milkyWay[0],
    andromeda[1] - milkyWay[1],
    andromeda[2] - milkyWay[2],
  );
  const relLen = relVec.length() || 1;
  const pA = new THREE.Vector3(...milkyWay).addScaledVector(relVec, 24 / relLen);
  const pB = new THREE.Vector3(...andromeda).addScaledVector(relVec, -28 / relLen);
  const pMid = new THREE.Vector3().lerpVectors(pA, pB, 0.5);
  pMid.y -= 7;
  const relation = fieldCurve([pA.toArray(), pMid.toArray(), pB.toArray()]);
  const samples = relation.getPoints(36).map(point => point.toArray());
  field.add(fieldLines(samples.slice(0, -1).flatMap((point, i) => (i % 3 === 0 ? [[point, samples[i + 1]]] : [])), '#8ab0c4', .16));
  return (dt) => {
    mwDisk.rotation.y += dt * 0.16;
    m31Disk.rotation.y += dt * 0.12;
    m33Disk.rotation.y += dt * 0.19;
  };
}

const COMPOSITIONS = [deepCosmicWeb, deepAttractor, deepBasin, deepSupercluster, deepLocalGroup];

/**
 * 构建 00–04 深空大尺度宇宙场景（已从 scene.js 垂直外置以降低主文件耦合）
 */
export function buildDeepFieldComposition(scene, scale, seed, pixelRatio, deps) {
  const composition = COMPOSITIONS[scale];
  if (!composition) return null;
  const field = fieldComposition(scene, composition.name, pixelRatio);
  const deepUpdater = composition(field, deps.randomFor(seed), deps);
  return { field, deepUpdater: typeof deepUpdater === 'function' ? deepUpdater : null };
}

/**
 * 构建 06 太阳邻域场景
 */
export function buildDeepNeighborhood(scene, seed, pixelRatio, picks, deps) {
  const deepUpdater = buildLocalBubbleNeighborhood(scene, seed, pixelRatio, picks, deps);
  return { deepUpdater: typeof deepUpdater === 'function' ? deepUpdater : null };
}

/**
 * 构建 5B 猎户臂（scale = 10）场景
 */
export function buildDeepOrionArm(scene, seed, pixelRatio, picks, deps) {
  const deepUpdater = buildOrionArmScene(scene, seed, pixelRatio, picks, deps);
  return { deepUpdater: typeof deepUpdater === 'function' ? deepUpdater : null };
}
