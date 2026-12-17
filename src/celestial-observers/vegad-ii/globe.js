import { Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';

export const target = Object.freeze({
  id: 'vegad-ii', alias: 'Vega-D2', route: 'atlas-orbit:vegad-ii',
  system: 'vega', parent: 'vega-d', status: 'fictional',
  realRadiusKm: null, gravityG: null, temperatureK: null,
});

// Directions are body-fixed. All distances below are dimensionless fractions
// of the unit sphere. No real radius, gravity, atmosphere or age is inferred.
export function direction(lon, lat) {
  const x = lon * Math.PI / 180, y = lat * Math.PI / 180;
  return new Vector3(Math.sin(x)*Math.cos(y), Math.sin(y), Math.cos(x)*Math.cos(y));
}

const vertexShader = /* glsl */`
  varying vec3 vDir;
  varying vec3 vGeo;
  varying vec3 vToEye;
  void main() {
    vDir = normalize(position);
    vGeo = normalize(mat3(modelMatrix) * vDir);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vToEye = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */`
  varying vec3 vDir;
  varying vec3 vGeo;
  varying vec3 vToEye;
  uniform vec3 uLight;
  uniform vec3 uTint;
  uniform vec3 uEyelet;
  uniform vec3 uOld;
  uniform float uRelief;

  float hash(vec3 p) {
    p = fract(p * vec3(.1031,.1030,.0973));
    p += dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(
      mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
          mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
          mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  // Several irregular, elongated blocks of frost-rich crust, not a latitude map.
  float crumple(vec3 p) {
    mat3 m = mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
    float a = noise3(p) * .54;
    p = m*p*2.12; a += noise3(p)*.265;
    p = m*p*2.13; a += noise3(p)*.13;
    return a + noise3(m*p*2.18)*.065;
  }
  float bell(float t) { return exp(-t*t); }

  // Compact impact profile; every support stays inside its pseudo-random
  // cell, so no square seams can appear when the nearest cell changes.
  vec2 scar(vec3 p, float freq, float pixel) {
    vec3 v = p*freq;
    float s = hash(floor(v));
    float r = mix(.105,.30,s*s);
    vec3 c = .5 + .19 * (fract(vec3(17.1,31.7,53.3)*s)-.5);
    float d = length(fract(v)-c)/r;
    float fade = 1.0-smoothstep(.055,.35,pixel*freq/r);
    float rim = bell((d-.892)*8.8);
    float floorMask = 1.0-smoothstep(.42,.89,d);
    return vec2((rim*.37-floorMask)*r/freq, .34*rim-.16*floorMask)*fade;
  }
  vec3 fault(float s, float w, float f, float grain, float px) {
    float t = s / w;
    float lane = 1.0-smoothstep(.64,1.10,abs(t));
    float ridges = sin(t*f + grain*1.4);
    float comb = ridges*.68+.32*sin(t*(f*2.41)+grain*4.0);
    float fade = 1.0-smoothstep(.40,2.65,px*f/w);
    float trough = bell((abs(t)-.32)*12.);
    float scarp = bell((abs(t)-.46)*11.);
    return vec3(lane, (comb*fade*.35 + .48*scarp-.86*trough)*lane,
                (scarp*.57-trough*.91)*lane);
  }
  // Return height, light frost fraction and a low-frequency province mask.
  vec3 terrain(vec3 p, float px) {
    float g = crumple(p*4.3 + 7.0);
    float j = crumple(p*17.1+g*1.15) - .5;
    float ridge = abs(j);
    float h1 = noise3(p*120.0 + j*7.0) - .5;
    float h2 = (noise3(p*340.+h1*.58)-.5)*(1.-smoothstep(.002,.007,px));
    float fine = (noise3(p*855.)-.5)*(1.-smoothstep(.0006,.003,px));
    float grain = .65*h1+.38*h2+.25*fine;
    float province = smoothstep(.28,.72,g+.39*j);
    // Two overprinting strain systems. They bend around the same old blocks.
    float a = dot(p,normalize(vec3(-.43,.92,.07))) -.084
            +.182*(g-.5)+.031*j+.0045*grain;
    float b = dot(p,normalize(vec3(.79,.56,.27))) -.288
            +.114*(g-.5)+.027*j+.004*grain;
    vec3 f = fault(a,.114+.035*j,25.,grain,px);
    vec3 k = fault(b,.060+.017*j,16.,grain,px);
    float seam = bell((a+.161-.017*g)*89.);
    float lane = max(f.x,k.x);
    float relief = mix(f.y,k.y,k.x);
    float shadow = mix(f.z,k.z,k.x);
    vec2 dents = scar(p+2.13,5.6,px)+scar(p+3.15,13.5,px)
               + scar(p+5.17,32.,px)+scar(p+7.53,85.,px);
    dents *= (1.-lane*.78);
    float h = .013*(g-.5)+.0057*(j-ridge*.76)+.00071*grain
            + .000095*h2 + .000035*fine + .0029*relief
            + .0009*seam + .17*dents.x;
    float light = .075 + province*.44 + j*.26 + grain*.17
                + lane*(.38+.32*relief) + shadow*.23 + .13*seam + dents.y;
    // Ancient flattened basin intersected by younger, higher-albedo grooves.
    float d0 = length(p-uOld)/.324 + .059*j + .021*grain;
    float oldRim = bell((d0-1.)*14.) + .47*bell((d0-1.195)*21.);
    h += (.0033*oldRim-.006*bell(d0*1.22))*(1.-.75*lane);
    light += (.27*oldRim + .26*bell(d0*1.78))*(1.-lane);

    // Scalloped central peak crater with a discontinuous, anisotropic ejecta fan.
    vec3 rel = p-uEyelet;
    float d = length(rel)/.143 + .042*j + .027*grain;
    vec3 ray = rel/max(length(rel),.0001);
    float spoke = smoothstep(.45,.82,crumple(ray*12.3 + d*.19 + j*.32));
    float ejecta = (1.-smoothstep(1.,4.8,d)) * smoothstep(.9,1.13,d)
                 * (.3+spoke*.92) * (1.-smoothstep(.003,.011,px));
    float lip = bell((d-.975)*11.7);
    float pit = 1.-smoothstep(.67,1.,d);
    float peak = bell(d*5.8);
    float tier = bell((d-.804)*29.);
    h += .0046*lip - .012*pit + .0068*peak+.0019*tier+.0011*ejecta;
    light = mix(light,.29+.26*j+.22*grain,pit);
    light += .52*lip + .59*peak + .24*tier + .57*ejecta;
    return vec3(h, clamp(light,0.,1.),province);
  }
  void main() {
    vec3 p = normalize(vDir);
    vec3 n = normalize(vGeo), l = normalize(uLight), eye = normalize(vToEye);
    vec3 dx = dFdx(n), dy = dFdy(n);
    float px = max(length(dx),length(dy));
    vec3 t = terrain(p, px);
    // Screen-space surface gradient in a unit-radius world frame. This is
    // independent of the scale used by the map and grand-orbit renderer.
    vec3 r1 = cross(dy,n), r2 = cross(n,dx);
    float det = dot(dx,r1);
    vec3 slope = (r1*dFdx(t.x)+r2*dFdy(t.x))*sign(det)/max(abs(det),1.e-15);
    vec3 bump = normalize(n - slope*.9);
    float mu = dot(n,l);
    float sun = mix(max(0.,dot(bump,l)),max(0.,mu),.18)*smoothstep(-.065,.11,mu);
    float lambert = pow(sun,.78);
    vec3 rock = mix(vec3(.022,.034,.060),uTint*.68,t.y);
    vec3 optical = mix(rock,vec3(.79,.87,.92),pow(t.y,2.04));
    // False colour is a mathematical height key, never an instrument band.
    float h = smoothstep(-.008,.008,t.x);
    vec3 coded = mix(vec3(.027,.075,.20),vec3(.18,.57,.55),smoothstep(.06,.6,h));
    coded = mix(coded,vec3(.94,.55,.19),smoothstep(.56,.86,h));
    vec3 albedo = mix(optical,coded,uRelief);
    vec3 reflected = albedo*(.006 + lambert*1.46);
    gl_FragColor = vec4(reflected,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Plug into satelliteMesh only for this body. The host supplies uLight
 * in world coordinates and owns normal mesh disposal. No global listeners. */
export function makeVegaD2Globe(radius) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('radius must be positive');
  const material = new ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      uTint: { value: new Color(0x8ea4b8) },
      uLight: { value: new Vector3(-.68,.48,.55).normalize() },
      uEyelet: { value: direction(-27,22) },
      uOld: { value: direction(122,-20) },
      uRelief: { value: 0 },
    },
  });
  const globe = new Mesh(new SphereGeometry(radius,160,100),material);
  globe.name = 'vegad-ii:double-sulcus';
  globe.userData.target = target.id;
  return globe;
}
