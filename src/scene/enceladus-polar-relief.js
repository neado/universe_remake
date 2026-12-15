import * as THREE from 'three';
import { ENCELADUS_POLAR_PACKED } from './enceladus-polar-bake.js';

// Cassini-informed morphology; these are normalized *design* coordinates,
// not a projected spacecraft map or a measured elevation product.
const DOMAIN=.81;
const TABLE=129;
const NORTHERN_RINGS=37;
const POLAR_RINGS=66;
const LONGITUDES=132;
const STEPS=[.010,.022,.043,.075,.117];
const soft=(a,b,x)=>{
  const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
};
const bell=x=>Math.exp(-x*x);
const guide=(f,v)=>f.u+f.bend*Math.sin(v*9+f.phase)+.006*Math.sin(v*23-f.phase);
const forks=[
  {a:-.081,b:.296,s:.63,sign:-1,l:.021},
  {a:.014,b:.321,s:.77,sign:1,l:.012},
];

export function sampleEnceladusPolarRelief(u,v,faults,out=[0,0,0,0]){
  out[0]=out[1]=out[2]=out[3]=0;
  const r=Math.hypot(u,v);
  if(r>.776)return out;
  const a=Math.atan2(v,u);
  // Irregular transition near 55° S. Distinct sectors, rather than a
  // continuous topographic ring, dip into the younger, lower terrain.
  const rimR=.575+.024*Math.sin(3*a+.91)+.027*Math.cos(5*a-.4)
                   +.017*Math.sin(7*a+1.8)+.014*Math.sin(2*a-.58);
  const s=r-rimR;
  const gate=1-soft(.703,.776,r);
  const inner=1-soft(-.12,-.02,s);
  const outer=soft(-.026,.018,s)*(1-soft(.035,.147,s));
  const sectors=soft(-.73,.62,Math.sin(a*4.0+.51)+.40*Math.sin(a*7-1));
  const scarp=bell((s+(.011*Math.sin(a*5-.30)))/.028)*(.33+.67*sectors);
  const talus=bell((s+.037)/.039)*(.38+.62*soft(-.61,.48,Math.sin(a*8-.25)));
  const benches=bell((s-.034)/.026)*soft(-.24,.72,Math.sin(a*6.0+1.33));
  let h=.0021*outer+.0037*scarp+.00188*benches+.00175*talus;
  let stone=.72*scarp+.49*talus;
  let cut=0;
  for(let i=0;i<faults.length;i++){
    const f=faults[i],off=u-guide(f,v);
    const taper=(1-soft(f.len*.59,f.len*1.01,Math.abs(v+.02*Math.sin(f.phase))))*inner;
    const w=.0105+.0055*(.5+.5*Math.sin(v*19+f.phase*1.51));
    const sw=Math.sin(27*v+f.phase);
    const deep=bell((off+.002*sw)/(w*1.18));
    const fractured=.52+.48*soft(-.58,.42,Math.sin(v*(18.5+i*4.1)+f.phase+1.6*Math.sin(v*9)));
    const up=bell((off-w*1.12-.004*sw)/.017)*(.40+.60*fractured);
    const front=bell((off+w*.96+.003*sw)/.014)*(.45+.55*soft(-.57,.77,Math.cos(v*24-f.phase)));
    h+=taper*(-.0037*deep+.0036*up+.0019*front);
    stone+=taper*(.27*deep+.59*up+.37*front);
    cut+=taper*deep*.57;
    // Two non-identical local branches merge into the retained main faults.
    if(i===0 || i===2){
      const f2=forks[i===0?0:1];
      const t=soft(f2.a,f2.a+.045,v)*(1-soft(f2.b-.052,f2.b,v))*inner;
      const off2=off-f2.sign*(Math.max(0,v-f2.a)*f2.s+f2.l*Math.sin(v*7));
      const branchBed=bell(off2/.012)*t;
      const branchLip=bell((off2+.014*f2.sign)/.017)*t;
      h+=-.0019*branchBed+.0013*branchLip;
      stone+=.42*branchLip;cut+=.58*branchBed;
    }
  }
  // Longer north-tapering, funnel-like breaks at the margin. Only three
  // channels interrupt the curved scarp; no all-around artificial grid.
  for(const [ux,uz,k] of breaks){
    const x=ux*u+uz*v, y=ux*v-uz*u;
    const span=soft(.393,.469,x)*(1-soft(.635,.767,x));
    const spread=Math.max(0,.71-x)*k;
    const split=bell((Math.abs(y-.010*Math.sin(x*35))-spread)/.017)*span;
    const nose=bell((y-.014*Math.sin(x*27))/.017)*soft(.57,.66,x)*(1-soft(.707,.765,x));
    h-=.0035*split+.0023*nose;
    cut+=.78*split+.40*nose;
  }
  // Large localized slumped wedges and sparse crossing crests above
  // otherwise subdued younger plains, at a visible regional scale.
  const patches=inner*soft(.095,.22,r)*(1-soft(.47,.54,r));
  const strain= u*.74-v*.56 + .052*Math.sin(11*v+5*u);
  const folds=bell((Math.sin(strain*36+.39)-.84)/.19)
    *soft(-.23,.56,Math.sin(u*16+v*7)+.28*Math.sin(v*27-1.24));
  h+=.00165*patches*folds;
  h+=.0020*iceWedges(u,v)*inner;
  out[0]=h*gate;
  out[1]=THREE.MathUtils.clamp(stone+.26*patches*folds,0,1)*gate;
  out[2]=THREE.MathUtils.clamp(cut,0,1)*gate;
  out[3]=inner*gate;
  return out;
}
const breaks=[.32,2.58,-1.58].map((a,i)=>[Math.cos(a),Math.sin(a),[.27,.33,.20][i]]);
function iceWedges(u,v){
  return .61*bell(Math.hypot((u+.194+v*.24)/.033,(v-.261)/.043))
        +.68*bell(Math.hypot((u-.212-v*.20)/.037,(v+.213)/.055))
        +.84*bell(Math.hypot((u+.367-v*.11)/.044,(v+.102)/.043));
}

