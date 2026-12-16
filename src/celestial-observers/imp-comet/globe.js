import { frame,tailCenter } from './model.js';
const noise=`
float hash(vec3 p){p=fract(p*.3183099+vec3(.13,.57,.81));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
function rock(THREE,r,star){
 const ends=[[-1.40,0],[-1.28,.33],[-1.09,.65],[-.82,.83],[-.52,.79],[-.25,.60],[-.04,.47],[.23,.48],[.49,.63],[.73,.76],[1.00,.67],[1.22,.46],[1.38,0]];
 const spline=new THREE.SplineCurve(ends.map(([x,y])=>new THREE.Vector2(x,y)));
 const arr=[],index=[];const rings=154,sides=108;
 for(let j=0;j<=rings;j++){
  const q=spline.getPoint(j/rings);const x=q.x;
  for(let i=0;i<sides;i++){
   const a=i/sides*Math.PI*2,si=Math.sin(a),co=Math.cos(a);
   const folds=.083*Math.sin(5*a+x*8.7)+.045*Math.cos(9*a-x*7)+.022*Math.sin(17*a+x*21.7);
   const eroded=.16*Math.exp(-((x-.24)**2)/.085)*Math.pow(Math.max(0,Math.cos(a-.4)),4);
   const rr=Math.max(0,q.y*(1+folds-eroded));
   arr.push((x+.051*Math.sin(a*4+x*5)*rr)*r,(rr*co-.16*x+.12*Math.sin(x*2))*r,(rr*si*.78+.094*Math.sin(x*2.6))*r);
  }
 }
 for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides,c=a+sides,d=b+sides;
  index.push(a,b,c,b,d,c);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));geo.setIndex(index);geo.computeVertexNormals();
 const material=new THREE.ShaderMaterial({
 uniforms:{sun:{value:star.clone()},scale:{value:r}},
 vertexShader:`varying vec3 pos,N,L;uniform float scale;uniform vec3 sun;
 void main(){pos=position/scale;N=normal;
  L=vec3(dot(modelMatrix[0].xyz,sun),dot(modelMatrix[1].xyz,sun),dot(modelMatrix[2].xyz,sun));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 pos,N,L;${noise}
 void main(){
  vec3 p=pos, n=normalize(N);
  float hills=noise(p*4.1), pebbles=noise(p*14.3), chips=noise(p*41.0), grit=noise(p*112.0);
  float bands=sin(p.x*34.+p.z*8.0-3.7*hills+4.*p.y);
  float neck=1.-smoothstep(.18,.73,abs(p.x+.04));
  float trench=pow(1.-clamp(abs(bands),0.,1.),6.)*neck*smoothstep(.38,.60,hills);
  float sediment=smoothstep(.43,.71,noise(p*5.2+.25*pebbles));
  float pit=pow(smoothstep(.48,.82,pebbles*0.73+chips*.27),2.4);
  float shale=(.27*hills+.24*pebbles+.15*chips+.08*grit-.18*pit-.033*trench);
  vec3 v1=dFdx(p),v2=dFdy(p),r1=cross(v2,n),r2=cross(n,v1);
  float det=dot(v1,r1);
  vec3 bump=n;
  if(abs(det)>.0000002)bump=normalize(abs(det)*n-sign(det)*.057*(dFdx(shale)*r1+dFdy(shale)*r2));
  vec3 base=mix(vec3(.081,.074,.071),vec3(.275,.219,.167),.12+.53*sediment);
  base*=.68+.42*pebbles+.26*grit-.16*pit-.13*trench;
  float lit=max(dot(bump,normalize(L)),0.);
  float geometryLight=dot(n,normalize(L));
  float reach=smoothstep(-.1,.24,geometryLight);
  vec3 body=base*(.18+1.70*pow(lit,.86)*reach)+vec3(.027,.032,.039)*(1.-lit)*(.62+.20*chips);

  gl_FragColor=vec4(body,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(geo,material);
 mesh.name='imp-comet:nucleus';return mesh;
}
function strip(THREE,kind,seed,len,width,base,curve,opacity=1){
 const centers=[],tangs=[],attr=[],index=[];
 const n=kind==='jet'?40:92,m=kind==='dust'?18:12;
 const offset=(t)=>{
  const p=kind==='jet'? [base[0]-len*t,base[1]+curve*len*t,base[2]+seed*.14*len*t]
     :tailCenter(kind,t).map(x=>x*len);
  if(kind==='ion'){p[1]+=(seed+.30*Math.sin(21*t+seed*2))*4.8*t;p[2]+=seed*1.1*t;}
  if(kind==='dust'){p[1]+=seed*13*t;p[2]+=seed*t*3;}
  return p;
 };
 for(let j=0;j<=n;j++){
  const t=j/n, now=offset(t), next=offset(Math.min(1,t+.005)),last=offset(Math.max(0,t-.005));
  const tan=next.map((v,k)=>v-last[k]);
  for(let i=0;i<=m;i++){centers.push(...now);tangs.push(...tan);attr.push(t,(2*i-m)/m);}
 }
 for(let j=0;j<n;j++)for(let i=0;i<m;i++){
  const l=j*(m+1)+i, k=l+m+1;
  index.push(l,l+1,k,l+1,k+1,k);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(centers,3));
 g.setAttribute('direction',new THREE.Float32BufferAttribute(tangs,3));g.setAttribute('coord',new THREE.Float32BufferAttribute(attr,2));g.setIndex(index);
 const band=kind==='dust';
 const jet=kind==='jet';
 const shader=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
 uniforms:{width:{value:width},seed:{value:seed},opacity:{value:opacity},kind:{value:jet?2:band?1:0}},
 vertexShader:`attribute vec3 direction;attribute vec2 coord;varying vec2 q;varying float eyeRange;
 uniform float width,kind;
 void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   vec3 fw=normalize(mat3(modelViewMatrix)*direction);
   vec3 vv=normalize(-p.xyz);
   vec3 crossEye=cross(fw,vv);
   vec3 side=normalize(crossEye+vec3(0.0001,0.,0.));
   float s=coord.x;float gap=mix(.18,1.,pow(s,.74));
   if(kind>1.5)gap=mix(.025,1.,pow(s,.74));
   p.xyz+=side*(width*gap*coord.y);
   q=coord;eyeRange=length(p.xyz);gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`uniform float seed,opacity,kind;varying vec2 q;varying float eyeRange;${noise}
 void main(){
  float t=q.x,v=q.y;
  float soft=exp(-v*v*(kind>1.5?4.2:2.4))*(1.-smoothstep(.79,1.,abs(v)));
  float taper=pow(1.-t,kind>1.5?1.9:kind>.5?1.20:1.19);
  float onset=smoothstep(0.,kind>1.5?.035:.04,t);
  float rip=noise(vec3(t*9.2+v*.6,v*3.0,seed*6.9));
  float veils=.62+.38*sin(33.*v-7.*t+1.9*sin(t*7.2+seed*.4));
  float fold=.63+.37*sin(v*51.+7.*t+6.*rip+seed);
  vec3 color=vec3(.105,.59,1.0);
  if(kind>.5)color=mix(vec3(.72,.37,.15),vec3(1.,.80,.55),.35+.60*pow(1.-abs(v),2.));
  if(kind>1.5)color=vec3(.74,.80,.78);
  float alpha=opacity*onset*taper*soft*(kind>.5? .29+.45*veils+.20*rip:.38+.37*fold+.24*rip);
  alpha*=kind>1.5 ? .82 : mix(.26,1.,smoothstep(13.,83.,eyeRange));
  if(alpha<.003)discard;
  gl_FragColor=vec4(color,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(g,shader);mesh.frustumCulled=false;mesh.name='imp-comet:'+kind+':'+seed;
 return mesh;
}
export function buildComet(THREE,spec,star){
 const group=new THREE.Group(),orient=new THREE.Group(),basis=new THREE.Matrix4();
 const toStar=star.clone().sub(new THREE.Vector3(...spec.pos)).normalize();
 const core=rock(THREE,spec.radius*.67,toStar);
 const ion=new THREE.Group(),dust=new THREE.Group(),jets=new THREE.Group();
 ion.add(strip(THREE,'ion',0,1,5.2,null,null,.66));
 for(const s of [-.92,-.31,.34,.87])ion.add(strip(THREE,'ion',s,1-Math.abs(s)*.18,1.6+Math.abs(s)*.3,null,null,.61-Math.abs(s)*.19));
 dust.add(strip(THREE,'dust',0,1,22,null,null,.70));
 dust.add(strip(THREE,'dust',.58,.97,16.2,null,null,.32));
 dust.add(strip(THREE,'dust',-.58,.88,11.5,null,null,.31));
 for(const s of [-1,-.4,.3,1])dust.add(strip(THREE,'dust',s,.72+(.12*(s+1)),2.7,null,null,.21));
 jets.add(strip(THREE,'jet',-.30,16,1.8,[-.95,1.40,-1.95],-.55,.40),
          strip(THREE,'jet',-.13,11.5,1.6,[-2.60,.40,-2.18],-.22,.39),
          strip(THREE,'jet',.92,17,1.9,[-1.84,-1.11,2.35],.43,.33),
          strip(THREE,'jet',.47,11,1.3,[-2.62,.21,1.49],.31,.26),
          strip(THREE,'jet',.03,13,1.4,[-2.12,1.93,-1.32],.31,.30));
 // A small skirt around the nucleus, not an emissive substitute for it.
 // Its analytic soft edge avoids a filled billboard obscuring the surface.
 const halo=new THREE.Mesh(new THREE.PlaneGeometry(43,43),new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
   vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;void main(){float r=length(p);float a=exp(-6.8*r)*(1.-smoothstep(.48,1.,r));
    gl_FragColor=vec4(.43,.54,.63,a*.36);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));
 orient.add(ion,dust,jets,core);group.add(orient,halo);group.position.set(...spec.pos);
 let mode='both';
 const setLayer=k=>{
  if(!['both','dust','ion','nucleus'].includes(k))return false;
  mode=k;dust.visible=k==='both'||k==='dust';ion.visible=k==='both'||k==='ion';return true;
 };
 group.userData.pilgrimComet={setLayer,get layer(){return mode;},core,dust,ion,jets};
 const update=(_elapsed,nextSun)=>{
  if(!nextSun)return;
  const {x,y,z}=frame(THREE,nextSun);
  orient.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));core.material.uniforms.sun.value.copy(nextSun);
 };
 update(0,toStar);
 return {group,halo,update};
}
