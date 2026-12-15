import * as THREE from 'three';

export function createSkyField() {
  let seed = 73501;
  const texels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < texels.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    texels[i] = seed >>> 24;
  }
  const field = new THREE.DataTexture(texels, 256, 256);
  field.wrapS = field.wrapT = THREE.RepeatWrapping;
  field.minFilter = field.magFilter = THREE.LinearFilter;
  field.needsUpdate = true;
  return field;
}

// Shared procedural sky. The extra coordinates travel with the observer,
// so distant dust and stars stay fixed as the camera orbits.
export const sky = /* glsl */ `
  uniform sampler2D field;
  uniform float aspect, seconds, approach, longitude, latitude, pulse, warp;
  uniform int site;
  uniform vec2 pixels;
  varying vec2 screen;

  float sat(float a) { return clamp(a, 0., 1.); }
  float sq(float a) { return a*a; }
  mat2 turn(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, s, -s, c);
  }
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.11369,.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 f = fract(p);
    return texture2D(field, (floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float fbm(vec2 p) {
    float sum = 0., weight = .51;
    for(int i=0;i<6;i++) {
      sum += noise(p)*weight;
      p = mat2(1.68,1.23,-1.23,1.68)*p + 7.48;
      weight *= .51;
    }
    return sum;
  }
  vec3 stars(vec2 p, float f, float chance, float radius) {
    vec2 cell = floor(p*f);
    vec3 rnd = texture2D(field,(cell+.5)/256.).rgb;
    if(rnd.r > chance) return vec3(0.);
    vec2 q = (fract(p*f) - .16 - .68*rnd.gb) / f * pixels.y;
    float k = pow(rnd.r/chance, 7.);
    float r = length(q) / (radius * (.44 + .94*k));
    float light = (.28+1.35*k)*exp(-1.6*r*r) + k*.24*exp(-r*.38);
    if(f < 24.) {
      vec2 t=abs(q);
      light += k*(exp(-t.x*2.2-t.y*.28)+exp(-t.y*2.2-t.x*.28))*.74;
    }
    return mix(vec3(.57,.76,1.),vec3(1.,.84,.65),rnd.g)*light;
  }
  vec3 heavens(vec2 p) {
    vec2 q = turn(.48)*p;
    q.y += .075*sin(q.x*5.)-.16;
    float plume = fbm(q*vec2(3.1,4.6)+8.8);
    float lane = q.y + .42*(plume-.5);
    float mist = exp(-abs(lane)*4.4);
    float cloud = fbm(q*vec2(6.,11.) + vec2(plume,-plume)*4.);
    float ink = fbm(31.*q + cloud*5.);
    float gas = pow(sat(cloud*.88 + plume*.57 + ink*.32-.29), 3.) * mist;
    float dust = smoothstep(.27,.72,ink*.65 + cloud*.35);
    float dark = 1.-.84*exp(-abs(lane+.085+.23*(ink-.5))*28.)*dust;
    vec3 cold = site == 2 ? vec3(.40,.29,.82) : vec3(.18,.43,.71);
    vec3 warm = site == 2 ? vec3(.95,.29,.52) : vec3(.99,.62,.37);
    vec3 tint = mix(cold, warm, smoothstep(.43,.74,plume+.15*q.x));
    vec3 skyColor = vec3(.009,.017,.037) + (.025+.13*mist)*vec3(.28,.57,.98)*cloud;
    skyColor += (gas*1.10 + .17*mist*plume)*tint*dark;
    float grains = texture2D(field, p*4.32).g;
    skyColor += (grains-.34)*mist*.095*dark;
    skyColor += stars(p,168.,.23,.82)*(.27+1.8*mist*dust)
              + stars(p,76.,.19,.98)*.69 + stars(p,31.,.19,1.18)*.86
              + stars(p,12.,.16,1.48);
    return skyColor;
  }
  vec3 flare(vec2 p, vec3 tint, float size) {
    p /= size;
    float r = length(p);
    float glint = exp(-abs(p.y)*700.-abs(p.x)*11.)*.55 + exp(-abs(p.y)*190.-abs(p.x)*4.)*.14;
    return tint*(.0035/(.0006+r*r*6.) + .21*exp(-r*7.) + glint)
         + vec3(.94,.98,1.)*exp(-r*r*1800.);
  }
  vec3 jump(vec3 col, vec2 p) {
    float r=length(p);
    float a = atan(p.y,p.x)*172.;
    float h = hash(vec2(floor(a),22.));
    float f = fract(r*(1.+h) - seconds*1.4 + h*9.);
    float dash = pow(f,5.)*pow(h,3.)*(1.-smoothstep(.03,.44,abs(fract(a)-.5)));
    return mix(col,vec3(.045,.09,.16),warp*.76)
          + warp*(dash*r*5.+.14/(r+.1))*vec3(.55,.84,1.) + pow(warp,7.)*1.12;
  }
`;
