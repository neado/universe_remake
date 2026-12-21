import * as T from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {regimes,rng} from './model.mjs';
import {surfaceVents,dustSeed,dustPosition,ionSeed,ionPosition} from './plumes.mjs';
const owned=new WeakMap();
// Two sun-scorched terraces separated by a slumped scar; position-space relief
// keeps lighting attached to real facets as the craft crosses the terminator.
function core(){
 const raw=new T.IcosahedronGeometry(1,44);raw.deleteAttribute('normal');raw.deleteAttribute('uv');const geo=mergeVertices(raw);raw.dispose();const v=new T.Vector3(),p=geo.attributes.position,col=[],color=new T.Color();
 const pits=[[-.7,.61,-.22,.29],[.18,.82,-.48,.34],[.84,.28,.41,.23],[-.28,-.2,.88,.27],[.52,.24,-.78,.39],[-.68,.23,.66,.21],[.23,.65,.70,.17],[-.93,-.18,-.19,.22]];
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).normalize();let {x,y,z}=v;
  const str=Math.sin(x*6+y*4.8+z*2.8+.9*Math.sin(z*3.8+x*4)),lo=Math.sin(4.4*x+2.5*z)*Math.cos(5*y-2*x),gr=Math.sin(47*x-15*z)*Math.sin(34*y+21*z);
  let h=1+.105*lo+.004*gr+.025*Math.tanh(7*str)+.042*Math.sin(12*z+6*x)*Math.cos(9*y);
  const scar=.105*Math.exp(-21*(x+.16)**2-4.3*(y-.13)**2-3.2*(z+.82)**2);h-=scar;let depression=0;for(const [a,b,c,r] of pits){const d=Math.hypot(x-a,y-b,z-c)/r; depression+=.19*Math.exp(-3*d*d)-.062*Math.exp(-26*(d-.83)**2);}
  h-=depression;const ledge=.052*Math.tanh(10*(y+.3*x+.15*Math.sin(5*z)-.34));
  p.setXYZ(i,1.35*(x*h+.10*z*z),.88*y*(h+ledge)*(1-.20*Math.exp(-18*(x-.23)**2)),z*(h+ledge)+.12*x*y);
  const s=.48+.23*lo+.13*str+.023*gr+.028*Math.sin(35*z+14*x)-depression*.8;
  color.setRGB(.16+.27*s,.113+.245*s,.095+.230*s);
  col.push(color.r,color.g,color.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
 const material=new T.ShaderMaterial({vertexColors:true,vertexShader:'varying vec3 n,c,lp;void main(){c=color;lp=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 n,c,lp;float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}float h(vec3 p){return noise(p*3.7)*.44+noise(p*8.1)*.31+noise(p*18.)*.17+noise(p*44.)*.08;}void main(){float v=h(lp);vec3 slope=(vec3(h(lp+vec3(.007,0,0)),h(lp+vec3(0,.007,0)),h(lp+vec3(0,0,.007)))-v)/.007;vec3 nn=normalize(normalize(n)-.11*slope);float l=dot(nn,normalize(vec3(-1.,.23,-.11)));float fine=noise(lp*78.);float rav=abs(noise(lp*4.+vec3(2.,1.,0))-.46+.19*(v-.55));float seam=1.-smoothstep(.012,.065,rav);vec3 rgb=c*(vec3(.090,.103,.132)+max(0.,l)*vec3(1.62,1.11,.88))*(.62+.57*v+.21*fine)*(.99-.32*seam);gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});return new T.Mesh(geo,material);
}
// All geometry and scattering are seeded once. Only the size-dependent
// displacement uniform changes on comparison; no buffer uploads or re-links.
function clouds(vents,ion=false){
 const random=rng(ion?931:3275),n=ion?5600:28500,pts=new T.BufferGeometry(),pos=new Float32Array(3*n),delta=new Float32Array(n),d=new Float32Array(n),a=new Float32Array(n),h=new Float32Array(n);
 for(let i=0;i<n;i++){
  const s=ion?ionSeed(random):dustSeed(random),root=vents[s.v];
  const p=ion?ionPosition(s,root):dustPosition(s,root,1);pos.set(p,3*i);
  if(!ion)delta[i]=s.t*s.t*13.6*(.26+1.28*s.g);
  d[i]=s.diam;a[i]=s.alpha;h[i]=s.shade;
 }
 for(const [key,val,sz] of [['position',pos,3],['deflection',delta,1],['diam',d,1],['density',a,1],['grain',h,1]])pts.setAttribute(key,new T.BufferAttribute(val,sz));
 const mat=new T.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,uniforms:{xt:{value:0},beta:{value:1}},vertexShader:`attribute float diam,density,grain,deflection;varying float v,g;uniform float xt,beta;
 void main(){vec3 p=position;p.x+=(beta-1.)*deflection;p.y+=.035*sin(.55*p.x+xt*.4+grain*4.)*min(1.,p.x*.33);vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(930.*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)*diam/max(1.,-mv.z),1.,180.);v=density;g=grain;}`,
 fragmentShader:`varying float v,g;void main(){vec2 uv=2.*gl_PointCoord-1.;float q=dot(uv,uv);if(q>1.)discard;vec3 color=${ion?'mix(vec3(.035,.118,.19),vec3(.11,.29,.36),g)':'mix(vec3(.38,.105,.035),vec3(1.16,.73,.36),g)'};float w=exp(-3.6*q)*(1.-smoothstep(.52,1.,q));gl_FragColor=vec4(color,v*w);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const obj=new T.Points(pts,mat);obj.frustumCulled=false;obj.renderOrder=ion?1:2;
 function write(beta){mat.uniforms.beta.value=beta;}
 function sample(k){return [pos[3*k]+(mat.uniforms.beta.value-1)*delta[k],pos[3*k+1],pos[3*k+2]].map(a=>+a.toFixed(5));}
 return {obj,write,sample,n};
}
export function createNativeEffect({body,id,systemId,radius,route}={}){
 if(id!=='bet-comet'||systemId!=='betelgeuse-supergiant'||route!=='deep-approach:bet-comet'||!body?.isGroup||!Number.isFinite(radius)||radius<=0)return null;
 if(owned.has(body))return owned.get(body);
 const stock=body.children.slice(0,4); if(stock.map(x=>x.geometry?.type).join()!=='IcosahedronGeometry,PlaneGeometry,CylinderGeometry,CylinderGeometry')return null;
 const orig=stock.map(x=>x.visible);const grp=new T.Group();grp.name='bet-comet/striae';grp.scale.setScalar(radius);const rock=core(),vents=surfaceVents(rock.geometry.attributes.position),dust=clouds(vents),ion=clouds(vents,true);
 grp.add(rock,ion.obj,dust.obj);body.add(grp);stock.forEach(o=>o.visible=false);
 const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4();function orient(){x.set(0,0,1).applyQuaternion(stock[2].quaternion);z.crossVectors(x,new T.Vector3(0,1,0)).normalize();y.crossVectors(z,x).normalize();grp.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));}
 let mode=0,age=0,closed=false;orient();ion.write(1);dust.write(regimes[0].beta);
 function set(i){if(!closed&&i!==mode){mode=i;dust.write(regimes[i].beta);}}
 const api={toggle:()=>set(1-mode),resetDefault:()=>set(0),update(dt){if(!closed){orient();age+=Math.min(.15,Math.max(0,dt||0));for(const e of [ion,dust])e.obj.material.uniforms.xt.value=age;}},getReadout(){if(closed)return null;const k=754;return {mode,id,channel:'main-renderer',grains:dust.n,ions:ion.n,geometryMounted:grp.parent===body,relativeBeta:regimes[mode].beta,positionSample:dust.sample(k),label:'粒径偏置：'+regimes[mode].name+' ｜ 相对辐射压 '+regimes[mode].beta.toFixed(2)};},dispose(){if(closed)return;closed=true;body.remove(grp);for(const o of grp.children){o.geometry.dispose();o.material.dispose();}stock.forEach((o,i)=>o.visible=orig[i]);owned.delete(body);}};
 owned.set(body,api);return api;
}
