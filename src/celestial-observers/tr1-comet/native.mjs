import * as T from 'three';
import {parcel,rand,CUT,GAP,LENGTH} from './tail.mjs';
const owners=new WeakMap(), id0='tr1-comet', system0='trappist-seven', route0='deep-approach:tr1-comet';
const vec=()=>new T.Vector3();
function rock(){
 const g=new T.IcosahedronGeometry(1,30),p=g.attributes.position;const col=[],v=vec();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).normalize();const {x,y,z}=v;
  const billow=.49+.23*Math.sin(3.3*x+3.9*y)*Math.sin(3.3*z-.8)+.14*Math.cos(6.2*z+4.7*x)+.08*Math.sin(12*y+8*x+6*z);
  const layer=(Math.sin(33*(y+.24*x-.12*z)+2*Math.sin(5*x)+1.1*Math.cos(7*z))*.5+.5)**5;
  const pit=Math.exp(-((x+.29)**2+(y-.38)**2+(z-.86)**2)/.07);
  const neck=1-.24*Math.exp(-((x-.06)**2)/.043);
  const rho=.78+.32*billow-.26*pit-.025*layer;
  p.setXYZ(i,(1.43*x+.13*y)*rho,(.78*y*neck+.22*x)*rho,(.96*z*neck+.095*x*x)*rho);
  const shale=.16+.26*billow+.12*layer, ice=Math.max(0,Math.min(1,(.84*x+.66*y+.36*z+.33*billow-.61)*4))*Math.max(0,.5+.5*Math.sin(5*z+3*x));
  col.push(shale*.94+.23*ice,shale*.72+.48*ice,shale*.65+.59*ice);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const mat=new T.ShaderMaterial({vertexColors:true,vertexShader:`varying vec3 c,n,p;void main(){c=color;n=normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 c,n,p;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float noise3(vec3 p){vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(a),h(a+vec3(1,0,0)),f.x),mix(h(a+vec3(0,1,0)),h(a+vec3(1,1,0)),f.x),f.y),mix(mix(h(a+vec3(0,0,1)),h(a+vec3(1,0,1)),f.x),mix(h(a+vec3(0,1,1)),h(a+1.),f.x),f.y),f.z);}void main(){float grain=.6*noise3(p*17.)+.27*noise3(p*43.)+.13*noise3(p*97.);vec3 m=normalize(n+.23*(vec3(noise3(p*27.),noise3(p*25.+7.),noise3(p*31.+3.))-.5));float sun=max(dot(m,normalize(vec3(-1.,.17,.08))),0.);vec3 light=vec3(.16,.19,.26)+sun*vec3(1.26,.89,.74);gl_FragColor=vec4(c*light*(.55+.95*grain),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});return new T.Mesh(g,mat);
}
function cloud(kind){
 const plasma=kind==='plasma',count=plasma?12200:12700, r=rand(plasma?408:167);
 const tags=[],dia=[],alpha=[],hue=[],g=new T.BufferGeometry();
 let minDetached=-1, nearest=Infinity;
 for(let i=0;i<count;i++){const t=r()**1.40,lane=[-.93,-.7,-.45,-.28,.06,.28,.61,.88][Math.floor(r()*8)],s=(r()+r()+r()-1.5)*(plasma?.65:1),h=(r()+r()+r()-1.5);
  const fine=i%5===0;
  tags.push([t,s,h,lane]); dia.push(fine?.020+.021*r():(plasma?.14+.19*t:.22+.42*t)*(.8+.5*r()));
  const stripes=plasma?.58+.42*Math.sin(8.5*t+lane*3)**2:.37+.63*Math.cos(8.6*t-lane*2.6)**2;
  const edge=Math.min(1,Math.max(0,(1-t)/.48));
  const taper=(.04+.96*edge*edge*(3-2*edge))*(1-t**12);
  const knots=plasma?.39+.61*(.5+.5*Math.sin(18.4*t+lane*6+.6*Math.sin(12*t)))**2:.48+.52*Math.cos(5.8*t+lane*4.3)**2;
  alpha.push(taper*knots*(fine?.49:(plasma?.092:.066))*stripes*(.98-.7*t)*(.55+.45*r()));
  hue.push(plasma?.19+.67*r()+.12*lane:.13+.76*r());
  const x=.43+LENGTH*t;if(x>=CUT&&x<nearest){nearest=x;minDetached=i;}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3));
 for(const [name,vals] of Object.entries({dia,alpha,hue}))g.setAttribute(name,new T.Float32BufferAttribute(vals,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,uniforms:{plasma:{value:Number(plasma)}},
 vertexShader:`attribute float dia,alpha,hue;varying float a,k;void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(720.*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)*dia/max(.01,-q.z),1.,168.);a=alpha;k=hue;}`,
 fragmentShader:`varying float a,k;uniform float plasma;void main(){vec2 q=2.*gl_PointCoord-1.;float d=dot(q,q);if(d>1.)discard;float f=a*exp(-3.6*d)*(1.-smoothstep(.55,1.,d));vec3 c=plasma>.5?mix(vec3(.073,.094,.52),vec3(.10,.71,1.13),k):mix(vec3(.28,.11,.075),vec3(.80,.48,.29),k);gl_FragColor=vec4(c,f);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Points(g,mat);mesh.name='tr1-comet/'+kind;mesh.frustumCulled=false;mesh.renderOrder=plasma?6:5;
 function write(mode){const p=g.attributes.position;tags.forEach(([t,s,h,l],i)=>p.setXYZ(i,...parcel(kind,t,s,h,l,mode)));p.needsUpdate=true;g.computeBoundingSphere();}
 write(0);return {mesh,write,sample:()=>g.attributes.position.getX(minDetached)};
}
export function createNativeEffect({body,id,radius,systemId,route}={}){
 if(!body?.isObject3D||id!==id0||systemId!==system0||route!==route0||!Number.isFinite(radius)||radius<=0)return null;
 if(owners.has(body))return owners.get(body);const orig=body.children.slice(0,4);
 if(orig.map(c=>c.geometry?.type).join()!=='IcosahedronGeometry,PlaneGeometry,CylinderGeometry,CylinderGeometry')return null;
 const saved=orig.map(o=>o.visible);orig.forEach(o=>o.visible=false);
 const group=new T.Group(), core=rock(),plasma=cloud('plasma'),dust=cloud('dust');
 group.name='tr1-comet/cold-entry';group.scale.setScalar(radius);group.add(core,plasma.mesh,dust.mesh);body.add(group);
 const x=vec(),y=vec(),z=vec(),north=new T.Vector3(0,1,0),mx=new T.Matrix4(),q=new T.Quaternion();
 function update(){body.getWorldPosition(x);const star=body.parent?.localToWorld(new T.Vector3(0,12,-240))??new T.Vector3(0,12,-240);x.sub(star).normalize();z.crossVectors(x,north).normalize();y.crossVectors(z,x).normalize();
 body.getWorldQuaternion(q).invert(); group.quaternion.setFromRotationMatrix(mx.makeBasis(x,y,z)).premultiply(q);}
 let mode=0,closed=false;function setMode(m){if(closed||(m!==0&&m!==1)||m===mode)return; mode=m;plasma.write(m);}
 update();const api={setMode,toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),update,getReadout:()=>closed?null:{mode,id,channel:'main-renderer',geometryMounted:group.parent===body,stockCoreHidden:orig.every(o=>!o.visible),nucleusVertices:core.geometry.attributes.position.count,plasmaParcels:plasma.mesh.geometry.attributes.position.count,dustParcels:dust.mesh.geometry.attributes.position.count,detachedEdgeR:+plasma.sample().toFixed(6),gapR:mode*GAP,label:mode?'风暴后 · 离子尾断口 2.8 核半径 · 尘扇仍连续〔虚构〕':'静风 · 连续等离子细丝与弯曲尘扇〔虚构〕'},
 dispose(){if(closed)return;closed=true;body.remove(group);for(const o of [core,plasma.mesh,dust.mesh]){o.geometry.dispose();o.material.dispose();}orig.forEach((c,i)=>c.visible=saved[i]);owners.delete(body);}};owners.set(body,api);return api;
}
