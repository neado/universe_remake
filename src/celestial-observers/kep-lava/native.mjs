import * as T from 'three';
import {crust,pits,at,spine,stratigraphy} from './terrain.mjs';
export const target='kep-lava',study={system:'kepler-oceanica',route:'deep-approach:kep-lava'},levels=[.979,.896];
const owners=new WeakSet();
const noise=`
float hash(vec3 p){p=fract(p*.127+vec3(.27,.15,.831));p+=dot(p,p.yxz+18.17);return fract((p.x+p.y)*p.z);}
float n(vec3 p){vec3 v=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(mix(hash(v),hash(v+vec3(1,0,0)),u.x),mix(hash(v+vec3(0,1,0)),hash(v+vec3(1,1,0)),u.x),u.y),mix(mix(hash(v+vec3(0,0,1)),hash(v+vec3(1,0,1)),u.x),mix(hash(v+vec3(0,1,1)),hash(v+vec3(1)),u.x),u.y),u.z);}
`;
const vert=`attribute float altitude;varying float h;varying vec3 d,w;void main(){d=normalize(position);h=altitude;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const end=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const stone=`uniform vec3 sun;varying float h;varying vec3 d,w;`+noise+`
void main(){vec3 p=normalize(d);float broad=n(p*5.+1.5*n(p*8.)),g=n(p*24.+1.3*broad)+.37*n(p*63.),grain=n(p*158.)+.36*n(p*334.);
float broken=n(p*26.+vec3(1.2*g,broad,2.*broad));
float ridge=pow(clamp(1.-3.8*abs(broken-.53),0.,1.),5.)*smoothstep(.35,.83,g);
float oxide=smoothstep(.42,.84,broad+.20*(g-.55));vec3 basalt=mix(vec3(.040,.044,.056),vec3(.228,.137,.102),oxide);
basalt*=.49+.51*g+.38*grain;basalt=mix(basalt,vec3(.15,.113,.105)*(.55+.6*g),ridge*.30);
vec3 N=normalize(cross(dFdx(w),dFdy(w)));if(dot(N,p)<0.)N=-N;
vec3 P=dFdx(w),Q=dFdy(w),A=cross(Q,N),B=cross(N,P);float det=dot(P,A);float micro=.015*grain+.037*g+.018*ridge;
if(abs(det)>1.e-10)N=normalize(abs(det)*N-sign(det)*(A*dFdx(micro)+B*dFdy(micro)));
float deep=1.-smoothstep(-.092,-.012,h);float terraces=pow(.5+.5*sin(365.*h+3.6*g),4.);
basalt=mix(basalt,vec3(.103,.060,.064)*(.65+.48*g+.38*terraces),deep*.82);
float sunlit=max(dot(N,sun),0.);vec3 col=basalt*(vec3(.19,.23,.30)+vec3(1.05,.98,.90)*sunlit);
col+=vec3(.15,.028,.004)*deep*(.38+.6*g)+vec3(.095,.060,.039)*ridge*sunlit*.35;gl_FragColor=vec4(col,1.);`+end;
const melt=`varying vec3 d;`+noise+`
void main(){vec3 p=normalize(d);float flow=n(p*7.+1.4*n(p*9.));vec3 warped=p*25.+vec3(2.4*flow,1.9*n(p*11.),1.1*flow);
float slab=n(warped), detail=n(2.7*warped+.85*slab),grain=n(p*158.+3.*detail);
float boundary=abs(slab-.51+.062*(detail-.48));float lines=1.-smoothstep(.012,.120,boundary);
float young=smoothstep(.33,.69,n(14.*p+flow))*smoothstep(.28,.66,detail);
float fracture=(1.-smoothstep(.007,.042,abs(detail-.493)))*(.30+.70*young);
float glow=max(lines*(.48+.52*detail),fracture);glow=max(glow,.47*young);
vec3 scum=mix(vec3(.054,.028,.034),vec3(.31,.085,.043),clamp(detail*.64+grain*.50,0.,1.));
vec3 fire=mix(vec3(.64,.067,.003),vec3(2.9,.73,.076),pow(glow,1.65));
gl_FragColor=vec4(mix(scum,fire,smoothstep(.07,.89,glow)),1.);`+end;
const lavaV=`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export function createNativeEffect({id,systemId,route,body,radius}={}){
 if(id!==target||systemId!==study.system||route!==study.route||!body?.isObject3D||!(radius>0)||!Number.isFinite(radius)||owners.has(body))return null;
 const host=body.userData.planetBody,sun=body.userData.sunDir;if(!host?.isMesh||!sun?.isVector3)return null;
 const group=new T.Group();group.name='Oceanica · collapsed tube skylights';const shell=new T.Mesh(crust(radius),new T.ShaderMaterial({vertexShader:vert,fragmentShader:stone,uniforms:{sun:{value:sun}},side:T.DoubleSide}));const pool=new T.Mesh(new T.SphereGeometry(radius,144,80),new T.ShaderMaterial({vertexShader:lavaV,fragmentShader:melt}));
 group.add(shell,pool);const count=184,rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.ShaderMaterial({uniforms:{sun:{value:sun}},vertexShader:`varying vec3 N,Q;void main(){N=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);Q=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`uniform vec3 sun;varying vec3 N,Q;void main(){float l=max(dot(normalize(N),sun),0.);vec3 c=mix(vec3(.029,.026,.032),vec3(.19,.105,.074),clamp(.5+.3*Q.y+.2*Q.x,0.,1.));gl_FragColor=vec4(c*(.24+.91*l),1.);`+end}),count);
 let seed=29;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const dummy=new T.Object3D(),yp=new T.Vector3(0,1,0);
 for(let i=0;i<count;i++){const [a,w,h]=pits[i%pits.length],ang=rand()*Math.PI*2,rr=.76+.49*rand(),lon=a+w*rr*Math.cos(ang),lat=spine(lon)-.27*(lon-a)+h*rr*Math.sin(ang);
 const n=at(lon,lat),y=stratigraphy(lon,lat),z=.0025+.012*rand()**2;
 dummy.position.copy(n).multiplyScalar(radius*(1+y));dummy.quaternion.setFromUnitVectors(yp,n);dummy.rotateY(rand()*6.28);dummy.rotateX((rand()-.5)*.55);dummy.scale.set(z*(1.2+rand()),z*(.45+.48*rand()),z*(.70+rand())).multiplyScalar(radius);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);}
 rocks.name='Fractured basalt around drained shelves';group.add(rocks);
 const was=host.visible;host.visible=false;body.add(group);owners.add(body);let mode=0,dead=false;pool.scale.setScalar(levels[0]);
 const read=()=>dead?null:{mode,vents:pits.length,reservoirRadiusR:levels[mode],label:'熔管天窗 · '+(mode?'回落熔面 / 露出岸阶':'高熔面 / 淹没岸阶')};
 function setMode(m){if(dead||!(m===0||m===1))return null;mode=m;pool.scale.setScalar(levels[m]);return read()}
 function dispose(){if(dead)return;dead=true;group.removeFromParent();host.visible=was;for(const o of [shell,pool,rocks]){o.geometry.dispose();o.material.dispose()}owners.delete(body);}
 return {getReadout:read,setMode,toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),update(){},dispose};
}
