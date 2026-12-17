import {axes,MODES,LAMP} from './model.js';
import {sample} from './terrain.js';
import {microTerrain} from '../bh-moon/terrain.js';

const vertex=`
attribute vec3 oldNormal;
attribute vec4 oldAndNew; // old radius, signed boundary, direct light in each state
attribute float mineralTone;
uniform float uMareLayer;
varying vec3 vRock,vPoint;
varying float vMaterial,vTone,vShadow;
void main(){
 bool filled=uMareLayer>.5;
 vPoint=normalize(position);
 vec3 surface=filled?position:vPoint*oldAndNew.x;
 vRock=filled?normal:oldNormal;
 vMaterial=filled?oldAndNew.y:0.;
 vTone=mineralTone;
 vShadow=filled?oldAndNew.w:oldAndNew.z;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
}`;
const fragment=`
uniform sampler2D uTexture;
uniform vec3 uDay;
uniform float uMareLayer;
varying vec3 vRock,vPoint;
varying float vMaterial,vTone,vShadow;
vec4 strata(vec3 p,vec3 w){
 vec3 a=texture2D(uTexture,p.yz).xyz-.5;
 vec3 b=texture2D(uTexture,p.zx).xyz-.5;
 vec3 c=texture2D(uTexture,p.xy).xyz-.5;
 return w.x*vec4(0.,a.xy,a.z)+w.y*vec4(b.y,0.,b.x,b.z)+w.z*vec4(c.xy,0.,c.z);
}
void main(){
 vec3 p=normalize(vPoint),w=p*p;
 w*=w;w/=dot(w,vec3(1.));
 vec4 a=strata(p*.85+.473,w),b=strata(p*2.87+.246,w),c=strata(p*8.3-.07,w);
 float mare=smoothstep(.33,.71,vMaterial+.42*a.w+.25*b.w+.08*c.w);
 float iron=smoothstep(.12,.99,vTone+.23*a.w+.16*b.w);
 vec3 n=normalize(vRock+(.69*a.xyz+.58*b.xyz+.50*c.xyz)*(1.-.50*mare));
 float textureDetail=clamp(1.+.46*a.w+.41*b.w+.36*c.w,.57,1.62);
 vec3 rock=mix(vec3(.089,.083,.073),vec3(.358,.319,.267),iron);
 vec3 flow=mix(vec3(.034,.044,.052),vec3(.108,.115,.126),iron);
 float mu=max(0.,dot(n,uDay));
 float lambert=pow(mu,.84)*vShadow*smoothstep(-.092,.105,dot(p,uDay));
 float skylit=.5+.5*clamp(dot(p,n),0.,1.);
 vec3 direct=vec3(1.59,1.51,1.41)*lambert;
 vec3 ambient=vec3(.056,.077,.125)*skylit;
 vec3 color=mix(rock,flow,mare)*textureDetail*(direct+ambient);
 // Material labels remove light and shadow. The unit comes from radial
 // thickness and therefore never depends on a darkness threshold.
 if(abs(uMareLayer-1.)<.4){
   vec3 label=mix(vec3(.38,.21,.107),vec3(.055,.187,.265),mare);
   color=label*mix(.74,1.16,iron)*mix(.77,textureDetail,.38);
 }
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Spend extra angular resolution on the crossing but never detach the
// local elevation patch from the global sphere. Indexing inverts the map.
const core=.48;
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
const lon=grid(202,106,Math.PI),lat=grid(138,103,Math.PI*.5);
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
 const g=new T.SphereGeometry(1,cols,rows),directions=g.attributes.position;
 const old=new Float32Array(directions.count),now=new Float32Array(directions.count);
 const data=new Float32Array(4*directions.count),tone=new Float32Array(directions.count);
 for(let j=0;j<=rows;j++){
  const phi=lat.values[j],rad=Math.cos(phi),y=-Math.sin(phi);
  for(let i=0;i<=cols;i++){
   const k=j*stride+i,x=rad*Math.sin(lon.values[i]),z=rad*Math.cos(lon.values[i]);
   directions.setXYZ(k,x,y,z);
   const [bed,mare,,facies,boundary]=sample(x,y,z);
   old[k]=bed;now[k]=mare;data[4*k]=bed*r;data[4*k+1]=boundary;tone[k]=facies;
  }
 }
 for(const field of [old,now]){
  const p=directions.clone();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)*field[i],y=p.getY(i)*field[i],z=p.getZ(i)*field[i];
   p.setXYZ(i,r*x,r*y,r*z);
   data[4*i+(field===old?2:3)]=field===now&&z<.30?data[4*i+2]:direct(x,y,z,field,day);
  }
  g.setAttribute('position',p);g.computeVertexNormals();closeSeams(g.attributes.normal);
  if(field===old)g.setAttribute('oldNormal',g.attributes.normal.clone());
 }
 g.setAttribute('oldAndNew',new T.BufferAttribute(data,4));
 g.setAttribute('mineralTone',new T.BufferAttribute(tone,1));
 g.boundingSphere=new T.Sphere(new T.Vector3(),r*1.19);
 // A true parallel through the low breach and the buried satellite pit.
 const k=Math.round(lat.index(.079))*stride+lon.half;
 const profile=f=>Array.from(f.subarray(k-89,k+90),x=>x-1);
 return {g,profiles:[profile(old),profile(now)]};
}
export function buildMareBreach(T,spec,star){
 const group=new T.Group();group.name='bin-moon-breached-rim';group.position.set(...spec.pos);
 const sun=new T.Vector3(...LAMP).normalize(),tex=new T.DataTexture(microTerrain(),512,512,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const uniforms={uTexture:{value:tex},uDay:{value:sun},uMareLayer:{value:2}};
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
 let mode='mare';
 group.userData.mareBreach={
  profiles,
  get mode(){return mode;},
  setMode(k){
   if(!Object.hasOwn(MODES,k))return false;
   mode=k;uniforms.uMareLayer.value=MODES[k][2];return true;
  },
 };
 return {group,body,update};
}

