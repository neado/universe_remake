// Local, slowly curved inspection pass. The two source stars remain in the system;
// the pilot looks across (not straight down) the radiation axis.
export function cometPass(spec,u,ctx){
 if(spec?.id!=='bin-comet'||ctx?.systemId!=='cygnus-binary'||!ctx.THREE)return null;
 const T=ctx.THREE,v=(a,b,c)=>new T.Vector3(a,b,c),mesh=ctx.wonders?.find(x=>x.id===spec.id)?.mesh;
 const c=mesh?.getWorldPosition(v(0,0,0))??v(...spec.pos),r=spec.radius,t=Math.max(0,Math.min(1,u));
 // The nucleus projects slightly to port, with space for the outward jet.
 const d=2.91+8.4*(t-.54)**2,ang=.33+1.15*t;
 const cam=c.clone().add(v(.54*d*Math.sin(ang),.33*d+1.0,d*Math.cos(ang)+1.88).multiplyScalar(r));
 const look=c.clone().add(v(.15+.53*(1-t),.3+.25*(1-t),.12).multiplyScalar(r));
 const f=look.clone().sub(cam).normalize(),right=f.clone().cross(v(0,1,0)).normalize(),up=right.clone().cross(f).normalize();
 const range=cam.distanceTo(look),ship=cam.clone().addScaledVector(f,range*.79).addScaledVector(right,-range*.30).addScaledVector(up,-range*.21);
 return {mode:'body:bin-comet',name:'双星彗星 · 核颈巡飞',subtitle:'顺不同尘丝追溯至活动凹地',systemId:ctx.systemId,dur:28,u:t,fov:48,bank:0,thrustBoost:.25,shipWorld:ship,camWorld:cam,lookWorld:look,fwdWorld:f,camUpWorld:up};
}
