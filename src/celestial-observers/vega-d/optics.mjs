import { deg, depth, ringMin, ringMax, depthLimit } from './model.mjs';

const vertex = `#version 300 es
void main() {
  vec2 c = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(c, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 uSize, uCentre;
uniform float uScale, uProbe;
uniform vec4 uOrbit; // observer latitude, source elevation, source azimuth, roll
uniform sampler2D uGrain, uDepth;
out vec4 colour;
const float inner = ${ringMin}, outer = ${ringMax}, maxDepth = ${depthLimit};
const vec3 shape = vec3(1., 1./.914, 1.);

mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float noise(vec2 p) { return textureLod(uGrain, p/512., 0.).r; }
float field(vec2 uv) {
  float t = 0., s = .52;
  for(int i = 0; i < 5; i++) {
    t += (noise(uv) - .5) * s;
    uv = mat2(1.93, .79, -.79, 1.93) * uv + 36.;
    s *= .51;
  }
  return t;
}
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
  p3 += dot(p3, p3.yzx + 19.19);
  return fract((p3.x + p3.y) * p3.z);
}
float sq(float a) { return a*a; }
float gauss(float x) { return exp(-x*x); }
float opticalDepth(float radius, float footprint) {
  float u = (radius-inner)/(outer-inner);
  if(u < 0. || u >= 1.) return 0.;
  float lod = max(0., log2(max(.000001, footprint)*4096./(outer-inner))-.25);
  return maxDepth*textureLod(uDepth, vec2(u,.5), lod).r;
}

vec3 sky(vec2 uv, vec2 pixels) {
  vec2 p = spin(-.28)*uv;
  float haze = field(7.*p+2.);
  float belt = gauss((p.y-.38+.09*haze)*8.);
  vec3 c = vec3(.012,.022,.042) + vec3(.036,.059,.094)*(.51+haze)*(.6+belt);
  c += vec3(.063,.044,.025)*belt*(.49+field(p*18.));
  for(int i=0; i<2; i++) {
    float grain = i == 0 ? 21. : 94.;
    vec2 point = pixels/grain+float(i)*84.;
    vec2 cell = floor(point);
    float seed = hash(cell+609.);
    vec2 delta = (fract(point)-.14-.72*vec2(hash(cell),hash(cell+65.)))*grain;
    float r2 = dot(delta,delta);
    float size = .16+.36*pow(seed,4.)+float(i)*.39;
    float intensity = pow(seed, 3.7)*(.46+float(i)*.48);
    float core = exp(-r2/size) + .063*exp(-r2/(size*16.));
    c += mix(vec3(1.,.84,.58),vec3(.58,.78,1.),hash(cell+8.))*intensity*core;
  }
  return c;
}

// Banded gas and an isolated anticyclone-like oval. Two horizontal components
// of the 3D surface keep the pattern continuous across the visible meridian.
vec3 clouds(vec3 p) {
  float lat = asin(clamp(p.y,-1.,1.));
  vec2 q = vec2(p.x + .33*p.z, lat);
  vec2 vortex = (q-vec2(.08,.302))*vec2(1.,1.88);
  float rad = length(vortex);
  float strength = gauss(6.3*rad)*smoothstep(.2,.7,p.z);
  vec2 curled = spin(4.8*strength)*vortex;
  q += (curled-vortex)/vec2(1.,1.88);
  float a = field(q*vec2(5.,11.)+p.z*3.);
  float b = field(q*vec2(11.,34.)+a*3.);
  float c = field(q*vec2(40.,98.)+b*3.+a);
  float w = q.y + a*.043 + b*.021 + c*.008;
  float jets = .54 + .18*sin(w*25.+1.6*cos(9.*w)) + .11*sin(w*46.-2.)
             + .07*sin(122.*w+4.*b) + .035*sin(w*328.+7.*a) + .15*(b+c);
  vec3 gold = mix(vec3(.49,.269,.155), vec3(1.05,.922,.74), smoothstep(.07,.91,jets));
  gold = mix(gold, vec3(.98,.835,.58), .34*gauss(w*6.));
  gold += vec3(.17,.19,.21)*(.92*c+.52*b+.32*a);
  float rim = gauss((rad-.104-.018*c)/.027)*smoothstep(.4,.8,p.z);
  gold = mix(gold,vec3(.66,.292,.137)+.22*b,.7*strength);
  gold += vec3(.125,.136,.145)*rim;
  float polar = smoothstep(.62,1.34,abs(w));
  return mix(gold,vec3(.36,.51,.57)*(.49+jets+.25*c),polar*.93);
}

vec3 planet(vec3 p, vec3 eye, vec3 sun, float visibility) {
  vec3 n = normalize(p*shape*shape);
  float limb = max(.0, dot(n,eye));
  float mu = dot(n,sun);
  float scattered = pow(1.-limb,3.);
  float diffuse = pow(max(mu,0.),.52) * (.68+.32*pow(limb,.38));
  vec3 tint = clouds(p*shape);
  vec3 c = tint * (vec3(.037,.043,.075) + vec3(1.14,1.12,1.09)*diffuse*(.13+.87*visibility));
  c += vec3(.024,.045,.085)*(.5+.5*mu);
  c += vec3(.28,.45,.64)*scattered*(.14+.86*smoothstep(-.42,.42,mu));
  c += vec3(.93,.75,.48)*pow(1.-limb,18.)*smoothstep(-.25,.35,mu);
  return c;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5*uSize) / uSize.y;
  vec2 projected = spin(-uOrbit.w) * ((gl_FragCoord.xy - .5*uSize) / uScale) + uCentre;
  float elevation = uOrbit.x, source = uOrbit.y;
  vec3 eye = vec3(0.,sin(elevation),cos(elevation));
  vec3 sun = vec3(sin(uOrbit.z)*cos(source),sin(source),cos(uOrbit.z)*cos(source));
  vec3 ray = vec3(projected.x,projected.y*eye.z,-projected.y*eye.y);
  vec3 a = ray*shape, b = eye*shape;
  float ab = dot(a,b), bb = dot(b,b);
  float disc = (ab*ab - bb*(dot(a,a)-1.))/bb;
  float tPlanet = -ab/bb + sqrt(max(disc,0.)/bb);
  vec3 p = ray+tPlanet*eye;
  // Intersect the ray from the cloud top to the star with the equatorial sheet.
  float plane = -p.y/(abs(sun.y) < .00001 ? .00001 : sun.y);
  float rho = length((p+plane*sun).xz);
  float shadowWidth = fwidth(rho);
  float obscuration = opticalDepth(rho, shadowWidth);
  float trans = plane > 0. && abs(sun.y)>.00001 ? exp(-obscuration/abs(sun.y)) : 1.;
  // The plane may be behind the body, or in front of it.
  float tRing = -ray.y / eye.y;
  vec3 hit = ray+tRing*eye;
  float r = length(hit.xz);
  float width = fwidth(r);
  float tau = opticalDepth(r,width);
  float coverage = smoothstep(-1.5/uScale,1.5/uScale,disc);
  float phase = .5-.5*dot(sun,eye);
  float glow = exp(-abs(disc)*19.)*smoothstep(-.46,.42,dot(normalize(p),sun)+.12);
  vec3 result = sky(uv,gl_FragCoord.xy) + vec3(.105,.164,.24)*glow;
  if (coverage>0.) result = mix(result,planet(p,eye,sun,trans),coverage);
  if (tau>0. && (disc<0. || tRing>tPlanet)) {
    // Closest point on the stellar ray in the scaled ellipsoid metric.
    vec3 rs = hit*shape, ss = sun*shape;
    float t = max(0.,-dot(rs,ss)/dot(ss,ss));
    float visible = smoothstep(.986,1.016,length(rs+t*ss));
    float viewCos = abs(eye.y);
    float sunCos = abs(sun.y);
    float opacity = 1.-exp(-tau/viewCos);
    float opposition = max(.0, dot(sun,eye));
    float reflected = .93*pow(sunCos,.36)*(.78+.32*opposition);
    float transmitted = .85*pow(sunCos,.32)*exp(-.72*tau/max(.09,sunCos));
    float intensity = eye.y*sun.y > 0. ? reflected : transmitted;
    intensity += pow(phase,15.) * 1.32 * exp(-.95*tau);
    vec3 tint = mix(vec3(.58,.64,.70),vec3(1.,.853,.666),smoothstep(.02,1.04,tau));
    tint += vec3(.11,.12,.13)*gauss((r-2.055)/.16);
    vec3 ring = tint * (.047+intensity*visible) * (.82+.28*smoothstep(.0,1.7,tau));
    ring += vec3(.012,.02,.036)*(1.-visible);
    result = mix(result,ring,opacity);
  }
  if (uProbe>0. && (disc<0. || tRing>tPlanet)) {
    float guide = 1.-smoothstep(.22,1.04,abs(r-uProbe)/max(width,.0001));
    result = mix(result,vec3(.34,1.,.92),.79*guide);
  }
  result *= 1.-.21*smoothstep(.30,1.18,length(uv));
  result += (hash(gl_FragCoord.xy)-.5)*.010;
  colour = vec4(clamp(result,0.,1.),1.);
}`;

