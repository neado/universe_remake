import * as T from 'three';
import {surveyOptics} from './camera.mjs';
import {GRAZE_DEG,LIGHTS,HERO,E,N,dot,terrain,visibility} from './terrain.mjs';
export const target='ori-moon',system='ancient-gate',route='deep-approach:ori-moon';
const owners=new WeakSet();
const VERT=`
uniform vec3 lamp;attribute vec2 exposed; attribute float stone, frost;
varying vec3 p,nn,worldP,normalW,lampW;varying vec2 mask;varying float rock, ice;
void main(){p=normalize(position);worldP=(modelMatrix*vec4(position,1.)).xyz;nn=normal;normalW=mat3(modelMatrix)*normal;lampW=mat3(modelMatrix)*lamp;mask=exposed;rock=stone;ice=frost;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const FRAG=`
uniform vec3 lamp;uniform float mode;varying vec3 p,nn,worldP,normalW,lampW;varying vec2 mask;varying float rock, ice;
float hash(vec3 u){u=fract(u*.3183099+.13);u*=17.;return fract(u.x*u.y*u.z*(u.x+u.y+u.z));}
float noise(vec3 v){vec3 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);}
void main(){
 vec3 c0=normalize(p),n=normalize(nn);
 float coarse=noise(c0*23.),g1=noise(c0*90.),g2=noise(c0*245.);
 float strata=abs(sin(dot(c0,vec3(51.,79.,-44.))+4.*noise(c0*13.)+.9*g1));
 float lichen=smoothstep(.17,.74,ice+(coarse-.50)*.43+(g1-.5)*.27);
 float bed=clamp((rock-.32)*3.+.16*g1,0.,1.);
 vec3 basalt=mix(vec3(.058,.051,.052),vec3(.22,.203,.182),bed);
 basalt*=.76+.18*strata+.18*g1+.13*g2;
 vec3 crust=mix(vec3(.24,.29,.31),vec3(.43,.49,.50),coarse+.15*(g1-.5));
 vec3 albedo=mix(basalt,crust,lichen);
 float nl=max(0.,dot(n,lamp)),contact=mix(mask.x,mask.y,mode);
 // Fine diffuse roughness varies by facies (frost, smooth; exposed slabs, rough).
 vec3 viewDir=normalize(cameraPosition-worldP);
 vec3 nw=normalize(normalW),lw=normalize(lampW);
 float nv=max(.02,abs(dot(nw,viewDir))),nl0=max(.002,nl);
 vec3 lv=lw-nw*nl, vv=viewDir-nw*dot(nw,viewDir);
 float sigma=mix(.70,.34,lichen),sig2=sigma*sigma;
 float A=1.-.5*sig2/(sig2+.33), B=.45*sig2/(sig2+.09);
 float oren=nl*(A+B*max(0.,dot(lv,vv))/max(.18,max(nl0,nv)));
 vec3 c=albedo*(vec3(.12,.16,.207)+2.05*contact*oren*vec3(1.,.91,.76));
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function build(r){
 const w=384,h=192,g=new T.SphereGeometry(1,w,h),pos=g.attributes.position,cache=new Float32Array(pos.count),stone=new Float32Array(pos.count),frost=new Float32Array(pos.count),ex=new Float32Array(pos.count*2),points=[],sample=[0,0];let count=0;
 for(let i=0;i<pos.count;i++){const v=[pos.getX(i),pos.getY(i),pos.getZ(i)];points.push(v);[cache[i],stone[i],frost[i]]=terrain(v);const s=(1+cache[i])*r;pos.setXYZ(i,v[0]*s,v[1]*s,v[2]*s)}
 function terrainAt(v){const i=((Math.atan2(v[2],-v[0])/(2*Math.PI)+1)%1)*w,j=Math.acos(Math.min(1,Math.max(-1,v[1])))/Math.PI*h,x=Math.floor(i),y=Math.floor(j),i1=(x+1)%w,b=Math.min(h,y+1),f=i-x,t=j-y;
 return (cache[y*(w+1)+x]*(1-f)+cache[y*(w+1)+i1]*f)*(1-t)+(cache[b*(w+1)+x]*(1-f)+cache[b*(w+1)+i1]*f)*t}
 g.computeVertexNormals();const normals=g.attributes.normal;
 for(let j=0;j<=h;j++){const a=j*(w+1),b=a+w;const n=new T.Vector3().fromBufferAttribute(normals,a).add(new T.Vector3().fromBufferAttribute(normals,b)).normalize();normals.setXYZ(a,n.x,n.y,n.z);normals.setXYZ(b,n.x,n.y,n.z)}
 for(let i=0;i<pos.count;i++){const p=points[i];const d=dot(p,HERO),inWestWall=d>.70&&Math.abs(dot(p,E)/d+.39)<.030&&Math.abs(dot(p,N)/d-.04)<.075;if(inWestWall)count++;
 for(let k=0;k<2;k++){ex[2*i+k]=visibility(p,cache[i],LIGHTS[k],terrainAt);if(inWestWall)sample[k]+=Math.max(0,dot([normals.getX(i),normals.getY(i),normals.getZ(i)],LIGHTS[k]))*ex[2*i+k]}}
 g.setAttribute('exposed',new T.BufferAttribute(ex,2));g.setAttribute('frost',new T.BufferAttribute(frost,1));g.setAttribute('stone',new T.BufferAttribute(stone,1));g.computeBoundingSphere();return {geometry:g,wall:sample.map(v=>+(v/count).toFixed(4))};
}
export function createNativeEffect({body,id,radius,systemId,route:at,flightScene}={}){
 if(id!==target||systemId!==system||at!==route||!Number.isFinite(radius)||radius<=0||!body?.userData?.planetBody?.isMesh||owners.has(body))return null;
 const rock=body.userData.planetBody,stockG=rock.geometry,stockM=rock.material,{geometry,wall}=build(radius);
 const uniforms={mode:{value:0},lamp:{value:new T.Vector3(...LIGHTS[0])}};
 const mat=new T.ShaderMaterial({name:'Ori moon · reciprocal raking illumination',vertexShader:VERT,fragmentShader:FRAG,uniforms});
 rock.geometry=geometry;rock.material=mat;owners.add(body);const optics=surveyOptics(flightScene,rock,radius);let closed=false,mode=0;
 const getReadout=()=>closed?null:{mode,mesh:rock.geometry===geometry&&rock.material===mat,geometryId:geometry.uuid,materialId:mat.uuid,phase:flightScene?.wonderDive?.u??null,driverFov:flightScene?.camera?.fov??null,opticalCamera:optics.read(),grazingDeg:GRAZE_DEG,lamp:[...LIGHTS[mode]],westWallDirect:wall[mode],vertices:geometry.attributes.position.count,label:'双向斜照 · '+(mode?'西灯':'东灯')+' '+GRAZE_DEG+'° / 坑壁直射系数 '+wall[mode].toFixed(3)+' · 虚构地形'};
 function setMode(m){if(closed||!(m===0||m===1))return null;mode=m;uniforms.mode.value=m;uniforms.lamp.value.fromArray(LIGHTS[m]);return getReadout()}
 return {getReadout,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode),update(){},dispose(){if(closed)return;closed=true;optics.dispose();if(rock.geometry===geometry)rock.geometry=stockG;if(rock.material===mat)rock.material=stockM;geometry.dispose();mat.dispose();owners.delete(body)}};
}
