import {axes,MODES} from './model.js';
import {sampleSurface,microTerrain} from './terrain.js';

const vertex=`
attribute vec3 beforePos,beforeNormal,slipPos,slipNormal;
attribute vec3 shadows;
attribute float cover;
uniform float uOffsetStage;
varying vec3 vN,vP;
varying float vShade,vCover;
void main(){
 bool now=uOffsetStage>1.5,early=uOffsetStage<.5;
 vec3 p=now?position:(early?beforePos:slipPos);
 vN=now?normal:(early?beforeNormal:slipNormal);
 vP=normalize(p);
 vShade=now?shadows.z:(early?shadows.x:shadows.y);
 vCover=now?cover:0.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragment=`
varying vec3 vN,vP;
varying float vShade,vCover;
uniform sampler2D uStone;
uniform vec3 uLamp;
vec4 sampleRock(vec3 p,vec3 w){
 vec3 a=texture2D(uStone,p.yz).xyz-.5;
 vec3 b=texture2D(uStone,p.zx).xyz-.5;
 vec3 c=texture2D(uStone,p.xy).xyz-.5;
 return w.x*vec4(0.,a.xy,a.z)+w.y*vec4(b.y,0.,b.x,b.z)+w.z*vec4(c.xy,0.,c.z);
}
void main(){
 vec3 p=normalize(vP),w=p*p;w*=w;w/=dot(w,vec3(1.));
 vec4 a=sampleRock(p*.82+.38,w),b=sampleRock(p*3.19+.26,w),c=sampleRock(p*10.7-.15,w);
 vec3 n=normalize(vN+.71*a.xyz+.42*b.xyz+.26*c.xyz);
 float a0=texture2D(uStone,p.xy*.137+p.z*.061+.31).z;
 float mare=smoothstep(.17,.73,a0+.8*a.w+.24*b.w);
 vec3 colour=mix(vec3(.090,.080,.076),vec3(.308,.276,.235),mare);
 colour*=clamp(1.+.49*b.w+.49*c.w,.66,1.3)*(1.+.45*vCover);
 float mu=clamp(dot(n,uLamp),0.,1.);
 float slope=clamp(dot(p,uLamp)*6.+.42,0.,1.);
 float sunlight=1.17*pow(mu,.81)*vShade*slope;
 vec3 indirect=vec3(.030,.044,.075)*(.57+.43*max(0.,dot(p,vec3(.58,.77,.26))));
 gl_FragColor=vec4(colour*(sunlight*vec3(1.03,1.005,.98)+indirect),1.);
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
// Sample the actual displaced surface in the fixed, local light direction.
// This is a relief self-shadow approximation, not measured surface photometry.
function visibility(x,y,z,h,segments,bands,lamp){
 let light=1;
 for(let t=.015;t<.49;t=t*1.33+.004){
  const a=x+t*lamp.x,b=y+t*lamp.y,c=z+t*lamp.z,d=Math.sqrt(a*a+b*b+c*c);
  if(d>1.092)break;
  const u=(Math.atan2(c,-a)/(2*Math.PI)+1)%1*segments,v=Math.acos(b/d)/Math.PI*bands;
  const i=Math.floor(u),j=Math.min(bands-1,Math.floor(v)),f=u-i,g=v-j,k=j*(segments+1)+i;
  const h0=h[k]*(1-f)+h[k+1]*f,h1=h[k+segments+1]*(1-f)+h[k+segments+2]*f;
  light=Math.min(light,1-(h0*(1-g)+h1*g-d-.0015)*12/t);
  if(light<=0)return 0;
 }
 return light;
}
export function geometry(THREE,r,lamp,segments=344,bands=192){
 const g=new THREE.SphereGeometry(r,segments,bands),p=g.attributes.position;
 const fields=Array.from({length:3},()=>new Float32Array(p.count));
 const shadows=new Float32Array(3*p.count),cover=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
  const h=sampleSurface(p.getX(i)/r,p.getY(i)/r,p.getZ(i)/r);
  for(let j=0;j<3;j++)fields[j][i]=h[j];cover[i]=h[3];
 }
 for(const [j,field] of fields.entries()){
  const pos=p.clone();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)*field[i],y=p.getY(i)*field[i],z=p.getZ(i)*field[i];
   pos.setXYZ(i,x,y,z);
   shadows[3*i+j]=j>0 && z<.43*r ? shadows[3*i] : visibility(x/r,y/r,z/r,field,segments,bands,lamp);
  }
  g.setAttribute('position',pos);g.computeVertexNormals();sew(g.attributes.normal,segments,bands);
  if(j<2){
   g.setAttribute(j===0?'beforePos':'slipPos',pos);
   g.setAttribute(j===0?'beforeNormal':'slipNormal',g.attributes.normal.clone());
  }
 }
 g.setAttribute('shadows',new THREE.BufferAttribute(shadows,3));
 g.setAttribute('cover',new THREE.BufferAttribute(cover,1));
 g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),r*1.17);
 return g;
}
export function buildTidalOffset(THREE,spec,star){
 const group=new THREE.Group();group.position.set(...spec.pos);group.name='bh-moon-differential';
 const sun=star.clone().sub(group.position).normalize(),{x,y,z}=axes(THREE,sun);
 const lamp=new THREE.Vector3(sun.dot(x),sun.dot(y),sun.dot(z)).normalize();
 const stone=new THREE.DataTexture(microTerrain(),512,512,THREE.RGBAFormat);
 stone.wrapS=stone.wrapT=THREE.RepeatWrapping;
 stone.minFilter=THREE.LinearMipmapLinearFilter;stone.magFilter=THREE.LinearFilter;
 stone.generateMipmaps=true;stone.needsUpdate=true;
 const uniforms={uStone:{value:stone},uLamp:{value:lamp},uOffsetStage:{value:2}};
 const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms});
 mat.addEventListener('dispose',()=>stone.dispose());
 const body=new THREE.Mesh(geometry(THREE,spec.radius,lamp),mat);
 body.name='bh-moon-three-epochs';group.add(body);group.userData.planetBody=body;
 const basis=new THREE.Matrix4();
 const update=(_t,v)=>{const frame=axes(THREE,v);body.quaternion.setFromRotationMatrix(basis.makeBasis(frame.x,frame.y,frame.z));};
 update(0,sun);
 let mode='today';
 group.userData.tidalOffset={get mode(){return mode;},setMode(k){
  if(!Object.hasOwn(MODES,k))return false;
  mode=k;uniforms.uOffsetStage.value=MODES[k][2];return true;
 }};
 return {group,body,update};
}
