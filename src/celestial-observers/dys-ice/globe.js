import {axes,MODES,LAMP} from './model.js';
import {sample} from './terrain.js';
import {microTerrain} from '../bh-moon/terrain.js';

const vertex=`
attribute vec3 bareNormal,thinNormal,visibility;
attribute vec2 priorRadii,coverMaterial;
attribute float mineralTone;
uniform float uDepositStage;
varying vec3 vRock,vPoint;
varying float vTone,vShadow,vCover;
void main(){
 vPoint=normalize(position);
 vec3 surface=position;
 vRock=normal;
 vShadow=visibility.z;
 vCover=coverMaterial.y;
 if(uDepositStage<1.5){
   bool bare=uDepositStage<.5;
   surface=vPoint*(bare?priorRadii.x:priorRadii.y);
   vRock=bare?bareNormal:thinNormal;
   vShadow=bare?visibility.x:visibility.y;
   vCover=bare?0.:coverMaterial.x;
 }
 vTone=mineralTone;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
}`;
const fragment=`
uniform sampler2D uTexture;
uniform vec3 uDay;
varying vec3 vRock,vPoint;
varying float vTone,vShadow,vCover;
vec4 strata(vec3 p,vec3 w){
 vec3 a=texture2D(uTexture,p.yz).xyz-.5;
 vec3 b=texture2D(uTexture,p.zx).xyz-.5;
 vec3 c=texture2D(uTexture,p.xy).xyz-.5;
 return w.x*vec4(0.,a.xy,a.z)+w.y*vec4(b.y,0.,b.x,b.z)+w.z*vec4(c.xy,0.,c.z);
}
void main(){
 vec3 p=normalize(vPoint),w=p*p;
 w*=w;w/=dot(w,vec3(1.));
 vec4 a=strata(p*.92+.261,w),b=strata(p*3.12+.184,w),c=strata(p*11.15-.078,w);
 float frost=smoothstep(.19,.86,vTone+.24*a.w+.22*b.w+.12*c.w);
 float coat=smoothstep(.055,.91,vCover+.26*a.w+.17*b.w+.12*c.w);
 float flake=smoothstep(.32,.84,vTone+.32*a.w+.33*b.w+.24*c.w);
 vec3 n=normalize(vRock+(.48*a.xyz+.46*b.xyz+.36*c.xyz)*(1.-.59*coat));
 float detail=clamp(1.+.36*a.w+.29*b.w+.23*c.w,.51,1.48);
 vec3 frostalbedo=mix(vec3(.114,.153,.168),vec3(.493,.569,.602),frost);
 vec3 coveralbedo=mix(vec3(.042,.043,.047),vec3(.141,.108,.091),flake);
 vec3 albedo=mix(frostalbedo,coveralbedo,coat);
 float sunlit=pow(max(0.,dot(n,uDay)),.82)*vShadow*smoothstep(-.09,.086,dot(p,uDay));
 float ambient=.48+.52*clamp(dot(p,n),0.,1.);
 vec3 light=vec3(1.58,1.51,1.41)*sunlit+vec3(.086,.111,.150)*ambient;
 gl_FragColor=vec4(albedo*detail*light,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Sphere sampling concentrates resolution on the near-side field. The
// inverse map lets our low-incidence shadow rays use the displaced mesh.
const core=.402;
function grid(half,inner,angle){
 const values=Float64Array.from({length:half*2+1},(_,i)=>{
  const q=Math.abs(i-half);
  return Math.sign(i-half)*(q<=inner?q*core/inner:core+(q-inner)*(angle-core)/(half-inner));
 });
 const slope=inner/core,outer=(half-inner)/(angle-core);
 return {half,values,index(v){
  const q=Math.abs(v);
  return half+Math.sign(v)*(q<=core?q*slope:inner+(q-core)*outer);
 }};
}
const lon=grid(204,130,Math.PI),lat=grid(151,127,Math.PI*.5);
const cols=lon.half*2,rows=lat.half*2,stride=cols+1;
function direct(x,y,z,h,lamp){
 let light=1;
 if(x*lamp.x+y*lamp.y+z*lamp.z<-.095)return 0;
 for(let t=z>.85?.0048:.017;t<.60;t=t*1.27+.0032){
  const a=x+t*lamp.x,b=y+t*lamp.y,c=z+t*lamp.z,d=Math.sqrt(a*a+b*b+c*c);
  if(d>1.085)break;
  const u=lon.index(Math.atan2(a,c)),v=lat.index(-Math.asin(Math.max(-1,Math.min(1,b/d))));
  const i=Math.max(0,Math.min(cols-1,Math.floor(u))),j=Math.max(0,Math.min(rows-1,Math.floor(v)));
  const f=u-i,g=v-j,k=j*stride+i;
  const h0=h[k]*(1-f)+h[k+1]*f,h1=h[k+stride]*(1-f)+h[k+stride+1]*f;
  light=Math.min(light,1-(h0*(1-g)+h1*g-d-.00061)*24/t);
  if(light<=0)return 0;
 }
 return light;
}
function closeSeams(n){
 function avg(first,last,delta){
  let x=0,y=0,z=0;
  for(let i=first;i<=last;i+=delta){x+=n.getX(i);y+=n.getY(i);z+=n.getZ(i);}
  const d=Math.hypot(x,y,z)||1;
  for(let i=first;i<=last;i+=delta)n.setXYZ(i,x/d,y/d,z/d);
 }
 for(let j=0;j<=rows;j++)avg(j*stride,j*stride+cols,j===0||j===rows?1:cols);
}
export function geometry(T,r,day){
 const g=new T.SphereGeometry(1,cols,rows),directions=g.attributes.position,n=directions.count;
 const fields=Array.from({length:3},()=>new Float32Array(n));
 const radii=new Float32Array(2*n),tone=new Float32Array(n),cover=new Float32Array(2*n),shadows=new Float32Array(3*n);
 for(let j=0;j<=rows;j++){
  const phi=lat.values[j],rad=Math.cos(phi),y=-Math.sin(phi);
  for(let i=0;i<=cols;i++){
   const k=j*stride+i,x=rad*Math.sin(lon.values[i]),z=rad*Math.cos(lon.values[i]);
   directions.setXYZ(k,x,y,z);
   const [bare,thin,full,material,thinCoat,fullCoat]=sample(x,y,z);
   fields[0][k]=bare;fields[1][k]=thin;fields[2][k]=full;
   radii[2*k]=bare*r;radii[2*k+1]=thin*r;tone[k]=material;cover[2*k]=thinCoat;cover[2*k+1]=fullCoat;
  }
 }
 for(const [stage,field] of fields.entries()){
  const p=directions.clone();
  for(let i=0;i<n;i++){
   const x=p.getX(i)*field[i],y=p.getY(i)*field[i],z=p.getZ(i)*field[i];
   p.setXYZ(i,r*x,r*y,r*z);
   // Rays have positive Z and bounded length. Reuse on the far side only.
   shadows[3*i+stage]=stage>0&&z<.40 ? shadows[3*i] : direct(x,y,z,field,day);
  }
  g.setAttribute('position',p);g.computeVertexNormals();closeSeams(g.attributes.normal);
  if(stage<2)g.setAttribute(stage===0?'bareNormal':'thinNormal',g.attributes.normal.clone());
 }
 g.setAttribute('priorRadii',new T.BufferAttribute(radii,2));
 g.setAttribute('coverMaterial',new T.BufferAttribute(cover,2));
 g.setAttribute('visibility',new T.BufferAttribute(shadows,3));
 g.setAttribute('mineralTone',new T.BufferAttribute(tone,1));
 g.boundingSphere=new T.Sphere(new T.Vector3(),r*1.19);
 const k=lat.half*stride+lon.half;
 return {g,profiles:fields.map(f=>Array.from(f.subarray(k-100,k+101),x=>x-1))};
}
export function buildDarkDeposit(T,spec,star){
 const group=new T.Group();group.name='dys-ice-buried-ridges';group.position.set(...spec.pos);
 const sun=new T.Vector3(...LAMP).normalize(),tex=new T.DataTexture(microTerrain(),512,512,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const uniforms={uTexture:{value:tex},uDay:{value:sun},uDepositStage:{value:2}};
 const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms});
 material.addEventListener('dispose',()=>tex.dispose());
 const {g,profiles}=geometry(T,spec.radius,sun),body=new T.Mesh(g,material);
 group.add(body);group.userData.planetBody=body;
 const basis=new T.Matrix4();
 const update=(_,toward)=>{
  const {x,y,z}=axes(T,toward);
  body.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
 };
 update(0,star.clone().sub(group.position));
 let mode='covered';
 group.userData.darkDeposit={
  profiles,
  get mode(){return mode;},
  setMode(k){
   if(!Object.hasOwn(MODES,k))return false;
   mode=k;uniforms.uDepositStage.value=MODES[k][2];return true;
  },
 };
 return {group,body,update};
}
