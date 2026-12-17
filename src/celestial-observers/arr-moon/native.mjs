import {SphereGeometry, Float32BufferAttribute, ShaderMaterial, Vector3} from 'three';
export const id='arr-moon',route='deep-approach:arr-moon',system='arrakis-dune';
const owners=new WeakSet(),TAU=Math.PI*2;
// Chordal distances avoid seams at longitude wrap and polar singularities.
const impacts=Array.from({length:103},(_,i)=>{
 const y=1-2*(i+.5)/103,az=i*2.39996323+.25*Math.sin(i*4.7),q=Math.sqrt(1-y*y),n=new Vector3(q*Math.cos(az),y,q*Math.sin(az)),u=new Vector3(0,1,0).cross(n).normalize(),v=n.clone().cross(u);
 return {n,u,v,r:i%7===1?.18+.09*(.5+.5*Math.cos(4*i)):.035+.105*(.5+.5*Math.sin(18.32*i))**2,seed:i*.743};
});
const sq=x=>x*x;
export function relief(x,y,z){
 let h=.004*Math.sin(9*x+5*y)*Math.sin(17*z-8*x)+.002*Math.cos(34*x+19*z)*Math.sin(21*y),e=0,w=0,silt=0;
 for(const {n,u,v,r,seed} of impacts){
  const dp=x*n.x+y*n.y+z*n.z,dd=2*(1-dp);if(dd>sq(3.85*r))continue;
  const a=Math.atan2(x*v.x+y*v.y+z*v.z,x*u.x+y*u.y+z*u.z),t=Math.sqrt(Math.max(0,dd))/r*(1+.055*Math.cos(3*a+seed)+.026*Math.sin(7*a+seed));
  if(t<1.7){const floor=Math.max(0,1-t*t),rim=Math.exp(-sq((t-.99)/.137)),peak=Math.exp(-sq(t/.15));
   h+=r*(-.245*floor+.123*rim+.078*peak*(r>.15));w=Math.max(w,rim);silt=Math.max(silt,floor*floor);}
  // Asymmetric radial tongues, feathered along transport direction. They
  // modify reflectance only; the underlying impact topography stays fixed.
  if(t>.78&&r>.095){const angle=a+.037*Math.sin(2.1*t+seed)+.05*Math.sin(4*a);
   const spoke=Math.pow(.5+.5*Math.cos(13*angle+1.8*Math.sin(3*angle+seed)+seed),5);
   const splinter=Math.pow(.5+.5*Math.sin(27*angle+seed),9);
   e=Math.max(e,Math.min(1,(.21+spoke+.47*splinter)*Math.exp(-1.1*Math.max(0,t-.98))*Math.min(1,(t-.78)*7)));}
 }
 return [h,e,w,silt];
}
export function buildTerrain(radius){
 const g=new SphereGeometry(radius,256,156),pos=g.attributes.position,attr=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){const n=new Vector3().fromBufferAttribute(pos,i).normalize(),[h,e,w,s]=relief(n.x,n.y,n.z);pos.setXYZ(i,...n.multiplyScalar(radius*(1+h)).toArray());attr.set([e,w,s],3*i);}
 g.setAttribute('facies',new Float32BufferAttribute(attr,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
const vs=`attribute vec3 facies; varying vec3 F,N,Q;void main(){F=facies;Q=normalize(position);N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fs=`varying vec3 F,N,Q;uniform vec3 sun;uniform float exposure;
 float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.61,.47));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}
 void main(){vec3 p=normalize(Q);float macro=noise(p*4.8),bed=noise(p*19.+macro*1.7),chips=noise(p*105.),grain=noise(p*490.);
 vec3 oxide=mix(vec3(.091,.042,.030),vec3(.54,.285,.159),.49*macro+.39*bed+.12*chips);
 oxide=mix(oxide,vec3(.145,.106,.094),.58*F.z);oxide*=.70+.46*chips+.2*grain;
 float ray=clamp(F.x*(.76+.36*bed+.22*chips),0.,1.);
 vec3 rock=mix(oxide,vec3(.84,.71,.53)*(.52+.53*chips+.13*grain),exposure*ray);
 float l=dot(normalize(N),normalize(sun)); vec3 cold=vec3(.116,.161,.203),light=vec3(1.28,1.13,.94);
 gl_FragColor=vec4(rock*(cold+light*pow(max(l,0.),.72))*(.89+.19*F.y),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
export function createNativeEffect({body,id:bodyId,route:rr,systemId,radius}={}){
 const globe=body?.userData?.planetBody;if(bodyId!==id||rr!==route||systemId!==system||!globe?.isMesh||!Number.isFinite(radius)||radius<=0||owners.has(globe))return null;
 const geometry=buildTerrain(radius),stockG=globe.geometry,stockM=globe.material,light=stockM?.uniforms?.uLight;
 const mat=new ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{sun:light??{value:new Vector3(-.92,.1,-.36).normalize()},exposure:{value:.96}}});
 globe.geometry=geometry;globe.material=mat;owners.add(globe);let mode=0,disposed=false;
 function getReadout(){return {mode,ejectaContrast:mat.uniforms.exposure.value,vertices:geometry.attributes.position.count,label:'赤岩陨坑卫星 · 抛射纹 '+(mode?'成熟风化层':'新鲜浅色碎屑')+' · 对照推演'};}
 function setMode(n){if(disposed||![0,1].includes(n))return false;mode=n;mat.uniforms.exposure.value=n ? .09 : .96;return true;}
 return {getReadout,setMode,toggle:()=>setMode(1-mode),update(){},dispose(){if(disposed)return;disposed=true;globe.geometry=stockG;globe.material=stockM;owners.delete(globe);geometry.dispose();mat.dispose();}};
}
