import * as T from 'three';
import {leadTerrain} from './terrain.mjs';
export const target='ori-ice', study={route:'deep-approach:ori-ice',system:'ancient-gate'};
const V=(x,y,z)=>new T.Vector3(x,y,z);
const fract=x=>x-Math.floor(x), hash=x=>fract(Math.sin(x*36.974+7.92)*4123.774);
const owners=new WeakSet();
const noise=`
float hash(vec3 a){a=fract(a*.313+vec3(.31,.13,.831));a+=dot(a,a.yxz+19.19);return fract((a.x+a.y)*a.z);}
float noise(vec3 p){vec3 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),u.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),u.x),u.y),mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),u.x),mix(hash(a+vec3(0,1,1)),hash(a+vec3(1)),u.x),u.y),u.z);}
`;
const vert=`attribute vec3 opened,plate,field;uniform float opening;varying vec3 loc,wpos,rad,details;varying float shell;
void main(){vec3 p=mix(position,opened,opening);shell=length(p);loc=field;details=plate;wpos=(modelMatrix*vec4(p,1.)).xyz;rad=normalize(mat3(modelMatrix)*p);gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);}`;
const frag=`varying vec3 loc,wpos,rad,details;varying float shell;uniform vec3 sun;`+noise+`
void main(){
 vec3 d=normalize(loc),normal=normalize(rad),eye=normalize(cameraPosition-wpos);
 vec3 facet=normalize(cross(dFdx(wpos),dFdy(wpos)));if(dot(facet,normal)<0.)facet=-facet;
 float dist=details.x,ridge=details.y,kind=details.z;
 float meso=noise(15.*d)+.43*noise(43.*d)+.18*noise(109.*d);
 float drift=noise(vec3(8.*d.x+6.*d.z,29.*d.y,15.*d.z)+2.*meso);
 float wind=noise(d*vec3(52.,108.,24.)+meso*2.)+.48*noise(d*vec3(101.,217.,59.)+drift*2.);
 float powder=smoothstep(.48,1.01,.58*wind+.45*drift+.21*meso);
 float marble=abs(noise(d*vec3(12.,17.,22.)+meso*1.2)-.47);
 float veins=(1.-smoothstep(.003,.024,marble))*(.42+.58*drift);
 float darkedge=(1.-smoothstep(.002,.12,dist))*(.61+.39*wind);
 vec3 bare=mix(vec3(.034,.19,.224),vec3(.255,.54,.56),drift);
 vec3 ice=mix(bare,vec3(.68,.81,.83),(.57+.43*powder)*(1.-.65*darkedge));ice*=1.-.32*veins;
 // Exposed blue ice, wind-combed snow and branching stress marks differ at
 // both sub-slab and multi-kilometre scales. No screen-space texture or stamp.
 float gritty=noise(d*177.+.8*drift)+.41*noise(d*510.);
 float dendrite=abs(noise(d*vec3(27.,43.,33.)+.84*meso)-.5);
 float hairs=(1.-smoothstep(.003,.019,dendrite))*smoothstep(.24,.66,wind);
 float worn=smoothstep(.3,.90,meso)*smoothstep(.018,.09,dist);
 ice=mix(ice,ice*vec3(.54,.74,.82),(.37*veins+.30*hairs)*worn);
 ice*=.91+.14*gritty;
 ice*=1.-.23*ridge;ice+=vec3(.035,.049,.045)*wind;
 if(kind>.25&&kind<1.6)ice=mix(ice,vec3(.028,.173,.192)*(.68+.32*wind),smoothstep(.25,.8,kind));
 if(kind>1.6)ice=mix(vec3(.20,.48,.49),vec3(.84,.88,.81),clamp(wind*.72,0.,1.));
 vec3 N=normalize(mix(normal,facet,kind>.3?.96:(.21+.51*ridge)));
 // Resolve small drift crest highlights on sheet interiors, while leaving
 // the contact plane and actual occlusion of the pressure blocks in geometry.
 float comb=sin(dot(d,vec3(127.,71.,-196.))+4.*noise(d*32.));
 float micro=.037*(gritty+.46*comb*powder)+.042*veins-.025*hairs;
 vec3 dpdx=dFdx(wpos),dpdy=dFdy(wpos),a=cross(dpdy,N),b=cross(N,dpdx);
 float det=dot(dpdx,a);if(abs(det)>1.e-9)N=normalize(abs(det)*N-sign(det)*(a*dFdx(micro)+b*dFdy(micro)));
 float lamina=.5+.5*sin(265.*shell+12.*drift+2.*gritty);
 ice=mix(ice,ice*vec3(.56,.80,.85)*(.84+.16*lamina),smoothstep(.28,.9,kind)*(1.-smoothstep(1.38,1.7,kind)));
 float light=dot(N,sun),day=max(light,0.);
 float rough=smoothstep(.25,1.,wind);float shadow=(1.-.43*ridge*(1.-rough))*(1.-.33*exp(-pow((dist-.042)/.017,2.))*(.42+.58*rough));
 vec3 col=ice*(vec3(.058,.102,.15)+vec3(1.04,1.02,.93)*day*shadow);
 col+=vec3(.15,.25,.26)*pow(max(dot(N,normalize(sun+eye)),0.),48.)*(1.-powder*.7);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const oceanV=`varying vec3 wpos,rad,loc;void main(){loc=normal;wpos=(modelMatrix*vec4(position,1.)).xyz;rad=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);}`;
const oceanF=`varying vec3 wpos,rad,loc;uniform vec3 sun;`+noise+`
void main(){vec3 d=normalize(loc),n=normalize(rad),e=normalize(cameraPosition-wpos);float N=noise(20.*d)+.24*noise(74.*d);float wave=sin(dot(d,vec3(140.,-38.,85.))+8.*N);vec3 bump=normalize(n+vec3(.025,-.013,.022)*wave);float day=max(dot(n,sun),0.);
 vec3 col=mix(vec3(.003,.027,.053),vec3(.011,.096,.128),N*.58)*(.40+.95*day)+vec3(.14,.30,.32)*pow(1.-max(dot(n,e),0.),4.)*(.18+.82*day)+vec3(.98,.83,.56)*pow(max(dot(bump,normalize(sun+e)),0.),100.)*day;
 float rip=noise(d*vec3(112.,66.,38.)+2.*N);
 float iceDust=smoothstep(.69,.87,rip)*smoothstep(.55,.83,noise(32.*d+N));
 col+=vec3(.043,.13,.15)*iceDust*(.4+.6*day);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createNativeEffect({id,systemId,route,body,radius}={}){
 if(id!==target||systemId!==study.system||route!==study.route||!Number.isFinite(radius)||radius<=0||!body?.isObject3D||owners.has(body))return null;
 const host=body.userData.planetBody,sun=body.userData.sunDir;if(!host?.isMesh||!sun?.isVector3||sun.lengthSq()<1e-8)return null;
 const {g,count}=leadTerrain(radius,new T.Vector3(-1920,26,-880).normalize()), uniforms={opening:{value:0},sun:{value:sun}};
 const ice=new T.Mesh(g,new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms,side:T.DoubleSide}));ice.name='Orion / divergent floes';
 const original=host.material,water=new T.ShaderMaterial({uniforms,vertexShader:oceanV,fragmentShader:oceanF});host.material=water;body.add(ice);owners.add(body);
 let dead=false;
 const read=()=>dead?null:({mode:uniforms.opening.value,plates:count,activeBanks:uniforms.opening.value?'divergent':'packed',label:'推演 · 冰盖开度 / '+(uniforms.opening.value?'张裂 · 深水道':'压实 · 细冰缝')+' · '+count+' 块冰脊与碎冰'});
 function setMode(m){if(dead||!Number.isInteger(m)||m<0||m>1)return null;uniforms.opening.value=m;return read()}
 function dispose(){if(dead)return;dead=true;ice.removeFromParent();ice.geometry.dispose();ice.material.dispose();if(host.material===water)host.material=original;water.dispose();owners.delete(body);}
 return {getReadout:read,setMode,toggle:()=>setMode(1-uniforms.opening.value),update:()=>{},dispose};
}
