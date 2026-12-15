import * as T from 'three';
import { portColor, portMaterial } from '../../src/explore/elysanthem-design.js';
import { buildMaglevTrainGroup } from '../../src/explore/elysanthem-transit.js';
import { sampleTerrainAt } from '../../src/explore/ring-biosphere-layout.js';
import { LAYOUT, createJourney, interaction, use } from './journey.mjs';

import { cameraClearance,createDirectionInput,dragView,LEVEL_VIEW,NUDGE_SECONDS,updateLook,viewFacing,worldMove } from './controls.mjs';

import { buildLaunchHallArt } from './launch-hall-art.mjs';
import { approachTravelerYaw,createCityTraveler,travelerStride } from './traveler.mjs';
import { CITY_GLIDE,buildCityGlide,createCityGlide,cityGlideOffer,toggleCityGlide,moveWithCityGlide } from './city-mobility.mjs';
import { createCityEdge,buildCityEnergyEdge,edgeOffer,useCityEdge,respectCityEdge } from './city-energy-edge.mjs';
import { CITY_TRANSIT_FINISH as rail,buildCityMetalDeck } from './city-crystal-materials.mjs';

const { end } = LAYOUT;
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
// Bright mineral deck and warm-neutral ring daylight. Keep the sky,
// sea, shadow direction and ACES exposure; all rooms share the same lights.
const key=new T.DirectionalLight('#fff2db',2.05);key.position.set(-36,21,-6);
scene.add(key,new T.HemisphereLight('#d2e5f1','#85877d',1.84));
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
const pearl=localPort('PearlSilk',.51);
const shade=make(rail.azure), trim=make(rail.smoke,{metalness:.29,roughness:.51});
const paving=make(rail.crystal), dark=make(rail.azure), seam=make(rail.smoke);
const coast=make('#435e65',{metalness:.15,roughness:.48});
const mesh=(g,mat,root=scene)=>{const m=new T.Mesh(g,mat);root.add(m);return m;};
const box=(mat,x,y,z,w,h,d,root)=>{const m=mesh(new T.BoxGeometry(w,h,d),mat,root);m.position.set(x,y,z);return m;};

// Keep the shared deck/rail; the folded roof, wall, gate, seating and
// wayfinding are now one module with matching visible camera blockers.
const hall=buildLaunchHallArt({ crystal:true });
scene.add(hall.group);
const edgeVisual=buildCityEnergyEdge();scene.add(edgeVisual.root);
const cameraStops=[...hall.cameraSolids,...edgeVisual.cameraStops];
const obstruction=(...a)=>{const m=box(...a);cameraStops.push(m);return m;};
box(dark,0,-.36,.25,6.8,.59,20.50);
obstruction(paving,0,-.082,.25,6.80,.163,20.50);
scene.add(buildCityMetalDeck());
box(seam,.02,.005,-4.43,.088,.008,8.73);
box(make(rail.champagne),.02,.011,-1.26,.087,.004,1.93);
box(dark,3.26,-.72,.25,.75,1.15,20.5);
box(dark,-2.3,-1.08,5.5,.74,1.83,4.9);
// All three exposed sides use conformal fields. The original level
// dimensions remain the hard player capsule boundary, service gate included.
for(const x of [-3.32,3.32])box(dark,x,-.036,.27,.16,.069,20.37);
box(dark,0,-.036,end+.07,6.64,.069,.11);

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

