import {spine} from './terrain.mjs';
export function riftPass(T,group,r,u){
 const center=group.getWorldPosition(new T.Vector3()),vec=(l,a)=>new T.Vector3(Math.cos(a)*Math.cos(l),Math.sin(a),Math.cos(a)*Math.sin(l));
 const t=Math.max(0,Math.min(1,u)); const lon=-.74+1.43*t,lat=spine(lon);
 const height=.37+2.9*(1-t)**3+.25*t**4;
 const axis=vec(lon-.27,lat+.24);
 const camWorld=center.clone().addScaledVector(axis,r*(1+height));
 const subject=vec(lon,lat+.014);
 const lookWorld=center.clone().addScaledVector(subject,r*(1.02-.68*Math.min(1,(height-.36)/1.95)));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const north=new T.Vector3(0,1,0),side=fwdWorld.clone().cross(north).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 // Survey craft is offset below the optics, as on a boom. Never crosses the disk.
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,2.8).addScaledVector(camUpWorld,-4.3);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,fov:46,bank:.01*Math.sin(4*t),thrustBoost:.1,velaLavaRift:true};
}
