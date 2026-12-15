import * as THREE from 'three';
import { createFrostStarship } from './frost-starship.js';
import { getSharedElysanthemEnvMap } from './elysanthem-stargate.js';
import { remnantSky } from './remnant-sky.js';
import { SAMPLES, SAMPLE_RADIUS, CRUISE_SPEED } from '../remnant-flight.js';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
const screenVertex = `varying vec2 screen;
void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}`;

export function makeGlow(color, w, h, opacity) {
  const m = new THREE.ShaderMaterial({
    ...additive,
    uniforms: { uOpacity: { value: opacity }, tint: { value: new THREE.Color(color) } },
    vertexShader: `varying vec2 p;
      void main() {
        p = uv * 2. - 1.;
        vec4 origin = modelViewMatrix*vec4(0.,0.,0.,1.);
        origin.xy += position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        gl_Position = projectionMatrix*origin;
      }`,
    fragmentShader: `uniform float uOpacity;
      uniform vec3 tint;
      varying vec2 p;
      void main() {
        float r=length(p);
        float light=exp(-r*r*6.)*.53+exp(-r*6.)*1.04+exp(-r*r*62.);
        gl_FragColor=vec4(tint,uOpacity*light*(1.-smoothstep(.67,1.,r)));
      }`,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  glow.frustumCulled = false;
  return glow;
}

function drivePlume() {
  const mat = new THREE.ShaderMaterial({
    ...additive, side: THREE.DoubleSide,
    vertexShader: `varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;
      void main(){
        float t = 1.-p.y;
        float x=abs(p.x-.5)*2./(.5+t*.5);
        float stream=exp(-x*x*12.)+exp(-x*x*2.)*.37;
        gl_FragColor=vec4(.22+.78*exp(-x*12.),.88,1.,stream*pow(1.-t,1.7));
      }`,
  });
  const geometry = new THREE.PlaneGeometry(1.28,1);
  geometry.translate(0,-.5,0);
  geometry.rotateX(-Math.PI/2);
  const mesh = new THREE.Mesh(geometry,mat);
  mesh.position.set(0,0,.23);
  return mesh;
}

// Both sightseeing cameras look down -Z. Keep banking outside the spinning
// assembly and start the wake inside the crystal, not at the old skiff ports.
export function createFlightFlagship() {
  const group = new THREE.Group();
  const hull = createFrostStarship();
  hull.rotation.y = Math.PI;
  const wake = drivePlume();
  group.add(hull, wake);
  let last = 0;
  group.userData.animate = (time, thrust, quiet) => {
    hull.userData.advance(time - last, thrust, quiet);
    last = time;
    wake.visible = thrust > .03;
    wake.scale.set(.32, 1, .38 + 2.3 * thrust);
  };
  return group;
}

// Every mote lives in world space. Nearby particles expand and pass the ship,
// and the three sampling regions have exactly the flight model's coordinates.
function createDust(uniforms) {
  const positions = [], colors = [], sizes = [], groups = [];
  let seed = 1054;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  function mote(x,y,z,c,energy,size,group) {
    positions.push(x,y,-z);
    colors.push(c.r*energy,c.g*energy,c.b*energy);
    sizes.push(size);
    groups.push(group);
  }
  const neutral = new THREE.Color('#c8dcff'), gold = new THREE.Color('#ffb761');
  for(let i=0;i<3800;i++) {
    mote((random()-.5)*66,(random()-.5)*44,random()*185-5,random()>.67 ? gold : neutral,
      .34+random()*.76,.022+.115*random()**4,-1);
  }
  for(let i=0;i<31;i++) {
    const z = random()*165;
    const a = TAU*random(), rad = 14+23*random();
    const c = new THREE.Color(i%3 ? '#45bacc' : '#ec673f');
    for(let j=0;j<330;j++) {
      const t = (random()-.5)*1.7, angle = a+t;
      const r = rad + 2*Math.sin(t*6.+a) + random()*3.2;
      mote(Math.cos(angle)*r, Math.sin(angle)*r*.72, z + 4*Math.cos(t*5.) + random()*2.,
        c,.018+random()*.052,random()*3.5+.17,-1);
    }
  }
  for(const [i,k] of SAMPLES.entries()) {
    const tint = new THREE.Color(k.color);
    for(let j=0;j<3900;j++) {
      const a = random()*TAU, t = j%5;
      const radius = SAMPLE_RADIUS * (.67+.061*t+.18*Math.sin(3*a+t))* (.98+.1*random());
      const fuzz = random()**4*1.25;
      const x = radius*Math.cos(a), y = radius*Math.sin(a);
      const angle = .27*i-.31;
      mote(k.x+x*Math.cos(angle)-y*Math.sin(angle)+fuzz*(random()-.5),
        k.y+y*Math.cos(angle)+x*Math.sin(angle)+fuzz*(random()-.5),
        k.z+Math.sin(2*a+t)*1.22+fuzz, tint, .29+random()*.61,
        .045+.28*random()**3,i);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [key,array,dim] of [['position',positions,3],['shade',colors,3],['radius',sizes,1],['region',groups,1]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(array,dim));
  const points = new THREE.Points(geo,new THREE.ShaderMaterial({
    uniforms,...additive,
    vertexShader: `uniform float seconds, stage, approach, warp;
      uniform vec2 pixels;
      attribute vec3 shade;
      attribute float radius, region;
      varying vec3 radiance;
      void main() {
        vec3 p=position;
        p.xy+=vec2(sin(p.z+seconds*.48),cos(p.z*.65+seconds*.51))*(region<0.?.062:.16);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float dist=-view.z;
        float size=radius*pixels.y*projectionMatrix[1].y*.5/max(dist,.5);
        gl_PointSize=clamp(size,1.,100.);
        float visible=smoothstep(1.3,6.5,dist)*(1.-smoothstep(64.,114.,dist));
        float channel = region<0. ? .84 : (region==stage ? 1. : .092);
        radiance=shade*channel*visible*(1.-approach)*(1.-warp)*min(1.,size*1.85);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `varying vec3 radiance;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        gl_FragColor=vec4(radiance,exp(-r*3.6)*(1.-smoothstep(.38,1.,r)));
      }`,
  }));
  points.frustumCulled = false;
  return points;
}

export function createRemnantView(renderer, field) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54,1,.08,450);
  const uniforms = {
    field: { value: field }, pixels: { value: new THREE.Vector2() },
    lens: { value: new THREE.Vector2() }, observer: { value: camera.position },
    site: { value: 4 }, seconds: { value: 0 }, approach: { value: 0 }, stage: { value: 0 },
    evolution: { value: 1 }, burst: { value: 0 }, warp: { value: 0 }, band: { value: 0 }, aspect: { value: 1 },
  };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, vertexShader: screenVertex, fragmentShader: remnantSky,
    depthTest: false, depthWrite: false, toneMapped: false,
  }));
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  const ship = createFlightFlagship();
  ship.scale.setScalar(.59);
  const envMap = getSharedElysanthemEnvMap(renderer);
  if (envMap) scene.environment = envMap;
  const key = new THREE.DirectionalLight('#fff0da',2.75);
  const fill = new THREE.DirectionalLight('#5eb5ff',2.32);
  key.position.set(-3,4,-6);
  fill.position.set(4,1,-1);
  scene.add(bg, ship, createDust(uniforms), key, fill, new THREE.HemisphereLight('#b5ccff','#403c61',1.29));
  const knotGlow = makeGlow('#ffffff',11,11,.52);
  scene.add(knotGlow);
  const ndc = new THREE.Vector3();
  const projection = { x: .5, y: .5, radius: 0, visible: false };
  return function draw(d, warp, reduced) {
    const size = renderer.getDrawingBufferSize(uniforms.pixels.value);
    const aspect = size.x/size.y;
    const portrait = clamp((1.1-aspect)/.62,0,1);
    const offset = .075+.06*portrait;
    const node = SAMPLES[d.stage];
    const retreat = node ? 0 : Math.min(1,d.replay/.08);
    const time = reduced ? 0 : d.elapsed;
    const throttle = d.speed / CRUISE_SPEED;
    const focus = (.93-.056*throttle)*(1.-portrait*.42);
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(.5/focus))*2;
    camera.position.set(d.x,d.y+(d.cockpit ? .12 : 1.99),8-d.z);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = -2*offset;
    camera.updateMatrixWorld();
    uniforms.lens.value.set(focus,offset);
    uniforms.seconds.value = time;
    uniforms.band.value = d.band;
    uniforms.evolution.value = d.replay;
    uniforms.stage.value = d.stage;
    uniforms.approach.value = retreat;
    uniforms.warp.value = warp;
    uniforms.burst.value = reduced ? 0 : Math.max(0,d.flash-.65);
    uniforms.aspect.value = aspect;
    ship.visible = !d.cockpit && warp<.22;
    if (ship.visible) {
      ship.position.set(d.x,d.y+.042*Math.sin(time*1.7),-d.z);
      ship.rotation.set(.122 + .013*d.vy,-d.vx*.022,(reduced ? 0 : -.047*d.vx)+.023*Math.sin(time*.94));
      ship.userData.animate(time,throttle,reduced);
    }
    projection.visible = Boolean(node);
    knotGlow.visible = Boolean(node) && warp<.2;
    if(node) {
      knotGlow.position.set(node.x,node.y,-node.z);
      knotGlow.material.uniforms.tint.value.set(node.color);
      ndc.copy(knotGlow.position).project(camera);
      projection.x = .5+.5*ndc.x;
      projection.y = .5-.5*ndc.y;
      projection.radius = SAMPLE_RADIUS*focus / (camera.position.z+node.z);
    }
    renderer.render(scene,camera);
    return projection;
  };
}
