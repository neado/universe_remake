// A local fracture map for each of the three Europa exhibit cameras.
// The ice starts as a sheet. Splits inherit the edges of a parent, then
// adjacent pieces separate, tilt, or disintegrate in crushed pockets.
// Colours and heights are illustrative. The native orbit has its own atlas.
const SIDE = 640;
const SEEDS = [0xa07b13, 0xd2ce61, 0x574bd9];
let packed;

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Each split gets its own profile in the original sheet's coordinates.
// Irregularly spaced bends and shorter ledges share a trace on both banks.
// Keep this stream separate so trimming a bank cannot move the next slab.
function traceCut(cut, from, to) {
  const random = randomStream(Math.round(from * 319993 + to * 785831));
  cut.origin = Math.floor(Math.min(from, to));
  const values = cut.values = new Float32Array(Math.ceil(Math.abs(from - to)) + 3);
  for (const [min, range, strength] of [[8, 16, 5.15], [3, 8, 1.75]]) {
    let start = 0, a = random() * 2 - 1;
    while (start < values.length) {
      const span = min + Math.floor(range * random());
      // A succession of nearly equal offsets would just translate the
      // straight cut. Allow short shelves, then turn the crack inwards.
      let b = random() * 2 - 1;
      if (Math.abs(b - a) < .51) b += b > 0 ? -1 : 1;
      for (let i = 0; i < span && start + i < values.length; i++) {
        values[start + i] += strength * (a + (b - a) * i / span);
      }
      a = b;
      start += span;
    }
  }
}

// Each vertex carries the cut of its incoming segment. At a T junction the
// shorter segments retain their position along the longer parent's trace.
function split(shape, nx, ny, plane) {
  const parts = [[], []];
  const cut = { tx: -ny, ty: nx };
  let first;
  let a = shape.at(-1);
  let da = a[0] * nx + a[1] * ny - plane;
  for (const b of shape) {
    const db = b[0] * nx + b[1] * ny - plane;
    if ((da > 0) !== (db > 0)) {
      const f = da / (da - db);
      const hit = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const along = hit[0] * cut.tx + hit[1] * cut.ty;
      if (first === undefined) first = along;
      else if (Math.abs(along - first) > 15) traceCut(cut, first, along);
      parts[Number(da > 0)].push([...hit, b[2]]);
      parts[Number(db > 0)].push([...hit, cut]);
    }
    parts[Number(db > 0)].push(b);
    a = b;
    da = db;
  }
  return parts;
}

function* fracture(shape, random, phase, depth = 0, splinter = false) {
  let x = 0, y = 0, area = 0, xx = 0, yy = 0, xy = 0;
  let prev = shape.at(-1);
  for (const point of shape) {
    const [u, v] = point;
    x += u;
    y += v;
    area += prev[0] * v - prev[1] * u;
    prev = point;
  }
  x /= shape.length;
  y /= shape.length;
  for (const [u, v] of shape) {
    xx += (u - x) ** 2;
    yy += (v - y) ** 2;
    xy += (u - x) * (v - y);
  }
  const size = Math.sqrt(Math.abs(area) * .5);
  if (size < 2) return;
  // Broad undamaged slabs give way to clusters of splinters. Density varies
  // smoothly over the sheet and never resets at a cell boundary.
  const stress = .49 + .26 * Math.sin(.029 * x + .016 * y + 1.4 * Math.sin(y * .026 + phase))
    + .22 * Math.cos(.018 * x - .037 * y + phase) + .12 * Math.sin(.062 * y + .033 * x - phase);
  const target = (splinter ? 22 - 9 * stress : 85 - 65 * stress) * (.55 + .98 * random());
  if (depth < 22 && size > Math.max(5, target)) {
    const angle = .5 * Math.atan2(2 * xy, xx - yy) + (random() - .5) * 1.99;
    const nx = Math.cos(angle), ny = Math.sin(angle);
    const plane = x * nx + y * ny + (random() - .5) * size * .48;
    const halves = split(shape, nx, ny, plane);
    if (halves.every(part => part.length >= 3)) {
      for (const half of halves) yield* fracture(half, random, phase, depth + 1, splinter);
      return;
    }
  }
  // A broken slab can leave a pocket of crushed ice instead of another
  // closed outline. The smaller plates have more freedom to drift.
  if (splinter) {
    if (random() < .17) return;
  } else if (random() < .035 + .16 * stress) {
    if (size > 12) yield* fracture(shape, randomStream((x * 76831 + y * 96703) | 0), phase, 0, true);
    return;
  }
  const mobility = splinter ? 1.25 : .18 + stress * .48 + .25 * random();
  const angle = (random() - .5) * 1.12 * mobility;
  const scale = 1.01 - mobility * (.038 + .17 * random());
  const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
  const dx = x + (random() - .5) * size * .36 * mobility;
  const dy = y + (random() - .5) * size * .36 * mobility;
  const points = shape.map(([u, v]) =>
    [dx + c * (u - x) - s * (v - y), dy + s * (u - x) + c * (v - y)]);
  yield { points, shape, x: dx, y: dy, size, random, splinter };
}

