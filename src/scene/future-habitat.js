import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGalleryVistas } from './gallery-vistas.js';
import { installBaseInteriorDecor } from './base-interior-decor.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const HABITAT_LAYER = 7;

function createMaterials() {
  return {
    ceramic: new THREE.MeshStandardMaterial({ color: '#dce6e5', roughness: .3, metalness: .3 }),
    pearl: new THREE.MeshStandardMaterial({ color: '#a9c1c5', roughness: .26, metalness: .46 }),
    soft: new THREE.MeshStandardMaterial({ color: '#647d87', roughness: .37, metalness: .52 }),
    glass: new THREE.MeshStandardMaterial({ color: '#79ddec', emissive: '#0a344d', emissiveIntensity: .32, roughness: .12, metalness: .18, transparent: true, opacity: .12, depthWrite: false }),
    glassLight: new THREE.MeshStandardMaterial({ color: '#9eeaf2', emissive: '#123e51', emissiveIntensity: .28, roughness: .15, metalness: .14, transparent: true, opacity: .23, depthWrite: false }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9b87c', roughness: .28, metalness: .7 }),
    light: new THREE.MeshBasicMaterial({ color: '#9af5eb', toneMapped: false }),
    floor: new THREE.MeshStandardMaterial({ color: '#879da1', roughness: .46, metalness: .35 }),
    inset: new THREE.MeshStandardMaterial({ color: '#536e79', roughness: .41, metalness: .48 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#77a98e', roughness: .72, metalness: .04 }),
    leafLight: new THREE.MeshStandardMaterial({ color: '#b1c994', roughness: .67, metalness: .02 }),
    soil: new THREE.MeshStandardMaterial({ color: '#58685f', roughness: .94 }),
  };
}

function createFutureBaseInterior(ground, x, z) {
  const root = new THREE.Group();
  root.name = 'Elysanthem habitat interior';
  root.position.set(x, ground(x, z) + .24, z);
  const m = createMaterials();
  const gardenMullion = m.gold.clone();
  gardenMullion.transparent = true;
  gardenMullion.opacity = .16;
  gardenMullion.depthWrite = false;
  const room = new THREE.Group();
  room.name = 'Sealed double-arc room';
  root.add(room);

  const addBox = (name, material, pos, size, radius = .08, parent = room) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 3, radius), material);
    mesh.name = name;
    mesh.position.set(...pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const addTube = (name, points, radius, material, parent = room, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => Array.isArray(p) ? V(...p) : p), closed, 'centripetal');
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, points.length * 5), radius, 7, closed), material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };
  const mergeLinework = (name, material, geometries) => {
    const mesh = new THREE.Mesh(mergeGeometries(geometries, false), material);
    mesh.name = name;
    mesh.castShadow = false;
    room.add(mesh);
    for (const g of geometries) g.dispose();
  };

  // One continuous floor and a closed underside prevent exterior ground from showing.
  addBox('Floating porcelain floor', m.floor, [0, -.06, 0], [19.7, .34, 10.65], .28);
  addBox('Warm central floor inlay', m.ceramic, [0, .116, -.1], [12.3, .035, 7.15], .2);
  const floorLines = [];
  for (const side of [-1, 1]) {
    floorLines.push(new THREE.TorusGeometry(1, .022, 5, 56));
    const g = floorLines[floorLines.length - 1];
    g.scale(1.7, .72, 1);
    g.rotateX(Math.PI / 2);
    g.translate(side * 4.7, .14, -2.7);
  }
  mergeLinework('Paired floor compass inlays', m.gold, floorLines);
  const floorGuide = addBox('Soft floor guide', m.light, [0, .14, 3.45], [.07, .018, 2.3], .009);
  floorGuide.castShadow = false;

  // Three continuous shell bands make a vaulted roof; no interior columns.
  const archPts = (zv, radius, yBase, count = 32) => Array.from({ length: count + 1 }, (_, i) => {
    const a = Math.PI * i / count;
    return [radius * Math.cos(a), yBase + radius * .18 * Math.sin(a), zv];
  });
  for (const zv of [-5.05, -3.7, -2.35, -.95, .5, 1.95, 3.35, 4.95]) {
    addTube('Porcelain vaulted rib', archPts(zv, 9.55, 6.25), .095, m.pearl);
  }
  for (const zv of [-4.4, -1.65, 1.25, 4.25]) {
    addTube('Fine champagne roof seam', archPts(zv, 9.5, 6.27), .018, m.gold);
  }
  const roofSegments = 24;
  const roofPos = [], roofIdx = [];
  for (let i = 0; i <= roofSegments; i++) {
    const a = Math.PI * i / roofSegments;
    for (const zz of [-5.25, 5.25]) roofPos.push(9.48 * Math.cos(a), 6.30 + 1.72 * Math.sin(a), zz);
  }
  for (let i = 0; i < roofSegments; i++) {
    const q = i * 2;
    roofIdx.push(q, q + 1, q + 3, q, q + 3, q + 2);
  }
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  roofGeo.setIndex(roofIdx);
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, m.ceramic);
  roof.name = 'Continuous opaque vaulted ceiling';
  roof.material.side = THREE.DoubleSide;
  room.add(roof);

  // The side glass has flush silicone joints, no projecting structure.
  for (const side of [-1, 1]) {
    addBox('Blue crystal side curtain wall', m.glass, [side * 9.55, 3.16, 0], [.36, 6.32, 10.25], .16);
    for (const zz of [-4.55, -2.75, -.92, .92, 2.75, 4.55]) {
      addBox('Crystal bond', m.soft, [side * 9.361, 3.16, zz], [.025, 6.32, .017], .006);
    }
    addTube('Side wall sweep', [[side * 9.28, .52, -4.8], [side * 9.34, .66, -2.5], [side * 9.36, .7, 0], [side * 9.34, .66, 2.5], [side * 9.28, .52, 4.8]], .036, gardenMullion);
  }

  // Front and rear endcaps close the curved envelope. Front has a dark sealed iris door.
  const capShape = new THREE.Shape();
  capShape.moveTo(-9.6, 6.24);
  for (const [cx, cy] of archPts(0, 9.6, 6.32).reverse()) capShape.lineTo(cx, cy + .055);
  capShape.lineTo(9.6, 6.24);
  capShape.closePath();
  const cap = new THREE.ShapeGeometry(capShape);
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(cap, m.glass);
    panel.position.z = side * 5.145;
    if (side > 0) panel.rotation.y = Math.PI;
    room.add(panel);
  }
  // A single transparent pane per elevation keeps the actual landscape
  // visible. Glazing and handrails must not cast an opaque wall shadow.
  addBox('Garden panorama', m.glass, [0, 3.13, -5.22], [19, 6.26, .09], .035);
  addBox('Landing panorama', m.glass, [0, 4.8, 5.22], [19, 3.05, .09], .035);
  for (const sx of [-7.8,-5.1,-2.55,2.55,5.1,7.8]) {
      addBox('Garden glazing joint', gardenMullion, [sx, 3.14, -5.14], [.033, 6.28, .044], .012);
  }
  addBox('Garden sill', m.soft, [0, 3.21, -5.12], [19, .2, .19], .06);
  addBox('Sill light', m.light, [0, 3.29, -5.03], [18.85, .024, .024], .009);
  addBox('Entry end wall left', m.pearl, [-7.1, 1.7, 5.25], [4.65, 3.35, .38], .16);
  addBox('Entry end wall right', m.pearl, [7.1, 1.7, 5.25], [4.65, 3.35, .38], .16);
  addBox('Sealed iris door', m.glass, [0, 1.62, 5.22], [9.35, 3.15, .44], .38);
  addBox('Door pearl surround', m.ceramic, [0, 3.4, 4.98], [10.1, .16, .3], .075);
  addBox('Door status light', m.light, [0, 3.13, 4.965], [1.55, .035, .035], .014);
  // Nested arcs and cutout-inspired rosette geometry read as crafted ornament, not signage.
  addTube('Entry inner double arc', Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * i / 24;
    return [4.95 * Math.cos(a), .38 + 3.12 * Math.sin(a), 4.92];
  }), .052, m.gold);
  const filigree = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const points = [];
    for (let j = 0; j <= 16; j++) {
      const t = j / 16 * Math.PI * 2;
      const r = .34 + .25 * Math.cos(t);
      points.push([Math.cos(a) * .5 + Math.cos(t) * r, 1.8 + Math.sin(a) * .5 + Math.sin(t) * r, 4.966]);
    }
    const c = new THREE.CatmullRomCurve3(points.map(p => V(...p)), true);
    filigree.push(new THREE.TubeGeometry(c, 24, .012, 5, true));
  }
  mergeLinework('Openwork rosette at iris', m.gold, filigree);

  // Compact service and rest alcoves stay outside the central walking lane.
  for (const side of [-1, 1]) {
    const sx = side * 7.86;
    addBox('Service credenza', m.pearl, [sx, .65, -3.15], [2.25, 1.15, .78], .18);
    addBox('Credenza dark inset', m.inset, [sx, 1.12, -2.73], [1.72, .24, .045], .04);
    addBox('Recessed display glass', m.glassLight, [sx, 1.15, -2.695], [1.25, .16, .025], .035);
    addBox('Champagne service pull', m.gold, [sx, .63, -2.72], [.65, .025, .03], .01);
  }
  addBox('Life support bench base', m.soft, [0, .43, -3.32], [3.85, .62, 1.05], .28);
  addBox('Bench ceramic cushion', m.ceramic, [0, .78, -3.27], [3.48, .18, .86], .11);
  addBox('Low central operations console', m.pearl, [0, .58, .25], [2.8, .86, .9], .2);
  addBox('Console glass surface', m.glassLight, [0, 1.03, -.13], [2.25, .07, .55], .12).rotation.x = -.13;
  addBox('Console status filament', m.light, [0, 1.09, -.39], [.96, .018, .025], .008);

  // Walking and rendering share the same flight, landing and gallery.
  // The walk surface follows the line of the nosings to avoid camera bumps.
  const foot = 1.93, top = -2.7, edge = 3.94, right = 6.68;
  const rise = 3.155, steps = 18, depth = (foot - top) / steps;
  const mid = (right + edge) / 2;
  addBox('Upper gallery', m.floor, [-2.53, 3.18, -2.5], [12.94, .22, 5.2], .08);
  addBox('Landing', m.floor, [mid, 3.18, -3.9], [right-edge, .22, 2.4], .065);
  addBox('Gallery fascia', m.soft, [-2.53, 3.18, .1], [12.94, .2, .09], .038);
  addBox('Gallery light', m.light, [-2.53, 3.14, .15], [12.86, .02, .02], .009);
  addBox('Gallery glass guard', m.glassLight, [-2.53, 3.78, .04], [12.9, .96, .055], .02);
  addBox('Gallery handrail', m.gold, [-2.53, 4.27, .04], [13, .047, .085], .022);
  for (let i = 0; i < steps; i++) {
    const zz = foot - (i + .5) * depth, yy = .135 + (i + 1) * rise / steps;
    addBox('Porcelain tread', m.ceramic, [mid, yy - .075, zz], [right-edge, .15, depth+.016], .023);
    addBox('Inset step light', m.light, [mid, yy - .052, zz + depth / 2 + .01], [right-edge-.24, .016, .014], .005);
  }
  for (const xx of [edge,right]) {
    for (const lift of [-.06,.89]) {
      addTube('Stair stringer', [[xx,.135+lift,foot],[xx,1.7125+lift,(foot+top)/2],[xx,3.29+lift,top]], lift < 0 ? .094 : .037, lift < 0 ? m.soft : m.gold);
    }
    for (let i = 0; i <= steps; i += 3) {
      addBox('Stair baluster', m.gold, [xx, .58 + i*rise/steps, foot-i*depth], [.034,.91,.034], .012);
    }
  }
  addBox('Landing guard', m.glassLight, [right,3.78,-3.91], [.055,.97,2.4], .02);
  addBox('Landing rail', m.gold, [right,4.27,-3.91], [.085,.047,2.4], .022);

  // Two recessed planters with instanced leaves keep the room green without obstructing circulation.
  const leafGeo = new THREE.SphereGeometry(1, 9, 7);
  const matrix = new THREE.Object3D();
  for (const side of [-1, 1]) {
    const px = side * 8.0, pz = 1.6;
    addBox('Integrated planter', m.inset, [px, .27, pz], [1.15, .48, 1.58], .22);
    addBox('Planter soil bed', m.soil, [px, .53, pz], [.9, .1, 1.25], .12);
    const count = 15;
    const foliage = new THREE.InstancedMesh(leafGeo, side < 0 ? m.leaf : m.leafLight, count);
    foliage.name = 'Instanced broad habitat foliage';
    for (let i = 0; i < count; i++) {
      const a = i * 2.399, radial = .18 + (i % 4) * .16;
      matrix.position.set(px + Math.cos(a) * radial, .86 + (i % 3) * .18, pz + Math.sin(a) * radial);
      matrix.rotation.set(Math.sin(a) * .34, a, Math.cos(a) * .24);
      matrix.scale.set(.12 + (i % 3) * .025, .47 + (i % 4) * .07, .09);
      matrix.updateMatrix(); foliage.setMatrixAt(i, matrix.matrix);
    }
    foliage.instanceMatrix.needsUpdate = true;
    foliage.castShadow = true;
    room.add(foliage);
  }

  // The base is a lived-in first floor. Keep the decor in its own group so
  // collision, stairs and the existing habitat shell remain unchanged.
  const interiorDecor = installBaseInteriorDecor(root, room, m);

  const sky = new THREE.HemisphereLight('#e5f5ff', '#c5cedc', 1.85);
  const key = new THREE.DirectionalLight('#fff2dd', 1.6);
  key.position.set(3, 6, 3);
  key.target = room;
  root.add(sky, key);
  const views = createGalleryVistas();
  room.add(views.root);
  root.traverse(node => {
    node.layers.set(HABITAT_LAYER);
    if (node.material?.transparent) node.castShadow = false;
  });
  root.userData.entry = { x, z: z + 7.25, insideX: x, insideZ: z + 2.72, exitX: x, exitZ: z + 8.4 };
  root.userData.decor = interiorDecor;
  // Store the occupied level, never choose it from XZ alone. Someone
  // walking underneath the gallery must stay downstairs until using the stair.
  let lane = 'lobby';
  const {clamp} = THREE.MathUtils;
  root.userData.level = () => lane;
  root.userData.vista = 'atrium';
  root.userData.setVista = id => {
    if (lane === 'gallery') {
      if (!['valley','crab','aurora','lagoon'].includes(id)) return;
      views.setView(id);
    } else {
      views.setView('valley');
      id = interiorDecor.setView(lane === 'lobby' ? id : 'atrium');
    }
    root.userData.vista = id;
  };
  root.userData.updateRoom = (time, reduced) => {
    interiorDecor.update(reduced ? 0 : time);
    if (views.root.visible) views.update(time, reduced);
  };
  root.userData.onStairs = () => lane === 'stairs';
  root.userData.floorHeightAt = (_, zz, base) => base + rise * (lane === 'stairs'
    ? clamp((foot - zz) / (foot - top), 0, 1) : Number(lane === 'gallery'));
  root.userData.constrainWalk = (player, lastX, lastZ) => {
    let px = clamp(player.x - x, -6.45, right - .24);
    let pz = clamp(player.z - z, -4.57, 3.75);
    const prevZ = lastZ - z, previous = lane;
    if (lane === 'stairs') {
      if (pz >= foot) lane = 'lobby';
      else if (pz <= top) lane = 'gallery';
      else px = Math.max(px, edge + .23);
    } else if (lane === 'lobby') {
      if (px > edge - .23 && pz < foot) {
        if (prevZ >= foot && px >= edge + .23) lane = 'stairs';
        else if (prevZ >= foot) pz = foot;
        else px = edge - .23;
      }
      if (px < -2.9 && Math.abs(pz + 1.35) < .91) {
        if (lastX - x >= -2.9) px = -2.9;
        else pz = prevZ;
      }
      if (Math.abs(px) < 1.72 && Math.abs(pz - .25) < .8) {
        if (Math.abs(lastX - x) >= 1.72) px = lastX - x;
        else pz = prevZ;
      }
      if (Math.abs(px) < 2.19 && Math.abs(pz + 3.32) < .8) {
        if (Math.abs(lastX - x) >= 2.19) px = lastX - x;
        else pz = prevZ;
      }
    } else {
      pz = Math.min(pz, -.26);
      if (px > edge - .23 && pz > top) {
        if (prevZ <= top && px >= edge + .23) lane = 'stairs';
        else if (prevZ <= top) pz = top;
        else px = edge - .23;
      }
    }
    if (previous !== lane || Math.hypot(px + x - lastX, pz - prevZ) > .004) {
      const normal = lane === 'gallery' ? 'valley' : 'atrium';
      if (root.userData.vista !== normal) root.userData.setVista(normal);
    }
    player.x = x + px;
    player.z = z + pz;
  };
  root.userData.setOpen = open => {
    root.visible = Boolean(open);
    lane = 'lobby';
    root.userData.setVista('atrium');
  };
  root.visible = false;
  return root;
}

export { createFutureBaseInterior };

