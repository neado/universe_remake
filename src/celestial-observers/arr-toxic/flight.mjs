import {eyeAxis,id,systemId} from './cloud.mjs';
// Smooth orbital survey, measured in the moon's live body-centred frame.
export function cloudWallPass(spec,u,ctx){
 if(spec?.id!==id||ctx?.systemId!==systemId||!ctx.THREE)return null;
 const T=ctx.THREE,r=spec.radius,c=ctx.wonders?.find(w=>w.id===id)?.mesh?.getWorldPosition(new T.Vector3())??new T.Vector3(...spec.pos);
 const axis=new T.Vector3(...eyeAxis).normalize(),north=new T.Vector3(0,1,0),east=axis.clone().cross(north).normalize();
 const t=Math.max(0,Math.min(1,u)),ease=t*t*(3-2*t);
 // Advect along the wall rather than dollying down its normal: crest
 // height and the low deck separate in projection during the middle leg.
 const bow=Math.sin(Math.PI*t)**2;
 const ray=axis.clone().applyAxisAngle(north,-.45+.80*ease+.74*bow)
   .addScaledVector(north,.07+.16*bow+.08*Math.cos(t*2.7)).normalize();
 const range=4.34-1.85*Math.sin(Math.PI*t)**1.65;
 const cam=c.clone().addScaledVector(ray,r*range);
 const near=(4.34-range)/1.85,look=c.clone().addScaledVector(axis,r*(.12+.86*near)).addScaledVector(east,-.075*r*bow);
 const fwd=look.clone().sub(cam).normalize(),right=fwd.clone().cross(north).normalize(),up=right.clone().cross(fwd).normalize();
 const ship=cam.clone().addScaledVector(fwd,.36*r).addScaledVector(right,-.46*r).addScaledVector(up,-.39*r);
 return {cloudWall:true,camWorld:cam,lookWorld:look,shipWorld:ship,fwdWorld:fwd,camUpWorld:up,fov:43,thrustBoost:.14,bank:0};
}
export function drawHeldCloudWall(s){
 const h=s.nativeObservationHold,d=s.wonderDive;
 if(!h||h.dive!==d||!d?.active||!d.paused||s.currentSystemId!==systemId||d.systemId!==systemId||d.bodyId!==id||s.warpState!=='idle')return false;
 if(h.wallPhase!==d.u){h.wallPhase=d.u;return false}
 const t=s.clock.elapsedTime;s.clock.getDelta();s.clock.elapsedTime=t;return s.renderSnapshotFrame();
}
