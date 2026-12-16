import {frame,LAYERS} from './model.js';
import {raster,sample} from './terrain.js';
export const SIZE=[1024,512];
const vertex=`
 varying vec2 uv0; varying vec3 vn; varying vec3 direction;
 void main(){uv0=uv;vn=normal;direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragment=`
 uniform sampler2D terrain; uniform vec2 texel; uniform vec3 sun;
 uniform int layer; varying vec2 uv0; varying vec3 vn; varying vec3 direction;
 float h3(vec3 p){p=fract(p*.3183099+vec3(.26,.60,.73));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float stone(vec3 p){
  vec3 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),s.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),s.x),s.y),
       mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),s.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),s.x),s.y),s.z);
 }
 void main(){
  vec4 t=texture2D(terrain,uv0);
  float dhx=texture2D(terrain,uv0+vec2(texel.x,0.)).g-texture2D(terrain,uv0-vec2(texel.x,0.)).g;
  float dhy=texture2D(terrain,uv0+vec2(0.,texel.y)).g-texture2D(terrain,uv0-vec2(0.,texel.y)).g;
  vec3 a=normalize(vn),d=normalize(direction);
  vec3 tangent=normalize(cross(vec3(.00001,1.,.00007),a));vec3 bitangent=cross(a,tangent);
  float rock=stone(d*156.+vec3(5.,-7.,3.)),salt=stone(d*287.+13.);
  float crease=pow(1.-abs(rock*2.-1.),7.);
  vec3 n=normalize(a-4.0*(tangent*dhx+bitangent*dhy));
  float lit=max(dot(n,sun),0.),day=max(dot(a,sun),0.);
  vec3 dark=vec3(.013,.020,.032),light=vec3(.285,.293,.302);
  float value=clamp(t.r*t.r+.15*(rock-.5)+.088*(salt-.5)+.056*crease,0.,1.);
  vec3 pigment=mix(dark,light,value);
  pigment=mix(pigment,pigment*vec3(1.19,.92,.83),.43*smoothstep(.20,.55,t.g));
  pigment=mix(pigment,pigment*vec3(.61,.69,.80),t.a*.72);
  float edge=clamp(abs(dhx)+abs(dhy),0.,.21);
  pigment+=edge*vec3(.11,.093,.070);
  vec3 reflected=pigment*(.055+.97*pow(lit,.81)+.19*day)*vec3(1.04,.99,.96);
  if(layer==3)reflected*=.037;
  float cut=layer==1?.67:.12;
  float hot=smoothstep(cut,.96,t.b)*(1.-.32*crease);
  vec3 exposed=vec3(1.8*hot,.46*pow(hot,1.72),.071*pow(hot,3.4));
  if(layer==2)exposed=vec3(0.);
  gl_FragColor=vec4(reflected+exposed,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
export function buildLava(T,w,star){
 const group=new T.Group();group.position.set(...w.pos);group.name='hephaistos-physical-planet';
 const {sun,east,north}=frame(T,star.clone().sub(group.position));
 const [W,H]=SIZE;
 const map=new T.DataTexture(raster(W,H),W,H,T.RGBAFormat);
 map.wrapS=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
  terrain:{value:map},texel:{value:new T.Vector2(1/W,1/H)},sun:{value:new T.Vector3(1,0,0)},layer:{value:0},
 }});
 const geo=new T.SphereGeometry(w.radius,120,92),p=geo.attributes.position,uv=geo.attributes.uv,v=new T.Vector3(),s=[0,0,0,0];
 for(let i=0;i<p.count;i++){
  sample((uv.getX(i)-.5)*Math.PI*2,(uv.getY(i)-.5)*Math.PI,s);
  v.fromBufferAttribute(p,i).multiplyScalar(1+.034*(s[1]-.38));p.setXYZ(i,v.x,v.y,v.z);
 }
 geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,mat);mesh.name='hephaistos-basalt-and-vents';
 mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(sun,north,east.clone().negate()));
 const inv=mesh.quaternion.clone().invert();
 group.add(mesh);group.userData.planetBody=mesh;
 let layer='natural';
 const keys=Object.keys(LAYERS);
 group.userData.hephaistosLava={
  get surveyAxis(){return sun.clone();},
  get layer(){return layer;},setLayer(key){const j=keys.indexOf(key);if(j<0)return false;layer=key;mat.uniforms.layer.value=j;return true;},
 };
 return {group,mesh,disposables:[map,geo,mat],update(_elapsed,nextSun){mat.uniforms.sun.value.copy(nextSun).applyQuaternion(inv).normalize();}};
}
