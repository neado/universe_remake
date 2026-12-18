import * as T from 'three';import {ID,SYS,ROUTE,displacement,rnd} from './model.mjs';
const owners=new WeakSet(),V=(x,y,z)=>new T.Vector3(x,y,z);
const noise='float H(vec3 p){p=fract(p*.3183099+vec3(.13,.57,.91));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float N(vec3 p){vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(mix(H(i),H(i+vec3(1,0,0)),u.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),u.x),u.y),mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),u.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1,1,1)),u.x),u.y),u.z);}';
const rv='varying vec3 P;varying vec3 W;varying vec3 SN;varying float worldScale;void main(){worldScale=length(modelMatrix[0].xyz);P=position;SN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);W=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const rf='varying vec3 P;varying vec3 W;varying vec3 SN;varying float worldScale;uniform vec3 star;uniform float key;'+noise+
'void main(){vec3 l=normalize(star-W),v=normalize(cameraPosition-W),a=P+vec3(1.3,key,.7);float b=N(a*3.5),c=N(a*9.7+vec3(2.*b)),g=N(a*28.+vec3(1.7*c)),d=N(a*67.+vec3(2.*g)),e=N(a*156.);float br=N(a*4.7+vec3(.7*c,1.05*b,.41*g)),cleft=abs(br-.472+.045*(d-.5));float vein=exp(-22.*cleft)*smoothstep(.29,.78,c+.21*g);float grain=.66*g+.34*d,clast=smoothstep(.52,.68,grain+.10*(b-.5));float dark=1.-smoothstep(.25,.47,b*.51+.28*c+.21*g);vec3 rind=mix(vec3(.045,.045,.052),vec3(.169,.136,.112),b*.7+.3*g);vec3 light=mix(vec3(.216,.203,.182),vec3(.485,.349,.221),.53*b+.47*c);float cut=smoothstep(.23,.65,P.x+.35*b+.19*c);vec3 base=mix(rind,light,clamp(.13+.53*cut+.39*clast+.29*vein,0.,1.));base*=.65+.4*d+.18*e-.42*dark-.27*exp(-170.*cleft)*smoothstep(.34,.64,c);float rough=g*.022+d*.004+e*.001+vein*.012-dark*.022;vec3 n=normalize(SN),f=normalize(cross(dFdx(W),dFdy(W)));if(dot(f,n)<0.)f=-f;n=normalize(mix(n,f,.075));vec3 dp1=dFdx(W),dp2=dFdy(W),r1=cross(dp2,n),r2=cross(n,dp1);float det=dot(dp1,r1);n=normalize(n-sign(det)*(dFdx(rough)*r1+dFdy(rough)*r2)*(.18*worldScale)/max(abs(det),.0001));float nl=dot(n,l),wrap=max(.12+.88*nl,0.);vec3 lum=vec3(.16,.19,.24)+vec3(1.43,1.00,.70)*wrap;vec3 col=base*lum+.07*pow(1.-max(dot(n,v),0.),4.)*smoothstep(-.26,.65,nl)*vec3(.94,.56,.31);gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}';
function rock(seed,detail){
 const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,norm=g.attributes.normal,r=rnd(seed),ph=r()*7,planes=Array.from({length:8},()=>[V(r()-.5,r()-.5,r()-.5).normalize(),.78+.19*r()]),pits=Array.from({length:18},()=>[V(r()-.5,r()-.5,r()-.5).normalize(),.115+.21*r(),.035+.068*r()]);
 function carve(v){const {x,y,z}=v;let sz=1+.12*Math.sin(4*x+ph+.75*Math.sin(3*z))*Math.sin(3*y+1)+.064*Math.sin(7*z+1+ph)*Math.cos(6*x-3*y)+.014*Math.sin(17*x+9*z)*Math.sin(12*y-ph);
 for(const [n,d] of planes)if(v.dot(n)>.38)sz=Math.min(sz,d/v.dot(n));let tx=Math.min(.74+.09*y-.13*z,x*sz);
 let scar=0;for(const [n,w,h] of pits){const d2=2-2*v.dot(n);if(d2>1.7*w*w)continue;const d=Math.sqrt(Math.max(0,d2))/w;scar+=-h*Math.max(0,1-d*d)**2+.14*h*Math.exp(-Math.pow((d-.94)/.16,2));}
 return V(tx*1.18+.09*y*y+scar*x,y*(sz+scar)*.72,z*(sz+scar)*.90+.09*x);}
 for(let i=0;i<p.count;i++){let d=new T.Vector3().fromBufferAttribute(p,i).normalize(),q=carve(d),right=d.clone().cross(Math.abs(d.y)>.9?V(1,0,0):V(0,1,0)).normalize(),up=d.clone().cross(right).normalize();
 const tangent=v=>carve(d.clone().addScaledVector(v,.006).normalize()).sub(carve(d.clone().addScaledVector(v,-.006).normalize()));
 let n=tangent(right).cross(tangent(up)).normalize();if(n.dot(d)<0)n.negate();p.setXYZ(i,q.x,q.y,q.z);norm.setXYZ(i,n.x,n.y,n.z);}
 g.computeBoundingSphere();return g;}
