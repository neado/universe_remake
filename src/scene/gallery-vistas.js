import * as THREE from 'three';
import { createSkyField, sky } from './light-chase-sky.js';
import { remnantSky } from './remnant-sky.js';

// Use the same continuous star field and emission shells as the expedition.
// The display lives beyond the glass, so the railing and mullions still occlude it.
const vertexShader = /* glsl */ `
  varying vec2 screen;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    screen = .5 + .5 * gl_Position.xy/gl_Position.w;
  }
`;

const polarSky = sky + /* glsl */ `
  void main() {
    vec2 p = (screen-.5)*vec2(aspect,1.);
    float t = seconds*.043;
    vec3 color = heavens(p+vec2(4.8,.1))*.64;
    float limb = p.y+.31+.14*p.x*p.x-.09*p.x;
    vec2 q = vec2(p.x-.12*p.y,limb);
    // Three curtains at different heights. Sample along field-aligned rays.
    for (int i=0;i<3;i++) {
      float layer = float(i), x=q.x*1.68+layer*5.+t*(.2+.13*layer);
      float fold = .12*sin(3.*x+t)+.095*sin(x*5.+2.4*t);
      float u = x+.18*sin(7.*x+t)+.085*noise(vec2(x*9.,t));
      float base = .2+.055*layer+fold+.072*noise(vec2(u*11.,layer+t));
      float h=q.y-base;
      float ray = noise(vec2(u*142., layer+t))*.46+noise(vec2(u*392.,t))*.24;
      float depth=.065+.19*noise(vec2(x*5.,layer+t));
      float curtain = smoothstep(-.018,.022,h)*exp(-max(0.,h)/depth);
      float emission=curtain*(.26+ray)*(.27+.82*noise(vec2(4.*u,t)));
      vec3 plasma = mix(vec3(.04,1.,.63),vec3(.62,.25,.92),smoothstep(.06,.3,h));
      color += plasma * emission * (1.+.56*exp(-abs(h)*72.));
    }
    float d=max(0.,-limb);
    vec2 land=vec2(p.x/(.28+d),.16/(.034+d));
    float clouds=fbm(land*4.+t*.1);
    float light=pow(sat(1.-abs(p.x+.47)*.7),4.);
    vec3 night=vec3(.004,.013,.043)+clouds*clouds*vec3(.08,.19,.28);
    night+=vec3(1.,.54,.2)*smoothstep(.62,.78,fbm(land*12.))*noise(land*85.);
    color=mix(night,color,smoothstep(-.003,.003,limb));
    color+=vec3(.12,.48,1.)*(.28+light)*exp(-abs(limb)*54.);
    color+=vec3(1.,.67,.32)*light*exp(-abs(limb)*190.);
    color+=flare(vec2(p.x+.47,limb-.009),vec3(1.,.77,.46),.37)*smoothstep(-.01,.005,limb);
    gl_FragColor=vec4(1.-exp(-color*1.32),1.);
  }
`;

export const nurserySky = sky + /* glsl */ `
  uniform float muralVariant;
  void main() {
    vec2 p = (screen-.5)*vec2(aspect,1.);
    p = turn(muralVariant*.68)*p + vec2(muralVariant*.19, muralVariant*.13);
    vec2 q=turn(-.32)*p+vec2(2.36,5.44)+vec2(muralVariant*2.7,-muralVariant);
    float t = seconds*.002;
    float shape=fbm(3.2*q+t);
    float gas=fbm(q*7.9 + 3.5*shape + vec2(t,-t));
    float cloud=fbm(q*25. + vec2(1.5*shape,2.8*gas));
    float knots=fbm(q*81.+cloud*3.5);
    float bowl = length((p-vec2(.08,.01))*vec2(.77,1.16));
    float r=bowl+.35*(gas-.5)+.18*(cloud-.5)+.072*(knots-.5);
    float rims=exp(-abs(r-.31)*24.)+.34*exp(-abs(r-.23)*72.);
    float lanes=abs(p.y-.17*p.x-.61*(shape-.44)-.22*(gas-.5)-.07*(cloud-.5));
    float dark=smoothstep(.012,.104,lanes);
    vec3 light=mix(vec3(.13,.35,.93),vec3(.97,.145,.29),smoothstep(.06,.34,r));
    light=mix(light,vec3(1.,.63,.26),sat(rims*gas*1.7));
    vec3 col=heavens(q*.78)*.75;
    col+=light*(.26+rims*1.16+exp(-r*4.))*pow(sat(.45*cloud+gas+knots*.36),3.)*exp(-bowl*bowl*2.8);
    col*=.23+.77*dark;
    col+=vec3(.93,.41,.24)*exp(-abs(lanes-.047)*71.)*gas*cloud;
    col+=stars(p+5.,94.,.39,.85)*(.15+1.3*exp(-bowl*4.));
    col+=flare(p-vec2(.14,.04),vec3(.67,.86,1.),.63);
    col+=flare(p-vec2(.09,.13),vec3(1.,.65,.28),.32);
    col+=flare(p+vec2(.31,.08),vec3(.76,.84,1.),.42);
    vec3 tint = mix(vec3(1.),vec3(.69,1.17,1.14),sat(-muralVariant));
    tint=mix(tint,vec3(1.16,.86,.72),sat(muralVariant));
    gl_FragColor=vec4((1.-exp(-col*1.38))*tint,1.);
  }
`;

export function createGalleryVistas() {
  const root = new THREE.Group();
  root.name = 'Gallery panorama';
  root.visible = false;
  root.layers.set(7);
  const uniforms = {
    field:{value:createSkyField()}, pixels:{value:new THREE.Vector2(1280,720)},
    muralVariant:{value:0}, site:{value:2}, seconds:{value:0}, aspect:{value:16/9}, approach:{value:.52},
    longitude:{value:0}, latitude:{value:0}, pulse:{value:0}, warp:{value:0},
    observer:{value:new THREE.Vector3(0,0,4)}, lens:{value:new THREE.Vector2(.93,-.008)},
    band:{value:0}, evolution:{value:1}, burst:{value:0},
  };
  const geometry = new THREE.PlaneGeometry(144,52);
  const views = { crab:remnantSky, aurora:polarSky, lagoon:nurserySky };
  for (const [name, fragmentShader] of Object.entries(views)) {
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, toneMapped:false });
    const panel = new THREE.Mesh(geometry, material);
    panel.name = name;
    panel.position.set(0,4.68,-14);
    panel.visible = false;
    panel.layers.set(7);
    panel.onBeforeRender = (renderer, scene, camera) => {
      uniforms.aspect.value = camera.aspect;
      uniforms.lens.value.x = Math.min(.93,camera.aspect*.88);
      renderer.getDrawingBufferSize(uniforms.pixels.value);
    };
    root.add(panel);
  }
  function setView(name) {
    if (name !== 'valley' && !Object.hasOwn(views,name)) return false;
    root.visible = name !== 'valley';
    for (const panel of root.children) panel.visible = panel.name === name;
    return true;
  }
  function update(time, reduced) {
    const t = reduced || !Number.isFinite(time) ? 0 : time;
    uniforms.seconds.value = t;
    uniforms.observer.value.set(5*Math.sin(t*.052),3*Math.sin(t*.083),4*Math.cos(t*.04));
  }
  return {root,setView,update};
}
