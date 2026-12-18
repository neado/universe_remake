// Cruise across the dust sorting plane. Maintain a true 3D line of sight from
// above the orbital plane, swing past the nucleus and recede toward the striae.
export function cometFlight(spec,u,ctx){
 if(spec?.id!=='bet-comet'||ctx?.systemId!=='betelgeuse-supergiant'||!ctx.THREE)return null;
 const T=ctx.THREE,p=new T.Vector3(),mesh=ctx.wonders?.find(x=>x.id===spec.id)?.mesh;
 const c=mesh?.getWorldPosition(p)??new T.Vector3(...spec.pos);
 const x=c.clone().sub(new T.Vector3(...(ctx.starPos??[0,20,-320]))).normalize(),z=x.clone().cross(new T.Vector3(0,1,0)).normalize(),y=z.clone().cross(x).normalize(),v=Math.min(1,Math.max(0,u)),r=spec.radius;
 function at(a,b,d){return c.clone().addScaledVector(x,r*a).addScaledVector(y,r*b).addScaledVector(z,r*d);}
 const dist=6.5+60*(v-.53)**2;
 const cam=at(2.4+(v-.48)*24,dist*(.46+.25*Math.sin(v*3.14)),dist*(-.93+.16*v));
 const aim=2.1+12.5*(v-.51)**2+Math.max(0,v-.68)*6,look=at(aim,.11,aim*.43);
 const f=look.clone().sub(cam).normalize(),rt=f.clone().cross(y).normalize(),up=rt.clone().cross(f).normalize();
 const front=cam.distanceTo(look);const ship=cam.clone().addScaledVector(f,front*.43).addScaledVector(rt,-front*.15).addScaledVector(up,-front*.112);
 return {mode:'body:bet-comet',name:'红冕掠星彗星 · 尘纹分选',subtitle:'穿越尘纹扇 · 细粒与粗粒辐压偏置',systemId:ctx.systemId,dur:19,u:v,fov:48,bank:0,thrustBoost:.42,shipWorld:ship,camWorld:cam,lookWorld:look,fwdWorld:f,camUpWorld:up};
}
