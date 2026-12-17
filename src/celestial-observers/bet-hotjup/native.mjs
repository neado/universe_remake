import * as T from 'three';
export const ID='bet-hotjup', SYS='betelgeuse-supergiant', ROUTE='deep-approach:'+ID;
export const EXTENT=Object.freeze([1.8,5.4]); // centre to downwind tip in model Rp
const owned=new WeakSet(), z=new T.Vector3(0,0,1), TAU=2*Math.PI;

// An envelope near the sunward nose rolls over the terminator, then shears
// into a downstream wake. Changing advection stretches only the nightside.
// Real vertices self-occlude against the existing opaque globe via depth.
export function shellPoint(s,a,tip,layer){
 const b=Math.max(0,(s-.28)/.72),q=Math.min(1,s/.28);
 const zz= s<.28 ? -1.066*Math.cos(q*Math.PI/2) : tip*b;
 const width= s<.28 ? 1.055*Math.sin(q*Math.PI/2) : (1.055+.20*Math.sin(Math.PI*b*1.2))*Math.pow(1-b,.44);
 const twist= a+ 1.6*b+.5*Math.sin(7*b+2*a)*b;
 const rip=(.70+.30*Math.cos(2*twist+.8*b))*(.14*Math.sin(5*twist-6*b)+.05*Math.sin(11*twist+8*b));
 const shell=width*(1+.045*layer+(s<.28?.009*q:.012+.13*b)*Math.sin(3*a+5*s)+rip*(.04+.84*b));
 return [shell*Math.cos(a)+.24*tip*b*b,shell*Math.sin(a)+.065*tip*b*Math.sin(6*b),zz*(1+.014*layer)];
}
function geometry(tip,layer,r){
 const pos=[],uv=[],ix=[],ns=80,na=128;
 for(let i=0;i<=ns;i++)for(let j=0;j<=na;j++){const s=i/ns, ang=TAU*j/na;
 pos.push(...shellPoint(s,ang,tip,layer).map(x=>x*r));uv.push(j/na,s);
 if(i<ns&&j<na){let k=i*(na+1)+j;ix.push(k,k+1,k+na+2,k,k+na+2,k+na+1);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
const vs=`varying vec2 vuv; varying vec3 n,v;
void main(){vuv=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}`;
const fs=`varying vec2 vuv;varying vec3 n,v;uniform float layer;
float hashP(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float valueNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hashP(i),hashP(i+vec3(1,0,0)),f.x),mix(hashP(i+vec3(0,1,0)),hashP(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hashP(i+vec3(0,0,1)),hashP(i+vec3(1,0,1)),f.x),mix(hashP(i+vec3(0,1,1)),hashP(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fog(vec3 p){return .55*valueNoise(p)+.29*valueNoise(2.07*p+6.3)+.16*valueNoise(4.11*p-5.1);}
void main(){
 float s=vuv.y,a=6.2831853*vuv.x,b=clamp((s-.28)/.72,0.,1.);
 float limb=pow(1.-abs(dot(normalize(n),normalize(v))),1.7);
 float swirl=a+1.6*b+.5*sin(7.*b+2.*a)*b;
 float t=swirl*5.-7.*b+1.2*sin(3.*a+8.*s)+.6*sin(3.*swirl-6.*b)+1.2*layer;
 // Periodic noise coordinates follow the sheared flow instead of a flat decal.
 vec3 p=vec3(cos(swirl),sin(swirl),s*2.3)+vec3(.2,-.13,.1)*layer;
 float rolls=fog(p*5.2+vec3(0.,0.,1.7*sin(2.*a+9.*s)));
 float wisps=fog(vec3(p.xy*14.,s*8.)+vec3(1.2,2.1,.65)*rolls*3.);
 t+=4.8*(rolls-.5)+1.8*(wisps-.5);
 float sheath=pow(.5+.5*cos(t),4.);
 float knots=.62+.38*sin(18.*s+2.*sin(4.*a)+layer);
 float threads=pow(.5+.5*cos(3.*t+.8*sin(7.*a+26.*s)),9.);
 float density=(.025+.52*limb+.30*sheath+.15*threads)*knots;
 // Concentrate the column into broken knots and let it disperse; no solid
 // silhouette beyond the terminator. This is a diagnostic false-colour field.
 float fill=smoothstep(.29,.76,rolls*.59+wisps*.41);
 density*=.11+1.81*fill;
 density*=1.-.76*smoothstep(.62,.96,s);
 density*=smoothstep(.01,.21,s)*(1.-smoothstep(.80,1.,s))*(.62+.38*smoothstep(.13,.34,s));
 vec3 c=mix(vec3(.11,.018,.075),vec3(.54,.14,.095),sheath*.67+limb*.33);
 c=mix(c,vec3(.92,.51,.29),clamp(.65*limb+.42*threads*sheath,0.,1.));
 c=mix(c,vec3(.20,.13,.39),.48*b);
 gl_FragColor=vec4(c,min(.84,density*(layer==0.?1.18:.64)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createNativeEffect({body,id,radius,systemId,route}={}){
 const light=body?.userData?.sunDir;
 if(id!==ID||systemId!==SYS||route!==ROUTE||!body?.userData?.planetBody?.isMesh||!light?.isVector3||light.lengthSq()<1e-9||!Number.isFinite(radius)||radius<=0||owned.has(body)) return null;
 const shell=new T.Group(), local=new T.Vector3(),q=new T.Quaternion();shell.name='Hot Jupiter / escaping envelope';body.add(shell);owned.add(body);
 const sets=[0,1].map(l=>EXTENT.map(tip=>geometry(tip,l,radius)));
 const meshes=sets.map((gs,i)=>{const m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{layer:{value:i}},side:T.FrontSide,transparent:true,depthTest:true,depthWrite:false});
 const o=new T.Mesh(gs[0],m);o.renderOrder=3+i;shell.add(o);return o;});
 let mode=0,dead=false;
 function update(){if(!dead){body.getWorldQuaternion(q);local.copy(light).normalize().negate().applyQuaternion(q.invert());shell.quaternion.setFromUnitVectors(z,local);}}
 function getReadout(){return dead?null:{mode,tipRp:EXTENT[mode],axis:local.toArray(),label:'虚构 · 大气逃逸包层 | '+(mode?'延展':'紧致')+'  · 下风端 '+EXTENT[mode].toFixed(1)+' Rₚ（模型）'};}
 function setMode(k){if(dead||!Number.isInteger(k)||k<0||k>1)return null;mode=k;meshes.forEach((m,i)=>{m.geometry=sets[i][k]});return getReadout();}
 function dispose(){if(dead)return;dead=true;shell.removeFromParent();meshes.forEach(m=>m.material.dispose());sets.flat().forEach(g=>g.dispose());owned.delete(body);}
 update();return {update,getReadout,setMode,toggle:()=>setMode(1-mode),dispose};
}
