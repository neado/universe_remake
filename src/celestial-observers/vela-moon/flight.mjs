// Real survey flight: follow the moving satellite, not its catalogue position.
import * as T from 'three';
export function riftPass(spec,u,ctx){
 if(ctx?.systemId!=='vela-pulsar'||spec?.id!=='vela-moon')return null;
 const mesh=spec.mesh?.userData?.planetBody;if(!mesh?.isMesh||!(spec.radius>0))return null;
 u=Math.max(0,Math.min(1,u));const q=mesh.getWorldQuaternion(new T.Quaternion()),c=mesh.getWorldPosition(new T.Vector3()),r=spec.radius;
 const lon=-.97+1.83*u,lat=.30-.34*u,approach=Math.sin(Math.PI*u)**1.2;
 const dir=new T.Vector3(Math.sin(lon)*Math.cos(lat),Math.sin(lat),Math.cos(lon)*Math.cos(lat)).applyQuaternion(q);
 const along=new T.Vector3(Math.cos(lon),0,-Math.sin(lon)).applyQuaternion(q),up=new T.Vector3(0,1,0).applyQuaternion(q);
 const camWorld=c.clone().addScaledVector(dir,(4.65-2.84*approach)*r);
 const shipWorld=camWorld.clone().addScaledVector(dir,.6*r).addScaledVector(along,-.42*r);
 const lookWorld=c.clone().addScaledVector(dir,.98*approach*r).addScaledVector(along,(.08+.15*approach)*r).addScaledVector(up,-.05*r);
 return {camWorld,shipWorld,lookWorld,camUpWorld:up,fwdWorld:along,fov:46,bank:0,thrustBoost:.48};
}