export function createOptics(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('WebGL 2 unavailable');
  const program = gl.createProgram();
  const textures = [];
  function dispose() {
    for (const texture of textures) gl.deleteTexture(texture);
    gl.useProgram(null);
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    const error = gl.getShaderInfoLog(shader);
    if (ok) gl.attachShader(program, shader);
    gl.deleteShader(shader);
    if (!ok) throw new Error(error);
  }
  function texture(index, width, height, name, bytes, repeat) {
    const tex = gl.createTexture();
    textures.push(tex);
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, name), index);
  }
  try {
    compile(gl.VERTEX_SHADER, vertex);
    compile(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    let seed = 720076;
    texture(0, 512, 512, 'uGrain', Uint8Array.from({ length: 512 * 512 }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed >>> 24;
    }), true);
    texture(1, 4096, 1, 'uDepth', Uint8Array.from({ length: 4096 }, (_, i) =>
      Math.round(255 * depth(ringMin + (i + .5) / 4096 * (ringMax-ringMin)) / depthLimit)), false);
  } catch (error) { dispose(); throw error; }

  const loc = name => gl.getUniformLocation(program, name);
  function draw(state) {
    const { width, height } = canvas;
    const { latitude, light, azimuth, roll, x, y, zoom, radius, probe } = state;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(loc('uSize'), width, height);
    gl.uniform2f(loc('uCentre'), x, y);
    gl.uniform1f(loc('uScale'), Math.min(width / 5.35, height / 2.75) * zoom);
    gl.uniform1f(loc('uProbe'), probe ? radius : -1);
    // Limit the singular edge-on case; the actual displayed value also uses this limit.
    gl.uniform4f(loc('uOrbit'), latitude * deg, light * deg, azimuth * deg, roll * deg);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, dispose };
}
