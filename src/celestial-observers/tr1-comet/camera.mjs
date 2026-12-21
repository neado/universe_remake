// Live-target camera contract from the native comet showcase. New path follows one
// side of the tail, then crosses over the orbital plane to distinguish its two branches.
// Candidate camera composition only. Preserve the pilot trajectory, mode and FOV.
const TAIL_VIEW_WIDE = [1.28,-.45,1.95,14]; // tested source projection at 640x480
const TAIL_VIEW_SQUARE = [1.42,-.10,1.65,10]; // tested source projection at 560x560
const TAIL_VIEW_TALL = [1.75,.28,1.14,8]; // tested source projection at 480x640
const smoothView = x => { const q=Math.min(1,Math.max(0,x)); return q*q*q*(10+q*(-15+6*q)); };
function composeTail(T,t,R,aspect,cam,look,fwd,right,up){
 if(!Number.isFinite(aspect)||aspect<=0)return [cam,look,up];
 // Phone-like very tall views keep the previous framing, rather than claiming
 // the compact 480x640 candidate fits HUDs narrower than its tested range.
 const w=smoothView((t-.05)/.31)*(1-smoothView((t-.64)/.31))*smoothView((aspect-.60)/.15);
 if(!w)return [cam,look,up];
 const [from,to,blend]=aspect>=1?
  [TAIL_VIEW_SQUARE,TAIL_VIEW_WIDE,smoothView((aspect-1)/(1/3))]:
  [TAIL_VIEW_TALL,TAIL_VIEW_SQUARE,smoothView((aspect-.75)/.25)];
 const [retreat,dx,dy,roll]=from.map((n,i)=>n+(to[i]-n)*blend);
 const viewCam=cam.clone().addScaledVector(fwd,-(retreat-1)*w*cam.distanceTo(look));
 const viewLook=look.clone().addScaledVector(right,dx*w*R).addScaledVector(up,dy*w*R);
 const eye=viewLook.clone().sub(viewCam).normalize();
 const viewRight=new T.Vector3().crossVectors(eye,up).normalize();
 const viewUp=new T.Vector3().crossVectors(viewRight,eye).normalize();
 const a=roll*w*Math.PI/180;
 viewUp.multiplyScalar(Math.cos(a)).addScaledVector(viewRight,-Math.sin(a));
 return [viewCam,viewLook,viewUp];
}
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
 const [viewCam,viewLook,viewUp]=composeTail(T,t,R,ctx.aspect,cam,look,fwd,right,up);
 return {mode:'body:tr1-comet',name:'水瓶座外缘冰彗星〔虚构〕',subtitle:'红矮星逆光 · 离子尾断连对照',systemId:ctx.systemId,dur:18,u:t,fov:49,bank:0,thrustBoost:.49,shipWorld:ship,camWorld:viewCam,lookWorld:viewLook,fwdWorld:fwd,camUpWorld:viewUp};
}
