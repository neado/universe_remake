import { bindNativeArrival } from '../city-native/bridge-ui.mjs';
import * as T from 'three';
import { portColor, portMaterial } from '../../src/explore/elysanthem-design.js';
import { buildMaglevTrainGroup } from '../../src/explore/elysanthem-transit.js';
import { sampleTerrainAt } from '../../src/explore/ring-biosphere-layout.js';
import { LAYOUT, FIXTURES, createJourney, interaction, advance, use } from './journey.mjs';

const { gate, gap, panelTravel, start, end } = LAYOUT;
const scene=new T.Scene();
scene.background=new T.Color('#93b5bf');
scene.fog=new T.FogExp2('#91b0ba',.00163);
const camera=new T.PerspectiveCamera(61,1,.07,1840);
let r;
try {
  r=new T.WebGLRenderer({antialias:true});
} catch (error) {
  document.getElementById('readout').textContent='这个浏览器无法启用 WebGL，无法显示三维试玩。';
  for (const b of document.querySelectorAll('#controls button')) b.disabled=true;
  throw error;
}
r.toneMapping=T.ACESFilmicToneMapping;
r.toneMappingExposure=1.05;
r.setPixelRatio(Math.min(1.5,window.devicePixelRatio));
r.domElement.setAttribute('aria-label','可行走的居住区外缘与发射换乘前厅');
document.body.prepend(r.domElement);

const eye=1.61;
const key=new T.DirectionalLight('#ffedc8',2.05);key.position.set(-36,21,-6);
scene.add(key,new T.HemisphereLight('#ccdef0','#585154',1.78));
const make=(color,m={})=>new T.MeshStandardMaterial({color,roughness:.73,...m});
function localPort(key, roughness) {
  const m=portMaterial(key);
  // Use the actual finish colours, not spacecraft-only bright edge shading.
  m.onBeforeCompile=()=>{};
  m.customProgramCacheKey=()=>key+'-pedestrian';
  m.roughness=roughness;
  m.emissiveIntensity=.10;
  return m;
}
const pearl=localPort('PearlSilk',.51), edge=localPort('GoldFrame',.49);
const shade=make('#293e45'), trim=make('#53646a',{metalness:.29,roughness:.51});
const paving=make('#788283'), slab=make('#9aa69e'), dark=make('#34484d'), seam=make('#475555');
const turn=make('#d9bb7e',{emissive:'#edc474',emissiveIntensity:.3});
const go=make('#68d1c2',{emissive:'#65c9c2',emissiveIntensity:.24});
const coast=make('#435e65',{metalness:.15,roughness:.48});
const letters=make('#2e4550',{roughness:.68});
const mesh=(g,mat,root=scene)=>{const m=new T.Mesh(g,mat);root.add(m);return m;};
const box=(mat,x,y,z,w,h,d,root)=>{const m=mesh(new T.BoxGeometry(w,h,d),mat,root);m.position.set(x,y,z);return m;};

