import * as THREE from 'three';

// A single indexed mesh keeps depth, picking, shadows and atmospheric entry
// on the same surface. Two movable grids replace holes in the coarser grid.
// A toroidal buffer keeps all samples that overlap after a 40 m step.
export function createLandingGrid(seed, biome, heightAt) {
  const geometry = new THREE.BufferGeometry();
  let count = 0;
  const layers = [[380, 4], [100, 2], [60, .5]].map(([radius, spacing]) => {
    const span = radius * 2 / spacing;
    const layer = { radius, spacing, span, start: count };
    count += (span + 1) ** 2;
    return layer;
  });
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
  const normals = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  // Work in private CPU arrays, including the topology. A raycast and a
  // render always see the same complete mesh, even halfway through a move.
  geometry.setAttribute('position', position.clone());
  geometry.setAttribute('color', color.clone());
  geometry.setAttribute('normal', normals.clone());
  geometry.setAttribute('uv', uv.clone());
  const index = new THREE.BufferAttribute(new Uint32Array(layers.reduce((sum, l, i) =>
    sum + 6 * (l.span ** 2 - (2 * (layers[i + 1]?.radius ?? 0) / l.spacing) ** 2), 0)), 1);
  geometry.setIndex(index.clone());

  const low = new THREE.Color(biome.groundLow), mid = new THREE.Color(biome.groundMid);
  const high = new THREE.Color(biome.groundHigh), rock = new THREE.Color(biome.rockColor);
  const mixed = new THREE.Color();
  const weathered = biome.name === 'earth-alpine' || biome.iceSeepage;
  const sampled = new Uint8Array(count);
  let centerX, centerZ;
  const anchor = value => THREE.MathUtils.clamp(Math.round(value / 40) * 40, -280, 280);
  // Coordinates in the mesh are exact multiples of the layer spacing.
  const slot = (level, x, z) => {
    const stride = level.span + 1;
    const i = (x / level.spacing + stride * 8) % stride;
    const j = (z / level.spacing + stride * 8) % stride;
    return level.start + j * stride + i;
  };
  const grid = new Uint32Array((layers[2].span + 1) ** 2);
  function* build(cx, cz) {
    let offset = 0;
    for (let k = 0; k < layers.length; k++) {
      const layer = layers[k], outer = layers[k - 1], inner = layers[k + 1];
      const { span, radius, spacing } = layer, row = span + 1;
      const startX = (k ? cx : 0) - radius, startZ = (k ? cz : 0) - radius;
      for (let j = 0; j <= span; j++) {
        yield;
        const wz = startZ + j * spacing;
        for (let i = 0; i <= span; i++) {
          const wx = startX + i * spacing;
          const idx = j * row + i;
          if (inner && Math.abs(wx - cx) < inner.radius && Math.abs(wz - cz) < inner.radius) continue;
          if (outer && (!i || !j || i === span || j === span)) {
            // Weld fine edges directly to coarse indices. Collapsed triangles
            // have zero area and cannot open a crack at a tile boundary.
            const s = outer.spacing;
            // Break halfway ties toward the nearest corner. Rounding
            // toward +infinity would leave a collinear face at the NW corner.
            const snapX = cx + Math.sign(wx - cx) * Math.round(Math.abs(wx - cx) / s) * s;
            const snapZ = cz + Math.sign(wz - cz) * Math.round(Math.abs(wz - cz) / s) * s;
            grid[idx] = slot(outer, snapX, snapZ);
            continue;
          }
          const p = grid[idx] = slot(layer, wx, wz);
          if (sampled[p] && position.getX(p) === wx && position.getZ(p) === wz) continue;
          sampled[p] = 1;
          position.setXYZ(p, wx, heightAt(wx, wz, seed), wz);
          uv.setXY(p, wx / 760 + .5, .5 - wz / 760);
        }
      }
      for (let j = 0; j < span; j++) {
        if (!(j % 12)) yield;
        const dz = Math.abs(startZ + (j + .5) * spacing - cz);
        for (let i = 0; i < span; i++) {
          if (inner && dz < inner.radius && Math.abs(startX + (i + .5) * spacing - cx) < inner.radius) continue;
          const p = j * row + i;
          index.array[offset++] = grid[p];
          index.array[offset++] = grid[p + row];
          index.array[offset++] = grid[p + 1];
          index.array[offset++] = grid[p + 1];
          index.array[offset++] = grid[p + row];
          index.array[offset++] = grid[p + row + 1];
        }
      }
    }
    yield;
    normals.array.fill(0);
    const pa = new THREE.Vector3(), pb = pa.clone(), pc = pa.clone();
    for (let i = 0; i < offset; i += 3) {
      if (i % 6144 === 0) yield;
      const a = index.array[i], b = index.array[i + 1], c = index.array[i + 2];
      pa.fromBufferAttribute(position, a);
      pb.fromBufferAttribute(position, b);
      pc.fromBufferAttribute(position, c);
      const v = pc.sub(pb).cross(pa.sub(pb));
      for (let j = i; j < i + 3; j++) {
        const k = index.array[j] * 3;
        normals.array[k] += v.x;
        normals.array[k + 1] += v.y;
        normals.array[k + 2] += v.z;
      }
    }
    for (let i = 0; i < count; i++) {
      if (!(i % 1024)) yield;
      pa.fromBufferAttribute(normals, i).normalize().toArray(normals.array, i * 3);
      const y = position.getY(i);
      const slope = (1 - normals.getY(i)) * 2.8;
      const strata = weathered ? 0 : Math.sin(y * 1.45 + position.getX(i) * .05 - position.getZ(i) * .04) * .08;
      const h = THREE.MathUtils.clamp((y + 15) / 34 + strata, 0, 1);
      mixed.copy(low).lerp(mid, Math.min(1, h * 1.3)).lerp(high, h * h * .72);
      mixed.lerp(rock, THREE.MathUtils.smoothstep(slope, .24, .68));
      mixed.toArray(color.array, i * 3);
    }
    yield;
    for (const [target, src] of [[geometry.index, index], [geometry.attributes.position, position],
      [geometry.attributes.color, color], [geometry.attributes.normal, normals], [geometry.attributes.uv, uv]]) {
      target.array.set(src.array);
      target.needsUpdate = true;
    }
    if (!geometry.boundingSphere) {
      geometry.computeBoundingSphere();
      geometry.boundingSphere.radius += 32;
    }
    centerX = cx;
    centerZ = cz;
  }

  let job;
  function update(x, z, budgetMs = Infinity) {
    const cx = anchor(x), cz = anchor(z);
    if (!job) {
      if (cx === centerX && cz === centerZ) return false;
      job = build(cx, cz);
    }
    const deadline = performance.now() + budgetMs;
    do {
      if (job.next().done) {
        job = null;
        return true;
      }
    } while (performance.now() < deadline);
    return false;
  }
  update(0, 0);
  return { geometry, update };
}
