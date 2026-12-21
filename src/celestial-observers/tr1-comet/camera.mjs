// Live-target camera contract from the native comet showcase. New path follows one
// side of the tail, then crosses over the orbital plane to distinguish its two branches.
export function tailPass(spec,u,ctx){
 if(spec?.id!=='tr1-comet'||ctx?.systemId!=='trappist-seven'||!ctx.THREE)return null;
 const T=ctx.THREE,C=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.getWorldPosition(new T.Vector3())??new T.Vector3(...spec.pos);
 const X=C.clone().sub(new T.Vector3(...(ctx.starPos??[0,12,-240]))).normalize(),Z=new T.Vector3().crossVectors(X,new T.Vector3(0,1,0)).normalize(),Y=new T.Vector3().crossVectors(Z,X).normalize();
 const t=Math.min(1,Math.max(0,u)),s=t*t*(3-2*t),R=spec.radius;
 const at=(a,b,c)=>C.clone().addScaledVector(X,R*a).addScaledVector(Y,R*b).addScaledVector(Z,R*c);
 const d=9.1+19*(2*t-1)**2, phi=-.79+1.23*s, alt=.20+.32*Math.sin(5.1*s-.9);
 const cam=at(2.3+d*Math.sin(phi),d*alt,d*Math.cos(phi)),look=at(2.6+1.7*(2*t-1)**2,-.22,0);
 const fwd=look.clone().sub(cam).normalize(),right=new T.Vector3().crossVectors(fwd,Y).normalize(),up=new T.Vector3().crossVectors(right,fwd).normalize();
 const ship=cam.clone().addScaledVector(fwd,.27*d*R).addScaledVector(right,.25*d*R).addScaledVector(up,-.28*d*R);
 return {mode:'body:tr1-comet',name:'水瓶座外缘冰彗星〔虚构〕',subtitle:'红矮星逆光 · 离子尾断连对照',systemId:ctx.systemId,dur:18,u:t,fov:49,bank:0,thrustBoost:.49,shipWorld:ship,camWorld:cam,lookWorld:look,fwdWorld:fwd,camUpWorld:up};
}
