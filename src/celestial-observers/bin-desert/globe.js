import {ID,MODES,surveyFrame} from './model.js';
import {W,H,bake,lat,lon} from './terrain.js';
const vertexShader=`
 uniform float uMesaRadius;
 varying vec3 vUp,vRelief;
 varying vec2 vTex;
 void main(){
  vRelief=position/uMesaRadius; vUp=normalize(position); vTex=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragmentShader=`
 varying vec3 vUp,vRelief;
 varying vec2 vTex;
 uniform int uMesaMode;
 uniform bool uMesaFixed;
 uniform vec3 uMesaWarm,uMesaCool;
 uniform sampler2D uMesaSoil,uMesaShade;
 float hash(vec3 p){
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);
 }
 void main(){
  vec3 up=normalize(vUp);
  vec3 east=normalize(cross(vec3(.0001,1.,.0001),up));
  vec3 north=cross(up,east);
  vec4 soil=texture2D(uMesaSoil,vTex);
  vec2 visibility=uMesaFixed?texture2D(uMesaShade,vTex).rg:vec2(1.);
  vec2 slope=(soil.rg*255.-127.)/127.;
  vec3 n=normalize(up*sqrt(max(.035,1.-dot(slope,slope)))-.8*(east*slope.x+north*slope.y));
  float grain=.066*(hash(floor(up*1804.))-.5)+.034*(hash(floor(up*5321.))-.5);
  float tone=clamp(soil.b+grain,0.,1.);
  vec3 rock=mix(vec3(.045,.033,.027),vec3(.51,.254,.132),smoothstep(.05,.61,tone));
  rock=mix(rock,vec3(.79,.57,.361),smoothstep(.58,1.,tone));
  // Keep strata attached to displaced rock faces, not the screen or a
  // stretched longitude texture. Filter beyond the resolved limb.
  float level=length(vRelief)-1.+.018*vRelief.y-.014*vRelief.z;
  float macro=hash(floor(vRelief*787.))-.5;
  float l=level*181.+.095*(soil.a-.5)+.035*macro;
  float exposed=smoothstep(.05,.72,dot(slope,slope))*(1.-smoothstep(.32,.95,fwidth(l)));
  float band=.53*sin(l*6.283)+.31*sin(l*13.4+.6)+.49*sin(2.36*l);
  float seam=1.-smoothstep(.04,.19,abs(fract(l+.33*sin(l*3.21))-.5));
  rock*=.85+.30*soil.a+.080*macro;
  rock*=1.+exposed*(.25*band-.29*seam);
  rock+=vec3(.08,.067,.046)*exposed*smoothstep(.48,.84,band);
  if(uMesaMode==3) rock=vec3(.37);
  vec2 mu=vec2(dot(up,uMesaWarm),dot(up,uMesaCool));
  vec2 direct=max(vec2(0.),vec2(dot(n,uMesaWarm),dot(n,uMesaCool)))
             *smoothstep(vec2(-.026),vec2(.054),mu)*visibility;
  if(uMesaMode==1)direct.y=0.;
  if(uMesaMode==2)direct.x=0.;
  vec3 ambient=vec3(.005,.006,.01)+vec3(.088,.096,.139)*smoothstep(-.10,.24,max(mu.x,mu.y));
  vec3 light=ambient+direct.x*vec3(1.31,.625,.24)+direct.y*vec3(.32,.748,1.63);
  gl_FragColor=vec4(rock*light,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
function map(T,data,format){
 const t=new T.DataTexture(data,W,H,format);
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
 t.wrapS=T.RepeatWrapping;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function makeMesa(T,spec,emitters){
 const group=new T.Group();group.position.set(...spec.pos);
 const ref=surveyFrame(T,group.position,emitters),inv=ref.q.clone().invert();
 const {surface,masks,heights}=bake(ref);
 const soil=map(T,surface,T.RGBAFormat),shade=map(T,masks,T.RGFormat);
 const uniforms={
  uMesaRadius:{value:spec.radius},uMesaMode:{value:0},uMesaFixed:{value:false},uMesaWarm:{value:ref.warm.clone()},uMesaCool:{value:ref.cool.clone()},
  uMesaSoil:{value:soil},uMesaShade:{value:shade}
 };
 const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms});
 const geo=new T.SphereGeometry(spec.radius,384,240),pos=geo.attributes.position;
 const uv=geo.attributes.uv;
 for(let i=0;i<pos.count;i++){
  const u=uv.getX(i),v=uv.getY(i),a=lon(u*2-1),b=lat(v*2-1);
  const k=Math.min(H-1,Math.floor(v*H))*W+(Math.floor(u*W)+W)%W;
  const r=spec.radius*(1+heights[k]);
  pos.setXYZ(i,r*Math.cos(a)*Math.cos(b),r*Math.sin(b),-r*Math.sin(a)*Math.cos(b));
 }
 geo.computeBoundingSphere();
 const mesh=new T.Mesh(geo,mat);mesh.name='cygnus-mesa-relief';mesh.quaternion.copy(ref.q);
 group.add(mesh);group.userData.planetBody=mesh;
 function update(){
  if(uniforms.uMesaFixed.value)return;
  uniforms.uMesaWarm.value.copy(emitters.redPos).sub(group.position).normalize().applyQuaternion(inv);
  uniforms.uMesaCool.value.copy(emitters.bluePos).sub(group.position).normalize().applyQuaternion(inv);
 }
 group.userData.mesaLights={id:ID,angle:ref.warm.angleTo(ref.cool)*180/Math.PI,
  observe(on){
   uniforms.uMesaFixed.value=Boolean(on);
   if(on){
    uniforms.uMesaWarm.value.copy(ref.warm);
    uniforms.uMesaCool.value.copy(ref.cool);
   }else update();
  },
  set(key){
   if(!Object.hasOwn(MODES,key))return false;
   uniforms.uMesaMode.value=MODES[key][0];return true;
  }
 };
 return {group,mesh,update,disposables:[soil,shade,geo,mat]};
}

