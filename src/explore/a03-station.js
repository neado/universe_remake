import * as THREE from 'three';
import { buildMaglevTrainGroup } from './elysanthem-transit.js';
import { portMaterial } from './elysanthem-design.js';
import { HOMEPORT_BERTH } from './homeport-approach.js';

export const STATION_METRE=1/10000;
export const STATION_ORIENT=new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0,-1,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,0,-1));
export const A03_ANCHOR=new THREE.Vector3(...HOMEPORT_BERTH).add(new THREE.Vector3(3.42,3.65,1.34));
const { clamp,lerp,smoothstep }=THREE.MathUtils;
const END=13,TRIP=24,APPROACH=4.2,trackZ=-25.6;
const TRAIN_DOOR=-trackZ-3.05;
export const CABIN_Z=trackZ+.45;
const MOVEMENT=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown']);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createA03Walker(reduced=false){
  let x=0,d=0,yaw=0,pitch=-.055,guide=0,visited=false;
  const held=new Set();
  const down=(...keys)=>Number(keys.some(code=>held.has(code)));
  return {
    read(){return {x,d,yaw,pitch,guide,visited,atGate:d<.86&&Math.abs(x)<1.12,
      atLookout:d>=END-.68,atTrain:d>=TRAIN_DOOR-.36&&Math.abs(x)<.94,
      toTrain:Math.max(0,TRAIN_DOOR-d),progress:clamp(d/END,0,1),toGate:Math.hypot(x,d),toLookout:Math.max(0,END-d)};},
    reset(){held.clear();guide=0;},
    key(k,on){if(!on){held.delete(k);return;}if(MOVEMENT.has(k))guide=0;held.add(k);},
    guide(v){if(v!==1&&v!==-1&&v!==2)return;held.clear();guide=v===guide?0:v;},
    look(dx,dy){yaw=wrap(yaw+dx*.0045);pitch=clamp(pitch-dy*.0045,-1.1,1.35);},
    step(dt,linkOpen=false){
      if(!linkOpen&&guide===2)guide=0;
      const speed=dt*2.4;
      this.look((down('ArrowRight')-down('ArrowLeft'))*dt*270,0);
      if(guide){
        x+=clamp(-x,-speed*.66,speed*.66);
        const aim=guide===2?TRAIN_DOOR:guide===1?END:0;
        if(Math.abs(x)<(guide===2?1.04:1.62))d+=clamp(aim-d,-speed*.86,speed*.86);
        const turn=guide>0?0:Math.PI;
        yaw=wrap(yaw+wrap(turn-yaw)*(reduced?1:1-Math.exp(-6*dt)));
        pitch=lerp(pitch,-.055,reduced?1:1-Math.exp(-6*dt));
        if(Math.abs(x)<.04&&Math.abs(d-aim)<.025){guide=0;d=aim;x=0;}
      }else{
        const f=down('KeyW','ArrowUp')-down('KeyS','ArrowDown'),r=down('KeyD')-down('KeyA');
        const v=speed/Math.max(1,Math.hypot(f,r));
        const next=clamp(d+v*(f*Math.cos(yaw)-r*Math.sin(yaw)),0,linkOpen?TRAIN_DOOR+.1:END+.52);
        const width=depth=>depth>END+.52?1.04:depth>9.38?3.57:1.66;
        if(Math.abs(x)<=width(next))d=next;
        x=clamp(x+v*(f*Math.sin(yaw)+r*Math.cos(yaw)),-width(d),width(d));
      }
      if(d>=END-.68)visited=true;
    }
  };
}

export function createA03Rail(){
  let phase='passing',time=0,x=-96,from=x,clock=0,completed=0;
  const set=state=>{phase=state;time=0;};
  return {
    call(waiting){if(!waiting||phase!=='passing')return false;from=x;set('arriving');return true;},
    board(waiting){if(!waiting||phase!=='ready')return false;set('riding');return true;},
    getOff(){if(phase!=='returned')return false;x=0;set('ready');return true;},
    step(dt,waiting){
      if(phase==='passing'){clock+=dt;x=(clock*16+48)%288-144;}
      else if(phase==='arriving'){
        time+=dt;
        if(from>1&&time<1.4)x=lerp(from,154,smoothstep(time,0,1.4));
        else x=lerp(from>1?-144:from,0,smoothstep(time,from>1?1.4:0,APPROACH));
        if(time>=APPROACH)set(waiting?'ready':'departing');
      }else if(phase==='ready'&&!waiting)set('departing');
      else if(phase==='departing'){
        time+=dt;x=160*Math.min(1,time/3.8)**1.65;
        if(time>=3.8){clock=15;set('passing');}
      }else if(phase==='riding'){
        time+=dt;
        if(time>=TRIP){completed++;set('returned');}
      }
    },
    read(){return {phase,completed,x,progress:phase==='returned'?1:phase==='riding'?Math.min(time/TRIP,1):0,
      aboard:phase==='riding'||phase==='returned'};}
  };
}

