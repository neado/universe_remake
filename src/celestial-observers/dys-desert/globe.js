import {YAW,MODES,LAMP} from './model.js';
import {sample} from './terrain.js';
import {microTerrain} from '../bh-moon/terrain.js';

const vertex=`
attribute vec3 basementNormal,westNormal,visibility;
attribute vec2 priorRadii;
attribute float mineralTone;
uniform float uRunoutLayer;
varying vec3 vRock,vPoint,vEye;
varying float vTone,vShadow,vDepth,vRadius;
void main(){
 vPoint=normalize(position);
 vec3 surface=position;
 vRock=normal;
 vShadow=visibility.z;
 if(uRunoutLayer<1.5){
   bool basement=uRunoutLayer<.5;
   surface=vPoint*(basement?priorRadii.x:priorRadii.y);
   vRock=basement?basementNormal:westNormal;
   vShadow=basement?visibility.x:visibility.y;
 }
 vDepth=(length(surface)-priorRadii.x)/13.;vRadius=length(surface)/13.;
 vEye=normalize(normalMatrix*vPoint);
 vTone=mineralTone;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
}`;
const fragment=`
uniform sampler2D uTexture;
uniform float uPeak;
uniform float uRunoutLayer;
uniform vec3 uSlideDay;
uniform float uSlideLock;
varying vec3 vRock,vPoint,vEye;
varying float vTone,vShadow,vDepth,vRadius;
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

 float sand=smoothstep(.04,.94,vTone+.23*a.w+.24*b.w+.15*c.w);
 float deposit=smoothstep(.0005,.014,vDepth);
 vec3 n=normalize(vRock+.46*a.xyz+.42*b.xyz+.44*c.xyz);
 float detail=clamp(1.+.50*a.w+.48*b.w+.45*c.w,.41,1.74);
 vec3 bronze=mix(vec3(.112,.045,.032),vec3(.534,.219,.076),sand);
 vec3 gravel=mix(vec3(.221,.108,.056),vec3(.596,.357,.176),sand);
 float cuts=(1.-smoothstep(.53,.91,dot(n,p)))*smoothstep(.919,.955,vRadius);
 float bands=.56+.44*sin(648.*vRadius+4.9*a.w+7.1*p.x+2.1*c.w);
 vec3 albedo=mix(bronze,gravel,deposit)*(1.+cuts*(.18-.42*bands));
 float incidence=dot(p,uSlideDay);
 float sunlit=pow(max(0.,dot(n,uSlideDay)),.88)*mix(1.,vShadow,uSlideLock)*smoothstep(-.08,.075,incidence);
 float ambient=.45+.55*clamp(dot(p,n),0.,1.);
 vec3 light=vec3(1.44,1.36,1.21)*sunlit+vec3(.16,.148,.151)*ambient;
 float limb=pow(1.-abs(dot(normalize(vEye),vec3(0.,0.,1.))),4.);
 gl_FragColor=vec4(albedo*detail*light+limb*max(0.,incidence)*vec3(.116,.052,.021),1.);
 if(uRunoutLayer>2.5){
   // Scale by the real maximum of the displaced grid; not an albedo filter.
   float h=clamp(vDepth/uPeak,0.,1.);
   vec3 base=vec3(.042,.076,.116)*detail*(.27+sunlit);
   vec3 warm=mix(vec3(.28,.033,.11),vec3(.95,.26,.043),smoothstep(.02,.65,h));
   vec3 heat=mix(warm,vec3(1.,.96,.68),smoothstep(.58,.99,h));
   gl_FragColor.rgb=mix(base,heat,smoothstep(0.,.086,h));
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Sphere sampling concentrates resolution on the equatorial canyon. The
// inverse map lets our low-incidence shadow rays use the displaced mesh.
const core=.391;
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
const lon=grid(228,149,Math.PI),lat=grid(160,129,Math.PI*.5);
const cols=lon.half*2,rows=lat.half*2,stride=cols+1;
function direct(x,y,z,h,lamp){
 let light=1;
 if(x*lamp.x+y*lamp.y+z*lamp.z<-.095)return 0;
 for(let t=z>.88?.006:.023;t<.60;t=t*1.27+.0032){
  const a=x+t*lamp.x,b=y+t*lamp.y,c=z+t*lamp.z,d=Math.sqrt(a*a+b*b+c*c);
  if(d>1.085)break;
  const u=lon.index(Math.atan2(a,c)),v=lat.index(-Math.asin(Math.max(-1,Math.min(1,b/d))));
  const i=Math.max(0,Math.min(cols-1,Math.floor(u))),j=Math.max(0,Math.min(rows-1,Math.floor(v)));
  const f=u-i,g=v-j,k=j*stride+i;
  const h0=h[k]*(1-f)+h[k+1]*f,h1=h[k+stride]*(1-f)+h[k+stride+1]*f;
  light=Math.min(light,1-(h0*(1-g)+h1*g-d-.00074)*16/t);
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
 const radii=new Float32Array(2*n),tone=new Float32Array(n),shadows=new Float32Array(3*n);
 for(let j=0;j<=rows;j++){
  const phi=lat.values[j],rad=Math.cos(phi),y=-Math.sin(phi);
  for(let i=0;i<=cols;i++){
   const k=j*stride+i,x=rad*Math.sin(lon.values[i]),z=rad*Math.cos(lon.values[i]);
   directions.setXYZ(k,x,y,z);
   const [basement,west,both,material]=sample(x,y,z);
   fields[0][k]=basement;fields[1][k]=west;fields[2][k]=both;
   radii[2*k]=basement*r;radii[2*k+1]=west*r;tone[k]=material;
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
  if(stage<2)g.setAttribute(stage===0?'basementNormal':'westNormal',g.attributes.normal.clone());
 }
 g.setAttribute('priorRadii',new T.BufferAttribute(radii,2));
 g.setAttribute('visibility',new T.BufferAttribute(shadows,3));
 g.setAttribute('mineralTone',new T.BufferAttribute(tone,1));
 g.boundingSphere=new T.Sphere(new T.Vector3(),r*1.19);
 const k=lat.half*stride+lon.half;
 let peak=0;
 for(let i=0;i<n;i++)peak=Math.max(peak,fields[2][i]-fields[0][i]);
 return {g,peak,profiles:fields.map(f=>Array.from(f.subarray(k-125,k+126),x=>x-1))};
}
export function buildSlideRunout(T,spec,star){
 const group=new T.Group();group.name='dys-desert-bifurcated-runout';group.position.set(...spec.pos);
 const sun=new T.Vector3(...LAMP).normalize(),tex=new T.DataTexture(microTerrain(),512,512,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const uniforms={uTexture:{value:tex},uSlideDay:{value:sun.clone()},uSlideLock:{value:0},uRunoutLayer:{value:2}};
 const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms});
 material.addEventListener('dispose',()=>tex.dispose());
 const {g,profiles,peak}=geometry(T,spec.radius,sun),body=new T.Mesh(g,material);
 uniforms.uPeak={value:peak};
 group.add(body);group.userData.planetBody=body;

 body.rotation.y=YAW;
 const inv=body.quaternion.clone().invert();
 const live=new T.Vector3();
 const update=(_,toward)=>{
  live.copy(toward).normalize().applyQuaternion(inv);
  if(!uniforms.uSlideLock.value)uniforms.uSlideDay.value.copy(live);
 };
 update(0,star.clone().sub(group.position));
 let mode='both';
 group.userData.slideRunout={
  profiles,peak,
  lock(fixed){
   uniforms.uSlideLock.value=fixed?1:0;
   uniforms.uSlideDay.value.copy(fixed?sun:live);
  },
  get mode(){return mode;},
  setMode(k){
   if(!Object.hasOwn(MODES,k))return false;
   mode=k;uniforms.uRunoutLayer.value=MODES[k][2];return true;
  },
 };
 return {group,body,update};
}
