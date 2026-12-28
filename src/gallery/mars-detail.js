// Native Viking luminance tiles cover 45° each. Load only the neighbourhood
// of the viewed point. The 4K colour map stays visible during fetch or failure.
export function createMarsDetail(THREE, mesh, radius) {
  const uniforms = mesh.material.uniforms;
  const slots = Array.from({ length: 4 }, (_, i) => {
    const map = uniforms['uTile' + i] = { value: null };
    return { map, coord: new THREE.Vector3(0, 0, 0), key: '' };
  });
  uniforms.uTileCoords = { value: slots.map(s => s.coord) };
  uniforms.uCloseness = { value: 0 };
  let timer, lastRequest = '', lastStatus = '', disposed = false;
  const status = value => {
    if (lastStatus === value || disposed) return;
    lastStatus = value;
    mesh.userData.galleryView.onDetailChange?.(value);
  };
  function release(slot) {
    slot.request?.abort();
    slot.request = null;
    slot.map.value?.dispose();
    slot.map.value?.image.close();
    slot.map.value = null;
    slot.key = '';
    slot.coord.z = 0;
  }
  async function load(slot, { key, x, y }) {
    const request = slot.request = new AbortController();
    slot.key = key;
    try {
      const res = await fetch(`./mars/detail/viking-${key}.webp`, { signal: request.signal });
      if (!res.ok) throw new Error('Viking ' + res.status);
      const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' });
      if (request.signal.aborted || bitmap.width !== 2880 || bitmap.height !== 2880) {
        bitmap.close();
        return;
      }
      const map = new THREE.Texture(bitmap);
      map.format = THREE.RedFormat;
      map.flipY = false;
      map.needsUpdate = true;
      slot.map.value = map;
      slot.coord.set(x, y, 0);
      slot.start = performance.now();
    } catch (err) {
      if (!request.signal.aborted) console.warn('Viking 近景未载入，保留全球底图', key, err);
    } finally {
      if (slot.request === request) slot.request = null;
    }
  }
  function schedule(tiles) {
    const signature = tiles.map(t => t.key).join(',');
    if (signature === lastRequest) return;
    lastRequest = signature;
    clearTimeout(timer);
    for (const s of slots) {
      if (s.key && !tiles.some(t => t.key === s.key)) release(s);
    }
    if (!tiles.length) {
      timer = null;
      status('');
      return;
    }
    status('loading');
    // Do not start a fresh download for every position crossed during a drag.
    timer = setTimeout(() => {
      timer = null;
      for (const t of tiles) {
        if (!slots.some(s => s.key === t.key)) load(slots.find(s => !s.key), t);
      }
    }, 100);
  }
  function update(camera, lon, lat) {
    const lens = camera.projectionMatrix.elements;
    const scale = Math.max(lens[0], lens[5]) * radius / Math.max(.01, camera.position.length() - radius);
    const close = uniforms.uCloseness.value = uniforms.uEnhanced.value
      ? THREE.MathUtils.smoothstep(scale, 1.5, 4.4) : 0;
    const tiles = [];
    if (close > 0 && Math.abs(lat) < 85) {
      const cx = (lon + 360) % 360 / 45, cy = (90 - lat) / 45;
      const span = 1.6 / scale;
      const xSpan = span * Math.max(1, camera.aspect) / Math.cos(THREE.MathUtils.degToRad(lat));
      const ySpan = span * Math.max(1, 1 / camera.aspect);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const col = Math.floor(cx - .5) + i, y = Math.floor(cy - .5) + j;
        if (y < 0 || y > 3 || Math.abs(cx-col-.5) > .5+xSpan || Math.abs(cy-y-.5) > .5+ySpan) continue;
        const x = (col + 8) % 8;
        tiles.push({ x, y, key: x + '-' + y });
      }
    }
    schedule(tiles);
    if (!tiles.length) status(close > 0 ? 'procedural' : '');
  }
  mesh.onBeforeRender = () => {
    if (!lastRequest || timer) return;
    const now = performance.now();
    let loading = false, failed = false;
    for (const s of slots) {
      if (!s.key) continue;
      if (s.map.value) s.coord.z = THREE.MathUtils.smoothstep(now - s.start, 0, 220);
      if (s.request || (s.map.value && s.coord.z < 1)) loading = true;
      else if (!s.map.value) failed = true;
    }
    status(loading ? 'loading' : failed ? 'fallback' : 'ready');
  };
  mesh.dispose = () => {
    disposed = true;
    clearTimeout(timer);
    slots.forEach(release);
  };
  return update;
}