let state=createJourney(),clock=0,last=performance.now(), view={...LEVEL_VIEW}, third=false;
let glide=createCityGlide(),boundary=createCityEdge();
const glideModel=buildCityGlide();scene.add(glideModel.root);
const glideButton=document.getElementById('glide');
const input = createDirectionInput(), lookKeys=new Set();
const viewButton=document.getElementById('view');
const readout=document.getElementById('readout'),button=document.getElementById('use');
const capture=new URLSearchParams(location.search);
const travelerRig=createCityTraveler(),traveler=travelerRig.root;
traveler.visible=false;scene.add(traveler);
const LOOK_KEYS=new Set(['KeyQ','KeyR','PageUp','PageDown']);
const movement=(side,forward,seconds)=>{
  const next=moveWithCityGlide(glide,state,worldMove(view.yaw,side,forward),seconds);
  state=glide.riding?next:respectCityEdge(boundary,state,next);
};
const nudge=dir=>movement(dir==='a'?-1:dir==='d'?1:0,dir==='w'?1:dir==='s'?-1:0,NUDGE_SECONDS);
const resetView=()=>{view={...LEVEL_VIEW};};
const toggleView=()=>{
  third=!third; viewButton.setAttribute('aria-pressed',String(third));
  viewButton.textContent=third?'第三人称':'第一人称';
};
viewButton.addEventListener('click',toggleView);
document.getElementById('center').addEventListener('click',resetView);
const canvas=r.domElement;
let dragging=null;
function clearInput(){
  input.reset();lookKeys.clear();dragging=null;canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerdown',e=>{
  if(dragging||e.button!==0)return;
  dragging={id:e.pointerId,x:e.clientX,y:e.clientY};
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove',e=>{
  if(dragging?.id!==e.pointerId)return;
  view=dragView(view,e.clientX-dragging.x,e.clientY-dragging.y);
  dragging.x=e.clientX;dragging.y=e.clientY;
});
for(const evt of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(evt,e=>{
    if(dragging?.id===e.pointerId){dragging=null;canvas.classList.remove('dragging');}
  });
}
const draw=()=>{
  const offer=cityGlideOffer(glide,state);
  if(glideButton){
    glideButton.hidden=!offer;
    if(offer&&glideButton.textContent!==offer)glideButton.textContent=offer;
    glideButton.setAttribute('aria-pressed',String(glide.riding));
  }
  const localEdge=edgeOffer(boundary,state,glide.riding);
  const choice=localEdge??interaction(state);
  const text=glide.riding?(glide.blocked?'已在前厅安全边界停住。按 F 下机，步行可过门。':'悬行中 · 移动键引导，按 F 可原地下机。'):
    localEdge?(boundary.released?'检修凹位已释放。外侧防跌边界仍然生效。':'检修凹位已隔离。可在这里释放，不影响前厅主通道。'):
    state.complete?(state.z<LAYOUT.gate-.316?'已确认抵达，现已原路返回住区。未进入正式发射流程。':'已抵达发射接驳前厅。本段结束，未进入正式发射流程。')
    :state.passed?'你已穿过闸门。沿导向线到接驳台；也可在前厅选乘站立悬行台。'
    :state.door==='open'?'核验通过。门已打开，请亲自通过。'
    :state.door==='opening'?'正在打开实体闸门。'
    :choice.enabled?'已到达核验位。':'沿中央引导线走到发射接驳闸口。';
  if(readout.textContent!==text)readout.textContent=text;
  if(button.textContent!==choice.label)button.textContent=choice.label;
  button.disabled=glide.riding||!choice.enabled;
};
const action=()=>{
  if(!glide.riding){
    if(edgeOffer(boundary,state,false))useCityEdge(boundary,state,false);
    else state=use(state);
  }
  draw();
};
const switchGlide=()=>{const changed=toggleCityGlide(glide,state,view.yaw);if(changed)draw();return changed;};
glideButton?.addEventListener('click',switchGlide);
button.addEventListener('click',action);
document.getElementById('reset').addEventListener('click',()=>{
  state=createJourney();glide=createCityGlide();boundary=createCityEdge();speed=0;stridePhase=0;gaitSide=0;gaitForward=1;travelerYaw=0;clearInput();resetView();draw();
});
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(input.keyboard(e.code,true)){e.preventDefault();return;}
  if(LOOK_KEYS.has(e.code)){e.preventDefault();lookKeys.add(e.code);return;}
  if(e.repeat)return;
  if(e.code==='KeyE')action();
  if(e.code==='KeyV')toggleView();
  if(e.code==='KeyF'&&switchGlide())e.preventDefault();
});
window.addEventListener('keyup',e=>{input.keyboard(e.code,false);lookKeys.delete(e.code);});
window.addEventListener('blur',clearInput);
for(const b of document.querySelectorAll('[data-dir]')){
  const dir=b.dataset.dir;
  // Pointer handlers already implement taps and holds. A delayed legacy
  // touch click would be hit-tested again after the controls reflow.
  b.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  b.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    b.setPointerCapture(e.pointerId);input.touchStart(e.pointerId,dir);
  });
  for(const evt of ['pointerup','pointercancel','lostpointercapture']){
    b.addEventListener(evt,e=>{const tap=input.touchEnd(e.pointerId,evt==='pointerup');if(tap)nudge(tap);});
  }
  b.addEventListener('click',e=>{
    if(e.detail!==0||e.pointerType)return; // screen-reader/keyboard, not a duplicate tap
    nudge(dir);draw();
  });
}
function resize(){
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.fov=camera.aspect<1?68:61;
  camera.updateProjectionMatrix();r.setSize(window.innerWidth,window.innerHeight,false);
}
window.addEventListener('resize',resize);resize();draw();
const origin=new T.Vector3(),offset=new T.Vector3(),rayDirection=new T.Vector3();
const aim=new T.Vector3(),right=new T.Vector3(),rayStart=new T.Vector3();
const raycaster=new T.Raycaster();
let stridePhase=0,speed=0,gaitSide=0,gaitForward=1,travelerYaw=0;
function present() {
  hall.update(state);
  edgeVisual.update(boundary);
  glideModel.update(glide,travelerYaw);
  const rideLift=glide.riding?CITY_GLIDE.lift:0;
  const look=viewFacing(view);
  aim.set(look.x,look.y,look.z);
  origin.set(state.x,1.37+rideLift,state.z);
  camera.position.set(state.x,eye+rideLift,state.z);
  let distance=0;
  if(third){
    offset.set(-Math.sin(view.yaw)*3.15,T.MathUtils.clamp(.64-aim.y*2.55,-.73,2.22),-Math.cos(view.yaw)*3.15);
    const length=offset.length();
    rayDirection.copy(offset).divideScalar(length);
    right.set(-Math.cos(view.yaw),0,Math.sin(view.yaw));
    raycaster.near=0;raycaster.far=length;
    const hits=[];
    // Actual solid meshes, including the moving door. Four additional
    // parallel rays are a conservative camera shell at grazing angles.
    for(const stop of cameraStops)stop.updateWorldMatrix(true,false);
    for(const [side,up] of [[0,0],[-.16,0],[.16,0],[0,-.14],[0,.14]]){
      rayStart.copy(origin).addScaledVector(right,side);rayStart.y+=up;
      raycaster.set(rayStart,rayDirection);
      const hit=raycaster.intersectObjects(cameraStops,false)[0];
      if(hit)hits.push(hit.distance);
    }
    distance=cameraClearance(length,hits);
    if(distance)camera.position.copy(origin).addScaledVector(rayDirection,distance);
  }
  traveler.visible=third&&distance!==0;
  traveler.position.set(state.x,rideLift,state.z);
  if(traveler.visible){
    traveler.rotation.y=travelerYaw;
    travelerRig.pose({phase:stridePhase,effort:glide.riding?0:T.MathUtils.clamp(speed/2.15,0,1),
      sideMove:gaitSide,forwardMove:gaitForward,speed,mounted:glide.riding});
  }
  camera.lookAt(offset.copy(camera.position).addScaledVector(aim,6));
  train.position.z=(clock*6.25%72)-29.1;r.render(scene,camera);
  if(capture.has('proof')){
    const data=document.body.dataset;
    data.x=state.x.toFixed(3);data.yaw=view.yaw.toFixed(3);data.pitch=view.pitch.toFixed(3);
    data.view=third?'third-person':'first-person';data.camera=distance.toFixed(3);
    data.glide=glide.riding?'mounted':'parked';
    data.serviceEdge=boundary.released?'released':'sealed';
  }
}
function frame(time){
  const dt=T.MathUtils.clamp((time-last)/1000,0,.05);last=time;clock+=dt;
  if(lookKeys.size)view=updateLook(view,(Number(lookKeys.has('KeyQ'))-Number(lookKeys.has('KeyR')))*1.42*dt,
    (Number(lookKeys.has('PageUp'))-Number(lookKeys.has('PageDown')))*1.03*dt);
  travelerYaw=approachTravelerYaw(travelerYaw,view.yaw,dt);
  const {side,forward}=input.read(dt);
  const before=state;movement(side,forward,dt);
  const travelled=Math.hypot(state.x-before.x,state.z-before.z);
  speed=T.MathUtils.lerp(speed,dt?travelled/dt:0,.24);
  if(!glide.riding)stridePhase=(stridePhase+travelled/travelerStride(speed).meters)%1;
  const moveLength=Math.max(.001,Math.hypot(side,forward)), blend=1-Math.exp(-dt*11);
  gaitSide=T.MathUtils.lerp(gaitSide,side/moveLength,blend);
  gaitForward=T.MathUtils.lerp(gaitForward,forward/moveLength,blend);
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
