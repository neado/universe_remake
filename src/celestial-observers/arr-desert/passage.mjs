// The globe rotates inside its equatorial frame. Track the actual floor on
// the globe, not coordinates on the parent ring or an inertial billboard.
import {Vector3,Quaternion} from 'three';
import {HERO_LON as L,HERO_LAT as P,axes,trunk,ease,landscape,displayFactor} from './topography.mjs';
export function canyonPass(spec,phase,ctx){
 if(spec?.id!=='arr-desert'||ctx?.systemId!=='arrakis-dune')return null;
 const globe=spec.mesh?.userData?.planetBody;if(!globe)return null;
 const r=spec.radius,c=globe.getWorldPosition(new Vector3()),q=globe.getWorldQuaternion(new Quaternion());
 const u=Math.max(0,Math.min(1,phase)),s=ease(0,1,u);
 const track=-.51+.87*s,lon=L+track,lat=P+trunk(track);
 const radial=new Vector3(...axes(lon,lat)),east=new Vector3(-Math.sin(lon),0,Math.cos(lon)),north=east.clone().cross(radial).normalize();
 const altitude=2.15*Math.exp(-6.4*s)+.207+.065*ease(.80,1,s),back=.52-.23*s,side=.15-.18*s;
 const loc=v=>v.applyQuaternion(q).multiplyScalar(r).add(c);
 const camWorld=loc(radial.clone().multiplyScalar(1+altitude).addScaledVector(east,-back).addScaledVector(north,side));
 const lookWorld=loc(radial.clone().multiplyScalar(displayFactor(landscape(radial.x,radial.y,radial.z)[0])));
 const up=radial.clone().addScaledVector(north,.065*(1-s)).normalize().applyQuaternion(q);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),shipWorld=camWorld.clone().addScaledVector(fwdWorld,-1.1*r).addScaledVector(up,-.62*r);
 return {camWorld,lookWorld,shipWorld,fwdWorld,camUpWorld:up,fov:47,bank:0,thrustBoost:.45,canyonPass:true};
}
