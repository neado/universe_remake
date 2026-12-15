import * as THREE from 'three';
import { MOON_RADIUS, MOON_SHIFT } from '../light-chase.js';
import { sky, createSkyField } from './light-chase-sky.js';
import { rings } from './light-chase-rings.js';
import { blackHoleLight } from './black-hole-light.js';

const phenomena = /* glsl */ `
  vec3 eclipse(vec2 p, vec3 bg) {
    vec2 q = p / (.19+approach*.1);
    float r = length(q), a = atan(q.y,q.x);
    vec2 drift = vec2(cos(a),sin(a));
    float t = seconds*.042;
    float loops = fbm(drift*10.3+r*.51+t*.45);
    float plumes = fbm(drift*44. + vec2(loops,r)*1.3 + t);
    float hairs = noise(drift*263.+loops*4.);
    vec2 m = q - ${MOON_SHIFT}*vec2(longitude,latitude);
    float lunar = length(m) - ${MOON_RADIUS} + .002*noise(230.*m);
    float white = 1.-smoothstep(0.,.38,length(vec2(longitude,latitude)));
    float exposure = mix(.47,1.,white);
    vec3 gas = mix(vec3(1.,.36,.08),vec3(.59,.80,1.),pow(white,2.));
    float ribbon = .18 + 2.7*sq(plumes)*(.31+hairs*.48+loops);
    float glow = exp(-max(0.,r-1.)*(1.36+1.13*abs(drift.y)));
    vec3 col = bg*(.45+white*.55) + gas*glow*ribbon*exposure;
    col += vec3(1.,.68,.45)*exp(-abs(1.-r)*5.)*.92;
    float eruption = 1.07 + .29*(loops-.37) + (plumes-.38)*.15;
    col += vec3(1.7,.13,.027)*exp(-abs(r-eruption)*49.)*(.18+smoothstep(.4,.74,plumes));
    if(r<1.) {
      vec2 surface = q/(1.+sqrt(1.-r*r));
      float granules = fbm(surface*43.+t*3.);
      float convection = fbm(surface*14.+3.*granules+t);
      col = mix(vec3(1.,.24,.03),vec3(1.36,1.14,.64),.5*granules+convection*.69)*(1.12-.37*pow(r,13.));
    }
    float visible = smoothstep(-.004,.003,lunar);
    col = mix(vec3(.009,.012,.022)+.018*vec3(.7,.8,1.)*fbm(m*7.),col,visible);
    col += gas*exp(-abs(lunar)*31.)*.25*white;
    // A last bead of photospheric light appears only around contact.
    float separation = length(vec2(longitude,latitude))*${MOON_SHIFT};
    vec2 bead = q + normalize(vec2(longitude+.0001,latitude));
    col += flare(bead,vec3(1.,.79,.54),2.1)*exp(-sq((separation-.159)*19.));
    return col;
  }

  vec3 pulsar(vec2 p, vec3 bg) {
    vec2 q = turn(.47)*p/(.22+.21*approach);
    float r = length(q), t = seconds*.86-longitude;
    float a = atan(q.y,q.x), lat = latitude;
    vec2 pole = vec2(.949*sin(t),.315*cos(lat)-.949*cos(t)*sin(lat));
    vec2 axis = normalize(pole+vec2(.0001));
    float z = abs(dot(q,axis));
    float d = abs(dot(q,vec2(-axis.y,axis.x)));
    float flow = fbm(q*6.-seconds*.043);
    float wisps = fbm(q*10.+flow*3.1);
    float fuzz = fbm(vec2(d*42.,z*3.-seconds*2.4));
    vec3 col = bg*(1.1+.8*flow);
    vec3 plasma = mix(vec3(.29,.18,.89),vec3(.93,.22,.63),.36+.34*sin(a*2.+flow*4.));
    col += plasma*pow(sat(flow*wisps*3.6-.21),2.)*(.9*exp(-r*.86));
    float torus = length(vec2(q.x,q.y/(.24+.53*abs(sin(lat)))));
    float ripple = torus+.042*wisps+.03*sin(a*4.+seconds*.32);
    float shock = pow(.5+.5*cos(36.*ripple-seconds*1.7),5.);
    col += vec3(.22,.48,.98)*(.32+shock)*exp(-sq((ripple-.87)*2.3))*sq(wisps)*1.8;
    // Nested field lines curve between both rotating poles.
    float l = r*r*r/(d*d+.0002);
    float fieldLine = pow(.5+.5*cos(21.*l-seconds*.7+flow),16.);
    col += vec3(.22,.67,1.)*fieldLine*.31*(1.-smoothstep(.51,1.7,l))*smoothstep(.14,.33,r);
    float width = (.011+z*.078)*(.62+fuzz);
    float beam = (.32+.79*fuzz)*exp(-d/width) + .44*exp(-d/(width*3.4)) + .62*exp(-d*127.);
    col += vec3(.33,.78,1.35)*beam*exp(-z/(.1+1.8*length(pole)))*1.62;
    col += vec3(.23,.72,1.)*(.32+pulse*.38)*exp(-r*2.3);
    col += vec3(.62,.92,1.)*(.052/(.035+r*r)+.46*exp(-abs(r-.165)*33.));
    col += flare(p,vec3(.47,.87,1.),1.65)*(.71+pulse*1.4);
    col += vec3(.51,.87,1.)*pulse*(exp(-r*1.7)+.53*exp(-abs(r-1.+pulse*.5)*18.));
    return 1.16*(1.-exp(-col*1.06));
  }

  vec3 lens(vec2 q, vec3 background) {
    float r = length(q);
    float inc = max(.054,abs(sin(latitude)));
    float angle = atan(q.y,q.x);
    float side = q.x/max(.01,r);
    float flow = seconds*.44;
    float fringe = fbm(q*4.+flow*.04);
    vec3 col = background*(.65+.42*fringe);
    float asym = diskBoost(side);
    vec3 fire = diskFire(side);
    float halo = exp(-abs(r-1.)*1.89);
    col += fire*asym*halo*(.14+.17*fringe);
    // Approximate the direct disk and two lensed images in observer space.
    float elevation = latitude >= 0. ? q.y : -q.y;
    float radius = length(vec2(q.x,elevation/inc));
    float phi = atan(elevation/inc,q.x);
    float drift = flow/(.34+radius*.37);
    float rings = fbm(vec2(radius*16.,phi*2.-drift));
    float dust = fbm(vec2(radius*6.1,phi-drift)+vec2(0.,rings)*.41);
    float disk = smoothstep(1.13,1.64,radius)*exp(-max(radius-1.82,0.)*.69);
    float blur = exp(-abs(elevation)*2.9)*exp(-abs(q.x)*.23);
    float arcR = length(vec2(q.x*.82,q.y)) - 1.04;
    float lower = elevation>0. ? 1. : .57;
    float strata = fbm(vec2(arcR*30.,angle*2.+flow*.39));
    float curved = (arcLight(arcOffset(q,inc),strata)+.22*exp(-abs(arcR)*3.5))*lower;
    vec3 emission = fire * asym;
    col += emission*curved*halo*1.27;
    col += emission*blur*.28;
    if (r<1.) col = vec3(.002,.003,.008);
    float edge = exp(-abs(r-1.)*93.)*.96 + exp(-abs(r-1.)*16.)*.38;
    col += emission*edge*asym;
    float front = mix(1.,smoothstep(.66,1.55,abs(q.x)),smoothstep(-.12,.12,elevation));
    float fine = noise(vec2(radius*77.,phi*4.-drift));
    float energy = disk * diskPower(rings,dust,fine);
    col += emission*energy*front*.85;
    col += vec3(1.,.36,.1)*front*abs(q.x)*.38*exp(-abs(elevation)*29.-abs(q.x)*.32);
    col += flare(vec2(q.x+1.48,elevation+inc*.24),fire,1.31)*.53;
    return 1.24*(1.-exp(-col*1.08));
  }
  void main() {
    vec2 xy = screen-.5;
    xy.x *= aspect;
    float portrait = 1.-smoothstep(.75,1.36,aspect);
    vec2 p = xy-vec2((1.-portrait)*min(.198,aspect*.126),.065+.068*portrait);
    p *= max(1.,.93/aspect) * (1.+warp*.53);
    vec2 starsAt = p + vec2(longitude,latitude)*.67 + vec2(float(site)*8.1,0.);
    vec2 disk = turn(-.17-.17*longitude)*p/(.145+approach*.15);
    if(site==3) starsAt -= normalize(disk+.0001)*.4/max(1.,length(disk));
    vec3 col = heavens(starsAt);
    if(site==0) col = saturn(p,col);
    else if(site==1) col = eclipse(p,col);
    else if(site==2) col = pulsar(p,col);
    else col = lens(disk,col);
    if(warp>0.) col = jump(col,xy);
    col *= 1.-.36*dot(screen-.5,screen-.5);
    col += (hash(gl_FragCoord.xy)-.5)*.012;
    gl_FragColor = vec4(col,1.);
  }
`;

export function createLightChaseView(renderer) {
  const field = createSkyField();
  const uniforms = {
    field: { value: field }, pixels: { value: new THREE.Vector2() },
    aspect: { value: 1 }, site: { value: 0 }, seconds: { value: 0 },
    longitude: { value: 0 }, latitude: { value: 0 }, approach: { value: 0 },
    pulse: { value: 0 }, warp: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec2 screen;
      void main() { screen = uv; gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: sky + blackHoleLight + rings + phenomena,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  scene.add(quad);
  function draw(index, pose, seconds, pulse, warp) {
    const size = renderer.getDrawingBufferSize(uniforms.pixels.value);
    uniforms.aspect.value = size.x / size.y;
    uniforms.site.value = index;
    uniforms.seconds.value = seconds;
    uniforms.longitude.value = pose[0];
    // Keep a ring edge visible even at precisely zero observer latitude.
    uniforms.latitude.value = index === 0 && Math.abs(pose[1]) < .004 ? .004 : pose[1];
    uniforms.approach.value = pose[2];
    uniforms.pulse.value = pulse;
    uniforms.warp.value = warp;
    renderer.render(scene, camera);
  }
  draw.field = field;
  return draw;
}