// Leave small splinters untouched. Taper offsets at junctions to avoid
// splitting a narrow tip off a slab or extending a notch past its corner.
function bankProfile(a, b, length, size) {
  const cut = b[2];
  if (!cut?.values || length <= 15 || size <= 14) return;
  const along = p => p[0] * cut.tx + p[1] * cut.ty - cut.origin;
  const start = along(a), step = (along(b) - start) / length;
  const gain = Math.min(1, (size - 14) / 20, (length - 15) / 18);
  const samples = new Float32Array(Math.ceil(length) + 1);
  for (let i = 1; i < length; i++) {
    const s = start + step * i, k = Math.floor(s);
    const d = cut.values[k] + (cut.values[k + 1] - cut.values[k]) * (s - k);
    samples[i] = d * gain / step * Math.min(1, i / 8, (length - i) / 8);
  }
  // Once apart the two lips weather independently. Remove a few wedges
  // from one bank, with a short steep break and a longer fractured shelf.
  const random = randomStream(Math.round(a[0] * 39709 + b[1] * 64513));
  let pos = 2 + random() * Math.min(32, length * .68);
  while (pos < length - 9) {
    const width = Math.min(8 + 15 * random(), length - pos - 1);
    const depth = Math.min(width * .38, .9 + 3.5 * random()) * gain;
    const pivot = .12 + .72 * random();
    const lip = .60 + .30 * random();
    for (let i = Math.ceil(pos); i < pos + width; i++) {
      const t = (i - pos) / width;
      const ramp = Math.min(t / pivot, (1 - t) / (1 - pivot));
      samples[i] = Math.min(9, samples[i] + depth * Math.min(1, ramp / lip));
    }
    pos += width + 10 + random() * 38;
  }
  return samples;
}

