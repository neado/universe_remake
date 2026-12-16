import * as T from 'three';
import { createA03Station } from '../../src/explore/a03-station.js';
import { createCivicHeroDirector } from './hero-native.mjs';
const el=id=>document.getElementById(id);
const hero=createCivicHeroDirector(),station=createA03Station(false,hero);
hero.set(true);
const frame={worldEye:new T.Vector3(),worldAim:new T.Vector3(),worldUp:new T.Vector3()},world=new T.Matrix4();
let r;
try{r=new T.WebGLRenderer({antialias:true});}
catch(e){el('status').textContent='此浏览器未启用 WebGL，无法运行三维拍摄试片。';throw e;}
r.setClearColor('#36465a');r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
r.setPixelRatio(Math.min(window.devicePixelRatio||1,1.4));el('frame').prepend(r.domElement);
const cameraLabel=el('camera'), status=el('status'), relevant=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
let selectedFace=false;
function use(key){const p=station.read(),s=p.rail.phase;
 switch(key){
 case 'interact':
   if(s==='returned')station.getOffTrain();
   else if(s==='ready'&&p.atTrain)station.boardTrain();
   else if(s==='ready')station.walker.guide(2);
   else if(s==='passing'&&p.atLookout)station.callTrain();
   else if(!p.rail.aboard&&!p.atLookout)station.walker.guide(1);
   break;
 case 'back': if(!p.rail.aboard&&p.toGate>.09)station.walker.guide(-1);break;
 case 'view':hero.set(!hero.active());cameraLabel.textContent=hero.active()?'第三人称':'第一人称';break;
 case 'face': selectedFace=!selectedFace;hero.mode(selectedFace?'face':'follow');break;
 }}
for(const b of document.querySelectorAll('button[data-action]'))b.addEventListener('click',()=>use(b.dataset.action));
addEventListener('keydown',e=>{if(e.altKey||e.metaKey||e.ctrlKey)return;const k=e.code;
 if(relevant.has(k)){station.walker.key(k,true);e.preventDefault();}
 if(!e.repeat&&['KeyE','KeyQ','KeyV','KeyC'].includes(k)){
   use({KeyE:'interact',KeyQ:'back',KeyV:'view',KeyC:'face'}[k]);e.preventDefault();
 }});
addEventListener('keyup',e=>{if(relevant.has(e.code))station.walker.key(e.code,false);});
addEventListener('blur',()=>{for(const k of relevant)station.walker.key(k,false);});
let touch=null;
r.domElement.addEventListener('pointerdown',e=>{touch=[e.pointerId,e.clientX,e.clientY];r.domElement.setPointerCapture(e.pointerId);});
r.domElement.addEventListener('pointermove',e=>{if(e.pointerId===touch?.[0]){station.look(e.clientX-touch[1],e.clientY-touch[2]);touch=[e.pointerId,e.clientX,e.clientY];}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])r.domElement.addEventListener(event,()=>{touch=null;});
let before=performance.now(),w=0,h=0,previous='';
function tick(t){
 const a=Math.min(1,el('frame').clientWidth/Math.max(1,el('frame').clientHeight));
 if(w!==el('frame').clientWidth||h!==el('frame').clientHeight){w=el('frame').clientWidth;h=el('frame').clientHeight;r.setSize(w,h,false);}
 station.pose(Math.min(Math.max(0,(t-before)/1e3),.11),a,world,frame);before=t;r.clear();station.draw(r);
 const p=station.read(),s=p.rail.phase;
 const line=s==='riding'?'车厢 · 可以拖动看窗外':s==='returned'?'乘车结束 · E 下车':s==='arriving'?'环轨列车进站中':s==='ready'&&p.atTrain?'到站门 · E 登车':s==='ready'?'列车停稳 · E 过接驳桥':p.atLookout?'观景台 · E 呼叫列车':'A03 站台 · 行走或按 E 前往观景台';
 if(line!==previous){status.textContent=line;previous=line;}
 requestAnimationFrame(tick);
}
requestAnimationFrame(tick);