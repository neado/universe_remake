import {axes, MODES} from './model.js';
import {sources,field,snowMap} from './terrain.js';
const vertexShader=`
attribute float frost;
varying vec3 vNormalIce,vShell;
varying float vFrost;
void main(){
 vNormalIce=normal; vShell=normalize(position); vFrost=frost;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
varying vec3 vNormalIce,vShell;
varying float vFrost;
uniform vec3 uVeilSun;
uniform sampler2D uSnow;
vec4 relief(vec3 p,vec3 w){
 vec3 a=texture2D(uSnow,p.yz).rgb-.5,b=texture2D(uSnow,p.zx).rgb-.5,c=texture2D(uSnow,p.xy).rgb-.5;
 return w.x*vec4(0.,a.xy,a.z)+w.y*vec4(b.y,0.,b.x,b.z)+w.z*vec4(c.xy,0.,c.z);
}
void main(){
 vec3 p=normalize(vShell),w=p*p;
 w*=w;w/=dot(w,vec3(1.));
 vec4 first=relief(p*.95+.15,w),second=relief(p*3.71+first.w*.01,w),last=relief(p*7.84+.19,w);
 vec3 n=normalize(vNormalIce+.60*first.xyz+.49*second.xyz+.38*last.xyz);
 float mu=dot(p,uVeilSun),ln=dot(n,uVeilSun);
 float surface=clamp(vFrost+.22*first.w+.13*second.w+.12*last.w,0.,1.);
 vec3 ice=mix(vec3(.04,.125,.176),vec3(.83,.85,.85),smoothstep(.21,1.,surface));
 float direct=pow(max(0.,ln),.80)*smoothstep(-.047,.086,mu);
 float fill=.043+.032*max(0.,dot(n,normalize(vec3(.84,.39,.64))));
 vec3 shade=vec3(.53,.72,1.)*fill+vec3(.992,.997,1.)*direct;
 gl_FragColor=vec4(ice*shade*(.93+.25*first.w+.15*last.w),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function iceShell(T,r){
 const cols=384,rows=212,geo=new T.SphereGeometry(r,cols,rows);
 const p=geo.attributes.position,frost=new Float32Array(p.count);
 for(let j=0;j<=rows;j++){
  const el=j<=119?j*.58/119:.58+(j-119)*(Math.PI-.58)/(rows-119);
  const y=Math.cos(el),l=Math.sin(el);
  for(let i=0;i<=cols;i++){
   const a=i*Math.PI*2/cols,x=-Math.cos(a)*l,z=Math.sin(a)*l;
   const k=j*(cols+1)+i,[height,shade]=field(x,y,z);
   p.setXYZ(k,x*height*r,y*height*r,z*height*r);frost[k]=shade;
  }
 }
 geo.computeVertexNormals();
 const n=geo.attributes.normal;
 for(let j=0;j<=rows;j++){
  const start=j*(cols+1),end=start+cols,step=j===0||j===rows?1:cols;
  const d=new T.Vector3(),v=new T.Vector3();
  for(let k=start;k<=end;k+=step)d.add(v.fromBufferAttribute(n,k));
  d.normalize();
  for(let k=start;k<=end;k+=step)n.setXYZ(k,d.x,d.y,d.z);
 }
 geo.setAttribute('frost',new T.BufferAttribute(frost,1));
 return geo;
}
// Optically thin mist. Each arc-length element contributes a small expanding
// column. Only the camera makes separate folds overlap. No synthetic "jets"
// at the folds; the lone independent vent is rooted in the second fracture.
export function makePlumes(T,r,mode){
 const pos=[],dir=[],attrs=[],indices=[];
 for(const v of sources()){
  const j=pos.length/3;
  const u=new T.Vector3(...v.dir).normalize(),root=new T.Vector3(...v.base);
  for(let i=0;i<=24;i++){
   const f=(i/24)**1.23,h=v.height*f;
   const a=root.clone().addScaledVector(u,h-.003);
   const width=v.width+v.spread*h*(1+.56*f);
   const fade=(1-f)*(1-f)*v.power*(v.width/width);
   for(const side of [-1,1]){
    pos.push(a.x*r,a.y*r,a.z*r);dir.push(u.x,u.y,u.z);
    attrs.push(side,width*r,fade,+v.jet);
   }
   if(i){
    const k=j+2*i;indices.push(k-2,k-1,k,k,k-1,k+1);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('jetDir',new T.Float32BufferAttribute(dir,3));
 g.setAttribute('crossSection',new T.Float32BufferAttribute(attrs,4));
 g.setIndex(indices);g.computeBoundingSphere();g.boundingSphere.radius+=.17*r;
 const m=new T.ShaderMaterial({
  uniforms:{uVeilSource:mode},transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,
  forceSinglePass:true,depthWrite:false,
  vertexShader:`
   attribute vec3 jetDir;
   attribute vec4 crossSection;
   uniform float uVeilSource;
   varying vec2 density;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 t=mat3(modelViewMatrix)*jetDir;
    vec2 slope=t.xy-t.z*p.xy/min(-.001,p.z);
    vec2 perp=vec2(-slope.y,slope.x)/max(length(slope),.0001);
    p.xy+=perp*crossSection.x*crossSection.y*2.6;
    float enabled=step(.5+crossSection.w,uVeilSource);
    density=vec2(crossSection.x,enabled*crossSection.z*mix(.75,1.62,crossSection.w));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 density;
   void main(){
    float a=.09*density.y*max(0.,exp(-4.7*density.x*density.x)-.0091);
    gl_FragColor=vec4(.54,.77,.97,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
 });
 const plume=new T.Mesh(g,m);plume.name='cryo-veil-folds';plume.renderOrder=4;
 return plume;
}
export function buildCryoVeil(T,s,star){
 const group=new T.Group();group.position.set(...s.pos);group.name='dys-gas-moon-relief';
 const light=star.clone().sub(group.position).normalize(),a=axes(T,light);
 const sun=new T.Vector3(a.x.dot(light),a.y.dot(light),a.z.dot(light));
 const grain=new T.DataTexture(snowMap(512),512,512,T.RGBAFormat);
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;
 grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
 const mat=new T.ShaderMaterial({uniforms:{uVeilSun:{value:sun},uSnow:{value:grain}},vertexShader,fragmentShader});
 mat.addEventListener('dispose',()=>grain.dispose());
 const body=new T.Mesh(iceShell(T,s.radius),mat),mode={value:2};
 group.add(body);group.userData.planetBody=body;
 const plume=makePlumes(T,s.radius,mode);body.add(plume);
 const matrix=new T.Matrix4();
 const update=(_,ray)=>{
  const {x,y,z}=axes(T,ray);
  body.quaternion.setFromRotationMatrix(matrix.makeBasis(x,y,z));
 };
 update(0,light);
 let setting='all';
 group.userData.cryoVeil={
  get mode(){return setting;},
  setMode(key){
   if(!Object.hasOwn(MODES,key))return false;
   setting=key;mode.value=MODES[key][2];return true;
  }
 };
 return {group,body,update};
}

