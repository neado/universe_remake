import {axes,MODES} from './model.js';
import {sampleSurface} from './terrain.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
const vertex=`
attribute vec3 bulkPos, bulkNormal;
attribute float bowl;
varying vec3 vN,vP,vEye;
varying float vBowl;
uniform float uRelief;
void main(){
 vec3 p=mix(bulkPos,position,uRelief);
 vec3 n=normalize(mix(bulkNormal,normal,uRelief));
 vec4 wp=modelMatrix*vec4(p,1.);
 mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 vec3 toEye=cameraPosition-wp.xyz;
 vEye=vec3(dot(toEye,basis[0]),dot(toEye,basis[1]),dot(toEye,basis[2]));
 vN=n;vP=normalize(bulkPos);vBowl=bowl;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const fragment=`
${ARTISAN_DETAIL_GLSL}
varying vec3 vN,vP,vEye;
varying float vBowl;
uniform vec3 uLamp;
uniform float uRelief;
void main(){
 vec3 p=normalize(vP), baseN=normalize(vN), eye=normalize(vEye), L=normalize(uLamp);
 vec3 t1=normalize(cross(abs(p.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),p)), t2=cross(p,t1);
 vec3 mGrad=artMicroGrad(p,t1,t2);
 vec3 n=normalize(baseN-mGrad*(.62*uRelief));

 float fold=artStone(p*6.2+artWarp(p)*1.8);
 float chip=artN3(p*52.)-.5, micro=artN3(p*158.)-.5;
 // 火山灰玄武岩 + 暖铜赤铁矿带 + 亮银硅酸盐溅射层（呼应船底座强蓝星光）
 vec3 basalt=vec3(.062,.058,.068);
 vec3 ochre=vec3(.34,.22,.16);
 vec3 silver=vec3(.64,.62,.60);
 vec3 c=mix(basalt,ochre,smoothstep(.20,.78,fold+.22*chip));
 c=mix(c,silver,smoothstep(.54,.92,fold+vBowl*4.5)*.62);
 c*=.88+.22*chip+.12*micro;

 float mu=dot(baseN,L);
 float lit=mix(max(0.,mu),max(0.,dot(n,L)),.78)*smoothstep(-.12,.16,mu);
 vec3 H=normalize(L+eye);
 float spec=pow(max(0.,dot(n,H)),26.)*smoothstep(.35,.85,fold)*lit*.34;
 float viewZ=clamp(dot(baseN,eye),0.,1.);
 float rim=pow(1.-viewZ,3.1);
 vec3 tint=mix(vec3(1.12,.86,.68),vec3(.96,1.06,1.18),clamp(mu+.18,0.,1.));
 vec3 fill=vec3(.042,.075,.135)*(.34+.66*clamp(dot(n,-L),0.,1.));
 vec3 col=c*(fill+tint*pow(lit,.84)*1.28)+vec3(.76,.88,1.0)*spec;
 col+=vec3(.36,.72,1.0)*rim*(.05+.42*smoothstep(-.22,.46,mu));
 col+=vec3(.90,.54,.28)*rim*(.02+.22*lit);
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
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
