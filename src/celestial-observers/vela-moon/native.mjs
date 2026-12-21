import * as T from 'three';
import {frostSite} from './model.mjs';
const owners=new WeakSet();export const id='vela-moon',system='vela-pulsar',route='deep-approach:vela-moon';
const vertexShader=`
attribute vec4 facies;varying vec3 unitP,nLocal;varying vec4 field;
void main(){unitP=normalize(position);nLocal=normal;field=facies;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragmentShader=`
uniform float flux;varying vec3 unitP,nLocal;varying vec4 field;
float h(vec3 p){p=fract(p*vec3(.117,.103,.126));p+=dot(p,p.yzx+31.32);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
void main(){
 vec3 p=normalize(unitP);float q=noise3(p*16.+vec3(4.,7.,0.)),d=noise3(p*77.),g=noise3(p*276.);
 float grit=.55*q+.3*d+.15*g;vec3 sun=normalize(vec3(-.86,.42,.28));vec3 n=normalize(nLocal);
 float diff=max(dot(n,sun),0.),sky=(.09+.20*max(n.y,0.));
 float bedding=smoothstep(.38,.55,abs(sin(66.*p.y+11.*p.z+9.*q+2.1*d)));
 vec3 rock=mix(vec3(.055,.052,.052),vec3(.37,.34,.30),smoothstep(.26,.77,grit*.63+.37*field.w))*(.77+.17*bedding+.14*g);
 vec3 frost=vec3(.47,.57,.64)*(.68+.5*d+.17*g);
 float mineral=smoothstep(.08,.70,field.x+.13*(d-.5));vec3 albedo=mix(rock,frost,mineral);
 vec3 radiance=albedo*(vec3(.58,.73,.94)*sky+vec3(1.14,1.01,.83)*diff*2.1);
 float crystals=clamp(field.y*(.42+.57*d+.28*g),0.,1.);
 // Controlled reference illumination off (0) or unit laboratory analogue (1).
 // UV/electron-excited component only: direct/reflected light and mesh stay fixed.
 vec3 glow=mix(vec3(.045,.42,.43),vec3(.38,.71,.49),clamp(.58*field.w+.42*q,0.,1.));
 radiance+=flux*1.38*crystals*glow*(1.-.38*diff);
 gl_FragColor=vec4(radiance,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function surface(r){
 const g=new T.SphereGeometry(1,360,180),p=g.attributes.position,f=new Float32Array(p.count*4);let sum=0,mx=0,mn=Infinity;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),[e,ice,seam,scar,n]=frostSite(x,y,z),v=r*(1+e);p.setXYZ(i,v*x,v*y,v*z); f.set([ice,seam,scar,n],4*i);sum+=seam;mx=Math.max(mx,seam);mn=Math.min(mn,e);}
 g.setAttribute('facies',new T.BufferAttribute(f,4));g.computeVertexNormals();g.computeBoundingSphere();return {g,sum,peak:mx,minimum:mn};
}
export function createNativeEffect({body,id:target,radius,systemId,route:actual}={}){
 const rock=body?.userData?.planetBody;
 if(target!==id||systemId!==system||actual!==route||!rock?.isMesh||!Number.isFinite(radius)||radius<=0||owners.has(body))return null;
 const origG=rock.geometry,origM=rock.material,{g,sum,peak,minimum}=surface(radius),uniforms={flux:{value:1}};
 const m=new T.ShaderMaterial({name:'Vela frost · offset twin scarps and mineral emission',vertexShader,fragmentShader,uniforms});
 rock.geometry=g;rock.material=m;owners.add(body);let mode=0,closed=false;
 const getReadout=()=>closed?null:{mode,mesh:rock.geometry===g&&rock.material===m,vertices:g.attributes.position.count,geometryId:g.uuid,materialId:m.uuid,excitation:uniforms.flux.value,peakEmissionWeight:+(peak*uniforms.flux.value).toFixed(5),emissiveVertexWeight:+(sum*uniforms.flux.value).toFixed(3),deepestR:+minimum.toFixed(5),label:'断带霜盐 · '+(mode?'仅反射对照':'辐照下的盐冰微光')+' · 虚构实验类比'};
 const setMode=v=>{if(closed||!(v===0||v===1))return null;mode=v;uniforms.flux.value=1-v;return getReadout()};
 return {getReadout,setMode,toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),update(){},dispose(){if(closed)return;closed=true;if(rock.geometry===g)rock.geometry=origG;if(rock.material===m)rock.material=origM;g.dispose();m.dispose();owners.delete(body)}};
}
