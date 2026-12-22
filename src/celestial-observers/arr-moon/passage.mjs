// Arrakis's red moon: survey the actual moving relief, not an off-screen marker.
// The outer leg exposes the basin in context. Both value and tangent match the
// terraces-r2 near-pass at 50%; the 66% closeup and all later poses are unchanged.
import {Vector3, Quaternion} from 'three';
const hero=new Vector3(-.90,.30,.30).normalize(),east=new Vector3(0,1,0).cross(hero).normalize(),north=hero.clone().cross(east).normalize();
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const join=.50, j=(join-.32)/.68, w=Math.sin(Math.PI*j)**1.5, dw=1.5*Math.sqrt(Math.sin(Math.PI*j))*Math.cos(Math.PI*j)*Math.PI/.68;
// Cubic Hermite, with slopes expressed per unit flight progress, not per sample.
function ingress(u,a,da,b,db){const t=u/join,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*a+(t3-2*t2+t)*join*da+(-2*t3+3*t2)*b+(t3-t2)*join*db}
export function basinLeg(spec,u,ctx,pose){
 if(ctx?.systemId!=='arrakis-dune'||spec?.id!=='arr-moon'||!pose?.camWorld?.isVector3||!Number.isFinite(u))return pose;
 const globe=spec.mesh?.userData?.planetBody??ctx.wonders?.find(w=>w.id===spec.id)?.mesh?.userData?.planetBody,r=spec.radius;
 if(!globe?.isMesh||!Number.isFinite(r)||r<=0)return pose;
 const c=globe.getWorldPosition(new Vector3()),q=globe.getWorldQuaternion(new Quaternion());
 const leg=(u-.32)/.68,early=u<join;
 const close=early?0:Math.sin(Math.PI*leg)**1.5;
 const angle=early?ingress(u,-.72,.22,-.84+1.95*j,1.95/.68):-.84+1.95*leg;
 const latitude=early?ingress(u,.25,-.08,.27-.5*j,-.5/.68):.27-.5*leg;
 // Preserve the terrain context on a narrow screen without changing any near-pass pose.
 const a=ctx.aspect,portrait=Number.isFinite(a)&&a>0?Math.min(.65,Math.max(0,.72/a-1)):0;
 const pad=1+portrait*(1-smooth(.32,join,u));
 const range=r*pad*(early?ingress(u,9.6,-4,5.85-3.32*w,-3.32*dw):5.85-3.32*close+.32*smooth(.69,.95,u));
 const aim=early?ingress(u,.25,.1,.46+.37*w,.37*dw):.46+.37*close;
 const d=hero.clone().multiplyScalar(Math.cos(angle)).addScaledVector(east,Math.sin(angle)).addScaledVector(north,latitude).normalize().applyQuaternion(q);
 const along=east.clone().multiplyScalar(Math.cos(angle)).addScaledVector(hero,-Math.sin(angle)).normalize().applyQuaternion(q);
 const pole=north.clone().applyQuaternion(q),anchor=hero.clone().applyQuaternion(q);
 pose.camWorld.copy(c).addScaledVector(d,range);
 pose.lookWorld.copy(c).addScaledVector(anchor,r*aim).addScaledVector(pole,r*.04);
 pose.shipWorld.copy(pose.camWorld).addScaledVector(d,r*1.72).addScaledVector(along,-r*.44);
 pose.fwdWorld.copy(along);pose.camUpWorld.copy(pole);pose.bank=0;
 return pose;
}