export const marsTilesGLSL = /* glsl */ `
  uniform sampler2D uTile0, uTile1, uTile2, uTile3;
  uniform vec3 uTileCoords[4];

  // The raster is north-first, with its origin on the prime meridian.
  float nativeDust(float base, float blend, vec2 mapUV) {
    vec2 st = vec2(mapUV.x * 8., (1. - mapUV.y) * 4.);
    vec2 dx = dFdx(st), dy = dFdy(st);
    vec2 tile = floor(vec2(mod(st.x, 8.), st.y));
    vec2 uv = fract(st);
    for (int i = 0; i < 4; ++i) {
      vec3 slot = uTileCoords[i];
      if (slot.z <= 0. || any(notEqual(slot.xy, tile))) continue;
      float tone;
      if (i == 0) tone = textureGrad(uTile0, uv, dx, dy).r;
      else if (i == 1) tone = textureGrad(uTile1, uv, dx, dy).r;
      else if (i == 2) tone = textureGrad(uTile2, uv, dx, dy).r;
      else tone = textureGrad(uTile3, uv, dx, dy).r;
      // Both sides share the same low-frequency colour at a tile boundary.
      // This also masks the final texel when just one neighbour is resident.
      vec2 edge = min(uv, 1.-uv);
      float feather = smoothstep(0., 7./2880., min(edge.x,edge.y));
      return mix(base, tone, blend * slot.z * feather);
    }
    return base;
  }
`;

export const marsRockGLSL = /* glsl */ `
  // Continuous 3D coordinates avoid a longitude seam and texture swimming.
  float hashRock(vec3 v) {
    v = fract(v * vec3(.1031, .1030, .0973));
    v += dot(v, v.yzx + 33.33);
    return fract((v.x + v.y) * v.z);
  }
  // Return both height and its analytic derivative. Differentiating the
  // shading in screen space would leave 2x2 squares on high-contrast slopes.
  vec4 rockNoise(vec3 p) {
    vec3 i = floor(p), t = fract(p);
    vec3 f = t*t*(3.-2.*t);
    vec2 b = vec2(0.,1.);
    vec4 west = vec4(hashRock(i), hashRock(i+b.xyx), hashRock(i+b.xxy), hashRock(i+b.xyy));
    vec4 east = vec4(hashRock(i+b.yxx), hashRock(i+b.yyx), hashRock(i+b.yxy), hashRock(i+1.));
    vec4 u = mix(west, east, f.x), du = east - west;
    vec2 v = mix(u.xz, u.yw, f.y);
    vec2 dx = mix(du.xz, du.yw, f.y);
    vec3 grad = vec3(mix(dx.x,dx.y,f.z),mix(u.y-u.x,u.w-u.z,f.z),v.y-v.x);
    return vec4(grad * 6.*t*(1.-t), mix(v.x,v.y,f.z)-.5);
  }
  // Render-only relief. Slopes expose fractured material; plains carry softer
  // wind streaks. Neither source data nor the elevation readout is modified.
  vec3 reliefNormal(vec3 p, float pix, vec3 slope, float h, float amount, out float variation) {
    float cliff = smoothstep(.017,.16,length(slope));
    vec4 drift = rockNoise(p*177.);
    vec3 q = p + .00082 * vec3(drift.w, rockNoise(p*239.).w, rockNoise(p*303.).w);
    vec3 wind = normalize(vec3(.12,.82,-.36) + .28*drift.xyz);
    vec3 bed = q + vec3(.12,.82,-.36) * dot(q,vec3(.12,.82,-.36)) * 1.36;
    vec3 grad = vec3(0.);
    float stone = 0., freq = 510., weight = 1.;
    for (int i=0; i<6; ++i) {
      float keep = 1. - smoothstep(.23,.72,pix*freq);
      if (keep <= 0.) break;
      vec4 n = rockNoise(bed*freq);
      float ridge = sqrt(n.w*n.w + .003);
      float field = mix(n.w, (.17-ridge)*1.55, .24+.53*cliff);
      float slopeFactor = mix(1., -n.w/ridge*1.55, .24+.53*cliff);
      stone += field * keep * weight;
      grad += n.xyz * slopeFactor * keep * weight;
      bed += vec3(-.33,.72,.19) * (n.w/freq);
      freq *= 2.17;
      weight *= .74;
    }
    float phase = h*.009 + drift.w*10. + stone*2.;
    float ledge = cliff * (1. - smoothstep(.7,2.6,length(slope)*pix*radius*.009));
    grad += .6 * wind * dot(wind,grad) * (1.-cliff);
    grad -= p * dot(p,grad);
    variation = amount * ((.14 + .12*cliff)*stone + .038*sin(phase)*ledge);
    return (grad * (.069+.074*cliff) + slope * .34*cos(phase)*ledge) * amount;
  }
`;

export const closeSurface = marsTilesGLSL + marsRockGLSL + /* glsl */ `
  uniform float uCloseness;
  uniform bool uEnhanced;
  float nativeDust(float base, float blend) {
    return nativeDust(base,blend,mapUV);
  }
`;
