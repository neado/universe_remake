// The original ingress is retained through 32% for approach context and exact
// old/new reference poses. The second leg turns the actual ship around the basin
// instead of letting it leave frame for the remainder of the moon flyby.
import {Vector3,Quaternion} from 'three';
const hero=new Vector3(-.90,.30,.30).normalize(),east=new Vector3(0,1,0).cross(hero).normalize(),north=hero.clone().cross(east).normalize();
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
export function basinLeg(spec,u,ctx,pose){
 if(ctx.systemId!=='arrakis-dune'||spec.id!=='arr-moon'||u<=.32||!pose?.camWorld?.isVector3)return pose;
 const globe=spec.mesh?.userData?.planetBody??ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.userData?.planetBody;if(!globe?.isMesh)return pose;
 const c=globe.getWorldPosition(new Vector3()),q=globe.getWorldQuaternion(new Quaternion()),r=spec.radius;if(!(r>0))return pose;
 const leg=(u-.32)/.68,angle=-.84+1.95*leg,s=smooth(.32,.50,u),limb=smooth(.69,.95,u);
 const d=hero.clone().multiplyScalar(Math.cos(angle)).addScaledVector(east,Math.sin(angle)).addScaledVector(north,.27-.5*leg).normalize().applyQuaternion(q);
 const along=east.clone().multiplyScalar(Math.cos(angle)).addScaledVector(hero,-Math.sin(angle)).normalize().applyQuaternion(q);
 const pole=north.clone().applyQuaternion(q);
 const close=Math.sin(Math.PI*leg)**1.5,range=r*(5.85-3.32*close+.32*limb);
 const anchor=hero.clone().applyQuaternion(q); const desiredCam=c.clone().addScaledVector(d,range);
 const target=c.clone().addScaledVector(anchor,r*(.46+.37*close)).addScaledVector(pole,r*.04);
 // Both endpoints and the blend lie safely outside the rock surface. A gunwale
 // camera sees the moon; the flight vector remains the actual survey ship.
 const oldDir=pose.camWorld.clone().sub(c),oldR=oldDir.length();oldDir.normalize();
 const hop=oldDir.lerp(d,s).normalize().multiplyScalar((1-s)*oldR+s*range);
 pose.camWorld.copy(c).add(hop);pose.lookWorld.lerp(target,s);pose.shipWorld.lerp(desiredCam.clone().addScaledVector(d,r*1.72).addScaledVector(along,-r*.44),s);
 pose.fwdWorld.lerp(along,s).normalize();pose.camUpWorld.lerp(pole,s).normalize();pose.bank*=1-s;return pose;
}
