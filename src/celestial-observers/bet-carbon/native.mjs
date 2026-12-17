import { DataTexture, LinearFilter, RepeatWrapping, ShaderMaterial, Vector3 } from 'three';

const ID = 'bet-carbon';
const SYSTEM = 'betelgeuse-supergiant';
const active = new WeakMap();

// Two neighbouring z slices of a seeded scalar field; a filtered RG fetch
// and a z interpolation give continuous 3D noise on both sides of the seam.
// This is a lookup table, not a rendered planet or a screen-space overlay.
function cleavageNoise() {
  const size = 512;
  const bytes = new Uint8Array(size * size * 4);
  let seed = 12930753;
  for (let i = 0; i < bytes.length; ++i) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    bytes[i] = seed >>> 24;
  }
  for (let i = 0; i < size * size; ++i) {
    const col = (i + 73) & 511, row = ((i >> 9) + 151) & 511;
    bytes[i * 4 + 1] = bytes[(row * size + col) * 4];
  }
  const map = new DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

const vertexShader = /* glsl */ `
  uniform vec3 uLight;
  varying vec3 vLocal, vEye, vSolar, vRight, vUp;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.);
    // Transform view vectors into the rotating local frame of the planet.
    vec3 X = normalize(modelViewMatrix[0].xyz);
    vec3 Y = normalize(modelViewMatrix[1].xyz);
    vec3 Z = normalize(modelViewMatrix[2].xyz);
    mat3 axes = mat3(X,Y,Z);
    vLocal = position;
    vEye = -eye.xyz * axes;
    vSolar = (mat3(viewMatrix) * uLight) * axes;
    vRight = vec3(X.x,Y.x,Z.x);
    vUp = vec3(X.y,Y.y,Z.y);
    gl_Position = projectionMatrix * eye;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uField;
  uniform float uAnalyzer;
  varying vec3 vLocal, vEye, vSolar, vRight, vUp;

  float sat(float x) { return clamp(x, 0., 1.); }
  float noise3(vec3 p) {
    vec3 cell=floor(p), f=fract(p);
    f = f*f*(3.-2.*f);
    vec2 a = cell.xy + vec2(73.,151.)*cell.z + f.xy + .5;
    vec2 u = texture2D(uField, a/512.).rg;
    return mix(u.x,u.y,f.z);
  }
  const mat3 basis = mat3(0.,.8,.6, -.8,.36,-.48, -.6,-.48,.64);
  float rock(vec3 p) {
    float f = .53*noise3(p);
    p=basis*p*2.09; f+=.27*noise3(p);
    p=basis*p*2.11; f+=.135*noise3(p);
    return f+.065*noise3(basis*p*2.08);
  }

  // An oblique triangular lattice reproduces the candidate's flake facets.
  // Interpolate its three corners, but retain the tag of each discrete sheet.
  float corner(vec2 i) { return texture2D(uField,(i+.5)/512.).r; }
  vec2 plates(vec2 p) {
    p.x += .52*p.y;
    vec2 i=floor(p), f=fract(p), k=vec2(step(1.,f.x+f.y));
    float a=corner(i+k), b=corner(i+vec2(0.,1.)), c=corner(i+vec2(1.,0.));
    return vec2(a*abs(1.-f.x-f.y)+b*abs(f.y-k.y)+c*abs(f.x-k.x),a);
  }

  // Bump gradient in the tangent plane (the samples track the native mesh,
  // including stellar incidence, orbital motion and camera takeover).
  vec3 relief(vec3 p,float height,float detail) {
    vec3 dx=dFdx(p), dy=dFdy(p);
    vec3 rx=cross(dy,p), ry=cross(p,dx);
    float det=dot(dx,rx);
    vec3 grad=(dFdx(height)*rx+dFdy(height)*ry)*sign(det);
    return normalize(p - .012*detail*grad/max(abs(det),1.e-10));
  }

  void main() {
    vec3 p=normalize(vLocal), V=normalize(vEye), L=normalize(vSolar);
    float mu=sat(dot(V,p)), rim=1.-mu;
    float pixel=max(length(dFdx(p)),length(dFdy(p)));
    float detail=(1.-smoothstep(.012,.095,pixel))*smoothstep(.025,.43,mu);
    vec3 w=vec3(rock(3.5*p+7.),rock(3.1*p-3.),rock(4.4*p+23.))-.5;
    vec3 q=p+.19*w;
    float warp=rock(q*6.4+13.);
    float grit=rock(q*39.);
    float grain=noise3(q*158.)-.5;
    float cleft=.26*q.x-.51*q.y+.76*q.z+.22*(warp-.5)+.043*(grit-.5);
    float drift=cleft+.158*sin(q.y*6.-.4)+.03*sin(q.y*18.);
    float fork=cleft-.132-.249*sin(q.y*3.1+2.);
    float d=min(abs(drift),min(abs(fork)+.18*max(q.y+.07,0.),abs(cleft+.35)-.12*min(0.,q.y)));
    // A fainter oblique branch crosses the far-side basin.
    float crossFault=abs(q.x-.4*q.y+.08*q.z+.12*sin(5.*q.y)+.31*(warp-.5)+.07*(grit-.5));
    float seam=exp(-17.*d);
    float crystal=exp(-abs(fork-.025)*11.)+.59*exp(-abs(drift+.078)*8.);
    float width=.004+min(.013,.55*pixel);
    float core=exp(-d/width)*(.004/width)*(.24+1.32*smoothstep(.26,.69,grit));
    float split=abs(rock(q*12.+4.)-.54);
    core+=.54*exp(-crossFault/width)*(.004/width)*(.12+1.36*grit);
    float thread=core+pow(seam,1.45)*exp(-split*103.)*(.60+grain);
    vec2 plane=vec2(q.z-.31*q.x,q.y+.33*q.x);
    vec2 plate=plates(mat2(.83,-.56,.56,.83)*plane*vec2(17.,39.)+w.zy*1.5);
    vec2 facet=plates(mat2(.969,.247,-.247,.969)*plane*vec2(45.,107.)+.65*w.zy);
    float stone=rock(q*8.+31.);
    float crest=1.-abs(2.*stone-1.);
    float rib=1.-abs(2.*rock(q*15.5+3.25*stone)-1.);
    float shelf=smoothstep(.27,.67,plate.x);
    float basin=smoothstep(.49,.70,warp)*.72;
    float peaks=(pow(crest,4.)*.63+.51*pow(rib,4.))*(1.-basin)+.41*shelf+.38*stone;
    float band=dot(p,vec3(.32,.85,-.57))+.032*stone+.008*grit+.055*plate.x;
    float scratch=noise3(vec3(band*865.,p.z*81.,p.x*53.))-.5;
    float striae=smoothstep(.3,.69,grit)*smoothstep(.24,.72,plate.x);
    float height=.56*peaks+.105*scratch*striae+.24*grit+.14*facet.x+.043*grain;
    height+=.34*exp(-abs(d-.039)*30.)-.41*seam;
    float flake=.62*shelf+.38*facet.x;
    float exposure=sat(crystal)*smoothstep(.18,.88,facet.y+.43*plate.y-.1);
    float density=grit*.29+peaks*.71+.54*scratch*striae;
    float ao=.25+.75*smoothstep(.45,1.2,density);
    vec3 M=relief(p,height,detail);
    float extended=smoothstep(-.19,.19,dot(L,p));
    float lit=sat(dot(M,L));
    float direct=extended*(.084+.91*lit);
    float spec=pow(sat(dot(M,normalize(V+L))),37.);
    vec3 lamp=normalize(-.69*vRight+.62*vUp+.42*V);
    float probe=sat(dot(lamp,M));
    float gleam=pow(sat(dot(M,normalize(lamp+V))),15.);
    vec3 slate=vec3(.055,.087,.133)*(.38+.74*density+.65*flake)*ao;
    vec3 natural=slate*(.07+.55*probe+vec3(1.18,.67,.46)*direct);
    natural+=vec3(1.,.59,.27)*extended*(.215*spec+.016*pow(lit,4.))*(.14+flake)*ao;
    vec3 blue=mix(vec3(.058,.204,.92),vec3(.24,.77,1.),smoothstep(.16,.77,flake+mu*.14));
    natural+=blue*exposure*(.32*probe+1.38*gleam)*(.24+flake)*ao;
    natural+=vec3(2.35,.62,.027)*thread+vec3(.64,.71,.37)*pow(sat(thread),3.3);
    natural+=vec3(.18,.036,.003)*(seam*seam+.58*exp(-44.*crossFault))*(.55+grit);

    // A *synthetic* crossed-analyser proxy. Project a warped crystal axis
    // into the camera plane and compare two analyser orientations 45° apart.
    // Suppress isotropic emission; retain topography to identify both views.
    float angle=4.1*(stone-.5)+2.8*(warp-.5)+.99*(plate.y-.5);
    vec3 axis=vec3(.33+2.1*w.z,cos(angle),sin(angle));
    axis-=p*dot(axis,p);
    vec2 projected=vec2(dot(axis,vRight),dot(axis,vUp));
    float axisLen2=dot(projected,projected);
    vec2 unit=projected*inversesqrt(max(.00001,axisLen2));
    float orient=2.*unit.x*unit.y;
    float crossed=orient*orient;
    float returnLevel=smoothstep(.001,.17,axisLen2)*(.28+.72*flake)*(.26+.74*probe+gleam);
    vec3 tint=mix(vec3(.31,.07,.69),vec3(.018,.79,.87),crossed);
    vec3 polarized=slate*(.16+.49*direct)+tint*returnLevel*ao*(.66+exposure);
    vec3 c=mix(natural,polarized,uAnalyzer);
    c+=vec3(.20,.44,.77)*(.095*pow(rim,3.)+.26*pow(rim,10.));
    c+=vec3(1.,.46,.15)*extended*(.51*pow(rim,4.)+1.12*pow(rim,20.));
    gl_FragColor=vec4(max(c,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Attach only to the verified Explore wonder. Never replace its orbit,
 * collision geometry, player camera or the game's render loop. */
export function createNativeEffect({ body, id, radius, systemId, route } = {}) {
  if (id !== ID || systemId !== SYSTEM || route !== 'deep-approach:' + ID) return null;
  const mesh = body?.userData?.planetBody ?? body;
  if (!mesh?.isMesh || !mesh.geometry?.attributes?.position || !mesh.material ||
      !Number.isFinite(radius) || radius <= 0 || active.has(mesh)) return null;

  const original = mesh.material;
  // The original uniform is updated every frame by Explore's planetAtmoUpdaters.
  const solar = original.uniforms?.uLight ?? { value: body.userData.sunDir ??
    new Vector3(-1240,-12,420).normalize() };
  const map = cleavageNoise();
  const surface = new ShaderMaterial({
    name: 'bet-carbon/graphite-laminae',
    vertexShader, fragmentShader,
    uniforms: { uField: { value: map }, uAnalyzer: { value: 0 }, uLight: solar },
    extensions: { derivatives: true },
  });
  const analyzer = surface.uniforms.uAnalyzer;
  let disposed = false;
  let lastDrawnMode = null, draws = 0;
  const oldAfter = mesh.onAfterRender;
  const ownAfter = Object.hasOwn(mesh,'onAfterRender');
  function afterRender(renderer, scene, camera, geometry, material, group) {
    if (material === surface) {
      lastDrawnMode = analyzer.value;
      draws++;
    }
    oldAfter.call(this, renderer, scene, camera, geometry, material, group);
  }
  active.set(mesh,surface);
  mesh.material = surface;
  mesh.onAfterRender = afterRender;

  function getReadout() {
    const mode = analyzer.value;
    let visible = !disposed && mesh.material === surface && surface.visible;
    for (let node = mesh; visible && node; node = node.parent) visible = node.visible;
    return {
      mode, label: mode ? '片层偏振 · 模拟伪彩' : '石墨原色 · 模拟',
      channel: 'main-renderer', visible, vertexCount: mesh.geometry.attributes.position.count,
      analyzer: mode, draws, lastDrawnMode,
    };
  }
  function setMode(index) {
    if (!disposed && mesh.material === surface && (index === 0 || index === 1)) analyzer.value = index;
    return getReadout();
  }
  return {
    getReadout, setMode, toggle() { return setMode(1 - analyzer.value); },
    // Native rotation, view matrices and uLight already track the flight.
    update() {},
    dispose() {
      if (disposed) return;
      disposed = true;
      if (mesh.material === surface) mesh.material = original;
      if (mesh.onAfterRender === afterRender) {
        if (ownAfter) mesh.onAfterRender = oldAfter;
        else delete mesh.onAfterRender;
      }
      active.delete(mesh);
      surface.dispose();
      map.dispose();
    },
  };
}
