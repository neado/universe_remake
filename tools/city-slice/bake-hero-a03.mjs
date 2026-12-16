import { writeFileSync } from 'node:fs';
import { Vector3,Matrix4,Color } from 'three';
import { createA03Station } from '../../src/explore/a03-station.js';
import { createCivicHeroDirector } from './hero-native.mjs';

const dir=process.argv[2]??'.';
const h=createCivicHeroDirector(),a=createA03Station(false,h),frame={worldEye:new Vector3(),worldAim:new Vector3(),worldUp:new Vector3()};
h.set(true);
let drawn;
const world=new Matrix4(),dt=1/30,S=(n)=>{for(let i=0;i<n;i++)a.pose(dt,9/16,world,frame);};
const ID=m=>m.uuid.slice(0,8);
let mats={};
const F=x=>x==null?null:Array.from(x,a=>Math.round(a*1e6)/1e6);
function mesh(o,base){
 const g=o.geometry,p=g.attributes, ma=[o.material].flat().map(m=>{
  const id=ID(m); if(!mats[id]){
   const maps=m.normalMap?.isDataTexture&&m.roughnessMap?.isDataTexture
    ?{w:m.normalMap.image.width,h:m.normalMap.image.height,normal:Array.from(m.normalMap.image.data),rough:Array.from(m.roughnessMap.image.data)}:null;
   mats[id]={name:m.name||o.name||'A03 finish',color:(m.color??new Color('#d3ccc0')).toArray(),
    vertexColors:m.vertexColors??false,roughness:m.roughness??.70,metalness:m.metalness??0,
    sheen:m.sheen??0,sheenColor:m.sheenColor?.toArray()??[0,0,0],specular:m.specularIntensity??.48,
    alpha:m.transparent?m.opacity:1,flat:m.isMeshBasicMaterial??false,intensity:m.emissiveIntensity??0,
    emissive:m.emissive?.toArray()??[0,0,0],scale:m.normalScale?.toArray()??[1,1],weave:maps};
   }
   return id;
 });
 return{
   n:o.name,id:ID(o),w:F(base.clone().multiply(o.matrixWorld).elements),
   p:F(p.position.array),normals:F(p.normal?.array),uv:F(p.uv?.array),
   colors:F(p.color?.array),colorSize:p.color?.itemSize,
   ix:g.index?Array.from(g.index.array):null,groups:g.groups.length&&ma.length>1?g.groups:[],mats:ma,
 };
}
function nativeShot(name){
 mats={};const buffers=[];
 a.draw({clearDepth(){},render(room,camera){
  room.updateMatrixWorld(true);camera.updateMatrixWorld();
  room.traverseVisible(o=>{if(o.isMesh&&o.geometry.attributes.position)buffers.push(mesh(o,new Matrix4()));});
  drawn={camera:F(camera.matrixWorld.elements),fov:camera.fov,buffers,mats,source:'original A03 room plus exact actor',state:a.read(),actor:h.read()};
 }});
 writeFileSync(dir+'/'+name+'.json',JSON.stringify(drawn));
}
const dynamic=/Continuous(TrouserTextile|SetInSleeve)/;
const actor={fps:30,parts:{},clips:[]};
function animFrame(i,list){
 const base=new Matrix4(),pts=[];
 h.root.updateMatrixWorld(true);
 base.makeTranslation(-h.root.position.x,0,-h.root.position.z);
 if(!Object.keys(actor.parts).length){
  mats={};
  h.root.traverseVisible(o=>{if(o.isMesh&&o.geometry.attributes.position)actor.parts[ID(o)]=mesh(o,base);}); actor.mats=mats;
 }
 h.root.traverseVisible(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,p=g.attributes;
  pts.push({id:ID(o),w:F(base.clone().multiply(o.matrixWorld).elements),p:dynamic.test(o.name)&&i%3===0?F(p.position.array):null});
 });
 list.push({i,parts:pts,walkDelta:[h.root.position.x,h.root.position.z],gaze:h.read().gaze,rail:a.read().rail.phase});
}
a.walker.guide(1);S(145);
const ramp=[];
for(let i=0;i<92;i++){S(1);animFrame(i,ramp);if(i===39)nativeShot('a03-follow');}
actor.clips.push({name:'Approach to A03 • physically planted',frames:ramp});
a.look(128,-48);S(21);h.mode('face');S(1);nativeShot('a03-glance');h.mode('follow');
if(!a.callTrain())throw Error('actual A03 call guard');
S(128);a.walker.guide(2);
const link=[];
for(let i=0;i<177;i++){S(1);if(i>=27&&i<123)animFrame(i-27,link);if(i===70)nativeShot('a03-link');}
actor.clips.push({name:'Pressure bridge • existing track clearance',frames:link});
if(!a.read().atTrain||!a.boardTrain())throw Error('actual A03 door guard or board');
const ride=[];
for(let i=0;i<84;i++){S(1);animFrame(i,ride);if(i===21)nativeShot('a03-cabin-step');if(i===74)nativeShot('a03-cabin-window');}
actor.clips.push({name:'Cabin • one step then a look through the window',frames:ride});
S(650);if(!a.getOffTrain())throw Error('actual return rail state'); a.walker.guide(-1);S(390);
if(!a.read().atGate)throw Error('did not return to clearance');
writeFileSync(dir+'/civic-hero-motion.json',JSON.stringify(actor));
console.log('Verified source samples from original A03 station; actor clips:',actor.clips.map(c=>c.frames.length));
a.dispose();
