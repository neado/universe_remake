import {
  add,
  cross,
  dot,
  frame,
  normal,
  noiseTile,
  rocks,
  rnd,
  scale,
  stream,
  sun,
  transverse,
  unit,
  wind,
  exhaust,
} from './nucleus.mjs';
import * as shader from './optics.mjs';
const { max, min, cos, sin, PI } = Math;

function plumes() {
  const r = rnd(338),
    data = [];
  const strip = (path, width, kind, seed, power, tangent) => {
    const segments = kind === 2 ? 53 : 154;
    for (let j = 0; j <= segments; j++) {
      const t = (j / segments) ** 1.42;
      const p = path(t),
        edge = unit(add(path(t + 0.0001), p, -1));
      for (const side of [-1, 1]) {
        const vertex = [...p, ...tangent, t, side, width(t), kind, seed, power, ...edge];
        if (j === 0 && side === -1 && data.length) data.push(...data.slice(-15), ...vertex);
        data.push(...vertex);
      }
    }
  };
  for (let dust = 0; dust < 2; dust++) {
    const length = dust ? 27 : 34;
    for (let j = 0; j < 32; j++) {
      const s = r(),
        a = 2 * PI * r(),
        b = r(),
        layer = j < 2;
      const bend = layer ? 1 : 0.68 + 0.85 * r() ** 1.98,
        track = (t) => {
          const u = t * length;
          const spread = (layer ? 0 : 0.085 + s * (dust ? 0.76 : 0.49)) * (1 + 0.136 * u);
          const h = sin(a + 0.53 * u) * 0.12 + 0.093 * cos(1.55 * u + 7 * b) + 0.028 * sin(u * 3.41);
          return add(
            add(stream(u, dust, bend), transverse, spread * (cos(a) + h)),
            normal,
            spread * (sin(a) + 0.75 * h),
          );
        };
      const thin = dust ? 0.044 + 0.38 * b ** 2 : 0.009 + 0.135 * b ** 2;
      const band = j === 0 ? 1.48 : j === 1 ? (dust ? 0.79 : 0.46) : thin;
      const power =
        j === 0
          ? 0.138
          : j === 1
            ? dust
              ? 0.136
              : 0.216
            : (dust ? 0.026 : 0.076) * (0.29 + 1.44 * r() ** 1.43);
      strip(
        track,
        (t) => band * (0.72 + t * length * (dust ? 0.254 : 0.063)),
        dust,
        s,
        power,
        dust ? unit(add(wind, transverse, 0.62 * bend)) : wind,
      );
    }
  }
  for (const jet of exhaust) {
    const side = unit(cross(jet.dir, wind)),
      ortho = cross(jet.dir, side);
    for (let j = 0; j < 13; j++) {
      const a = r() * 2 * PI,
        b = r(),
        radius = j === 0 ? 0 : 0.032 + r() * 0.117;
      const dir = add(add(jet.dir, side, cos(a) * radius), ortho, sin(a) * radius);
      const axis = (t) => {
        const u = t * jet.len;
        return add(add(add(jet.point, dir, u), wind, 0.182 * u * u), ortho, 0.009 * sin(19 * t + a) * t);
      };
      strip(
        axis,
        (t) => (j === 0 ? 0.055 + 0.49 * t : 0.006 + 0.22 * t * (0.25 + b)),
        2,
        a,
        j === 0 ? 0.225 : 0.139 * jet.power,
        jet.dir,
      );
    }
  }
  return new Float32Array(data);
}
function grains() {
  const r = rnd(491),
    stars = [],
    particles = [];
  for (let i = 0; i < 49000; i++) {
    const z = 2 * r() - 1,
      a = 2 * PI * r(),
      rr = Math.sqrt(1 - z * z);
    const p = [rr * cos(a), rr * sin(a), z],
      s = r() ** 7,
      l = r();
    const tint = l < 0.21 ? [1, 0.75, 0.57] : l < 0.56 ? [0.52, 0.72, 1] : [0.85, 0.91, 1];
    stars.push(...p, ...tint, 1.28 + 2.49 * s, 0.11 + s * 0.98, 1, 0, 0, 0);
    if (s > 0.975) stars.push(...p, ...tint, 18 + 45 * r() ** 3, 0.69 + r(), 2, 0, 0, 0);
  }
  for (let i = 0; i < 20600; i++) {
    const u = r() ** 2 * 12.8,
      a = r() * PI * 2,
      b = r() ** 1.75;
    const w = (1.29 + 0.36 * u) * b;
    const v = add(add(stream(u, true, 0.4 + r()), normal, w * sin(a)), transverse, w * cos(a));
    const warm = r();
    particles.push(
      ...v,
      1,
      0.82,
      0.52 + 0.39 * warm,
      0.9 + r() ** 6 * 2,
      0.068 + 0.32 * r() ** 4,
      0,
      ...scale(wind, 0.14 + 0.5 * r()),
    );
  }
  for (let i = 0; i < 4100; i++) {
    const a = r() * PI * 2,
      z = r() * 2 - 1,
      l = 1.28 + 9 * r() ** 2.6,
      b = Math.sqrt(1 - z * z);
    const v = scale([b * sin(a), b * cos(a), z], l);
    const blur = z * l > 3.3;
    particles.push(
      ...v,
      0.71,
      0.88,
      1,
      blur ? 2 + r() ** 8 * 29 : 1 + r() ** 8 * 6,
      0.18 + 0.79 * r() ** 5,
      blur ? -1 : 0,
      ...scale(unit(v), r() * 0.29),
    );
  }
  for (const j of exhaust)
    for (let i = 0; i < 1080; i++) {
      const u = r() ** 2 * j.len * 0.72;
      const axis = add(add(j.point, j.dir, u), wind, 0.182 * u * u);
      const spray = add(axis, [r() - 0.5, r() - 0.5, r() - 0.5], 0.024 + 0.32 * u);
      particles.push(
        ...spray,
        0.67,
        0.92,
        1,
        0.6 + r() ** 6 * 2,
        0.12 + 0.48 * r(),
        0,
        ...scale(j.dir, 0.012 + r() * 0.2),
      );
    }
  return [new Float32Array(stars), new Float32Array(particles)];
}
function compile(g, vert, frag) {
  const p = g.createProgram();
  for (const [kind, src] of [
    [g.VERTEX_SHADER, vert],
    [g.FRAGMENT_SHADER, frag],
  ]) {
    const s = g.createShader(kind);
    g.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s));
    g.attachShader(p, s);
    g.deleteShader(s);
  }
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
  return p;
}
export function createRenderer(canvas) {
  const g = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    depth: true,
    powerPreference: 'high-performance',
  });
  if (!g) throw new Error('此设备无法使用 WebGL 2');
  const resources = [];
  const own = (kind, ...args) => {
    const item = g['create' + kind](...args);
    resources.push(() => g['delete' + kind](item));
    return item;
  };
  const program = (...sources) => {
    const p = compile(g, ...sources);
    resources.push(() => g.deleteProgram(p));
    return p;
  };
  const sky = program(shader.screen, shader.sky);
  const solid = program(shader.solid, shader.surfaceLight);
  const star = program(shader.mote, shader.spark);
  const gas = program(shader.strands, shader.emission);
  const cast = program(shader.cast, 'void main(){}');
  function mesh(data, sizes, index = null) {
    const vao = own('VertexArray');
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, own('Buffer'));
    g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    const stride = sizes.reduce((a, b) => a + b, 0);
    let offset = 0;
    sizes.forEach((n, i) => {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, n, g.FLOAT, false, stride * 4, offset * 4);
      offset += n;
    });
    if (index) {
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, own('Buffer'));
      g.bufferData(g.ELEMENT_ARRAY_BUFFER, index, g.STATIC_DRAW);
    }
    return (mode) => {
      g.bindVertexArray(vao);
      if (index) g.drawElements(mode, index.length, g.UNSIGNED_INT, 0);
      else g.drawArrays(mode, 0, data.length / stride);
    };
  }
  const body = rocks(),
    drawRock = mesh(body.attr, [3, 3, 1], body.index);
  const drawTail = mesh(plumes(), [3, 3, 3, 3, 3]);
  const [drawStars, drawFleck] = grains().map((m) => mesh(m, [3, 3, 3, 3]));
  const tex = g.TEXTURE_2D;
  g.activeTexture(g.TEXTURE0);
  g.bindTexture(tex, own('Texture'));
  g.texImage2D(tex, 0, g.RGBA8, 512, 512, 0, g.RGBA, g.UNSIGNED_BYTE, noiseTile());
  g.texParameteri(tex, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
  g.generateMipmap(tex);
  g.activeTexture(g.TEXTURE1);
  g.bindTexture(tex, own('Texture'));
  g.texImage2D(tex, 0, g.DEPTH_COMPONENT24, 2048, 2048, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null);
  for (const key of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(tex, key, g.LINEAR);
  g.texParameteri(tex, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
  g.texParameteri(tex, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
  const fbo = own('Framebuffer');
  g.bindFramebuffer(g.FRAMEBUFFER, fbo);
  g.framebufferTexture2D(
    g.FRAMEBUFFER,
    g.DEPTH_ATTACHMENT,
    tex,
    g.getParameter(g.TEXTURE_BINDING_2D),
    0,
  );
  g.drawBuffers([g.NONE]);
  g.readBuffer(g.NONE);
  if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw Error('深度缓冲不可用');
  const lightX = unit(cross(sun, [0, 1, 0])),
    lightY = cross(sun, lightX);
  function set(p, params = {}) {
    g.useProgram(p);
    for (const [key, v] of Object.entries({ lightX, lightY, sun, ...params })) {
      const u = g.getUniformLocation(p, key);
      if (u !== null) Array.isArray(v) ? g['uniform' + v.length + 'fv'](u, v) : g.uniform1f(u, v);
    }
  }
  g.viewport(0, 0, 2048, 2048);
  g.enable(g.DEPTH_TEST);
  g.clear(g.DEPTH_BUFFER_BIT);
  set(cast);
  drawRock(g.TRIANGLES);
  g.bindFramebuffer(g.FRAMEBUFFER, null);
  set(solid);
  g.uniform1i(g.getUniformLocation(solid, 'depths'), 1);
  function draw({ yaw, pitch, roll, cx, cy, zoom, flow, age, aim, ratio = 1 }) {
    if (g.isContextLost()) return;
    const width = max(1, Math.round(canvas.clientWidth * ratio)),
      height = max(1, Math.round(canvas.clientHeight * ratio));
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
    }
    const aspect = width / height;
    const [rightward, upward, eye] = frame(yaw, pitch, roll);
    const center = [cx - (dot(aim, rightward) * zoom) / aspect, cy - dot(aim, upward) * zoom];
    const values = { size: [width, height], rightward, upward, eye, center, zoom, flow, age };
    g.viewport(0, 0, width, height);
    g.depthMask(true);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    g.bindVertexArray(null);
    set(sky, values);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE);
    set(star, values);
    drawStars(g.POINTS);
    g.enable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    set(solid, values);
    drawRock(g.TRIANGLES);
    g.depthMask(false);
    g.enable(g.BLEND);
    set(gas, values);
    drawTail(g.TRIANGLE_STRIP);
    set(star, values);
    drawFleck(g.POINTS);
    g.disable(g.BLEND);
    g.depthMask(true);
    const error = g.getError();
    if (error !== g.NO_ERROR) throw Error('WebGL ' + error);
    return {
      center,
      project: (p) => [
        center[0] + (zoom * dot(rightward, p)) / aspect,
        center[1] + zoom * dot(upward, p),
      ],
    };
  }
  return {
    draw,
    dispose: () => {
      resources.reverse().forEach((fn) => fn());
      resources.length = 0;
    },
  };
}
