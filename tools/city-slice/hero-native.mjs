import * as T from 'three';
import { createCityTraveler,approachTravelerYaw,travelerStride } from './traveler.mjs';

const clamp=T.MathUtils.clamp,wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const mix=T.MathUtils.lerp;
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const CABIN_STEP=.79;

/** Presentation only: existing step/input, rail and collision state remain authoritative. */
export function createCivicHeroDirector(){
  const actor=createCityTraveler(), root=actor.root;
  root.name='A03 Civic Hero — same Foldtide actor';
  const rear=new T.PerspectiveCamera(48,9/16,.035,130),aim=new T.Vector3();
  const key=new T.DirectionalLight('#fff2dd',1.22);
  key.name='A03 film-only soft sunlight';key.position.set(-3.5,4.8,.9);
  let scene,platform,cabin,active=false,previous=null,phase=0,x=0,z=0,yaw=Math.PI,effort=0,speed=0,side=0,front=1,
      aboard=false,clock=0,elapsed=0,gaze=0,headLift=0,shot='follow';
  let neutral=false;
  // Asset-only camera positions. Tight station/cabin clearances are
  // respected, never synthesized by moving the collidable player.
  function frame(){
    const a=root.position;
    if(shot==='face'){
      rear.position.set(a.x+Math.sin(yaw+.44)*1.70,1.65,a.z+Math.cos(yaw+.44)*1.70);
      aim.set(a.x,1.46,a.z);
      rear.fov=38;
    }else if(aboard){
      rear.position.set(clamp(a.x-.74,-4.4,4.4),1.52,1.35);
      aim.set(a.x,1.05,-.90);rear.fov=55;
    }else{
      const clearance=z<-13.96?1.22:z<-9.38?3.22:1.69;
      rear.position.set(clamp(a.x-Math.sin(yaw)*2.45+.28,-clearance,clearance),1.31,
        clamp(a.z-Math.cos(yaw)*2.62,-22.36,1.03));
      if(rear.position.distanceToSquared(a)<.57)rear.position.z=clamp(a.z+1.28,-22.36,1.03);
      aim.set(a.x,1.04,a.z-.70);rear.fov=49;
    }
    rear.updateProjectionMatrix();rear.lookAt(aim);rear.updateMatrixWorld();
  }
  return {
    root,
    camera:rear,
    bind(parts){({room:scene,platform,cabin}=parts);platform.add(root);scene.add(key);root.visible=key.visible=active;},
    set(on){active=Boolean(on);root.visible=key.visible=active;previous=null;},
    mode(name){shot=name==='face'?'face':'follow';},
    active:()=>active,
    read:()=>({phase,x,z,yaw,effort,speed,side,front,aboard,elapsed,gaze,headLift,shot}),
    update(dt,p,rail,looking={}){
      if(!active)return;
      dt=clamp(Number(dt)||0,0,.25);clock+=dt;
      const switched=aboard!==rail.aboard,w=previous;
      aboard=rail.aboard;
      if(switched){elapsed=0;phase=0;effort=speed=0;neutral=false;}
      elapsed+=dt;
      const enter=ease(elapsed/1.57), cabinX=aboard?1.29-CABIN_STEP*enter:0;
      // The original train already has a distinct cabin scene. After
      // board succeeds we cut there, then take one actual grounded step
      // down the clear aisle. This is not a claim of walk-through geometry.
      x=aboard?cabinX:p.x;z=aboard?-.41-.44*enter:-p.d;
      if(root.parent!==(aboard?cabin:platform))(aboard?cabin:platform)?.add(root);
      const dx=w&&!switched?x-w.x:0,dz=w&&!switched?z-w.z:0,lastDist=Math.hypot(dx,dz);
      const moving=dt>0&&lastDist>1e-5&&lastDist<1;
      const desiredMove=moving?Math.atan2(dx,dz):yaw;
      // Rotate around planted soles at a slow contact-weight shift instead
      // of rocking the camera or turning the full body with gaze.
      const stopYaw=aboard?Math.PI+(.15*ease((elapsed-1.40)/.80)):Math.PI-p.yaw;
      const desired=moving?desiredMove:stopYaw;
      if(!w||switched)yaw=aboard?-2.28:Math.PI-p.yaw;
      else if(moving||aboard)yaw=approachTravelerYaw(yaw,desired,dt);
      const distance=moving?lastDist:0;
      speed=moving?clamp(distance/Math.max(dt,1e-4),.32,2.9):0;
      if(moving)phase=(phase+distance/travelerStride(speed).meters)%1;
      const target=moving?clamp(speed/.64,.38,1):0;
      effort=mix(effort,target,Math.min(1,1-Math.exp(-dt*(moving?19:10))));
      if(effort<.013&&!moving)effort=0;
      if(moving){
        const delta=wrap(desiredMove-yaw);
        side=Math.sin(delta);front=Math.cos(delta);
      }
      const gazeTarget=aboard?-.24*ease((elapsed-.94)/1.15):clamp(.60*wrap(stopYaw-yaw),-.69,.69);
      const pitchTarget=aboard?.045*ease((elapsed-1.18)/.76):clamp((looking.pitch??p.pitch??0)*.42,-.27,.24);
      gaze=mix(gaze,gazeTarget,1-Math.exp(-dt*5.8));headLift=mix(headLift,pitchTarget,1-Math.exp(-dt*6.4));
      root.position.set(x,0,z);root.rotation.y=yaw;
      const settled=effort===0&&Math.abs(gaze-gazeTarget)<.0015&&Math.abs(headLift-pitchTarget)<.0015;
      if(!neutral||!settled||!w||clock<.5)actor.pose({
        phase,effort,sideMove:side,forwardMove:front,speed:Math.max(.36,speed),gazeYaw:gaze,gazePitch:headLift,
      });
      neutral=settled;
      previous={x,z};
      frame();
    },
    dispose(){root.removeFromParent();key.removeFromParent();const geos=new Set(),mats=new Set();
      root.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of [o.material].flat())mats.add(m);});
      // civicWeave maps are shared with the normal city character.
      geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());
    }
  };
}