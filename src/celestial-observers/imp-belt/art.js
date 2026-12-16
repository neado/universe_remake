import {MODE,SECTOR_ROTATION} from './model.js';
export const MAX_ADDED_SURFACE_Y=39;
const random=(i,q)=>{const x=Math.sin((i+31)*14.3257+q*78.4418)*43758.5453;return x-Math.floor(x);};
const patch=[ [.415,1663,.072,65,19],[.538,1700,.066,52,83],[.612,1747,.097,62,68],[.742,1660,.082,46,50] ];
export function positions(){
 const large=[{a:.557,r:1708,y:7,s:15,k:0},{a:.573,r:1741,y:-4,s:10,k:1},{a:.542,r:1651,y:2,s:8.4,k:2},
  {a:.626,r:1690,y:9,s:11,k:3},{a:.469,r:1721,y:4,s:9.2,k:4}];
 const small=[];
 for(let j=0;j<patch.length;j++){
  const [t,r, da,dr,count]=patch[j];
  for(let i=0;i<count;i++){
   const k=i+100*j+10,u=random(k,1),v=random(k,2),w=random(k,3),m=random(k,4),n=random(k,5);
   const item={a:t+(u-v)*da*2.5,r:r+(w-m)*dr*2.4,y:(n-.5)*38,s:.28+Math.pow(v,2.8)*2.05,k};
   if(i%7===3){item.s=2.4+Math.pow(v,2)*5;large.push(item);}
   else small.push(item);
  }
 }
 return {large,small};
}
function rock(T,kind,detail){
 const geo=new T.IcosahedronGeometry(1,detail),p=geo.attributes.position,N=geo.attributes.normal;
 const ox=.61*kind;
 const w=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),q0=new T.Vector3(),q1=new T.Vector3(),f0=new T.Vector3(),f1=new T.Vector3();
 const axisY=new T.Vector3(0,1,0),axisX=new T.Vector3(1,0,0);
 function evalPoint(x,y,z,out){
  const broad=.88+.12*Math.sin(x*4.1+z*2.2+ox)+.09*Math.cos(y*5.4-x*1.7)+.058*Math.sin(z*9.2-x*2.8);
  const ridge=.032*Math.pow(Math.abs(Math.sin(x*16+4*y+z*13+Math.sin(10*y))),2.2);
  const grit=.016*Math.sin(x*28.4+z*19.3)*Math.sin(y*16.6+z*21.1);
  const edge=Math.max(0,x*.57+y*.34-z*.5-.29);
  const d=broad+ridge+grit-edge*.24;
  return out.set(x*d,y*d*(.75+kind*.037),z*d*(1.09-kind*.06));
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  w.set(x,y,z).normalize();
  evalPoint(w.x,w.y,w.z,q0);p.setXYZ(i,q0.x,q0.y,q0.z);
  u.crossVectors(w,Math.abs(w.y)>.86?axisX:axisY).normalize();v.crossVectors(w,u).normalize();
  q1.copy(w).addScaledVector(u,.0039).normalize();evalPoint(q1.x,q1.y,q1.z,f0).sub(q0);
  q1.copy(w).addScaledVector(v,.0039).normalize();evalPoint(q1.x,q1.y,q1.z,f1).sub(q0);
  q1.crossVectors(f0,f1).normalize();if(q1.dot(w)<0)q1.negate();
  N.setXYZ(i,q1.x,q1.y,q1.z);
 }
 geo.computeBoundingSphere();
 return geo;
}
const vert=`
 varying vec3 pWorld;varying vec3 nWorld;varying vec3 field;varying vec3 tint;
 void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  pWorld=(modelMatrix*p).xyz;
  vec3 scl=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec3 n=mat3(instanceMatrix)*(normal/max(scl*scl,vec3(.0001)));
  nWorld=mat3(modelMatrix)*normalize(n);
  field=position;
  #ifdef USE_INSTANCING_COLOR
   tint=instanceColor;
  #else
   tint=vec3(.31);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(pWorld,1.);
 }`;
