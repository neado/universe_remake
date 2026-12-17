// Deep approach, Vela. A native model, not an overlay. All meshes share the
// flight camera, depth buffer, exposure, ship occlusion and orbital transform.
import * as THREE from 'three';
import {
  add, cross, exhaust, noiseTile, normal, rnd, stream, sun, surface, transverse, unit, wind,
} from './nucleus.mjs';

const target = 'vela-comet';
const system = 'vela-pulsar';
const routeKey = 'deep-approach:' + target;
const instances = new WeakMap();
const names = ['双尾合成', '离子流', '尘埃扇'];
const fragmentEnd = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const additive = {
  blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: true,
};

// Tessellate the same contact binary as the component; retain the eccentric
// saddle and all five vent coordinates. One vertex per pole eliminates cracks.
function makeCore(mist, channel) {
  const rings = 104;
  const count = 168;
  const positions = [], indices = [];
  const vertex = (i, j) => i === 0 ? 0 : i === rings ? 1 + (rings - 1) * count
    : 1 + (i - 1) * count + j % count;
  for (let i = 0; i <= rings; ++i) {
    const x = -Math.cos(i * Math.PI / rings);
    for (let j = 0; j < (i === 0 || i === rings ? 1 : count); ++j) {
      positions.push(...surface(x, j * 2 * Math.PI / count));
    }
    if (!i) continue;
    for (let j = 0; j < count; ++j) {
      const a = vertex(i - 1, j), b = vertex(i - 1, j + 1);
      const c = vertex(i, j), d = vertex(i, j + 1);
      if (a !== b) indices.push(a, b, c);
      if (c !== d) indices.push(c, b, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: { mist, channel, toSun: { value: new THREE.Vector3(...sun) } },
    vertexShader: `
      varying vec3 p, slope, eyeRay;
      void main(){
        p=position; slope=normal;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        eyeRay=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform sampler2D mist;
      uniform float channel;
      uniform vec3 toSun;
      uniform mat3 normalMatrix;
      varying vec3 p, slope, eyeRay;
      vec3 tri(vec3 q,vec3 w){
        return texture2D(mist,q.xy).rgb*w.z + texture2D(mist,q.yz).rgb*w.x
             + texture2D(mist,q.zx).rgb*w.y;
      }
      void main(){
        vec3 n=normalize(slope), w=n*n;
        vec3 broad=tri(.33*p,w), mid=tri(1.67*p,w);
        float bed=dot(p,vec3(.58,.48,-.39))+.34*broad.r+.04*mid.r;
        vec3 cracks=texture2D(mist,vec2((p.x-p.y+p.z)*.63,bed*4.)).rgb;
        float seam=1.-smoothstep(.0,.056,abs(cracks.r-.51+.12*mid.g));
        float h=.019*broad.r+.011*mid.r+.002*mid.g+.004*cracks.r-.002*seam;
        vec3 dx=dFdx(p), dy=dFdy(p);
        vec3 a=cross(dy,n), b=cross(n,dx);
        float det=dot(dx,a);
        vec3 grad=(dFdx(h)*a+dFdy(h)*b)*sign(det)/max(abs(det),1.e-8);
        n=normalize(n-.75*grad/(1.+.6*length(grad)));
        vec3 eye=normalize(eyeRay), nv=normalize(normalMatrix*n);
        float direct=max(0.,dot(n,toSun)), rim=pow(1.-clamp(dot(nv,eye),0.,1.),3.8);
        float ice=smoothstep(.44,.76,.72*broad.b+.46*mid.r+.2*seam-.08);
        float rough=(.5+.92*mid.g)*(.61+.65*cracks.r)*(1.-.42*seam);
        vec3 ash=mix(vec3(.16,.136,.117),vec3(.67,.55,.42),mid.g);
        vec3 rock=mix(ash,vec3(.61,.85,.94),ice);
        vec3 fill=vec3(.032,.082,.16)*(.8+.42*n.y-.21*n.z);
        vec3 colour=rough*rock*(fill+vec3(1.26,1.12,1.)*(direct+.12*sqrt(direct)));
        colour+=vec3(.055,.17,.28)*rim;
        // Synthetic survey filters: distinguish frost-rich seams from dust
        // sources without substituting the flight globe or the player's view.
        if(channel>.5 && channel<1.5)
          colour=colour*vec3(.54,.88,1.19)+vec3(.022,.44,.89)*ice*(.11+rim+.33*direct);
        if(channel>1.5)
          colour=colour*vec3(1.24,.87,.59)+vec3(.59,.17,.038)*(1.-ice)*(.09+rim+.31*direct);
        gl_FragColor=vec4(colour,1.);
      ` + fragmentEnd,
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = 'Vela / faulted contact nucleus';
  return mesh;
}

// The edges are offset perpendicular to the *perspective* line of sight in
// view space. Depth testing therefore also works at a moving, oblique limb.
function makeFilaments(kind, mist, age) {
  const random = rnd(0x5eca + kind);
  const points = [], tangents = [], profiles = [], seedPower = [], index = [];
  const jet = kind === 2;
  const dust = kind === 1;
  const segments = jet ? 38 : dust ? 128 : 246;
  const strip = (path, size, seed, power, axis) => {
    for (let j = 0; j <= segments; ++j) {
      const t = (j / segments) ** 1.37;
      // Face the ribbon using its *mean flow*, not the noisy particle
      // tangents. The latter flip wide sheets into sawteeth on an end-on run.
      const p = path(t), dir = axis ? axis(t) : unit(add(path(t + .0002), p, -1));
      const n = points.length / 3;
      for (const side of [-1, 1]) {
        points.push(...p);
        tangents.push(...dir);
        profiles.push(t, side, size(t));
        seedPower.push(seed, power);
      }
      if (j) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  };
  if (jet) {
    for (const source of exhaust) {
      const side = unit(cross(source.dir, wind)), axis = cross(source.dir, side);
      for (let j = 0; j < 7; ++j) {
        const a = random() * 2 * Math.PI, k = j ? .145 * random() : 0;
        const dir = add(add(source.dir, side, k * Math.cos(a)), axis, k * Math.sin(a));
        strip(t => {
          const d = t * source.len;
          return add(add(source.point, dir, d), wind, .182 * d * d);
        }, t => j ? .009 + .094 * t : .069 + .47 * t,
        a, source.power * (j ? .16 : .39));
      }
    }
  } else {
    const length = dust ? 22 : 47;
    for (let j = 0; j < 26; ++j) {
      const a = random() * 2 * Math.PI, b = random();
      const bend = j < 2 ? 1 : .59 + .89 * random() ** 1.8;
      const spread = j < 2 ? 0 : (.07 + random() * (dust ? .81 : .58));
      const band = j === 0 ? 1.9 : j === 1 ? (dust ? .91 : .42)
        : dust ? .057 + .41 * b * b : .016 + .15 * b * b;
      const power = j === 0 ? .18 : j === 1 ? .24 : (dust ? .063 : .116) * (.37 + random());
      strip(t => {
        const u = t * length;
        const h = Math.sin(a + .44 * u) * .095 + .045 * Math.cos(1.12 * u + 7 * b);
        const f = spread * (1 + .14 * u);
        // Keep the broad ion wake straight. Smaller structure lives in
        // independently drifting strands, not in a zigzagging sheet.
        const flow = dust ? stream(u, true, bend) : add(wind.map(x => x*u), normal, .05*u);
        return add(add(flow, transverse, f * (Math.cos(a) + h)),
          normal, f * (Math.sin(a) + .75 * h));
      }, t => band * (.69 + t * length * (dust ? .246 : .061)), b, power,
      t => {
        if (!dust) return unit(add(wind, normal, .05));
        const slope = bend * (.149 + .08 * length * t);
        return unit(add(add(wind, transverse, slope), normal, .28 * slope));
      });
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [key, attr, size] of [['position', points, 3], ['direction', tangents, 3],
    ['profile', profiles, 3], ['seedPower', seedPower, 2]]) {
    geometry.setAttribute(key, new THREE.Float32BufferAttribute(attr, size));
  }
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += profiles.reduce((peak,v)=>Math.max(peak,v),0);
  const mat = new THREE.ShaderMaterial({
    ...additive, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { mist, age, gain: { value: 1 }, lane: { value: kind } },
    vertexShader: `
      attribute vec3 direction, profile;
      attribute vec2 seedPower;
      uniform float lane;
      varying vec2 st, seed;
      varying float edge;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        vec3 axis=mat3(modelViewMatrix)*direction;
        float lengthScale=length(axis);
        vec3 side=cross(normalize(view.xyz),axis/lengthScale);
        float spread=length(side);
        view.xyz+=side/max(.13,spread)*profile.z*profile.y*lengthScale;
        edge=smoothstep(.012,.39,spread);
        if(lane<1.5) edge*=smoothstep(.83,1.86,length(position)) * mix(.64,.86,step(.5,lane));
        st=profile.xy; seed=seedPower;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 st, seed;
      varying float edge;
      uniform sampler2D mist;
      uniform float lane, age, gain;
      void main(){
        float t=st.x, y=st.y, dust=1.-step(.5,abs(lane-1.)), jet=step(1.5,lane);
        vec2 p=vec2(t*3.4-age*mix(.083,.032,dust),y*.32+seed.x);
        vec3 f=texture2D(mist,p*vec2(.36,.71)).rgb;
        vec3 g=texture2D(mist,p*vec2(.55,2.)+.21*f.rb).rgb;
        float fanning=y+(.23+.14*jet+.12*dust)*(f.r-.5)+.067*(g.g-.5);
        float spine=exp(-mix(5.8,2.15,dust)*fanning*fanning);
        float detail=exp(-16.*abs(y+.47*f.r-.25+g.r*.19-.1));
        float flux=(spine*(.3+1.19*g.r)+mix(.76,.14,dust)*detail)*(.42+1.46*f.r);
        flux*=exp(-mix(1.14,3.52,jet)*t)*smoothstep(0.,.021,t)*(1.-smoothstep(.52,1.,t));
        flux*=seed.y*edge*gain*(1.-smoothstep(.64,1.,abs(y)));
        vec3 cold=mix(vec3(.04,.17,1.2),vec3(.22,.93,1.25),f.b+.2*spine);
        vec3 warm=mix(vec3(1.09,.21,.045),vec3(1.29,.81,.38),g.b);
        vec3 tint=mix(mix(cold,warm,dust),vec3(.54,.83,1.),jet);
        gl_FragColor=vec4(tint,flux);
      ` + fragmentEnd,
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = 'Vela / ' + ['ion filaments', 'dust fan', 'vent jets'][kind];
  return mesh;
}

function makeGrains(age) {
  const random = rnd(0x7bea);
  const points = [], sizes = [];
  for (let i = 0; i < 7600; ++i) {
    const d = random() ** 2 * 15, a = random() * Math.PI * 2;
    const h = (.77 + .29 * d) * random() ** 1.25;
    const p = add(add(stream(d, true, .58 + .83 * random()), normal, h * Math.sin(a)),
      transverse, h * Math.cos(a));
    points.push(...p);
    sizes.push(random(), random() ** 5, random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('grain', new THREE.Float32BufferAttribute(sizes, 3));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 1;
  const mat = new THREE.ShaderMaterial({
    ...additive, uniforms: { age, gain: { value: 1 }, windAxis: { value: new THREE.Vector3(...wind) } },
    vertexShader: `
      attribute vec3 grain;
      uniform float age;
      uniform vec3 windAxis;
      varying float fade;
      void main(){
        float phase=fract(grain.x+age*(.092+.079*grain.z));
        vec3 p=position+windAxis*phase*(.49+.5*grain.z);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((1.1+grain.y*2.)*9.*length(modelViewMatrix[0].xyz)/max(.5,-mv.z),1.,5.);
        fade=sin(3.141593*phase)*(.056+.4*grain.y);
      }`,
    fragmentShader: `
      varying float fade;
      uniform float gain;
      void main(){
        vec2 xy=gl_PointCoord-.5;
        gl_FragColor=vec4(1.2,.69,.32,gain*fade*exp(-15.*dot(xy,xy)));
      ` + fragmentEnd,
  });
  const pointsObject = new THREE.Points(geometry, mat);
  pointsObject.name = 'Vela / escaping grains';
  return pointsObject;
}

// Only supersede the specific default comet quartet built by ExploreScene.
// No generic child hiding, no scene traversal into cross-target content.
function genericComet(body) {
  const [core, coma, ion, dust] = body.children;
  const is = (mesh, name) => mesh?.isMesh && mesh.geometry.type === name;
  return is(core, 'IcosahedronGeometry') && is(coma, 'PlaneGeometry') &&
    is(ion, 'CylinderGeometry') && is(dust, 'CylinderGeometry')
    ? [core, coma, ion, dust] : [];
}

export function createNativeEffect({ body, id, radius, systemId, route } = {}) {
  if (systemId !== system || id !== target || route !== routeKey || !body?.isObject3D ||
    !Number.isFinite(radius) || radius <= 0) return null;
  if (instances.has(body)) return instances.get(body);
  const original = genericComet(body);
  const visible = original.map(o => o.visible);
  const group = new THREE.Group();
  group.name = 'Vela / native split tail';
  group.scale.setScalar(.64 * radius);
  const texture = new THREE.DataTexture(noiseTile(256), 256, 256);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  const mist = { value: texture }, channel = { value: 0 }, age = { value: 0 };
  const core = makeCore(mist, channel);
  const ion = makeFilaments(0, mist, age);
  const dust = makeFilaments(1, mist, age);
  const vents = makeFilaments(2, mist, age);
  const grains = makeGrains(age);
  group.add(core, ion, dust, vents, grains);

  const star = new THREE.Vector3(0, 16, -260); // vela-pulsar catalog, local to systemGroup
  const from = new THREE.Vector3(...wind);
  const away = new THREE.Vector3();
  let closed = false;
  const update = (dt = 0) => {
    if (closed) return;
    if (Number.isFinite(dt) && dt > 0) age.value += Math.min(dt, .25);
    // Keep the same anti-stellar director as the original Kepler updater.
    const light = original[0]?.material.uniforms?.uLight?.value;
    if (light?.isVector3 && light.lengthSq() > 0) away.copy(light).negate();
    else away.copy(body.position).sub(star);
    if (away.lengthSq() > 0) group.quaternion.setFromUnitVectors(from, away.normalize());
  };
  const getReadout = () => {
    if (closed) return null;
    const gain = m => m.visible ? m.material.uniforms.gain.value : 0;
    const mode = core.material.uniforms.channel.value;
    return {
      id, mode, label: names[mode],
      ionGain: gain(ion), dustGain: gain(dust), ventGain: gain(vents),
      grains: grains.visible ? grains.geometry.attributes.position.count : 0,
      nucleusTriangles: core.geometry.index.count / 3,
      filamentTriangles: [ion, dust, vents].reduce((n, m) => n + (m.visible ? m.geometry.index.count / 3 : 0), 0),
    };
  };
  const setMode = n => {
    if (closed || !Number.isInteger(n) || !names[n]) return null;
    channel.value = n;
    ion.visible = n !== 2;
    dust.visible = grains.visible = n !== 1;
    ion.material.uniforms.gain.value = n === 1 ? 2.65 : 1;
    dust.material.uniforms.gain.value = n === 2 ? 2.45 : 1;
    grains.material.uniforms.gain.value = n === 2 ? 2.5 : 1;
    vents.material.uniforms.gain.value = [1, 1.65, .44][n];
    return getReadout();
  };
  const dispose = () => {
    if (closed) return;
    closed = true;
    group.removeFromParent();
    original.forEach((o, i) => { if (o.parent === body) o.visible = visible[i]; });
    for (const o of group.children) {
      o.material.dispose();
      o.geometry.dispose();
    }
    texture.dispose();
    instances.delete(body);
  };
  const api = {
    toggle: () => setMode((channel.value + 1) % names.length),
    setMode, update, getReadout, dispose,
  };
  update();
  setMode(0);
  original.forEach(o => { o.visible = false; });
  body.add(group);
  instances.set(body, api);
  return api;
}