async function bakePatch(bytes, bearings, index) {
  const stride = SIDE * SEEDS.length;
  function paint({ points, shape, x, y, size, random, splinter }) {
    const edges = [];
    let a = points.at(-1), x0 = SIDE, x1 = 0, y0 = SIDE, y1 = 0;
    let pad = 0;
    for (let j = 0; j < points.length; j++) {
      const b = points[j];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const length = Math.hypot(dx, dy);
      if (length > 1e-6) {
        const bank = splinter ? null : bankProfile(shape.at(j - 1), shape[j], length, size);
        if (bank) pad = 9;
        edges.push({ nx: -dy / length, ny: dx / length,
          plane: (dy*a[0] - dx*a[1]) / length, offset: -(dx*a[0] + dy*a[1]) / length, bank });
      }
      x0 = Math.min(x0, b[0]);
      x1 = Math.max(x1, b[0]);
      y0 = Math.min(y0, b[1]);
      y1 = Math.max(y1, b[1]);
      a = b;
    }
    if (edges.length < 3) return;
    const tilt = random() * Math.PI * 2;
    const bearing = Math.round(tilt * 255 / (Math.PI * 2));
    const tx = Math.cos(tilt) / size, ty = Math.sin(tilt) / size;
    const lift = .36 + .32 * random(), frost = .10 + .69 * random();
    const bevel = Math.min(5, 1.45 + size * (.012 + random() * .042));
    const spacing = .30 + random() * .52;
    const bands = .12 + .88 * random() ** 2;
    const weight = splinter ? .61 + .30 * random() : 1;
    // An older line frozen into a slab moves with it. It stops abruptly
    // at the fracture and is partially buried by younger frost.
    const remnant = size > 26 && bands > .22;
    const offset = (frost - .39) * size * .63;
    for (let v = Math.max(0, Math.ceil(y0 - pad)); v <= Math.min(y1 + pad, SIDE - 1); v++) {
      for (let u = Math.max(0, Math.ceil(x0 - pad)); u <= Math.min(x1 + pad, SIDE - 1); u++) {
        let d = bevel;
        for (let k = 0; k < edges.length && d > 0; k++) {
          const e = edges[k];
          let distance = e.nx * u + e.ny * v + e.plane;
          if (e.bank && Math.abs(distance) < bevel + pad) {
            const s = e.ny * u - e.nx * v + e.offset;
            if (s > 0 && s < e.bank.length - 1) {
              const i = Math.floor(s);
              distance -= e.bank[i] + (e.bank[i + 1] - e.bank[i]) * (s - i);
            }
          }
          d = Math.min(d, distance);
        }
        if (d <= 0) continue;
        const t = d / bevel, cover = weight * t * t * (3 - 2 * t);
        const at = 4 * (stride * v + SIDE * index + u);
        if (cover * 255 <= bytes[at]) continue;
        const slope = (u-x) * tx + (v-y) * ty;
        const cross = ((u-x)*ty - (v-y)*tx) * size;
        const phase = spacing * cross + 1.75*slope;
        const vein = .46 + .34 * Math.sin(phase) + .20 * Math.sin(1.92 * phase + slope);
        const scar = remnant ? Math.max(0, 1 - Math.abs(cross - offset + 6*slope*slope) * .59) : 0;
        // Premultiply every property by coverage for stable minification.
        bytes[at] = Math.round(255 * cover);
        bytes[at+1] = Math.round(255 * cover * Math.min(.98, Math.max(.09, lift + .48*slope - .066*scar)));
        bytes[at+2] = Math.round(255 * cover * Math.min(1, Math.max(0, frost + .54*slope - .32*scar)));
        bytes[at+3] = Math.round(255 * cover * bands * Math.max(0, vein));
        // Store the winning slab's own axis. Do not average orientations
        // across a fracture or advance the seed used for the next split.
        bearings[at / 2] = bearing;
      }
    }
  }
  // Yield between pieces during a cold open. The order of RNG draws is
  // independent of the number of slices the device needs.
  const sheet = [[0, 0], [SIDE, 0], [SIDE, SIDE], [0, SIDE]];
  let start = performance.now();
  for (const piece of fracture(sheet, randomStream(SEEDS[index]), index * 2.1)) {
    paint(piece);
    if (typeof window !== 'undefined' && performance.now() - start > 10) {
      if (window.scheduler?.yield) await window.scheduler.yield();
      else await new Promise(resolve => setTimeout(resolve, 0));
      start = performance.now();
    }
  }
}

async function bakeAtlas() {
  const bytes = new Uint8Array(SIDE * SIDE * 4 * SEEDS.length);
  const bearings = new Uint8Array(bytes.length / 2);
  for (let i = 0; i < SEEDS.length; i++) await bakePatch(bytes, bearings, i);
  // Only interpolate the grain inside a single slab. Both texels along a
  // change of direction lose their fine fibres, including diagonal contacts.
  const row = 2 * SIDE * SEEDS.length;
  for (let y = 1; y < SIDE - 1; y++) {
    for (let k = row * y + 2; k < row * (y + 1) - 2; k += 2) {
      const a = bearings[k];
      if (bytes[k * 2] < 140) continue;
      if (bearings[k - 2] === a && bearings[k + 2] === a &&
          bearings[k - row] === a && bearings[k + row] === a &&
          bearings[k - row - 2] === a && bearings[k - row + 2] === a &&
          bearings[k + row - 2] === a && bearings[k + row + 2] === a) bearings[k + 1] = 255;
    }
  }
  return { bytes, bearings };
}

export async function createEuropaRaftTexture(THREE) {
  // Cache ONLY the immutable procedural bytes. Each gallery instance owns
  // its sampler, so disposing the poster cannot invalidate an open exhibit.
  packed ??= bakeAtlas();
  const map = new THREE.DataTexture((await packed).bytes, SIDE * SEEDS.length, SIDE);
  map.name = 'Europa fractured ice';
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export async function createEuropaBearingTexture(THREE) {
  packed ??= bakeAtlas();
  const map = new THREE.DataTexture((await packed).bearings, SIDE * SEEDS.length, SIDE, THREE.RGFormat);
  map.name = 'Europa ice grain directions';
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return map;
}