// A sloped plate over the rail vestibule carries its broad face from two
// service roots. The lookout remains uncovered, not a copy of the H02 arc.
function roof() {
  const v=[],ix=[];
  const seg=32, lanes=6;
  for(const sign of [0,1]) {
    const offset=v.length/3;
    for(let i=0;i<=seg;i++) for(let j=0;j<=lanes;j++){
      const t=i/seg,s=j/lanes,x=-3.36+6.72*t,z=2.19+s*8.31+.72*Math.sin(t*Math.PI)*(1-s);
      const y=3.12+t*.72+.52*Math.sin(t*Math.PI) + .10*s + sign*(.14+.12*t);
      v.push(x,y,z);
      if(i<seg&&j<lanes){
        const a=offset+i*(lanes+1)+j,b=a+lanes+1;
        ix.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
  const n=(seg+1)*(lanes+1);
  for(let i=0;i<seg;i++)for(const j of [0,lanes]){
    const a=i*(lanes+1)+j,b=a+lanes+1;
    ix.push(a,b,a+n,b,b+n,a+n);
  }
  for(const i of [0,seg])for(let j=0;j<lanes;j++){
    const a=i*(lanes+1)+j;
    ix.push(a,a+1,a+n,a+1,a+n+1,a+n);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();
  const m=pearl.clone();m.side=T.DoubleSide;
  return mesh(g,m);
}
roof();
for(const p of FIXTURES.supports){
  const leg=box(pearl,p.x,p.y,p.z,p.w,p.height,p.d);
  leg.rotation.z=p.lean;
  const b=p.pedestal;
  box(shade,b.x,.27,b.z,b.w,.56,b.d);
}
box(turn,3.185,3.57,6.19,.041,.042,6.21);
box(dark,0,-.36,.25,6.8,.59,20.50);
box(paving,0,-.082,.25,6.80,.163,20.50);
box(slab,-1.85,-.001,-5.05,2.60,.003,9.5);
for(let z=-9.04;z<10.2;z+=2.28) box(seam,0,.0015,z,6.77,.003,.021);
box(seam,.02,.005,-4.43,.088,.008,8.73);
box(turn,.02,.011,-1.26,.087,.004,1.93);
box(dark,3.26,-.72,.25,.75,1.15,20.5);
box(dark,-2.3,-1.08,5.5,.74,1.83,4.9);
for(const x of [-3.32,3.32]){
  box(dark,x,.081,.27,.16,.162,20.37);
  box(trim,x,.925,.26,.077,.067,20.37);
  for(const z of [-9.40,-6.05,-2.70,.65,4.0,7.35,10.25]) box(trim,x,.491,z,.046,.888,.046);
}
box(dark,0,.059,end+.07,6.64,.12,.11);
box(trim,0,.96,end+.07,6.64,.057,.081);

// Seated scale in the public space and a second bench in the vestibule.
for(const {x,z,w,d} of FIXTURES.seats){
  box(dark,x-.035,.193,z,.16,.38,d-.14);
  box(pearl,x,.420,z,w,.110,d);
}
box(pearl,0,2.62,gate,6.76,.33,.33); 
for(const side of [-1,1]){
  const x=side*(3.39+gap/2)*.5;
  box(pearl,x,1.193,gate,3.39-gap/2,2.386,.222);
  box(trim,side*(gap/2+.016),1.223,gate-.133,.065,2.41,.045);
  box(shade,x,.087,gate-.14,3.39-gap/2,.176,.086);
}
const doorWidth=gap/2;
const gates=[-1,1].map(side=>{
  const p = new T.Group();
  p.position.z=gate;scene.add(p);
  box(trim,0,1.20,0,doorWidth,2.35,.122,p);
  box(shade,0,.57,-.072,doorWidth-.07,.88,.029,p);
  box(turn,-side*(doorWidth/2-.083),1.36,-.079,.029,.52,.041,p);
  return p;
});
const pin=box(turn,1.34,1.467,gate-.163,.16,.090,.023);
const lobbyPin=box(turn,-.61,1.065,7.54,.20,.11,.045);
const counter=FIXTURES.counter;
box(dark,counter.x,.51,counter.z,counter.w-.09,1.03,counter.d-.10);
box(pearl,counter.x,1.045,counter.z,counter.w,.085,counter.d);
box(turn,-.61,.008,7.34,.80,.008,.12);
box(shade,1.24,1.324,gate-.163,.14,.46,.022);

// Pixel text is baked once into two little transparent textures. No font
// downloads and no re-layout in the render loop; accessible status is in DOM.
function placard(label, x,y,z,w,h) {
  const c=document.createElement('canvas');c.width=448;c.height=96;
  const cx=c.getContext('2d');
  cx.fillStyle='#263842';cx.fillRect(0,0,c.width,c.height);
  cx.fillStyle='#f0eee7';cx.font='600 41px system-ui, "Microsoft YaHei", sans-serif';
  cx.textBaseline='middle';cx.fillText(label,23,48,405);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const m=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
  m.position.set(x,y,z);m.rotation.y=Math.PI;
}
placard('前往发射接驳  →',.02,2.61,gate-.173,2.25,.42);
placard('出发事项 · 核验台',1.80,1.32,gate-.121,1.07,.255);
placard('发射接驳前厅',-.48,2.54,9.465,2.66,.54);
box(pearl,-.48,2.545,9.57,3,.64,.18);
for(const x of [-1.57,.61]) {
  const t=(x+3.36)/6.72;
  const roofY=3.12+.72*t+.52*Math.sin(Math.PI*t)+.088;
  box(trim,x,(roofY+2.83)*.5,9.57,.044,roofY-2.78,.048);
}

// Track is below the clear civic railing; the new pickup polygon never
// enters the train path. This is the real local Pearl Hull mesh.
const trackX=-6.6;
box(shade,trackX,-.95,-2,3.0,.54,132);
for(const v of [-.82,.82])box(trim,trackX+v,-.64,-2,.074,.093,132);
for(const z of [-43,-27,-11,5,21,37])box(shade,trackX,-3.45,z,.83,5.6,1.13);
const train=buildMaglevTrainGroup();train.visible=true;train.scale.setScalar(2.4);
train.position.set(trackX,-.57,-13);
scene.add(train);

// Same ring terrain sampler with an explicitly compressed studio window.
// The moving rail, near bank, water and fixed bay geometry all have depth.
const terrain=new T.PlaneGeometry(1600,2000,90,104);
terrain.rotateX(-Math.PI/2);
terrain.translate(-599,-4,-168);
const point=terrain.attributes.position;const colors=[];
for(let i=0;i<point.count;i++){
  const x=point.getX(i),z=point.getZ(i),dist=Math.hypot(x,z);
  const trim=sampleTerrainAt(.51 + z*.00046+x*.00017,T.MathUtils.clamp(21+x*.069-z*.043,-128,128));
  const relief=(trim.elevation-.33);
  const shape=Math.min(49,.000025*dist**2);
  const wash=Math.min(1,Math.max(0,(-x-25+10*Math.sin(z*.019))/79));
  const h=-6.75+wash*(relief*31+3.8+shape*Math.min(1,dist/270));
  point.setY(i,h);
  const c=new T.Color(trim.zone==='forest'?'#506b58':trim.zone==='mountain'?'#697e6d':'#607c65');
  c.multiplyScalar(.82+(trim.organicBlend??.45)*.38);
  colors.push(c.r,c.g,c.b);
}
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
mesh(terrain,make('#adb8a7',{vertexColors:true,roughness:.97,side:T.DoubleSide}));
const lake=mesh(new T.PlaneGeometry(4800,5000),coast);lake.rotation.x=-Math.PI/2;lake.position.set(-510,-6.22,0);

// A few mid-ground habitation terraces in local scale, not a skyline made
// of hundreds of copy-pasted lights. Window bands are strict recesses.
for(const [x,z,span,units] of [[-21,-21,8,2],[-44,21,7.5,4],[-43,-8,8.2,3],[-54,36,8.7,5],[-70,12,10,3],[-60,-43,9.5,4]]){
  const y=-2.3-(x+28)*.018;
  box(shade,x,y-1.68,z,span*.73,4.0,span*1.52);
  for(let i=0;i<units;i++){
    const rise=units-i, floorY=y+i*.68;
    box(pearl,x+i*.44,floorY,z+i*.17,span*.7-i*.21,.66,span*1.42-i*.77);
    box(dark,x+i*.44+span*.356-i*.1,floorY+.025,z+i*.17,.05,.24,span*1.25-i*.78);
  }
}

let state=createJourney(),clock=0,last=performance.now(), angle=.04;
const keyInputs=new Set();
const lookup={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'};
const readout=document.getElementById('readout'),button=document.getElementById('use');
let pausedForNative=false;
const native=bindNativeArrival(document.getElementById('city-native-bridge'),{
  isArrived:()=>state.complete,
  pause:()=>{pausedForNative=true;keyInputs.clear();},
  resume:()=>{pausedForNative=false;keyInputs.clear();last=performance.now();},
});
const capture = new URLSearchParams(location.search);
const draw=()=>{
  const choice=interaction(state);
  const text=state.complete?'已抵达发射接驳前厅。本段结束，未进入正式发射流程。'
    :state.passed?'你已穿过闸门。前往左侧接驳台确认抵达。'
    :state.door==='open'?'核验通过。门已打开，请亲自通过。'
    :state.door==='opening'?'正在打开实体闸门。'
    :choice.enabled?'已到达核验位。':'沿中央引导线走到发射接驳闸口。';
  if(readout.textContent!==text)readout.textContent=text;
  if(button.textContent!==choice.label)button.textContent=choice.label;
  button.disabled=!choice.enabled;
  native?.sync();
};
const action=()=>{state=use(state);draw();};
button.addEventListener('click',action);
document.getElementById('reset').addEventListener('click',()=>{state=createJourney();keyInputs.clear();draw();});
window.addEventListener('keydown',e=>{
  if(pausedForNative)return;
  if(lookup[e.code]){e.preventDefault();keyInputs.add(lookup[e.code]);}
  if(e.code==='KeyE'&&!e.repeat)action();
});
window.addEventListener('keyup',e=>keyInputs.delete(lookup[e.code]));
window.addEventListener('blur',()=>keyInputs.clear());
for(const b of document.querySelectorAll('[data-dir]')){
  const dir=b.dataset.dir;
  b.addEventListener('pointerdown', e=>{b.setPointerCapture(e.pointerId);keyInputs.add(dir);});
  for(const ev of ['pointercancel','pointerup','lostpointercapture'])b.addEventListener(ev,()=>keyInputs.delete(dir));
  b.addEventListener('click',e=>{
    // Keyboard / assistive activation has no click count. Pointer input
    // already drives the held direction above, so never move it twice.
    if(e.detail!==0) return;
    state=advance(state,{x:dir==='a'?-1:dir==='d'?1:0,z:dir==='w'?1:dir==='s'?-1:0},.05);
    draw();
  });
}
function resize(){
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.fov=camera.aspect<1?68:61;
  camera.updateProjectionMatrix();r.setSize(window.innerWidth,window.innerHeight,false);
}
window.addEventListener('resize',resize);resize();draw();
function present() {
  const e=state.panel*state.panel*(3-2*state.panel);
  for(let i=0;i<gates.length;i++) gates[i].position.x=(i?-1:1)*(doorWidth/2+panelTravel*e);
  pin.material=state.door==='open'?go:turn;
  lobbyPin.material=state.complete?go:turn;
  camera.position.set(state.x,eye,state.z);
  camera.lookAt(state.x-2.55+Math.sin(angle)*.32,1.85,state.z+11.4);
  train.position.z=(clock*6.25%72)-29.1;
  r.render(scene,camera);
}
function frame(time){
  if(pausedForNative){last=time;requestAnimationFrame(frame);return;}
  const dt=Math.min(.05,(time-last)/1000);last=time;clock+=dt;
  state=advance(state,{x:Number(keyInputs.has('d'))-Number(keyInputs.has('a')),
    z:Number(keyInputs.has('w'))-Number(keyInputs.has('s'))},dt);
  draw();present();
  document.body.dataset.phase=state.complete?'lobby-complete':state.passed?'inside':state.door;
  document.body.dataset.z=state.z.toFixed(3);
  document.body.dataset.ready='yes';
  requestAnimationFrame(frame);
}
if(capture.has('clean')){
  document.getElementById('head').hidden=true;
  document.getElementById('controls').hidden=true;
}
requestAnimationFrame(frame);
