import * as T from 'three';
import {crust,pits,F,R,U,at,spine,stratigraphy} from './terrain.mjs';
export const target='kep-lava',study={system:'kepler-oceanica',route:'deep-approach:kep-lava'},levels=[.979,.896];
const owners=new WeakSet();
const noise=`
float hash(vec3 p){p=fract(p*.127+vec3(.27,.15,.831));p+=dot(p,p.yxz+18.17);return fract((p.x+p.y)*p.z);}
float n(vec3 p){vec3 v=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(mix(hash(v),hash(v+vec3(1,0,0)),u.x),mix(hash(v+vec3(0,1,0)),hash(v+vec3(1,1,0)),u.x),u.y),mix(mix(hash(v+vec3(0,0,1)),hash(v+vec3(1,0,1)),u.x),mix(hash(v+vec3(0,1,1)),hash(v+vec3(1)),u.x),u.y),u.z);}
`;
const vert=`attribute float altitude;varying float h;varying vec3 d,w,vN;void main(){vN=mat3(modelMatrix)*normal;d=normalize(position);h=altitude;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const end=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const stone=`uniform vec3 sun;varying float h;varying vec3 d,w,vN;`+noise+`
void main(){vec3 p=normalize(d);float broad=n(p*5.+1.5*n(p*8.)),g=n(p*24.+1.3*broad)+.37*n(p*63.),grain=n(p*158.)+.36*n(p*334.);
float broken=n(p*26.+vec3(1.2*g,broad,2.*broad));
float ridge=pow(clamp(1.-3.8*abs(broken-.53),0.,1.),5.)*smoothstep(.35,.83,g);
float oxide=smoothstep(.42,.84,broad+.20*(g-.55));vec3 basalt=mix(vec3(.040,.044,.056),vec3(.228,.137,.102),oxide);
basalt*=.49+.51*g+.38*grain;basalt=mix(basalt,vec3(.15,.113,.105)*(.55+.6*g),ridge*.30);
vec3 N=normalize(vN);if(dot(N,p)<0.)N=-N;
vec3 P=dFdx(w),Q=dFdy(w),A=cross(Q,N),B=cross(N,P);float det=dot(P,A);float micro=.015*grain+.037*g+.018*ridge;
if(abs(det)>1.e-10)N=normalize(abs(det)*N-sign(det)*(A*dFdx(micro)+B*dFdy(micro)));
float deep=1.-smoothstep(-.092,-.012,h);float terraces=pow(.5+.5*sin(253.*h+4.8*g+1.9*broken),4.);
basalt=mix(basalt,vec3(.103,.060,.064)*(.65+.48*g+.38*terraces),deep*.82);
float sunlit=max(dot(N,sun),0.);vec3 col=basalt*(vec3(.19,.23,.30)+vec3(1.05,.98,.90)*sunlit);
col+=vec3(.063,.017,.007)*deep*(.25+.68*g)+vec3(.095,.060,.039)*ridge*sunlit*.35;gl_FragColor=vec4(col,1.);`+end;
// The mixed liquid has a few broad advecting incandescent tears, not an
// all-over contour grid. Directions are in body coordinates, as is the crust.
const melt=`varying vec3 d;uniform vec3 axisF,axisR,axisU;float bell(float x){return exp(-x*x);}`+noise+`
void main(){vec3 p=normalize(d);float x=atan(dot(p,axisR),dot(p,axisF)),y=asin(clamp(dot(p,axisU),-1.,1.));
float s=.135*sin(2.8*x+.24)+.071*sin(7.*x-.50)-.04;float crossTube=y-s;
float broad=n(p*14.), gran=n(p*88.+1.1*broad), fold=n(p*30.+vec3(1.8*gran,broad,.35));
float band=crossTube+.052*sin(5.6*x-.7)+.025*sin(17.*x+.5)+.030*(fold-.5);
float head=bell((x-.62)/.31), foot=bell((x+.15)/.22), tail=bell((x-1.39)/.24);
float feed=clamp(.95*head+.76*foot+.54*tail,0.,1.);
float core=exp(-abs(band)/(.010+.023*head));
float lip=exp(-abs(band+.057+.019*sin(16.*x))/.012)*smoothstep(.26,.64,fold)*head;
float hot=clamp(feed*(.97*core+.48*lip),0.,1.);
float churn=smoothstep(.40,.70,fold+.16*(gran-.5));
float fluid=clamp(.08+.33*feed+.24*churn+.68*hot,0.,1.);
vec3 skin=mix(vec3(.031,.025,.030),vec3(.15,.051,.029),.27+.43*fold+.30*gran);
vec3 body=mix(skin,vec3(.62,.075,.009),smoothstep(.24,.89,fluid));
body+=vec3(1.95,.53,.064)*pow(hot,1.50)+vec3(.36,.053,.004)*churn*feed*exp(-abs(band)/.073);
gl_FragColor=vec4(body,1.);`+end;
const lavaV=`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export function createNativeEffect({id,systemId,route,body,radius}={}){
 if(id!==target||systemId!==study.system||route!==study.route||!body?.isObject3D||!(radius>0)||!Number.isFinite(radius)||owners.has(body))return null;
 const host=body.userData.planetBody,sun=body.userData.sunDir;if(!host?.isMesh||!sun?.isVector3)return null;
 const group=new T.Group();group.name='Oceanica · collapsed tube skylights';const shell=new T.Mesh(crust(radius),new T.ShaderMaterial({vertexShader:vert,fragmentShader:stone,uniforms:{sun:{value:sun}},side:T.DoubleSide}));const pool=new T.Mesh(new T.SphereGeometry(radius,144,80),new T.ShaderMaterial({vertexShader:lavaV,fragmentShader:melt,uniforms:{axisF:{value:F},axisR:{value:R},axisU:{value:U}}}));
 group.add(shell,pool);const count=184,rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.ShaderMaterial({uniforms:{sun:{value:sun}},vertexShader:`varying vec3 N,Q;void main(){N=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);Q=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`uniform vec3 sun;varying vec3 N,Q;void main(){float l=max(dot(normalize(N),sun),0.);vec3 c=mix(vec3(.029,.026,.032),vec3(.19,.105,.074),clamp(.5+.3*Q.y+.2*Q.x,0.,1.));gl_FragColor=vec4(c*(.24+.91*l),1.);`+end}),count);
 let seed=29;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const dummy=new T.Object3D(),yp=new T.Vector3(0,1,0);
 for(let i=0;i<count;i++){const [a,w,h,,off,skew]=pits[i%pits.length],ang=rand()*Math.PI*2,rr=.76+.49*rand(),lon=a+w*rr*Math.cos(ang),lat=spine(lon)+off-skew*(lon-a)+h*rr*Math.sin(ang);
 const n=at(lon,lat),y=stratigraphy(lon,lat),z=.0025+.012*rand()**2;
 dummy.position.copy(n).multiplyScalar(radius*(1+y));dummy.quaternion.setFromUnitVectors(yp,n);dummy.rotateY(rand()*6.28);dummy.rotateX((rand()-.5)*.55);dummy.scale.set(z*(1.2+rand()),z*(.45+.48*rand()),z*(.70+rand())).multiplyScalar(radius);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);}
 rocks.name='Fractured basalt around drained shelves';group.add(rocks);
 // Low-relief cooling plates travel with the reservoir, unlike the fixed
 // bank scree. Radial extrusions supply a hard overlap edge and hot underside.
 const pp=[],cc=[],ix=[];
 for(const [cx,cw,ch,,off,skew] of pits){
   for(let j=0;j<(cw>.2?9:3);j++){
    const lon=cx+(rand()-.5)*cw*1.43,lat=spine(lon)+off-skew*(lon-cx)+(rand()-.5)*1.39*ch;
    const span=Math.min(.074,cw*(.055+.22*rand()**1.25)),thick=span*(.31+.47*rand()),tilt=(rand()-.5)*1.7, k=5+Math.floor(rand()*3), start=pp.length/3;
    const tone=.53+.44*rand();const add=(a,b,rad,r,g,v)=>{const q=at(a,b).multiplyScalar(rad*radius);pp.push(q.x,q.y,q.z);cc.push(r*tone,g*tone,v*tone);};
    // Preserve the original drift field and plate anchors. Subfractures use
    // their own deterministic phase, so they cannot move any later raft.
    const corner=[];for(let z=0;z<k;z++){const ang=(z+.22*rand())*Math.PI*2/k,L=span*Math.cos(ang)*(.81+.34*rand()),H=thick*Math.sin(ang)*(.84+.25*rand());
    corner.push([L*Math.cos(tilt)-H*Math.sin(tilt),L*Math.sin(tilt)+H*Math.cos(tilt)]);rand();}
    const line=[],phase=37*lon+79*lat;
    for(let z=0;z<k;z++){const [ax,ay]=corner[z],[bx,by]=corner[(z+1)%k];
     for(const f of [0,.16,.37,.47,.66,.83]){let notch=f===0?1:(.976+.024*Math.sin(z*23+f*23+phase)+.018*Math.cos(z*9-f*36+phase));if(f===.47&&Math.cos(z+phase)>.54)notch-=.095;
      const step=f===0?0:Math.sin(phase+z*3+Math.floor(f*4))*.032;line.push([(ax+(bx-ax)*f)*notch+step*(by-ay),(ay+(by-ay)*f)*notch-step*(bx-ax)]);}}
    // Bent inner crown, stepped fracture lip, then a narrow cooled meniscus
    // meeting the moving pool. No billboard or uniform bright outline.
    add(lon,lat,1.006+.065*span,.125,.099,.087);
    for(let z=0;z<line.length;z++){const [x,y]=line[z],p=Math.sin(phase+6.283*z/line.length),v=.5+.5*Math.sin(phase+z*1.29);
     add(lon+.58*x,lat+.58*y,1.0043+span*(.054+.051*p+.024*v),.112+.016*v,.089+.013*v,.078+.011*v);
     add(lon+.94*x,lat+.94*y,1.0029+.0015*p+.0006*v,.082,.061,.052);
     add(lon+x,lat+y,1.0016+.0007*p,.037,.025,.022);
     add(lon+x*1.035,lat+y*1.035,1.00025,.083,.031,.016);
    }
    for(let z=0;z<line.length;z++){const u=start+1+4*z,v=start+1+4*((z+1)%line.length);ix.push(start,u,v);for(let q=0;q<3;q++)ix.push(u+q,u+q+1,v+q+1,u+q,v+q+1,v+q);}

   }
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pp,3));geom.setAttribute('color',new T.Float32BufferAttribute(cc,3));geom.setIndex(ix);geom.computeVertexNormals();
 const plates=new T.Mesh(geom,new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,uniforms:{sun:{value:sun}},vertexShader:`varying vec3 tint,dir,W,vNorm;void main(){vNorm=mat3(modelMatrix)*normal;dir=normalize(position);tint=color;W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,fragmentShader:`uniform vec3 sun;varying vec3 tint,dir,W,vNorm;`+noise+`
void main(){vec3 N=normalize(vNorm);if(dot(N,dir)<0.)N=-N;vec3 p=normalize(dir);float knot=n(p*66.),flake=n(p*212.+1.2*knot);
float ash=n(p*345.+1.2*flake),strata=n(p*109.+vec3(1.9*flake,.60*knot,2.*ash));float fiss=pow(clamp(1.-4.*abs(knot-.51+.12*(flake-.5)),0.,1.),4.);float rind=smoothstep(.15,.29,tint.r);
vec3 A=cross(dFdy(W),N),B=cross(N,dFdx(W));float det=dot(dFdx(W),A),relief=.006*ash+.024*strata; if(abs(det)>1.e-10)N=normalize(abs(det)*N-sign(det)*(A*dFdx(relief)+B*dFdy(relief))); vec3 top=tint*(.36+.79*max(dot(N,sun),0.))*(.48+.52*knot+.44*strata+.28*ash)+fiss*vec3(.012,.007,.004);
gl_FragColor=vec4(mix(top,tint*(.66+.43*flake),rind),1.);`+end}));plates.name='Basalt rafts on the falling reservoir';pool.add(plates);
 const was=host.visible;host.visible=false;body.add(group);owners.add(body);let mode=0,dead=false;pool.scale.setScalar(levels[0]);
 const read=()=>dead?null:{mode,vents:pits.length,reservoirRadiusR:levels[mode],label:'熔管天窗 · '+(mode?'回落熔面 / 露出岸阶':'高熔面 / 淹没岸阶')};
 function setMode(m){if(dead||!(m===0||m===1))return null;mode=m;pool.scale.setScalar(levels[m]);return read()}
 function dispose(){if(dead)return;dead=true;group.removeFromParent();host.visible=was;rocks.dispose();for(const o of [shell,pool,rocks,plates]){o.geometry.dispose();o.material.dispose()}owners.delete(body);}
 return {getReadout:read,setMode,toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),update(){},dispose};
}

// The persistent low-detail surface and the transient survey use one palette.
export {vert as stoneVertex, stone as stoneFragment, lavaV as meltVertex, melt as meltFragment};
