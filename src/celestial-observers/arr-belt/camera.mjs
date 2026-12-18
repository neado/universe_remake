// A local survey pass appended to the belt's existing entry and free flight.
// Track the same fixed sample from far to near; no rock is attached to the camera.
export function quarryPass(spec,progress,ctx,original){
 if(spec?.id!=='arr-belt'||ctx?.systemId!=='arrakis-dune'||!ctx.THREE)return null;
 const T=ctx.THREE,u=Math.min(1,Math.max(0,progress)),t=u*u*(3-2*u),V=T.Vector3;
 const origin=ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.getWorldPosition(new V())??new V(...spec.pos);
 const site=origin.clone().add(new V(1620,55,361));
 const yaw=-.28+1.42*t,dist=202-126*Math.sin(Math.PI*.80*t),elev=.32-.22*t;
 const eye=site.clone().add(new V(dist*Math.sin(yaw),dist*elev,dist*Math.cos(yaw)));
 const aim=site.clone().add(new V(2.4,2.2,0)),forward=aim.clone().sub(eye).normalize(),right=forward.clone().cross(new V(0,1,0)).normalize(),up=right.clone().cross(forward).normalize();
 const ship=eye.clone().addScaledVector(forward,42).addScaledVector(right,-28).addScaledVector(up,-20);
 return {...original,mode:'body:arr-belt',name:'赭石小行星采矿带 · 角砾岩样',subtitle:'风化壳和角砾剖面',dur:17,u,systemId:ctx.systemId,fov:47,bank:0,thrustBoost:.48,shipWorld:original?.shipWorld??ship,camWorld:eye,lookWorld:aim,fwdWorld:original?.fwdWorld??forward,camUpWorld:up};
}
