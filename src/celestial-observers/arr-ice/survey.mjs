import {dir,spine} from './terrain.mjs';
export function survey(T,group,r,input){
 const u=Math.min(1,Math.max(0,input)),s=u*u*(3-2*u),v=(a,b)=>new T.Vector3(...dir(a,b));
 const c=group.getWorldPosition(new T.Vector3()), longitude=.60+.36*s; // follows the main ridge past the crosscut at ~0.81
 const lat=spine(longitude), ground=v(longitude,lat);
 const height=2.94*(1-s)**2.9+.165+.24*s**7;
 const eye=v(longitude-.14-.195*s,lat+.10+.044*s);
 const camWorld=c.clone().addScaledVector(eye,r*(1+height));
 const lookWorld=c.clone().addScaledVector(ground,r*(1-.62*Math.min(height/2.8,1)));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),up=eye.clone().lerp(new T.Vector3(0,1,0),.65*(1-s)+.17).normalize();
 const side=fwdWorld.clone().cross(up).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,Math.min(19,r*(height*.37+.56))).addScaledVector(side,-4.0).addScaledVector(camUpWorld,-2.4);
 const clearance=shipWorld.clone().sub(c);if(clearance.length()<1.16*r)shipWorld.copy(c).addScaledVector(clearance.normalize(),1.16*r);
 return {argentSurvey:true,camWorld,lookWorld,shipWorld,fwdWorld,camUpWorld,thrustBoost:.08,fov:45,bank:.012*Math.sin(u*6.28)};
}
