import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Build a compact, double-arc ELYSANTHEM craft for close fly-by views. */
export function createFlypastCraftGeometry() {
  const pieces = [];
  const palette = {
    pearl: new THREE.Color('#eee9df'),
    pearlLight: new THREE.Color('#fffaf0'),
    graphite: new THREE.Color('#202b37'),
    gold: new THREE.Color('#c6a66b'),
    cyan: new THREE.Color('#51d8dd'),
    glass: new THREE.Color('#263f50'),
  };

  function append(pos, col, indices) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    pieces.push(g);
  }
  function colorInto(out, c) { out.push(c.r, c.g, c.b); }
  function box(cx, cy, cz, sx, sy, sz, c, bevelColor = c) {
    const g = new THREE.BoxGeometry(sx, sy, sz, 1, 1, 1);
    const p = g.getAttribute('position'), colors = [];
    for (let i = 0; i < p.count; i++) {
      const shade = p.getY(i) > sy * .2 ? bevelColor : c;
      colorInto(colors, shade);
    }
    g.translate(cx, cy, cz);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.deleteAttribute('uv');
    g.computeVertexNormals(); pieces.push(g);
  }
  function ellipsoid(cx, cy, cz, rx, ry, rz, c, seg = 12, rings = 8) {
    const g = new THREE.SphereGeometry(1, seg, rings);
    const p = g.getAttribute('position'), colors = [];
    for (let i = 0; i < p.count; i++) colorInto(colors, c===palette.pearl && p.getY(i)>.15 ? palette.pearlLight : c);
    g.scale(rx, ry, rz); g.translate(cx, cy, cz);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.deleteAttribute('uv');
    g.computeVertexNormals(); pieces.push(g);
  }

  // Center keel and layered nacelle: narrow nose, deep graphite underside.
  ellipsoid(0,-.065,0,.174,.092,.84,palette.graphite,10,6);
  ellipsoid(0, .005, -.015, .205, .105, .92, palette.pearl, 14, 8);
  ellipsoid(0, .078, -.34, .115, .073, .32, palette.glass, 12, 8);
  ellipsoid(0,-.016,-.76,.089,.055,.24,palette.gold,8,5);

  // Paired crescent wings. Each is a smoothly swept, gently cambered shell,
  // with a fine darker lower face and closed perimeter for readable back views.
  for (const side of [-1, 1]) {
    const pos = [], col = [], idx = [];
    const nx = 13, nz = 4, span = .67;
    const vertex = (u, v, lower) => {
      const x = side * (.12 + span * u);
      const lead = -.60 + .33 * u + .62 * u * u;
      const trail = .12 + .36 * Math.sin(Math.PI * u * .69) + .075 * u;
      const z = lead + (trail - lead) * v;
      const camber = .035 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      const y = (lower ? -.064 : .025)*(1-.78*u*u) + camber + .082*u*u;
      return [x, y, z];
    };
    for (let layer = 0; layer < 2; layer++) {
      const lower = layer === 1, offset = pos.length / 3;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const u = i / nx, v = j / nz, [x,y,z] = vertex(u,v,lower);
        pos.push(x,y,z);
        const c = lower ? palette.graphite : (v < .12 ? palette.gold : palette.pearl);
        colorInto(col, c);
      }
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const a = offset + i * (nz + 1) + j, b = a + nz + 1;
        if (lower) idx.push(a,b,a+1,b,b+1,a+1);
        else idx.push(a,a+1,b,b,a+1,b+1);
      }
    }
    // Close leading/trailing and tip/root edges with slim pale-gold sidewalls.
    const base = (nx + 1) * (nz + 1);
    for (let i = 0; i < nx; i++) for (const j of [0,nz]) {
      const a = i*(nz+1)+j, b = a+nz+1;
      idx.push(a,b,base+a, b,base+b,base+a);
    }
    for (let j = 0; j < nz; j++) {
      const a=j, b=j+1, ta=nx*(nz+1)+j, tb=ta+1;
      idx.push(a,b,base+a,b,base+b,base+a,ta,base+ta,tb,tb,base+ta,base+tb);
    }
    append(pos,col,idx);
  }

  // Twin inset exhausts and small lateral navigation lights.
  for (const side of [-1,1]) {
    ellipsoid(side*.232,-.051,.21,.056,.062,.399,palette.graphite,8,5);
    box(side*.232,-.046,.591,.077,.036,.044,palette.cyan);
    box(side*.163,-.023,-.06,.021,.018,.88,palette.gold);
    ellipsoid(side*.085, -.09, .70, .062, .045, .12, palette.cyan, 12, 8);
    ellipsoid(side*.54, .035, -.015, .025, .018, .045, palette.cyan, 8, 6);
    ellipsoid(side*.25, -.078, .46, .065, .018, .10, palette.gold, 10, 6);
  }
  const merged = mergeGeometries(pieces, false);
  for (const g of pieces) g.dispose();
  if (!merged) throw new Error('Flypast craft geometry merge failed');
  merged.translate(0, .0045, .015);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}