// Cached normalized geometry/attributes are data only; own GL buffer
// objects per stage so transfer and disposal remain isolated.
let template=null;
const CHANNELS=12;
function unpackPolar(){
  const n=(NORTHERN_RINGS+POLAR_RINGS+1)*(LONGITUDES+1);
  const planes=new Uint8Array(n*CHANNELS);
  const data=atob(ENCELADUS_POLAR_PACKED);
  let bytes=0,target=0;
  while(bytes<data.length && target<planes.length){
    const control=data.charCodeAt(bytes++),size=1+(control&127);
    if(control>=128)target+=size;
    else for(let j=0;j<size;j++)planes[target++]=data.charCodeAt(bytes++);
  }
  if(bytes!==data.length||target!==planes.length)throw new Error('Invalid Enceladus polar terrain payload length');
  const decoded=new Uint8Array(planes.length);
  for(let c=0;c<CHANNELS;c++){
    let value=0;
    for(let i=0;i<n;i++){
      value=(value+planes[c*n+i])&255;
      decoded[i*CHANNELS+c]=value;
    }
  }
  return decoded;
}
function makeTemplate(faults,rotation,baked=null){
  const heights=baked?null:new Float32Array(TABLE*TABLE);
  const gridScale=(TABLE-1)/(2*DOMAIN);
  const tmp=[0,0,0,0];
  if(!baked)for(let j=0;j<TABLE;j++)for(let i=0;i<TABLE;i++){
    heights[j*TABLE+i]=sampleEnceladusPolarRelief(i/gridScale-DOMAIN,j/gridScale-DOMAIN,faults,tmp)[0];
  }
  function gridHeight(u,v){
    const x=(u+DOMAIN)*gridScale,z=(v+DOMAIN)*gridScale;
    if(x<0||z<0||x>=TABLE-1||z>=TABLE-1)return 0;
    const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j,k=j*TABLE+i;
    const lo=heights[k]*(1-a)+heights[k+1]*a,hi=heights[k+TABLE]*(1-a)+heights[k+TABLE+1]*a;
    return lo*(1-b)+hi*b;
  }
  function horizon(u,v,y,height,dir){
    let peak=0;
    const du=dir===0?1:dir===1?-1:0;
    const dv=dir===2?1:dir===3?-1:0;
    for(const k of STEPS){
      const U=u+du*k,V=v+dv*k,rr=U*U+V*V;
      if(rr>=.984)continue;
      const Y=-Math.sqrt(1-rr),H=gridHeight(U,V);
      const dot=u*U+v*V+y*Y;
      const tangent=(1+H)*Math.sqrt(Math.max(.000001,1-dot*dot));
      // Include curvature and the margin between sampled and actual
      // diagonal surface spans. This is a local horizon, not global GI.
      peak=Math.max(peak,((1+H)*dot-(1+height))/tangent);
    }
    return Math.min(peak,.26);
  }
  const width=LONGITUDES,height=NORTHERN_RINGS+POLAR_RINGS,rows=width+1;
  const cs=Math.cos(rotation),ss=Math.sin(rotation),transition=2.246;
  const pos=new Float32Array((height+1)*rows*3);
  const data=new Float32Array(pos.length);
  const shade=new Float32Array((height+1)*rows*4);
  const indices=new Uint16Array(width*(height-1)*6);
  const preNormals=baked?new Float32Array(pos.length):null;
  const cx=new Float32Array(rows),sz=new Float32Array(rows);
  for(let i=0;i<rows;i++){
    const angle=2*Math.PI*(i%width)/width;
    cx[i]=-Math.cos(angle);sz[i]=Math.sin(angle);
  }
  let indexCount=0;
  for(let j=0;j<=height;j++){
    const theta=j<=NORTHERN_RINGS?transition*j/NORTHERN_RINGS:
      transition+(Math.PI-transition)*(j-NORTHERN_RINGS)/POLAR_RINGS;
    const y=Math.cos(theta),r=Math.sin(theta);
    for(let i=0;i<=width;i++){
      const x=r*cx[i],z=r*sz[i];
      const local=y<-.61;
      let dh=0,rock=0,fracture=0,plain=0;
      const n=j*rows+i,q=n*3;
      if(baked){
        const k=n*CHANNELS;
        dh=(((baked[k+1]<<8)|baked[k])<<16>>16)*.000001;
        rock=baked[k+2]/255;fracture=baked[k+3]/255;plain=baked[k+4]/255;
        if(y<-.68){
          for(let dir=0;dir<4;dir++)shade[n*4+dir]=baked[k+5+dir]*(.26/255);
        }
        preNormals[q]=local?(baked[k+9]-128)/127:x;
        preNormals[q+1]=local?(baked[k+10]-128)/127:y;
        preNormals[q+2]=local?(baked[k+11]-128)/127:z;
      }else if(local){
        const u=cs*x+ss*z,v=-ss*x+cs*z;
        sampleEnceladusPolarRelief(u,v,faults,tmp);
        [dh,rock,fracture,plain]=tmp;
        if(y<-.68)for(let dir=0;dir<4;dir++)shade[n*4+dir]=horizon(u,v,y,dh,dir);
      }
      pos[q]=x*(1+dh);pos[q+1]=y*(1+dh);pos[q+2]=z*(1+dh);
      data[q]=rock;data[q+1]=fracture;data[q+2]=plain;
      if(j<height && i<width){
        const a=n+1,b=n,c=n+rows,d=c+1;
        if(j>0){indices[indexCount++]=a;indices[indexCount++]=b;indices[indexCount++]=d;}
        if(j<height-1){indices[indexCount++]=b;indices[indexCount++]=c;indices[indexCount++]=d;}
      }
    }
  }
  const idx=indices;
  if(indexCount!==idx.length)throw new Error('Unexpected Enceladus polar topology count');
  if(preNormals)return {pos,norm:preNormals,idx,data,shade};
  // Offline only. Store the actual baked normals instead of recomputing
  // 27k neighbouring triangle contributions on first orbit entry.
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.BufferAttribute(pos,3));
  mesh.setIndex(new THREE.BufferAttribute(idx,1));
  mesh.computeVertexNormals();
  const normals=mesh.getAttribute('normal');
  const v=new THREE.Vector3(),neighbor=new THREE.Vector3();
  for(let j=1;j<height;j++){
    const k=j*rows;
    v.fromBufferAttribute(normals,k).add(neighbor.fromBufferAttribute(normals,k+width)).normalize();
    normals.setXYZ(k,v.x,v.y,v.z);normals.setXYZ(k+width,v.x,v.y,v.z);
  }
  for(const pole of [0,height]){
    const row=pole*rows;
    v.set(0,0,0);
    for(let i=0;i<rows;i++)v.add(neighbor.fromBufferAttribute(normals,row+i));
    v.normalize();
    for(let i=0;i<rows;i++)normals.setXYZ(row+i,v.x,v.y,v.z);
  }
  return {pos,norm:normals.array,idx,data,shade};
}
// Offline only: reconstruct the documented procedural design. The normal
// browser path never runs the 129² terrain or the angular slope sampling.
export function bakeEnceladusPolarSamples(faults,rotation){
  const t=makeTemplate(faults,rotation),n=t.pos.length/3;
  const planes=new Uint8Array(n*CHANNELS),previous=new Uint8Array(CHANNELS);
  const signed=x=>Math.round(127*THREE.MathUtils.clamp(x,-1,1))+128;
  const southStart=Math.ceil((NORTHERN_RINGS+(Math.acos(-.61)-2.246)/(Math.PI-2.246)*POLAR_RINGS))*(LONGITUDES+1);
  for(let i=0;i<n;i++){
    const j=i*3,p=t.pos;
    const h=Math.round((Math.hypot(p[j],p[j+1],p[j+2])-1)*1e6);
    const values=[h&255,(h>>8)&255,Math.round(255*t.data[j]),Math.round(255*t.data[j+1]),
      Math.round(255*t.data[j+2]),...t.shade.subarray(i*4,i*4+4).map(x=>Math.round(x*255/.26)),
      i>=southStart?signed(t.norm[j]):0,i>=southStart?signed(t.norm[j+1]):0,i>=southStart?signed(t.norm[j+2]):0];
    for(let c=0;c<CHANNELS;c++){
      planes[c*n+i]=(values[c]-previous[c])&255;previous[c]=values[c];
    }
  }
  return planes;
}
export function makeEnceladusPolarGeometry(radius){
  template??=makeTemplate(null,.51,unpackPolar());
  const geo=new THREE.BufferGeometry();
  const pos=template.pos.map(v=>v*radius);
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.BufferAttribute(template.norm.slice(),3));
  geo.setAttribute('aSouthHorizon',new THREE.BufferAttribute(template.shade.slice(),4));
  geo.setAttribute('aSouthLandform',new THREE.BufferAttribute(template.data.slice(),3));
  geo.setIndex(new THREE.BufferAttribute(template.idx.slice(),1));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),radius*1.012);
  geo.parameters={radius};
  return geo;
}

