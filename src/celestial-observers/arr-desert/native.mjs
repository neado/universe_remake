import {Float32BufferAttribute,Mesh,ShaderMaterial,SphereGeometry,Vector2,Vector3} from 'three';
import {landscape,displayFactor,EXAGGERATION,INTERVAL_KM} from './topography.mjs';
const owned=new WeakMap();
const vertexShader=`
attribute vec4 relief;
uniform vec3 sun;varying vec4 geology;varying vec3 coord,surfN,eye,localSun;
void main(){
  geology=relief; coord=normalize(position);localSun=vec3(dot(normalize(modelMatrix[0].xyz),sun),dot(normalize(modelMatrix[1].xyz),sun),dot(normalize(modelMatrix[2].xyz),sun));surfN=mat3(modelMatrix)*normal;
  vec4 w=modelMatrix*vec4(position,1.);eye=cameraPosition-w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fragmentShader=`
varying vec4 geology;varying vec3 coord,surfN,eye,localSun;uniform vec3 sun;uniform int survey;uniform vec2 ringSpan;uniform float ringDepth;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
  vec3 p=normalize(coord),N=normalize(surfN),L=normalize(sun),V=normalize(eye);
  float h=geology.x,g=geology.y,yard=geology.z;
  float broad=noise3(p*18.),local=noise3(p*75.+broad*2.);
  float rid=p.x*63.+p.z*41.+p.y*27.+5.*noise3(7.*p)+1.8*broad;
  float grain=sin(rid*5.)*(1.-smoothstep(.15,.76,fwidth(rid)));
  float bed=.5+.5*cos((h*2.4+.23*broad+.08*local)*6.28318);
  float valley=1.-smoothstep(-3.4,-2.4,h);
  vec3 bottom=mix(vec3(.10,.039,.038),vec3(.36,.12,.06),broad*.7+local*.3);
  vec3 sandstone=mix(vec3(.32,.105,.062),vec3(.74,.38,.17),.5+.28*bed+.13*broad+.08*local);
  vec3 plate=mix(vec3(.51,.225,.086),vec3(.88,.57,.285),.31+.29*broad+.23*yard+.08*grain);
  vec3 rock=mix(plate,sandstone,g);rock=mix(rock,bottom,valley*.88);
  rock=mix(rock,vec3(.75,.81,.83)*(.76+.19*local+.09*broad),geology.w*.95);
  float day=max(0.,dot(N,L));vec3 ls=normalize(localSun);
  if(p.y*ls.y<0. && abs(ls.y)>.001 && ringSpan.y>0.){
    float impact=length(p.xz-p.y*ls.xz/ls.y);
    float ring=(impact-ringSpan.x)/ringSpan.y;
    float zone=smoothstep(.02,.17,ring)*(1.-smoothstep(.85,1.,ring));
    day*=1.-ringDepth*zone*(.27+.73*smoothstep(.015,.052,abs(ring-.58)));
  }vec3 col=rock*(vec3(.23,.26,.30)+day*vec3(1.,.94,.82))*(.88+.2*local);
  if(survey==1){
    float t=smoothstep(-3.9,1.29,h);
    vec3 q=mix(vec3(.021,.072,.17),vec3(.025,.32,.38),smoothstep(0.,.42,t));
    q=mix(q,vec3(.69,.59,.23),smoothstep(.42,.78,t));q=mix(q,vec3(.91,.33,.14),smoothstep(.77,1.,t));
    float band=h/.5,dist=abs(fract(band+.5)-.5),deriv=max(fwidth(band),.006);
    float ink=(1.-smoothstep(.3*deriv,1.05*deriv,dist))*(1.-smoothstep(.40,1.2,deriv));
    col=mix(q,vec3(.89,.94,.84),ink*.79)*(.65+.35*day);
  }
  col+=vec3(.42,.23,.095)*pow(1.-max(0.,dot(N,V)),4.)*(.16+.45*day);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function createNativeEffect({body,id,radius,systemId,route}={}) {
  if(id!=='arr-desert'||systemId!=='arrakis-dune'||route!=='deep-approach:arr-desert'||!body?.isObject3D||!Number.isFinite(radius)||radius<=0)return null;
  const planet=body.userData.planetBody??body;
  if(!planet?.isObject3D)return null;
  // Ringed bodies nest the rotating globe under a tilted equatorial Group.
  let owner=planet;while(owner&&owner!==body)owner=owner.parent;if(owner!==body)return null;
  if(owned.has(planet))return owned.get(planet);
  const W=256,H=160,geo=new SphereGeometry(radius,W,H),pos=geo.attributes.position,data=new Float32BufferAttribute(new Float32Array(pos.count*4),4);
  const u=new Vector3();let low=Infinity,high=-Infinity;
  for(let i=0;i<pos.count;i++){
    u.fromBufferAttribute(pos,i).normalize();const v=landscape(u.x,u.y,u.z);
    const radial=radius*displayFactor(v[0]);pos.setXYZ(i,u.x*radial,u.y*radial,u.z*radial);data.setXYZW(i,...v);
    low=Math.min(low,v[0]);high=Math.max(high,v[0]);
  }
  geo.setAttribute('relief',data);geo.computeVertexNormals();geo.computeBoundingSphere();
  const n=geo.attributes.normal,avg=new Vector3(),v=new Vector3();
  for(let j=0;j<=H;j++){
    const offset=j*(W+1),step=j===H||j===0?1:W;avg.set(0,0,0);
    for(let i=0;i<=W;i+=step)avg.add(v.fromBufferAttribute(n,offset+i));avg.normalize();
    for(let i=0;i<=W;i+=step)n.setXYZ(offset+i,avg.x,avg.y,avg.z);
  }
  const light=planet.material?.uniforms?.uLight;
  const uniforms={sun:light?.value?.isVector3?light:{value:new Vector3(620,8,-420).normalize()},survey:{value:0},ringSpan:planet.material?.uniforms?.uRingSpan??{value:new Vector2()},ringDepth:planet.material?.uniforms?.uRingDepth??{value:0}};
  const mat=new ShaderMaterial({uniforms,vertexShader,fragmentShader});mat.name='arr-desert:hypsometry';
  const skin=new Mesh(geo,mat);skin.name='arr-desert:terraced-canyon';planet.add(skin);
  let draws=0,drawnMode=null,disposed=false;
  skin.onAfterRender=(_r,_s,_c,_g,m)=>{if(!disposed&&m===mat){drawnMode=uniforms.survey.value;draws++;}};
  const setMode=i=>{if(disposed||(i!==0&&i!==1))return false;uniforms.survey.value=i;return true;};
  const api={setMode,toggle:()=>setMode(1-uniforms.survey.value),update(){},getReadout(){
    const mode=uniforms.survey.value;let visible=!disposed&&skin.parent===planet;
    for(let n=skin;n&&visible;n=n.parent)visible=n.visible;
    return {id,mode,label:mode===0?'阿拉基斯大峡谷 · 阶壁与风蚀台地':'峡谷测高 · 每线 500 m · 模型高差 '+(high-low).toFixed(2)+' km',
      channel:'main-renderer',visible,draws,drawnMode,vertexCount:pos.count,lowKm:+low.toFixed(4),highKm:+high.toFixed(4),contourStepKm:mode?INTERVAL_KM:0,verticalExaggeration:EXAGGERATION};
  },dispose(){if(disposed)return;disposed=true;owned.delete(planet);skin.removeFromParent();geo.dispose();mat.dispose();}};
  owned.set(planet,api);return api;
}