function furnish(){
  const room=new THREE.Scene(),platform=new THREE.Group(),cabin=new THREE.Group();
  room.add(platform,cabin);
  const dark=new THREE.MeshStandardMaterial({color:0x304658,roughness:.48,metalness:.31,emissive:0x0c1319});
  const floor=new THREE.MeshStandardMaterial({color:0x465458,roughness:.75,emissive:0x111717});
  const pearl=portMaterial('PearlSilk'),bronze=portMaterial('GoldFrame');
  const light=new THREE.MeshBasicMaterial({color:0xc7b291}),cool=new THREE.MeshBasicMaterial({color:0x90bcbd});
  const pane=new THREE.MeshBasicMaterial({color:0xb2dcdf,transparent:true,opacity:.12,depthWrite:false});
  const box=(grp,mat,x,y,z,w,h,l)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),mat);mesh.position.set(x,y,z);grp.add(mesh);return mesh;};
  box(platform,floor,0,-.126,-3.94,4.37,.25,10.12);
  box(platform,floor,0,-.126,-11.43,8.08,.25,5.02);
  for(const s of [-1,1]){
    for(const [x,z,length] of [[2.1,-4.0,10],[4,-11.5,5]]){
      box(platform,pearl,s*x,.089,z,.13,.18,length);
      box(platform,pane,s*x,.65,z,.037,.913,length);
      box(platform,bronze,s*x,1.115,z,.068,.062,length);
    }
    box(platform,bronze,s*1.175,.021,-6.23,.053,.025,14);
    box(platform,pearl,s*1.90,1.35,1,1.1,2.7,.21);
    box(platform,light,s*1.31,1.45,.86,.055,2.18,.046);
  }
  // A retractable pedestrian link keeps a waiting train legible in the
  // landscape, without letting a passenger walk through the closed parapet.
  const link=new THREE.Group();
  link.name='A03_PressureBridge';
  platform.add(link);
  const seal=box(platform,pane,0,.677,-13.96,2.90,1.08,.045);
  const linkLength=-trackZ-2.03-13.90, mid=-13.90-linkLength/2;
  box(link,floor,0,-.10,mid,2.97,.197,linkLength);
  const portalZ=trackZ+2.055;
  box(link,dark,0,1.17,portalZ,2.38,2.34,.13);
  box(link,pearl,0,2.32,portalZ+.18,2.49,.108,.34);
  box(link,cool,0,2.21,portalZ+.14,1.11,.036,.074);
  for(const s of [-1,1]){
    box(platform,pane,s*2.735,.677,-13.96,2.57,1.08,.045);
    box(platform,bronze,s*2.735,1.208,-13.96,2.57,.056,.046);
    box(link,pane,s*1.45,.609,mid,.054,1.19,linkLength);
    box(link,pearl,s*1.45,1.20,mid,.09,.076,linkLength);
    box(link,bronze,s*1.16,.017,mid,.042,.017,linkLength);
    box(link,bronze,s*1.14,1.12,portalZ+.15,.105,2.25,.27);
    box(link,pearl,s*.56,1.09,portalZ+.085,1.035,2.12,.06);
    box(link,dark,s*.56,1.58,portalZ+.13,.87,.62,.039);
    box(link,cool,s*.31,1.13,portalZ+.136,.26,.026,.023);
    for(let i=0;i<6;i++){
      const z=-14.23-i*1.71;
      box(link,dark,s*1.44,.6,z,.064,1.24,.092);
      box(link,cool,s*1.30,.019,z,.126,.009,.20);
    }
  }
  box(platform,pearl,0,2.74,1,4.17,.26,.26);
  for(const z of [-.12,-3.1,-6.3]){
    const rib=new THREE.Mesh(new THREE.TorusGeometry(2.1,.092,7,32,Math.PI),pearl);
    rib.position.set(0,1.20,z);platform.add(rib);
    for(const s of [-1,1])box(platform,dark,s*2.1,.6,z,.154,1.2,.14);
    box(platform,cool,0,3.24,z-.13,1.27,.028,.056);
  }
  box(platform,dark,0,-.77,trackZ,310,.37,3.85);
  box(platform,light,0,-.56,trackZ+1.84,308,.026,.038);
  const train=buildMaglevTrainGroup();train.rotation.y=Math.PI/2;train.scale.setScalar(3.95);train.visible=true;platform.add(train);
  box(cabin,dark,0,-.115,0,12,.23,4.6);
  box(cabin,pearl,0,.35,-2.16,12,.701,.28);
  box(cabin,pearl,0,2.76,-2.16,12,.43,.26);
  box(cabin,dark,0,3.03,0,12,.14,4.6);
  for(const x of [-5.91,-2.14,2.14,5.91])box(cabin,bronze,x,1.62,-2.13,.143,2.04,.18);
  for(const x of [-4.02,0,4.02]){
    box(cabin,dark,x,1.45,2.24,3.74,2.85,.19);
    box(cabin,pearl,x,.43,1.56,3.42,.32,.86);
    box(cabin,light,x,2.94,.72,3.53,.017,.108);
  }
  for(const s of [-1,1])box(cabin,pearl,s*5.98,1.45,0,.17,2.8,4.52);
  const key=new THREE.PointLight(0xffdab0,16,9,2);key.position.set(-1.6,3,-6);
  room.add(key,new THREE.HemisphereLight(0xe4f0f3,0x65564d,1.70));
  return{room,platform,cabin,train,link,seal};
}