const dv='attribute float seed;attribute float gain;varying vec2 Q;varying float K;varying float G;void main(){Q=uv;K=seed;G=gain;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const df='varying vec2 Q;varying float K;varying float G;'+noise+'void main(){float t=Q.x,y=Q.y;vec3 p=vec3(t*6.+K,y*.81,K*.42);float a=N(p),b=N(p*3.2+vec3(a*2.4)),c=N(p*8.2+b*2.4),dist=abs(y+.5*(a-.5)+.31*(b-.5)+.12*(c-.5));float env=(1.-smoothstep(.6,1.,dist))*smoothstep(0.,.13,t)*smoothstep(0.,.32,1.-t),crest=exp(-dist*dist/.074),alpha=env*G*(.09+.78*crest)*(.09+.76*a+.62*b+.21*c);if(alpha<.006)discard;vec3 color=mix(vec3(.104,.073,.069),vec3(.65,.34,.145),.48*a+.35*b+.14*crest);gl_FragColor=vec4(color,min(alpha,.72));\n#include <colorspace_fragment>\n}';
export function createNativeEffect({body,id,systemId,route}){
 if(!body||id!==ID||systemId!==SYS||route!==ROUTE||owners.has(body))return null;
 const group=new T.Group();group.name='Betelgeuse: fractured rock family';group.position.x=1690;body.add(group);owners.add(body);
 const gs=[],ms=[],r=rnd(374029),star=body.getWorldPosition(new T.Vector3());
 for(let j=0;j<9;j++){gs.push(rock(7053+81*j,j===0?27:j<3?16:7));ms.push(new T.ShaderMaterial({uniforms:{key:{value:(j+.5)*.97},star:{value:star}},vertexShader:rv,fragmentShader:rf}));}
 function mesh(x,y,z,size,j,rx,ry,rz){let m=new T.Mesh(gs[j],ms[j]);m.position.set(x,y,z);m.scale.setScalar(size);m.rotation.set(rx,ry,rz);group.add(m);}
 [[0,0,0,30,0,.21,-.3],[27,7,-24,14,.3,-.42,.27],[-23,-8,-33,10,.22,.71,-.16],[46,-7,-40,7,.43,-1.1,.54],[-61,16,-88,13,1.1,-.32,1.1],[70,5,-106,20,.56,.36,.12],[-107,4,-172,16,.87,.21,1.23]].forEach(([x,y,z,s,a,b,c],j)=>mesh(x,y,z,s,j,a,b,c));
 for(let j=0;j<94;j++){const t=r(),s=r(),arc=j<66;let x=arc?10+(t-.25)*116+(r()-.5)*32:(r()-.5)*360,y=arc?-7+14*Math.sin(4*t+.35)+(r()-.5)*(10+12*t):(r()-.5)*47,z=arc?-8-95*t+(r()-.5)*(15+35*t):-42-r()*201;mesh(x,y,z,(.35+4.7*s*s*s)*(arc?1:3),3+j%6,r()*5,r()*4,r()*6);}
 // Upgrade nearby stock rocks at their ORIGINAL transforms, keeping the distant instanced belt.
 // The instance table is restored byte-for-byte before disposing the opt-in renderer.
 const inst=body.userData.rockInst,replaced=[];if(inst?.isInstancedMesh){
  for(let i=0;i<inst.count;i++){let m=new T.Matrix4();inst.getMatrixAt(i,m);const pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();m.decompose(pos,rot,scale);
   if(Math.abs(pos.x-1690)>225||Math.abs(pos.z)>310||Math.abs(pos.y)>74)continue;
   replaced.push([i,m]);const repl=new T.Mesh(gs[3+i%6],ms[3+i%6]);repl.position.copy(pos);repl.position.x-=1690;repl.quaternion.copy(rot);repl.scale.copy(scale);group.add(repl);
   const muted=m.clone();for(const k of [0,1,2,4,5,6,8,9,10])muted.elements[k]=0;inst.setMatrixAt(i,muted);
  }if(replaced.length)inst.instanceMatrix.needsUpdate=true;
 }
 const positions=[],uv=[],idx=[],keys=[],gains=[],ages=[];
 for(let j=0;j<57;j++){const f=j%3,x=[12,21,-8][f]+(r()-.5)*7,y=[-6,5,-1][f]+(r()-.5)*6,z=[4,-29,-19][f]+(r()-.5)*6,lift=[8,17,-10][f]+(r()-.5)*6,bend=[4,-4,8][f]+(r()-.5)*6,sweep=[-58,-87,-64][f]+(r()-.5)*26,k=r()*22,ph=r()*7,width=j<7?10:2.4+r()*7.5,seed=r()*41,gain=j<7?.49:.15+r()*.25,start=positions.length/3;
 for(let i=0;i<=24;i++){const t=i/24;for(const q of [-1,1]){let sp=(.35+t)*width*q*(.68+.32*Math.sin(4*t+ph)),billow=Math.sin(Math.PI*t)*(2.4*Math.sin(5*t+ph)+1.2*Math.sin(10*t+.71*ph));ages.push(t);positions.push(x+(7+k)*t+.12*sp,y+lift*t+bend*t*t+billow+sp*(.65+.18*Math.sin(4*t+ph)),z+sweep*t+10*t*t+1.8*billow+.68*sp+2*t*Math.sin(t*4+ph));uv.push(t,q);keys.push(seed);gains.push(gain);}if(i<24){let n=start+2*i;idx.push(n,n+1,n+2,n+2,n+1,n+3);}}}
 let g=new T.BufferGeometry(),attr=new T.Float32BufferAttribute(positions,3);g.setIndex(idx);g.setAttribute('position',attr);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('seed',new T.Float32BufferAttribute(keys,1));g.setAttribute('gain',new T.Float32BufferAttribute(gains,1));
 let mat=new T.ShaderMaterial({vertexShader:dv,fragmentShader:df,transparent:true,side:T.DoubleSide,depthWrite:false});mat.forceSinglePass=true;
 let dust=new T.Mesh(g,mat);dust.name='Size sorted plume';dust.frustumCulled=false;group.add(dust);let mode=0,dead=false;
 function setMode(v){if(dead)return;mode=Number(v)===1?1:0;const grain=mode?10:40;ages.forEach((t,i)=>attr.setX(i,positions[3*i]+displacement(grain,t)));attr.needsUpdate=true;g.computeBoundingSphere();}setMode(0);
 function getReadout(){return {id:ID,mode,geometryMounted:!dead&&group.parent===body,rockCount:101,refinedStock:replaced.length,grainMicron:mode?10:40,modelDrift:mode?72:18,fanTipX:+attr.getX(48).toFixed(3),label:'碎裂面 · 辐射压分选 | '+(mode?10:40)+' μm · 尘幕漂移 '+(mode?72:18)+' u（模型）'};}
 return {setMode,toggle:()=>setMode(1-mode),getReadout,resetDefault:()=>setMode(0),update(){},dispose(){if(dead)return;dead=true;for(const [i,m] of replaced)inst.setMatrixAt(i,m);if(replaced.length)inst.instanceMatrix.needsUpdate=true;owners.delete(body);group.removeFromParent();[...gs,...ms,g,mat].forEach(x=>x.dispose());}};
}
