export const ID='bet-belt',SYS='betelgeuse-supergiant',ROUTE='deep-approach:'+ID;
export function displacement(grain,age){return 18*40/grain*age*age;}
export function rnd(s){return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function track(T,belt,u,aspect=1.5){
 belt.updateWorldMatrix(true,false);let a=-.6+2.07*u;const v=(x,y,z)=>new T.Vector3(x,y,z);
 const p=v(38-100*Math.cos(a),30+11*Math.cos(4*u),88+117*Math.sin(a)),q=v(8+14*u,-1+4*u,-8-12*u);
 p.sub(q).multiplyScalar(1.26+.2*Math.pow(1-u,3)+Math.max(0,1.2-aspect)*.35).add(q);p.x+=1690;q.x+=1690;
 const camWorld=belt.localToWorld(p),lookWorld=belt.localToWorld(q),camUpWorld=v(0,1,0).transformDirection(belt.matrixWorld),fwdWorld=lookWorld.clone().sub(camWorld).normalize(),shipWorld=camWorld.clone().addScaledVector(fwdWorld,3.3).addScaledVector(camUpWorld,-2.7);
 return {camWorld,lookWorld,camUpWorld,fwdWorld,shipWorld,bank:0,fov:53-4*Math.sin(Math.PI*u),thrustBoost:.18,betFamily:true};
}
export function familyPass(spec,u,ctx){if(spec?.id!==ID||ctx.systemId!==SYS||!ctx.THREE)return null;const b=ctx.wonders?.find(x=>x.id===ID)?.mesh;return b?track(ctx.THREE,b,Math.max(0,Math.min(1,u)),ctx.aspect):null;}
export function held(scene){const d=scene.wonderDive,h=scene.nativeObservationHold;if(!h||h.dive!==d||!d?.active||!d.paused||d.bodyId!==ID||d.systemId!==SYS||scene.currentSystemId!==SYS||scene.warpState!=='idle')return false;if(h.betPhase!==d.u){h.betPhase=d.u;return false;}const t=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=t;return scene.renderSnapshotFrame();}