const frag=`
 uniform vec3 star;varying vec3 pWorld;varying vec3 nWorld;varying vec3 field;varying vec3 tint;
 float sh(vec3 p){p=fract(p*.3183099+vec3(.12,.43,.79));p*=18.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float sn(vec3 p){vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(mix(sh(i),sh(i+vec3(1,0,0)),u.x),mix(sh(i+vec3(0,1,0)),sh(i+vec3(1,1,0)),u.x),u.y),
    mix(mix(sh(i+vec3(0,0,1)),sh(i+vec3(1,0,1)),u.x),mix(sh(i+vec3(0,1,1)),sh(i+vec3(1,1,1)),u.x),u.y),u.z);}
 void main(){
  vec3 sunlight=normalize(star-pWorld),n=normalize(nWorld);
  float lam=max(0.,dot(n,sunlight)), grain=sn(field*44.8+7.), dust=sn(field*14.4+vec3(0.,1.,7.));
  float scar=pow(1.-abs(sin(27.*field.y+7.3*field.x+2.8*dust+1.85*sn(field*8.))),11.);
  float ash=sn(field*102.3+15.);
  vec3 cold=vec3(.51,.57,.68)*(.19+.22*max(0.,n.y));
  vec3 warm=vec3(1.04,.92,.78)*(pow(lam,.77)*1.12);
  vec3 regolith=tint*(.53+.53*dust+.23*grain+.14*ash)+vec3(.045,.034,.024)*scar;
  gl_FragColor=vec4(regolith*(cold+warm),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
export function attachBeltSurvey(T,group,stock,spec){
 const {large,small}=positions(),disposables=[];
 const material=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{star:{value:new T.Vector3(spec.pos[0],spec.pos[1]+8,spec.pos[2])}}});
 disposables.push(material);
 const strong=['#928271','#7d8089','#a08a7a','#867f78','#78818c','#b89a84'];
 const ash=['#9a8d7c','#776f6a','#92959b','#818b99','#a39b8b','#807872'];
 if(stock.isInstancedMesh){
  stock.geometry.dispose();stock.material.dispose();
  stock.geometry=rock(T,2,5);stock.material=material;
  disposables.push(stock.geometry);
  const color=new T.Color();
  for(let i=0;i<stock.count;i++)stock.setColorAt(i,color.set(ash[i%ash.length]));
  stock.instanceColor.needsUpdate=true;
 }
 const obj=new T.Object3D(),shell=new T.Group();shell.name='imperial-belt-local-survey-field';
 const tables=[];
 for(const [data,detailed,palette] of [[large,true,strong],[small,false,ash]]){
  const nodes=[];
  for(let j=0;j<3;j++){
   const samples=data.filter((_,i)=>i%3===j), geo=rock(T,j+1,detailed?10:2);
   const mesh=new T.InstancedMesh(geo,material,samples.length);
   mesh.name=detailed?'belt-highlight-rocks':'belt-small-fragments';
   const color=new T.Color();
   for(const [i,{a,r,y,s,k}] of samples.entries()){
    obj.position.set(Math.cos(a+SECTOR_ROTATION)*r,y,Math.sin(a+SECTOR_ROTATION)*r);
    obj.rotation.set(random(k,7)*Math.PI*2,random(k,8)*Math.PI*2,random(k,9)*Math.PI*2);
    obj.scale.set(s*(.85+.16*random(k,11)),s*(.72+.24*random(k,12)),s*(.89+.13*random(k,13)));
    obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,color.set(palette[k%palette.length]));
   }
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
   disposables.push(geo);nodes.push(mesh);shell.add(mesh);
  }
  tables.push(nodes);
 }
 stock.add(shell);
 let mode='all';
 group.userData.beltSurvey={shell,large:tables[0],small:tables[1],setMode(k){
  if(!Object.hasOwn(MODE,k))return false;
  mode=k;for(const m of tables[1])m.visible=k==='all';return true;
 }, get mode(){return mode;}};
 return disposables;
}
