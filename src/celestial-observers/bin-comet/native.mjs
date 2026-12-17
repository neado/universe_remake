import * as T from 'three';
const id='bin-comet',system='cygnus-binary',route='deep-approach:'+id;
const owners=new WeakSet(), v=(x,y,z)=>new T.Vector3(x,y,z);
const end = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
// Star centres in Explore's Cygnus system coordinates. Distances, activity and
// albedos here are fictional. These are not source directions fitted to 67P.
const blue=v(142,2,-212), red=v(-186,44,-322);
const pits=[[.12,.67,.73,.32,.17],[-.74,.21,.63,.23,.13],[.48,-.78,.40,.30,.12],[-.13,.93,-.34,.23,.08],[.85,.36,-.38,.20,.10]];
export function relief(x,y,z){
 const a=.5+.5*Math.sin(4.1*x+2.8*z)*Math.cos(3.6*y-2*z);
 let k=1+.11*a+.033*Math.cos(23*z+6*y)*Math.sin(11*x-3*y);
 for(const [i,j,h,w,d] of pits){const u=Math.hypot(x-i,y-j,z-h)/w;k-=d*Math.exp(-3*u*u);k+=.035*Math.exp(-30*(u-1)*(u-1));}
 const neck=1-.38*Math.exp(-((x-.15)**2)/.060);
 return v(1.30*x*k,(.72*y*neck+.11*x*x)*k,(.83*z*neck+.10*x)*k);
}
function makeGrains(){
 let n=30720,p=new Float32Array(n*3),g=new Float32Array(n*3),s=34077813;
 const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<n;i++){
   const branch=i%2, vent=branch?v(-.74,.21,.63).normalize():v(.12,.67,.73).normalize();
   const start=relief(vent.x,vent.y,vent.z),side=v(0,1,0).cross(vent).normalize(),up=vent.clone().cross(side);
   const age=Math.pow(random(),1.64), filament=Math.floor(random()*13);
   const spread=(filament-6)/6, jitter=random()-.5;
   // Each vent projects a curved pleated curtain, with an optically thin
   // central gap, independent jets and finite grain depth; no camera-facing sheet.
   const fan=spread*(branch?.49:.60)+.065*jitter+.18*Math.sin(age*6+filament*.51);
   const dest=start.addScaledVector(vent,(branch?2.8:5.1)*age)
     .addScaledVector(side,age*(branch?2.6:4.1)*fan+.8*age*age)
     .addScaledVector(up,age*(.12*(random()-.5)+.47*Math.cos(3.6*spread+age*3))*2.7);
   dest.toArray(p,i*3);g.set([age,.38+.61*random(),branch],i*3);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('grain',new T.BufferAttribute(g,3));return geo;
}
export function createNativeEffect({body,id:bodyId,systemId,route:routeId,radius}={}){
 if(bodyId!==id||systemId!==system||routeId!==route||!body?.isGroup||owners.has(body)||!Number.isFinite(radius)||radius<=0)return null;
 const stock=body.children.find(o=>o.isMesh&&o.geometry.type==='IcosahedronGeometry');if(!stock)return null;
 const coma=body.children.find(o=>o.geometry?.type==='PlaneGeometry'), hidden=stock.visible, comaVisible=coma?.visible;
 const group=new T.Group();group.name='Cygnus · split-source dust photometry';group.scale.setScalar(radius*.77);body.add(group);
 stock.visible=false;if(coma)coma.visible=false;
 const uniforms={ao:{value:1},red:{value:v(0,0,0)},blue:{value:v(0,0,0)},scaleU:{value:radius*.77}};
 const geo=new T.SphereGeometry(1,168,100),attr=geo.attributes.position;
 for(let i=0;i<attr.count;++i){const q=relief(attr.getX(i),attr.getY(i),attr.getZ(i));attr.setXYZ(i,q.x,q.y,q.z);}
 geo.computeVertexNormals();
 const coreMat=new T.ShaderMaterial({uniforms,vertexShader:`
 varying vec3 n,p;void main(){n=normalize(mat3(modelMatrix)*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform vec3 red,blue;uniform float ao;varying vec3 n,p;
 float hash(vec3 z){z=fract(z*vec3(.113,.171,.137));z+=dot(z,z.yxz+31.7);return fract(z.x*z.y+z.z);}
 float noise(vec3 z){vec3 i=floor(z),f=fract(z);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}
 void main(){vec3 nn=normalize(n);float rock=noise(11.*p)+.37*noise(35.*p);
 float layer=sin(47.*(p.y+.29*p.x+.18*p.z*p.z)+8.*noise(3.7*p)+1.5*rock);
 float ledge=smoothstep(-.42,.65,layer), frost=smoothstep(.70,1.20,rock)*(.4+.6*ledge);
 vec3 mineral=mix(vec3(.18,.148,.132),vec3(.62,.65,.64),frost)*(.56+.38*rock+.19*ledge);
 float B=max(0.,dot(nn,blue)),R=max(0.,dot(nn,red));
 vec3 scatter=vec3(.095,.12,.15)+vec3(.55,.87,1.31)*B+ao*vec3(1.05,.50,.20)*R;
 gl_FragColor=vec4(mineral*scatter,1.);`+end});
 const core=new T.Mesh(geo,coreMat);group.add(core);
 const grainGeo=makeGrains(),dustMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
 attribute vec3 grain;varying vec3 tint;varying float opacity;uniform vec3 blue,red;uniform float ao,scaleU;
 float sun(vec3 p,vec3 d){float t=dot(-p,d);float b=length(p+t*d);return t<=0.?1.:smoothstep(.57,.90,b);}
 void main(){vec3 p=position;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
 float s=max(.25,-mv.z/scaleU);gl_PointSize=clamp((39.+26.*grain.y)*(1.+.85*grain.x)/s,1.15,27.);
 vec3 q=(modelMatrix*vec4(p,0.)).xyz/scaleU;
 float B=sun(q,blue),R=sun(q,red);
 tint=vec3(.19,.34,.52)*B+ao*vec3(.82,.32,.085)*R;
 opacity=(.062+.105*grain.y)*(1.-smoothstep(.45,1.,grain.x))*(.58+.42*abs(cos(grain.x*12.+grain.z*3.)));
 }`,fragmentShader:`varying vec3 tint;varying float opacity;
 void main(){vec2 d=2.*gl_PointCoord-1.;float r=dot(d,d);if(r>=1.)discard;gl_FragColor=vec4(tint,opacity*exp(-3.5*r)*(1.-r));`+end});
 const dust=new T.Points(grainGeo,dustMat);dust.name='Two active pits · stratified near-nucleus dust fans';group.add(dust);
 let mode=0,dead=false;const world=v(0,0,0);
 function update(){if(dead)return;body.getWorldPosition(world);uniforms.blue.value.copy(blue).sub(world).normalize();uniforms.red.value.copy(red).sub(world).normalize();}
 function getReadout(){if(dead)return null;return {mode,redFlux:uniforms.ao.value,blueFlux:1,grainCount:grainGeo.attributes.position.count,
    starSeparationDeg:uniforms.blue.value.angleTo(uniforms.red.value)*180/Math.PI,redDir:uniforms.red.value.toArray(),blueDir:uniforms.blue.value.toArray(),
    label:'虚构 · 双坑尘帘 / '+(mode?'隔离蓝星光':'双星合照')+' · 尘粒位置固定，红光贡献 '+(mode?'0%':'100%')};}
 function setMode(m){if(dead||![0,1].includes(m))return null;mode=m;uniforms.ao.value=1-m;return getReadout();}
 function dispose(){if(dead)return;dead=true;stock.visible=hidden;if(coma)coma.visible=comaVisible;group.removeFromParent();for(const a of [geo,coreMat,grainGeo,dustMat])a.dispose();owners.delete(body);}
 owners.add(body);update();return {update,getReadout,setMode,toggle:()=>setMode(1-mode),dispose};
}
