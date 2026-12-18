export const id='vela-icegiant', systemId='vela-pulsar', route='deep-approach:'+id;
export function basis(T){
 const Z=new T.Vector3(-1120,-26,2680).normalize(),X=new T.Vector3(0,1,0).cross(Z).normalize(),Y=Z.clone().cross(X).normalize();
 return {Z,X,Y};
}
export function ray(T,lon,lat) {const {Z,X,Y}=basis(T);
 return Z.multiplyScalar(Math.cos(lon)*Math.cos(lat)).addScaledVector(X,Math.sin(lon)*Math.cos(lat)).addScaledVector(Y,Math.sin(lat));}
export const storm=[.15,.285];
export const ridges=[
 // central longitude, half length, latitude offset, curvature, half width, height, plume break
 [-.055,.32,.080,-.035,.024,.039,1], [.225,.24,.108,-.092,.030,.060,2],
 [.366,.16,.041,-.074,.019,.032,3],[-.169,.17,-.084,.027,.017,.021,4],
 [.096,.196,-.10,.036,.023,.034,5],[.48,.12,-.012,-.07,.014,.022,6],
 [-.39,.13,.027,.04,.012,.016,7],[-.286,.12,.062,.03,.016,.023,8],
 ];
const clamp=x=>Math.min(1,Math.max(0,x));
export function cloudSample(r,t,v){
 const [lon,length,lat,bend,width,height,s]=r,along=clamp(1-t*t);
 const k=1.9*t+s;
 const ripple=.58+.24*Math.sin(k*12.6)+.12*Math.sin(k*23.7+.9)+.06*Math.sin(k*48.8);
 const mid=lat+bend*t*t+(.009*Math.sin(k*4.1)+.004*Math.sin(k*9.4))*along;
 const w=1.7*width*(.60+.58*along)*(.58+.60*ripple);
 const h=.58*height*along**.86*Math.max(0,1-v*v)**1.62*(.48+.57*ripple);
 return [storm[0]+lon+length*t,storm[1]+mid+v*w, h,ripple,along];
}
export function flyby(T,group,r,u) {
 const C=group.getWorldPosition(new T.Vector3()), f=clamp(u);
 const a=-.52+.94*f,lat=.33+.155*Math.sin(f*3.25),far=2.35*(1-f)**3+.34+.56*f**4;
 const camWorld=C.clone().addScaledVector(ray(T,a,lat),r*(1+far));
 const pov=ray(T,storm[0]+.09*(f-.3),storm[1]+.045);
 const lookWorld=C.clone().addScaledVector(pov,r*(1-Math.min(.76,Math.max(0,(far-.56)*.42))));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),Y=basis(T).Y,side=fwdWorld.clone().cross(Y).normalize(),camUpWorld=side.clone().cross(fwdWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,Math.min(21,far*r*.32+4.5)).addScaledVector(side,-3.7).addScaledVector(camUpWorld,-2.5);
 return {velaCap:true,camWorld,shipWorld,lookWorld,fwdWorld,camUpWorld,bank:.03*Math.sin(f*5),fov:46,thrustBoost:.10};
}
