// A player-scrubbable flight around the *live* comet. Keep its nucleus on the optical axis,
// instead of pointing the inherited tangent camera past it towards the ancient gate.
export function cometFlight(spec,u,ctx) {
  if(spec?.id!=='ori-comet'||ctx?.systemId!=='ancient-gate'||!ctx.THREE)return null;
  const T=ctx.THREE, mesh=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
  const center=mesh?.getWorldPosition(new T.Vector3())??new T.Vector3(...spec.pos);
  const r=spec.radius,cl=Math.min(1,Math.max(0,u)),w=cl*cl*(3-2*cl);
  const pole=new T.Vector3(0,1,0);
  const lit=new T.Vector3(...(ctx.starPos??[0,16,-260])).sub(center).normalize();
  const ray=lit.clone().applyAxisAngle(pole,-1.12+2.28*w);
  ray.y+=.37+.37*Math.sin(w*2*Math.PI-.45);ray.normalize();
  const rad=r*(10.3+21*(2*cl-1)**2+2.1*Math.cos(cl*Math.PI*2));
  const cam=center.clone().addScaledVector(ray,rad);
  const look=center.clone().add(new T.Vector3(.15*r,.7*r,0));
  const fwd=look.clone().sub(cam).normalize(),right=new T.Vector3().crossVectors(fwd,pole).normalize();
  const up=new T.Vector3().crossVectors(right,fwd).normalize();
  const ship=cam.clone().addScaledVector(fwd,rad*.30).addScaledVector(right,rad*.22).addScaledVector(up,-rad*.3);
  return {mode:'body:ori-comet',name:'星门掠空冰彗星 · 旋喷尘壳',subtitle:'随核飞行 · 日照尘壳掠影',systemId:ctx.systemId,dur:16,u:cl,fov:48,bank:0,thrustBoost:.46,shipWorld:ship,camWorld:cam,lookWorld:look,fwdWorld:fwd,camUpWorld:up};
}
