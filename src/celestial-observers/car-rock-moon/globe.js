import {axes,MODES} from './model.js';
import {sampleSurface} from './terrain.js';
const vertex=`
attribute vec3 bulkPos, bulkNormal;
attribute float bowl;
varying vec3 vN,vP;
varying float vBowl;
uniform float uRelief;
void main(){
 vec3 p=mix(bulkPos,position,uRelief);
 vec3 n=normalize(mix(bulkNormal,normal,uRelief));
 vN=n;vP=normalize(bulkPos);vBowl=bowl;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragment=`
varying vec3 vN,vP;
varying float vBowl;
uniform vec3 uLamp;
uniform float uRelief;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float m(vec3 q){
 vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
 vec3 p=normalize(vP),n=normalize(vN);
 float low=m(9.0*p+8.0), chip=m(47.*p-5.), micro=m(139.*p+1.);
 // Keep reflectance spatially registered. Only the model geometry changes.
 float gray=.55*low+.29*chip+.16*micro;
 vec3 c=mix(vec3(.129,.116,.101),vec3(.378,.356,.325),gray);
 float pitTone=0.92 + 0.08*smoothstep(.005,.070,vBowl);
 float lit=max(dot(n,uLamp),0.);
 float diffuse=.020+.97*pow(lit,.88);
 float fine=mix(.929,1.069,chip+.25*(micro-.5));
 vec3 tint=mix(vec3(.71,.76,.83),vec3(1.07,1.022,.96),sqrt(lit));
 gl_FragColor=vec4(c*tint*diffuse*fine*pitTone,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function sew(a,segments,bands){
 const n=a.array,tmp=[0,0,0]; const avg=(xs)=>{
  tmp.fill(0);for(const x of xs)for(let k=0;k<3;k++)tmp[k]+=n[3*x+k];
  const len=Math.hypot(...tmp)||1;
  for(const x of xs)for(let k=0;k<3;k++)n[3*x+k]=tmp[k]/len;
 };
 for(let row=1;row<bands;row++){const f=row*(segments+1);avg([f,f+segments]);}
 for(const row of [0,bands])avg(Array.from({length:segments+1},(_,i)=>row*(segments+1)+i));
}
export function geometry(THREE,r,segments=176,bands=112){
 const g=new THREE.SphereGeometry(r,segments,bands),p=g.attributes.position;
 const base=new Float32Array(p.array.length),shape=new Float32Array(p.array.length),depth=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/r,y=p.getY(i)/r,z=p.getZ(i)/r, v=sampleSurface(x,y,z);
  for(let j=0;j<3;j++){base[3*i+j]=v.bulk[j]*r;shape[3*i+j]=v.relief[j]*r;}
  depth[i]=v.hollow;
 }
 const B=new THREE.BufferAttribute(base,3),S=new THREE.BufferAttribute(shape,3);
 g.setAttribute('position',B);g.computeVertexNormals();sew(g.attributes.normal,segments,bands);
 const N=g.attributes.normal.clone(); g.setAttribute('position',S);g.computeVertexNormals();sew(g.attributes.normal,segments,bands);
 g.setAttribute('bulkPos',B);g.setAttribute('bulkNormal',N);g.setAttribute('bowl',new THREE.BufferAttribute(depth,1));
 g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),r*1.42);
 return g;
}
export function buildCassiniAsh(THREE,spec,star){
 const group=new THREE.Group();group.position.set(...spec.pos);group.name='cassini-ash-natural-moon';
 const uniforms={uLamp:{value:new THREE.Vector3(0,0,1)},uRelief:{value:1}};
 const body=new THREE.Mesh(geometry(THREE,spec.radius),new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms}));
 body.name='cassini-ash-registered-relief';group.add(body);group.userData.planetBody=body;
 const basis=new THREE.Matrix4();const update=(_t,v)=>{const {x,y,z}=axes(THREE,v);body.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));};
 update(0,star.clone().sub(group.position));
 const a=12*Math.PI/180;
 let mode='natural';
 group.userData.cassiniAsh={get mode(){return mode;},setMode(k){
  if(!Object.hasOwn(MODES,k))return false;
  mode=k;uniforms.uRelief.value=k==='smooth'?0:1;
  if(k==='natural')uniforms.uLamp.value.set(0,0,1);
  else uniforms.uLamp.value.set(-Math.cos(a)*.957,Math.cos(a)*.290,Math.sin(a)).normalize();
  return true;
 }};
 return {group,body,update};
}
