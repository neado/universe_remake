import { createSharedStargateAsset } from './elysanthem-stargate.js';
import { createHomeportMiniature } from './homeport-miniature.js';
import { createElysanthemCeramic, createElysanthemGoldTrim } from './elysanthem-palette.js';

// Low-detail version of the flight temple. The first two harmonics of one
// gallery in elysanthem-habitat.glb give its offset ellipse and over/under
// weave. Share the same ribbon and edge geometry across all three galleries.
function createTemple(THREE) {
  const group = new THREE.Group();
  const pearl = createElysanthemCeramic({ emissive:0xc4deff, emissiveIntensity:0.44 });
  const gold = createElysanthemGoldTrim({ emissive:0xffc166, emissiveIntensity:0.78 });
  const path = Array.from({length:72}, (_,i) => {
    const t = i*Math.PI/36, c = Math.cos(t), s = Math.sin(t);
    return new THREE.Vector3(1.54+4.70*c-2.13*s, 0.60*s-0.42*Math.sin(2*t), -0.82-2.55*c-3.91*s);
  });
  const shape = new THREE.CatmullRomCurve3(path,true);
  const ribbon = new THREE.TubeGeometry(shape,96,0.38,10,true);
  const trim = new THREE.TubeGeometry(shape,96,0.048,6,true);
  for (let i=0; i<=96; i++) {
    const p = shape.getPointAt(i/96);
    for (let j=0; j<=10; j++) {
      const k = i*11+j, pos = ribbon.attributes.position;
      pos.setY(k,p.y+(pos.getY(k)-p.y)*0.32);
    }
  }
  ribbon.computeVertexNormals();
  for (let i=0; i<3; i++) {
    const loop = new THREE.Group();
    loop.rotation.y = i*Math.PI*2/3;
    loop.add(new THREE.Mesh(ribbon,pearl));
    for (const side of [-1,1]) {
      const line = new THREE.Mesh(trim,gold);
      line.position.y = side*0.125;
      loop.add(line);
    }
    group.add(loop);
  }
  const lens = new THREE.Mesh(new THREE.OctahedronGeometry(1.26),
    new THREE.MeshStandardMaterial({color:0x5686d6,emissive:0x174797,roughness:0.2,metalness:0.32}));
  lens.scale.y = 1.618;
  group.add(lens);
  group.rotation.set(-Math.PI*0.36,0.28,0.14);
  return group;
}

