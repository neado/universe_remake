import * as THREE from 'three';
import { portMaterial } from '../../src/explore/elysanthem-design.js';
import { buildMaglevTrainGroup } from '../../src/explore/elysanthem-transit.js';
import { sampleTerrainAt } from '../../src/explore/ring-biosphere-layout.js';
import { initial, inspect, restore, opening, section, step } from './h02.mjs';

const options = new URLSearchParams(location.search);
const clear = options.has('clean');
const fixed = options.has('hold');
const ui = document.getElementById('console');
const status = document.getElementById('status');
const delivery = document.getElementById('delivery');
const rain = document.getElementById('rain');
const revisit = document.getElementById('return');
const buttons = [...document.querySelectorAll('[data-camera]')];
if (clear) {
  document.getElementById('framing').classList.add('hid');
  ui.classList.add('hid');
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9ab4ba');
scene.fog = new THREE.FogExp2('#98b0b6', .00128);
const camera = new THREE.PerspectiveCamera(54, 1, .045, 3250);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
renderer.domElement.setAttribute('aria-label','H02 拱壳、轨道与远岸的实时结构试片');
document.body.prepend(renderer.domElement);

const lamp = new THREE.DirectionalLight('#f3f1da', 2.25);
lamp.position.set(17, 11, -7);
scene.add(lamp, new THREE.HemisphereLight('#d8eaf2','#4f5a46',1.70));
const bounced = new THREE.PointLight('#ffdba4', 13, 8, 2);
bounced.position.set(-4.9, 3.1, 1);
scene.add(bounced);
const mat = (color, args) => new THREE.MeshStandardMaterial({ color, roughness: .73, ...args });
const pearl = portMaterial('PearlSilk');
// The harbor finish is a reference; the room does not use the spacecraft's edge glow.
pearl.onBeforeCompile = () => {};
pearl.customProgramCacheKey = () => 'H02 pearl matte';
pearl.emissiveIntensity = .063;
pearl.roughness = .54;
const gild = portMaterial('GoldFrame');
gild.onBeforeCompile = () => {};
gild.customProgramCacheKey = () => 'H02 gold matte';
gild.emissiveIntensity = .1;
gild.roughness = .47;
const shadow = mat('#344143');
const floor = mat('#4b5654',{roughness:.89});
const seam = mat('#292f2f');
const metal = mat('#8b958c',{metalness:.24,roughness:.6});
const inside = mat('#aeb8a5');
const glaze = new THREE.MeshBasicMaterial({ color:'#b1d5dd', transparent:true, opacity:.075, depthWrite:false, side:THREE.DoubleSide });
const dim = mat('#375459');
const lit = mat('#92bdb6',{emissive:'#73b8b2',emissiveIntensity:.8});
const strip = mat('#f4ddaf',{emissive:'#ffe2b0',emissiveIntensity:.74});
const mesh = (geom, material, target = scene) => {
  const m = new THREE.Mesh(geom, material);
  target.add(m);
  return m;
};
const box = (material, x,y,z, w,h,d,target) => {
  const g = mesh(new THREE.BoxGeometry(w,h,d),material,target);g.position.set(x,y,z); return g;
};
function sweep(fn, req, alt) {
  const positions = [], indices = [];
  for (let i=0; i<=48; i++) for (let k=0; k<=18; k++){
    const p = fn(i / 48, k / 18);
    positions.push(...p);
    if (i < 48 && k < 18) {
      const j = i * 19 + k;
      indices.push(j,j+19,j+1,j+1,j+19,j+20);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
  g.computeVertexNormals();
  return mesh(g,req,alt);
}
const shell = new THREE.Group();
scene.add(shell);
pearl.side = THREE.DoubleSide;
const end = opening.halfLength;
for (const y of ['under','over']) sweep((s,u)=>{
  const p = section(s), z=(u * 2 - 1) * end;
  return [p.x, y==='under' ? p.underside : p.top,z];
},pearl,shell);
for (const z of [-end,end]) sweep((s,u)=>{
  const p=section(s);return [p.x,p.underside+(p.top-p.underside)*u,z];
},pearl,shell);
for (const s of [0,1]) sweep((v,u)=>{
  const p=section(s); return [p.x,p.underside+(p.top-p.underside)*u,(v*2-1)*end];
},pearl,shell);
box(gild,-.018,3.51,0,.041,.065,24);
box(shadow,-3,-.24,0,6,.4,24);
box(floor,-3,-.085,0,6,.17,24);
for(let z=-11;z<12;z+=2.2) box(seam,-3,.001,z,5.985,.002,.018);
box(inside,-.22,.815,0,.49,.15,23.97);
box(shadow,-.16,.375,0,.32,.75,23.997);
box(metal,-.026,.881,0,.09,.078,24);
for (const z of [-11.91,11.91]) {
  box(pearl,-.05,2.18,z,.29,2.65,.18);
  box(shadow,-3,1.04,z,5.94,.19,.09);
  box(metal,-5.91,1.12,z,.17,2.3,.17);
}
for (const z of [-7.93,7.93]) box(metal,-.045,2.18,z,.10,2.60,.060);
box(glaze,-.008,2.2,0,.008,2.57,23.93);
box(pearl,-5.87,1.18,0,.65,2.38,24);
box(shadow,-5.49,.40,0,.11,.80,24);
// Load and water return share one service spine, anchored below the lake.
box(shadow,-5.45,-4.9,0,1.48,9.6,24);
for(const z of [-8,0,8]) {
  box(inside,-3.48,-.66,z,4.38,1.0,1.13);
  const brace = box(shadow,-4.11,-2.1,z,3.15,.91,.72);
  brace.rotation.z=.71;
}
box(shadow,-4.04,-1.80,13.67,.66,3.4,3.33);
box(shadow,-4.70,-1.5,-12.8,.78,2.8,1.87);
box(strip,-5.46,.883,0,.035,.029,21);
box(shadow,-5.38,.79,0,.28,.13,21);
box(inside,-5.23,.742,-1.65,.43,.16,7.67);
box(shadow,-5.46,.323,-1.65,.16,.64,7.67);
box(inside,-1.4,-.12,13.6,2.4,.22,3.2);
box(shadow,-2.58,.34,13.4,.08,.9,2.99);
box(metal,-2.53,.81,13.4,.071,.06,2.97);
box(shadow,-4.63,0,-12.8,2.65,.27,1.8);
box(gild,-4.7,.014,-10.72,2.48,.006,.027);

// Warm lobby is separated from this dry corridor. Water stays behind the glass.
box(shadow,.41,.501,.5,.81,.28,5.17);
box(dim,.37,.655,.5,.67,.022,5.02);
const line = box(lit,.33,.689,.5,.64,.018,5.012);line.visible = false;
box(gild,-.37,.927,.08,.17,.021,.49);
box(shadow,-.376,.939,.081,.111,.024,.263);
const measure = box(dim,-.375,.951,.080,.075,.02,.17);
const railX = 16.8;
box(shadow,railX,-1.72,0,3.56,1.04,195);
box(inside,railX,-1.155,0,2.91,.17,195);
for (const x of [-.84,.84]) box(metal,railX+x,-1.054,0,.072,.042,195);
for (let z=-86;z<=86;z+=19) {
  box(shadow,railX,-4.9,z,.48,6.6,.92);
  box(metal,railX,-2.51,z,2.72,.48,.75);
}

const train = buildMaglevTrainGroup();
train.visible = true;train.scale.setScalar(2.64); train.position.set(railX,-1.05,13);
scene.add(train);

// Genuine sampleTerrainAt heights and zone data, cropped and compressed for
// this study. Deliberately not the runtime station coordinates or full ring.
const landColors = {
  ocean:'#426b73', river:'#62909a', mountain:'#899487', farmland:'#6d8671',
  forest:'#3e6054', hub:'#617d6b', city:'#667769', village:'#799075', rim:'#7997a4',
};
const geo = new THREE.BufferGeometry(), verts = [], cols = [], faces = [];
const Nx=118,Nz=148;
let lakes = 0;
for(let i=0;i<=Nx;i++)for(let k=0;k<=Nz;k++){
  const x=30 + 2230*(i/Nx)**1.52, z=(k/Nz-.5)*3880;
  const yAxial = THREE.MathUtils.clamp(24+z*.040-x*.021,-128,128);
  const a = sampleTerrainAt(.27+x*.0003+z*.00008,yAxial);
  const d = Math.hypot(x,z);
  const coast = Math.sin(z*.008+.1)*35 + Math.sin(z*.017)*17 + 103;
  const taper = Math.min(1, Math.max(0, (x-coast)/240));
  const h = a.elevation - .37;
  const y = -7.4 + 1.1*taper + taper*(4 + 43*h + 94*Math.max(0,h)**2)
       + taper*taper*Math.min(43,d*d*0.0000125);
  if (a.isWater) lakes++;
  verts.push(x,y,z);
  const color = new THREE.Color(a.isWater ? '#708777' : landColors[a.zone] ?? landColors.farmland);
  color.multiplyScalar(.82 + (a.organicBlend ?? .5)*.34);
  cols.push(color.r,color.g,color.b);
  if(i<Nx && k<Nz){
    const j=i*(Nz+1)+k;
    faces.push(j,j+1,j+Nz+1, j+1,j+Nz+2,j+Nz+1);
  }
}
geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
geo.setIndex(faces);geo.computeVertexNormals();
mesh(geo,mat('#bac7ad',{vertexColors:true,roughness:.92,side:THREE.DoubleSide}));
const lake = mesh(new THREE.PlaneGeometry(6200,6300),mat('#688b90',{roughness:.35,metalness:.21}));
lake.rotation.x = -Math.PI/2; lake.position.set(1800,-6.77,0);

// Bodies are only scale models; no NPC behavior or finished avatar art.
function figure(x,z,turn,height,outer) {
  const f = new THREE.Group();
  f.position.set(x,0,z);f.rotation.y=turn;f.scale.setScalar(height/1.72);
  scene.add(f);
  const suit = mat(outer), inset = mat('#41504f'), skin = mat('#a1795c'), hair = mat('#3a3430'), sole=mat('#252b2b');
  const limb = (material, radius, len, px,py,pz, q) => {
    const o=mesh(new THREE.CapsuleGeometry(radius, len,5,10),material,f);
    o.position.set(px,py,pz);o.rotation.z=q;return o;
  };
  for (const s of [-1,1]) {
    limb(inset,.075,.60,s*.090,.48,.017,s*.050);
    limb(suit,.060,.49,s*.216,1.125,0,s*.11);
    box(sole,s*.095,.043,.037,.136,.086,.23,f);
  }
  limb(suit,.174,.33,0,1.20,0,0).scale.set(1.06,1.0,.69);
  limb(skin,.091,.070,0,1.602,0,0);
  const cap=mesh(new THREE.SphereGeometry(.096,12,12,0,2*Math.PI,0,1.39),hair,f);
  cap.position.set(0,1.62,-.013);
  box(gild,.112,1.19,.09,.036,.219,.026,f);
}
figure(-.91,3.29,1.69,1.72,'#4b6b64');
figure(-1.49,4.49,1.39,1.22,'#9b7454');

// Thin rain sheets are outside and local. Deterministic staggering, no random flicker.
const drops = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(.004,.002,.25,4),new THREE.MeshBasicMaterial({color:'#c4e7e0', transparent:true,opacity:.56,depthWrite:false}), 240);
drops.position.set(.71,0,0);scene.add(drops);
const dummy = new THREE.Object3D();
let state = initial, rainStart = -Infinity, key = 'entry', theta = 0;
const views = {
  entry: { pos:[-4.65,1.60,-8.53], at:[6.5,1.97,8.6], feet:{x:-4.65,z:-8.53} },
  window: { pos:[-2.7,1.68,-2.56], at:[6.5,1.56,2.1], feet:{x:-.78,z:0} },
  parallax: { pos:[-2.7,1.68,-.56], at:[6.5,1.56,4.1], feet:{x:-.78,z:0} },
  form: { pos:[10.5,8.3,17.6], at:[-2.3,1.55,1.15], feet:{x:8,z:8} },
};
function drawUi() {
  const v = inspect(state,views[key].feet);
  status.textContent=v.message;
  delivery.disabled = state.phase !== 'waiting';
  rain.disabled = !v.canDivert;
  line.visible = v.waterline;
  measure.material = v.waterline ? lit : dim;
  for(const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.camera===key));
}
function setView(request) {
  key=Object.hasOwn(views,request) ? request : 'entry';
  const q=views[key];
  camera.position.set(...q.pos);
  camera.lookAt(...q.at);
  drawUi();
}
function action(event) {
  const r = step(state,event,views[key].feet);
  state = r.state;
  if(r.effect) rainStart = theta;
  drawUi();
}
for(const b of buttons) b.addEventListener('click',()=>setView(b.dataset.camera));
delivery.addEventListener('click',()=>action({type:'receipt',from:'B07',to:'H02',cargo:'ice'}));
rain.addEventListener('click',()=>action({type:'divert'}));
revisit.addEventListener('click',()=>{
  state = restore(JSON.stringify(state));
  rainStart = -Infinity; setView('entry');
});
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = camera.aspect < 1 ? 65 : 54;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight,false);
}
window.addEventListener('resize',resize);
resize();
setView(options.get('view') || 'entry');
if (options.has('after')) { action({type:'receipt',from:'B07',to:'H02',cargo:'ice'}); setView('window');action({type:'divert'}); setView(options.get('view') || 'window'); }
const epoch = performance.now();
function frame() {
  theta = (performance.now()-epoch)/1000;
  const tz = fixed ? 19 : (theta*7 % 135)-40;
  train.position.z = tz;
  const live = theta - rainStart;
  drops.visible = live >= 0 && live < 3.5;
  if(drops.visible) {
    for(let i=0;i<drops.count;i++) {
      dummy.position.set(.025*Math.sin(i*3.14),.75+2.11*(1-((live*1.7+i*.11713)%1)),(i*.0729%4.8)-1.90);
      dummy.updateMatrix();
      drops.setMatrixAt(i,dummy.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  }
  renderer.render(scene,camera);
  document.body.dataset.h02 = 'ready';
  document.body.dataset.phase = state.phase;
  document.body.dataset.drops = String(drops.visible);
  document.body.dataset.lakes = String(lakes);
  document.body.dataset.train = tz.toFixed(2);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
