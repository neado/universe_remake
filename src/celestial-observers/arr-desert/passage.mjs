// A fixed equatorial cartographic route. The globe continues rotating below;
// unlike a billboard, ridgelines and intervening walls occlude one another.
import {Vector3,Quaternion} from 'three';
import {HERO_LON as L,HERO_LAT as P,axes,trunk,ease} from './topography.mjs';
export function canyonPass(spec,phase,ctx){
 if(spec?.id!=='arr-desert'||ctx?.systemId!=='arrakis-dune')return null;
 const surface=spec.mesh?.userData?.planetBody;if(!surface)return null;
 const r=spec.radius,c=surface.getWorldPosition(new Vector3()),q=surface.parent.getWorldQuaternion(new Quaternion());
 const u=Math.max(0,Math.min(1,phase)),s=ease(0,1,u);
 const track=-.47+.95*s,lon=L+track,lat=P+trunk(track);
 const radial=new Vector3(...axes(lon,lat)),east=new Vector3(-Math.sin(lon),0,Math.cos(lon)),north=east.clone().cross(radial).normalize();
 const altitude=2.55*Math.exp(-5.0*s)+.17+.32*ease(.73,1,s);
 const back=.62-.40*s,side=.29-.24*s;
 const loc=v=>v.applyQuaternion(q).multiplyScalar(r).add(c);
 const camWorld=loc(radial.clone().multiplyScalar(1+altitude).addScaledVector(east,-back).addScaledVector(north,side));
 const lookWorld=loc(radial.clone().multiplyScalar(1.007).addScaledVector(east,.10).addScaledVector(north,-.015));
 const up=north.clone().lerp(radial,.19+.54*s).normalize().applyQuaternion(q);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),shipWorld=camWorld.clone().addScaledVector(fwdWorld,-1.1*r).addScaledVector(up,-.62*r);
 return {camWorld,lookWorld,shipWorld,fwdWorld,camUpWorld:up,fov:47,bank:0,thrustBoost:.45,canyonPass:true};
}