function hashString(value) {
  let hash = 2166136261;
  for (const char of String(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function seededRandom(seed) {
  let state = seed || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function createFlightLandmarks(THREE, sector, maxOrbit, retireMaterial) {
  const group = new THREE.Group();
  group.name = `flight-landmarks-${sector?.id || 'sector'}`;
  const anchors = new Map();
  const port = sector.id==='imperial-core' ? createHomeportMiniature(THREE) : null;
  if (port) {
    const mount = new THREE.Group();
    mount.name = 'homeport-ring';
    // Keep the primary visible through the aperture on final approach.
    mount.position.set(-43,16,50);
    mount.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
      new THREE.Vector3(-0.12,0.54,0.83).normalize());
    mount.add(port.group);
    group.add(mount);
    anchors.set(mount.name,mount);
  }
  const rotating = [];
  const gates = [];
  const wonders = Array.isArray(sector?.wonders) ? sector.wonders : [];
  const excluded = (w) => w.isStarAnchor || w.isDysonAnchor || w.isBlackHole || w.isPulsar || w.planetType || w.isBinaryAccretion;
  const selected = wonders.filter((w) => !excluded(w) && w.pos && w.id);
  const limit = Math.max(8, (Number(maxOrbit) || 80) * 0.86);
  const mat = (color, emissive = 0x000000, opacity = 1) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.45, metalness: 0.62, roughness: 0.34, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
  const sphere = new THREE.SphereGeometry(1, 10, 8);
  const tube = (radius, tubeRadius, color, arc = Math.PI * 2, segments = 48) => new THREE.Mesh(new THREE.TorusGeometry(radius, tubeRadius, 5, segments, arc), mat(color, color, 0.9));
  const v3 = (a) => new THREE.Vector3(a[0] || 0, a[1] || 0, a[2] || 0);
  const makeBase = (w, i) => {
    const p = v3(w.pos).sub(v3(sector.starPos || [0, 0, 0]));
    const raw = p.length();
    // Preserve catalog directions while compressing the source's very large coordinates.
    const target = Math.min(limit, Math.max(10, 11 + Math.sqrt(i + 1) * limit * 0.38));
    const position = raw > 0 ? p.multiplyScalar(target / raw) : new THREE.Vector3(target * Math.cos(i * 2.4), 0, target * Math.sin(i * 2.4));
    const node = new THREE.Group(); node.name = w.id; node.position.copy(position); group.add(node);
    anchors.set(w.id, node);
    return node;
  };
  selected.forEach((w, i) => {
    const node = makeBase(w, i), color = w.color ?? 0x9bbbd4;
    const r = Math.max(0.42, Math.min(2.8, (w.radius || 10) * 0.065));
    if (w.isComet) {
      const core = new THREE.Mesh(sphere, mat(color, color)); core.scale.setScalar(r); node.add(core);
      const away = node.position.clone().normalize();
      if (away.lengthSq() < 0.01) away.set(0, 0, 1);
      const length = Math.min(12, Math.max(4, (w.tailLen || 150) * 0.026));
      const orient = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), away);
      const dust = new THREE.Mesh(new THREE.ConeGeometry(r * 0.52, length, 7, 1, true), mat(color, color, 0.38));
      dust.position.copy(away).multiplyScalar(r + length * 0.5);
      dust.quaternion.copy(orient);
      node.add(dust);
      const ion = new THREE.Mesh(new THREE.ConeGeometry(r * 0.18, length * 1.15, 6, 1, true), mat(0x9fe8ff, 0x54c8ff, 0.6));
      ion.position.copy(away).multiplyScalar(r + length * 0.57);
      ion.quaternion.copy(orient);
      node.add(ion);
    } else if (w.isAsteroidBelt) {
      node.position.set(0, 0, 0);
      const belt = new THREE.Group(); node.add(belt);
      belt.rotation.set(...(w.tilt || [0.08, 0.05, 0]));
      const sourceOuter = Math.max(1, w.outerR || 1800);
      const sourceInner = Math.max(0, w.innerR || sourceOuter * 0.75);
      const outer = limit * 0.88;
      const inner = outer * THREE.MathUtils.clamp(sourceInner / sourceOuter, 0.48, 0.92);
      const random = seededRandom(hashString(w.id));
      const count = 720;
      const positions = new Float32Array(count * 3);
      for (let j = 0; j < count; j++) {
        const angle = random() * Math.PI * 2;
        const radius = Math.sqrt(inner * inner + random() * (outer * outer - inner * inner));
        positions.set([Math.cos(angle) * radius, (random() - 0.5) * 0.44, Math.sin(angle) * radius], j * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      belt.add(new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.78 })));
      rotating.push([belt, 0.08 + (i % 4) * 0.025]);
    } else if (w.isGate) {
      const gate = createSharedStargateAsset({radius:4.65, retireMaterial});
      node.rotation.set(-0.28,-1.28,0.1,'YXZ');
      node.add(gate.group);
      gates.push(gate);
    } else if (w.isStation) {
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 1.9, 8), mat(color)); node.add(hub);
      for (const sign of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.22), mat(0xb9d9ed)); arm.position.set(sign * 0.82, 0, 0); node.add(arm); const pod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.52), mat(w.warmStation ? 0xffc875 : color, w.warmStation ? 0x9c5a18 : 0x000000)); pod.position.set(sign * 1.8, 0, 0); node.add(pod); }
      node.add(tube(0.85, 0.055, 0x79d8ef, Math.PI * 1.45, 28));
    } else if (w.isElysanthem) {
      const temple = createTemple(THREE);
      node.add(temple);
      rotating.push([node, 0.08]);
    } else {
      const marker = new THREE.Mesh(sphere, mat(color, color)); marker.scale.setScalar(r); node.add(marker);
    }
  });
  return {
    group, anchors,
    update(time,dt) {
      port?.update(time);
      for (const [object, speed] of rotating) object.rotation.y = time * speed;
      for (const gate of gates) gate.update(time,dt);
    },
    dispose() {
      for (const gate of gates) {
        gate.group.removeFromParent();
        gate.dispose();
      }
    },
  };
}