export function createA03Station(reduced=false){
  const walker=createA03Walker(reduced),rail=createA03Rail();
  const {room,platform,cabin,train,link,seal}=furnish();
  const camera=new THREE.PerspectiveCamera(64,1,.035,130);
  const scratch=new THREE.Vector3(),forward=new THREE.Vector3();
  const tripStart=A03_ANCHOR.clone().add(new THREE.Vector3(0,1.36,CABIN_Z).applyMatrix4(STATION_ORIENT).multiplyScalar(STATION_METRE));
  // The transfer owns azimuth. A second sightseeing loop here would reverse the ride.
  let yaw=0,pitch=0;
  const waiting=()=>{const w=walker.read();return w.atLookout&&!w.guide;};
  return{
    walker,
    read(){return {...walker.read(),rail:rail.read()};},
    callTrain:()=>rail.call(waiting()),
    boardTrain(){if(!rail.board(waiting()&&walker.read().atTrain))return false;walker.reset();yaw=pitch=0;return true;},
    getOffTrain:()=>rail.getOff(),
    look(dx,dy){
      if(!rail.read().aboard)walker.look(dx,dy);
      else {yaw=clamp(yaw+dx*.0038,-.92,.92);pitch=clamp(pitch-dy*.0038,-.49,.56);}
    },
    pose(raw,aspect,world,frame){
      const dt=clamp(Math.max(Number(raw)||0,0),0,.25);
      if(!rail.read().aboard)walker.step(dt,rail.read().phase==='ready');
      const p=walker.read();
      rail.step(dt,p.atLookout&&(!p.guide||p.guide===2||p.d>END+.30));
      const r=rail.read();
      platform.visible=!r.aboard;cabin.visible=r.aboard;
      link.visible=r.phase==='ready';seal.visible=!link.visible;
      train.position.set(r.x,-.31,trackZ);
      const fov=64+11*(1-smoothstep(aspect,.48,1.2));
      if(camera.aspect!==aspect||camera.fov!==fov){camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();}
      if(r.aboard){
        const a=2*Math.PI*smoothstep(r.progress,0,1),rise=Math.sin(a/2)**2;
        frame.worldEye.copy(tripStart);
        frame.worldEye.x -= .34 * rise;
        camera.position.set(0,1.36,.45);
        camera.rotation.set(-.04-.10*rise+pitch,-(.13*rise+yaw),0,'YXZ');
      }else{
        camera.position.set(p.x,1.66,-p.d);camera.rotation.set(p.pitch,-p.yaw,0,'YXZ');
        frame.worldEye.copy(A03_ANCHOR).add(scratch.copy(camera.position).applyMatrix4(STATION_ORIENT).multiplyScalar(STATION_METRE));
      }
      camera.getWorldDirection(forward).transformDirection(STATION_ORIENT);
      frame.worldAim.copy(frame.worldEye).addScaledVector(forward,80);
      frame.worldEye.applyMatrix4(world);frame.worldAim.applyMatrix4(world);
      frame.worldUp.set(-1,0,0).transformDirection(world);
      frame.fov=fov;
    },
    draw(renderer){const old=renderer.autoClear;try{renderer.autoClear=false;renderer.clearDepth();renderer.render(room,camera);}finally{renderer.autoClear=old;}},
    dispose(){const geo=new Set(),mat=new Set();room.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)for(const m of [o.material].flat())mat.add(m);});
      geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());room.clear();}
  };
}
