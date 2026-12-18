// Track the live, orbiting nucleus. Smooth sidestep across the fan followed by a pullback.
export function arrival(spec,u,ctx) {
 if(spec?.id!=='arr-comet'||ctx?.systemId!=='arrakis-dune'||!ctx.THREE)return null;
 const T=ctx.THREE,r=spec.radius,body=ctx.wonders?.find(w=>w.id===spec.id)?.mesh;
 if(!body)return null;
 const h=Math.max(0,Math.min(1,u)),s=h*h*(3-2*h),q=(1-Math.cos(Math.PI*2*h))*.5;
 const center=body.getWorldPosition(new T.Vector3()),angle=2.58+1.1*s;
 const dist=r*(16.3-7.05*q+1.15*s);
 const ray=new T.Vector3(Math.sin(angle),.32+.23*Math.sin(5.4*h-.2),Math.cos(angle)).normalize();
 const cam=center.clone().addScaledVector(ray,dist),look=center.clone().add(new T.Vector3(.72*r,.04*r,0));
 const f=look.clone().sub(cam).normalize(),right=new T.Vector3().crossVectors(f,new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(right,f).normalize();
 const ship=cam.clone().addScaledVector(f,dist*.63+8).addScaledVector(right,-dist*.77-5).addScaledVector(up,-dist*.5-3);
 return {mode:'body:arr-comet',name:'沙海掠空冰彗星 · 尘锋巡飞',subtitle:'沿核追踪 · 喷流断弧',systemId:ctx.systemId,dur:20,u:h,fov:49,bank:0,thrustBoost:.42,camWorld:cam,lookWorld:look,shipWorld:ship,fwdWorld:f,camUpWorld:up};
}
