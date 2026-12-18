import * as T from 'three';
import {point} from './flow.mjs';
const v=(x,y,z)=>new T.Vector3(x,y,z);
const pockets=[v(.78,.16,-.61),v(.45,-.63,-.60),v(.63,.66,-.40)].map(p=>p.normalize());
const arcs=[-.17,-.80,.68];
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
// Irregular, interrupted scarp benches. Domains overlap instead of striping a whole latitude.
function geology(p){
 const {x,y,z}=p, tilt=.25*x-.14*z+.14*Math.sin(4.8*x+2.4*z)+.037*Math.cos(12*z-4*x);
 let steps=0, scarp=0;
 for(const [h,k,a,b] of [[-.48,.115,1.15,-.2],[-.17,.076,-.7,1.1],[.29,.15,.4,2.7],[.56,.07,2.3,-.8]]){
 const off=y+tilt-h+.065*Math.sin(5*x+a+3*z), gate=ss(-.54,.62,Math.sin(2.7*x+a)*.8+Math.cos(4.3*z+b)*.66);
 steps+=k*gate*(ss(-.12,.06,off)-ss(.065,.42,off));scarp+=gate*Math.exp(-((off+.052)**2)/.0024);
 }
 const pits=pockets.map((d,i)=>Math.exp(-p.distanceToSquared(d)/([.048,.033,.039][i])));return {steps,scarp,pit:Math.max(...pits)};
}
export function nucleus(core,radius){
 const g=core.geometry.clone(),pos=g.attributes.position, c=[],p=v(0,0,0),n=v(0,0,0);
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i);n.copy(p).normalize();const {steps,scarp,pit}=geology(n);p.multiplyScalar(1+steps*.29-.067*pit);pos.setXYZ(i,p.x,p.y,p.z);c.push(steps,scarp,pit);}
 g.computeVertexNormals();g.computeBoundingSphere();g.setAttribute('bed',new T.Float32BufferAttribute(c,3));
 const light=core.material.uniforms?.uLight?.value?.clone()??v(.3,.7,-.5);
 const mat=new T.ShaderMaterial({uniforms:{sun:{value:light},rad:{value:radius}},
 vertexShader:`varying vec3 q,n,b;attribute vec3 bed;varying vec3 viewSun;uniform vec3 sun;uniform float rad;
 void main(){q=position/rad;n=normalMatrix*normal;b=bed;viewSun=(viewMatrix*vec4(sun,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 q,n,b,viewSun;
 float h(vec3 q){q=fract(q*.1031);q+=dot(q,q.yxz+33.33);return fract((q.x+q.y)*q.z);}
 float f(vec3 p){vec3 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),t.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),t.x),t.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),t.x),mix(h(i+vec3(0,1,1)),h(i+1.),t.x),t.y),t.z);}
 void main(){float a=f(q*9.),m=f(q*31.+2.*a),grain=f(q*93.+m);
 float lit=max(0.,dot(normalize(n),normalize(viewSun))),occ=clamp(1.-.42*b.y-.49*b.z,.38,1.);
 vec3 c=mix(vec3(.053,.050,.047),vec3(.19,.176,.158),smoothstep(.22,.83,.50*a+.35*m+.15*grain)+min(.12,b.x));
 c=mix(c,vec3(.34,.365,.36),.64*smoothstep(.55,.83,m+.18*b.x)*smoothstep(.49,.70,a));
 gl_FragColor=vec4(c*occ*(.59+.98*lit)*(.89+.2*grain),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});return {g,mat};
}
// Sample the actual triangle surface, not the reference ellipsoid; store roots in core local space.
export function ventRoots(core){
 core.geometry.computeBoundingSphere();const max=core.geometry.boundingSphere.radius*2.2;
 const temp=new T.Mesh(core.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));temp.updateMatrixWorld();const ray=new T.Raycaster();
 try{return pockets.map(dir=>{ray.set(dir.clone().multiplyScalar(max),dir.clone().negate());const hit=ray.intersectObject(temp,false)[0];if(!hit)throw Error('No nucleus at vent');return hit.point;});}finally{temp.material.dispose();}
}
export function emission(core,ion,dust,radius){
 const roots=ventRoots(core),ends=arcs.map(t=>new T.Vector3(...point(0,t,-.06)).multiplyScalar(1.35*radius)),kinds=[],uv=[],zones=[],pos=[];
 let seed=918323;const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 // Finite grain clouds: lofted local vents; separated blue filaments; a broader,
 // asymmetric down-wind sheet. No luminous cylindrical stock cone underneath.
 for(let k=0;k<3;k++)for(let i=0;i<[3100,5700,11700][k];i++){
  const id=i%3,u=rand(),a=(rand()+rand()+rand()-1.5),b=(rand()+rand()+rand()-1.5),f=(k===1?i%5:i%4);
  pos.push(0,0,0);kinds.push(k,id,f);uv.push(u,a,b);zones.push(rand(),rand());
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('kind',new T.Float32BufferAttribute(kinds,3));g.setAttribute('track',new T.Float32BufferAttribute(uv,3));g.setAttribute('seed',new T.Float32BufferAttribute(zones,2));
 const uniforms={roots:{value:roots.map(()=>new T.Vector3())},normalOut:{value:roots.map(()=>new T.Vector3())},ends:{value:ends},away:{value:v(0,0,1)},dustDir:{value:v(0,0,1)},R:{value:radius},age:{value:1},tailR:{value:(ion.geometry.parameters.height||radius*19)/radius}};
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,vertexShader:`
 attribute vec3 kind,track;attribute vec2 seed;uniform vec3 roots[3],ends[3],normalOut[3],away,dustDir;uniform float R,age,tailR;varying vec3 pigment;varying float alpha;
 void main(){int k=int(kind.y+.1);float u=track.x;vec3 root=roots[k],end=ends[k]*age;vec3 dx=normalize(end-root);vec3 s=normalize(cross(dx,vec3(.03,1.,.04))),v=cross(dx,s);vec3 p;float size;
 if(kind.x<.5){float spread=.009+pow(u,1.3)*(.095+.048*kind.y);float t=1.-u;
 p=t*t*t*root+3.*t*t*u*(root+normalOut[k]*R*.43)+3.*t*u*u*(end-dx*R*.42+v*(kind.y-1.)*R*.18)+u*u*u*end;
 p+=R*spread*(s*track.y+v*track.z);size=R*(.026+.167*u)*(.65+.77*seed.x);
 pigment=mix(vec3(.57,.43,.31),vec3(.70,.64,.55),u*.65+seed.y*.25);
 alpha=(.107-.064*u)*(.84-.15*kind.y)*(.50+ .50*seed.y)*(1.-.55*smoothstep(.80,1.,u));}
 else{bool ions=kind.x<1.5;vec3 d=ions?away:dustDir;
 vec3 a=normalize(cross(d,vec3(.04,1.,.02))), b=cross(d,a);float j=kind.z-2.;
 float ease=smoothstep(0.,.41,u);
 // Ion filaments collimate anti-sunward. Dust turns to one side and spreads
 // unevenly in the orbital plane; different launch lanes diverge gradually.
 if(ions){
 vec3 origin=mix(root,end,.38);p=mix(origin,vec3(0.),ease)+d*R*(.35+tailR*u)+R*a*((j*.20+.075*track.y)*(1.+2.0*u)+.1*sin(9.*u+j))+R*b*((.085*track.z+.1*cos(6.*u+j*1.3))*(1.+u));
 size=R*(.11+.30*u)*(.75+.55*seed.x);pigment=mix(vec3(.14,.35,.52),vec3(.39,.63,.78),seed.y);
 alpha=.066*(.6+.4*seed.x)*pow(1.-u,1.05)*smoothstep(0.,.06,u);
 }else{
 p=mix(end,vec3(0.),ease)+d*R*(.13+tailR*.77*u);
 p+=R*a*((3.9+.20*tailR)*pow(u,1.56)+(j*.28+.52*track.y)*(.19+4.8*u)+.42*u*sin(8.*u+j))
    +R*b*((.64*track.z+.18*j)*(.22+3.1*u)-8.5*u*u);
 size=R*(.18+.53*u)*(.64+.85*seed.x);pigment=mix(vec3(.36,.285,.207),vec3(.64,.56,.42),seed.y);
 alpha=.042*pow(1.-u,1.42)*(.60+.40*seed.x);}
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(780.*size/max(.1,-mv.z),1.2,43.);
 }`,fragmentShader:`varying vec3 pigment;varying float alpha;void main(){float d=dot(gl_PointCoord-.5,gl_PointCoord-.5)*4.;if(d>=1.)discard;gl_FragColor=vec4(pigment,alpha*exp(-2.7*d)*(1.-smoothstep(.55,1.,d)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const obj=new T.Points(g,mat);obj.frustumCulled=false;obj.renderOrder=4;
 const sync=()=>{core.updateMatrix();roots.forEach((r,i)=>{uniforms.roots.value[i].copy(r).applyMatrix4(core.matrix);uniforms.normalOut.value[i].copy(r).normalize().applyQuaternion(core.quaternion);});
 uniforms.away.value.set(0,0,1).applyQuaternion(ion.quaternion);uniforms.dustDir.value.set(0,0,1).applyQuaternion(dust.quaternion);};
 sync();return {obj,sync,uniforms};
}
