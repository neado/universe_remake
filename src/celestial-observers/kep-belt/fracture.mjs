import * as T from 'three';

// Closed polyhedra. The hero is a broken slab with a missing lower-right tooth;
// its cross section tapers back to crust. Bedding steps cross the broken face,
// independent of the mesh triangulation. No billboard, alpha, lights or glow.
const margin=[
 [1.04,.085],[.89,.41],[.68,.41],[.54,.66],[.27,.88],[-.01,.78],[-.36,.93],
 [-.47,.68],[-.76,.69],[-.97,.33],[-.88,.14],[-1.06,-.09],[-.85,-.43],
 [-.76,-.76],[-.44,-.69],[-.17,-.91],[.04,-.74],[.21,-.70],[.31,-.26],
 [.50,-.45],[.74,-.47],[.72,-.27],[.95,-.22]
];
const frac=x=>x-Math.floor(x);
const rnd=(x,y,s=0)=>frac(Math.sin(x*21.137+y*59.391+s*37.17)*43758.54);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const colors={
 crust:[0x5f5860,0x665f64,0x70666a,0x55545b,0x786d68], weather:[0x948171,0xa08a78,0x87786d],
 bed:[0xabb7b7,0x93a3aa,0x9caaad,0xbdc1b8],cut:[0xb8a797,0xad9686,0xc4b3a1,0xb9aca8],
 vein:[0xdfcdb0,0xe7d9bb,0xc8d1c9],shadow:[0x817776,0x806d66,0x8b7770]
};
const fault=(x,y)=> y+.28*x+.085*Math.sin(4.9*x+1.7*y)+.025*Math.sin(12*x+2*y);
function faceZ(x,y,r,v,j,k) {
  const f=fault(x,y), r1=.080*Math.sin(6.7*x+4*y)+.042*Math.sin(11*y-2*x+v);
  const steps=.125*Math.tanh(17*(f-.16))-.085*Math.tanh(21*(f+.36));
  return .47+.26*y-.095*x+r1+steps-.19*Math.exp(-Math.abs(f-.12)*16)
    +.065*r*Math.sin(j*1.59+v)+.055*(rnd(j,k,v)-.5);
}
function pick(surface,x,y,z,i,j,v) {
  const f=fault(x,y), wobble=.028*Math.sin(9*x-3*y)+.014*Math.sin(17*x+y);
  const ledge=Math.min(Math.abs(f-.16+wobble),Math.abs(f+.36+wobble*.65));
  let set;
  if(surface==='front'){
    set=ledge<.048?colors.vein:f>.19?colors.bed:f<-.37?colors.shadow:colors.cut;
  }else{
    const seam=y-.28*z+.13*x+.045*Math.sin(7*x+3*z);
    set=Math.abs(seam-.13)<.070?colors.weather:Math.abs(seam+.37)<.047?colors.bed:colors.crust;
  }
  const c=new T.Color(set[Math.floor(rnd(i,j,v)*set.length)]);
  return c.multiplyScalar(.91+.16*rnd(j,i,v+7));
}
export function fractureMesh(v) {
  const p=[],col=[],uv=[],hero=v===0;
  // LOD by physical size, not by view-dependent swaps. 4 draw calls in either mode.
  const count=hero?margin.length*3:v===1?17:10;
  const rings=hero?[
    [.53,-.85],[.81,-.64],[.94,-.43],[1,-.18],[1.00,.02],[.98,null],[.92,null],
    [.84,null],[.76,null],[.68,null],[.60,null],[.52,null],[.44,null],[.36,null],[.28,null],[.20,null],[.11,null]
  ]:v===1?[[.59,-.73],[.90,-.45],[1,-.1],[.92,null],[.64,null],[.35,null]]:[[.55,-.8],[1,-.17],[.88,null],[.48,null]];
  const rows=[];
  for(let k=0;k<rings.length;k++){
    const [r,h]=rings[k],row=[];
    for(let j=0;j<count;j++){
      const off=(k%2)*.32+.14*Math.sin(j*1.74+k*1.31+v);
      const idx=((j+off+count)*margin.length/count)%margin.length,n=Math.floor(idx),q=idx-n;
      const a=margin[n],b=margin[(n+1)%margin.length];
      const jitter=(rnd(j,k,2+v)-.5)*(hero?.040:.115);
      const rr=r*(1+jitter);
      let x=rr*mix(a[0],b[0],q),y=rr*mix(a[1],b[1],q);
      // Break off-centre; different silhouettes for old blocks and younger chips.
      x+=.082*(1-r)-.073*(h??.48)+.054*v*y;
      y+=.079*(1-r)+.045*v*x;
      const z=h===null?faceZ(x,y,r,v,j,k):h+.07*Math.sin(j*2.6+v)+.085*y;
      row.push([x,y,z]);
    }
    rows.push(row);
  }
  const triangle=(a,b,c,kind,i,j)=>{
    const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
    const t=pick(kind,x,y,z,i,j,v);
    for(const w of [a,b,c]){
      p.push(...w);col.push(t.r,t.g,t.b);
      // Object-local strata coordinates are continuous through adjacent facets.
      uv.push(.51+.40*w[0]+.107*w[2],.48+.40*w[1]+.115*w[2]);
    }
  };
  for(let k=0;k<rows.length-1;k++)for(let j=0;j<count;j++){
    const n=(j+1)%count,a=rows[k][j],b=rows[k][n],c=rows[k+1][j],d=rows[k+1][n];
    const kind=rings[k][1]===null?'front':'side';
    if((j+k)%2){triangle(a,b,c,kind,k,j);triangle(b,d,c,kind,k+1,j);}
    else{triangle(a,b,d,kind,k,j);triangle(a,d,c,kind,k+1,j);}
  }
  const end=rows.at(-1),ctr=[.08,.08,faceZ(.08,.08,0,v,0,0)];
  for(let j=0;j<count;j++){const n=(j+1)%count;
    triangle([.10,.015,-.92],rows[0][n],rows[0][j],'side',0,j);
    triangle(ctr,end[j],end[n],'front',19,j);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
// One small shared opaque mineral tile. It modulates real surface albedo/normal;
// it is never drawn independently nor registered as an observation plate.
export function silicateMaterial() {
  const w=128,data=new Uint8Array(w*w*4);
  const noise=(x,y,k)=>{
    const a=Math.floor(x),b=Math.floor(y),fx=frac(x),fy=frac(y);
    const s=fx*fx*(3-2*fx),t=fy*fy*(3-2*fy);
    return mix(mix(rnd(a,b,k),rnd(a+1,b,k),s),mix(rnd(a,b+1,k),rnd(a+1,b+1,k),s),t);
  };
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const q=noise(x/16,y/16,5),grain=noise(x/3,y/3,7),u=x/w,v=y/w;
    const shear=v+.23*u+.065*Math.sin(5*u+4*v)+.045*q;
    const seams=Math.min(...[.17,.34,.41,.67,.83].map(b=>Math.abs(shear-b)));
    const l=.70+.19*q+.11*grain+.10*(rnd(x,y,9)-.5)
      +.14*Math.exp(-seams*115)-.20*Math.exp(-Math.abs(seams-.011)*155);
    const n=Math.round(255*clamp(l,.41,1)),i=4*(y*w+x);
    data[i]=n;data[i+1]=n;data[i+2]=n;data[i+3]=255;
  }
  const tex=new T.DataTexture(data,w,w,T.RGBAFormat);tex.name='kep:breccia-albedo-relief';
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.91,metalness:.025,
    map:tex,bumpMap:tex,bumpScale:.018});
  return {material,texture:tex};
}
