import * as T from 'three';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const bell=(x,w)=>Math.exp(-((x/w)**2));
const TAU=2*Math.PI;
const grain=(i,k)=>.49*Math.sin(i*7.987+k*3.808)+.33*Math.sin(i*5.246-k*6.931)+.17*Math.cos(i*3.371+k*8.627);
const mix=(a,b,t)=>a+(b-a)*t;

const TAU_HALF=Math.PI;
const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const wrapped=x=>Math.atan2(Math.sin(x),Math.cos(x));
function mergeLoopNormals(g,stride,rows){
  const n=g.attributes.normal.array;
  for(let i=0;i<=rows;i++){
    const a=i*stride*3,b=a+(stride-1)*3;
    const x=n[a]+n[b],y=n[a+1]+n[b+1],z=n[a+2]+n[b+2],l=Math.hypot(x,y,z)||1;
    n[a]=n[b]=x/l;n[a+1]=n[b+1]=y/l;n[a+2]=n[b+2]=z/l;
  }
}
function patternGeometry(positions,faces,colors,uv){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);g.computeVertexNormals();return g;
}

/** Cut as overlapping cloth: back yoke, lapped closure, hanging front and soft recessed hems. */
export function jacketSurface(rows){
  const n=64,slices=33,stride=n+1,positions=[],colors=[],indices=[],uv=[];
  const cream=new T.Color(1,1,1), slate=new T.Color(.93,.93,.93), c=new T.Color();
  function profile(y){
    const i=Math.max(1,rows.findIndex(r=>r[0]>=y));
    const a=rows[i-1],b=rows[i],t=clamp((y-a[0])/(b[0]-a[0]));
    const before=rows[Math.max(0,i-2)],after=rows[Math.min(rows.length-1,i+1)], span=b[0]-a[0];
    return [1,2,3].map(k=>{
      const tangent=(a1,b1)=>(b1[k]-a1[k])/(b1[0]-a1[0]||1);
      const m0=tangent(before,b)*span*.72,m1=tangent(a,after)*span*.72,t2=t*t,t3=t2*t;
      const r=a[k]*(2*t3-3*t2+1)+m0*(t3-2*t2+t)+b[k]*(-2*t3+3*t2)+m1*(t3-t2);
      return k===3?r:Math.max(.001,r);
    });
  }
  const seam=y=>{
    const t=clamp((1.449-y)/.54);
    return -.52+1.595*t**.87-.36*t**4+.080*Math.sin(TAU_HALF*t);
  };
  const yoke=phi=>1.305+.071*Math.cos(phi);
  const sidePanel=y=>1.20+.23*ramp(1.002,1.30,y);
  function sample(y,phi,lift=0){
    const [w,d,z]=profile(y),a=wrapped(phi),front=Math.max(0,Math.cos(a)),back=Math.max(0,-Math.cos(a));
    const hemWeight=bell(y-.931,.082);
    const edge=wrapped(phi-seam(y));
    // Vertical load hangs from real shoulders and hem. Folds concentrate
    // where the closure biases the front and where back/arms pull the yoke.
    const hangs=(.0068*bell(a-.30,.51)+.0039*back)*hemWeight*Math.sin(a*8.7+y*11)
      +.0069*bell(y-.984+.035*Math.sin(a),.072)*Math.sin(a*5.6+y*31);
    const pull=.0062*bell(y-1.096+.061*Math.sin(a),.041)*Math.sin(65*y+5*a)*Math.sin(a)**2
      +.0035*bell(y-1.218+.085*Math.cos(a),.031)*Math.sin(88*y+3*a)*Math.sin(a)**2;
    const fold=.0041*bell(edge-.075,.075)*ramp(.90,1.00,y)-.0028*bell(edge+.045,.047)
      +.0036*bell(y-yoke(a),.016)*(.5+.5*back);
    // Inset same-tone surface pattern across only a shoulder-sized region;
    // blank across the chest and mirrored side. Fine fibers still come from
    // the small mipmapped map, not from colored stripes or emission.
    const localZone=bell(y-1.334,.037)*bell(wrapped(a-.78),.225);
    const shallow=.00078*localZone*Math.sin(a*51+y*131)*Math.cos(y*333-a*19);
    const dr=(hangs+pull+fold+shallow)*ramp(.905,.944,y)*(1-ramp(1.415,1.456,y));
    const rearTail=.031*back**1.45*(1-ramp(.851,.985,y));
    const dy=-rearTail-hemWeight*(.016*front+.014*Math.sin(a+.5)-.007*Math.sin(a)**2)+
      .007*bell(y-1.117,.19)*Math.sin(a)*Math.cos(a*.5);
    return [Math.sin(phi)*(w+dr+lift),y+dy,z+Math.cos(phi)*(d+dr+lift)];
  }
  for(let h=0;h<=slices;h++){
    const y=mix(rows[0][0],rows.at(-1)[0],h/slices);
    for(let k=0;k<=n;k++){
      const v=k/n,a=TAU*v,phi=wrapped(a);
      positions.push(...sample(y,phi));
      const zone=bell(y-1.334,.037)*bell(wrapped(a-.78),.225);
      uv.push(v*9.2+.072*zone*Math.sin(y*309),(y-.88)*10.7+.044*Math.cos(a*2)+.125*zone);
      // Same unpigmented fiber at every panel. A few percent geometry AO
      // sits in the lap folds only; the color itself is uniform.
      const rearYoke=.023*bell(wrapped(phi-3.14),.79)*bell(y-1.289-.043*Math.cos(phi-3.14),.013);
      const crease=clamp(rearYoke+.16*bell(y-yoke(phi)+.006,.011)+.26*bell(wrapped(phi-seam(y)),.053)
        +.12*bell(y-.928,.047));
      c.copy(cream).lerp(slate,crease).multiplyScalar(.985+.005*grain(h,k===n?0:k));
      colors.push(c.r,c.g,c.b);
      if(h<slices&&k<n){
        const p=h*stride+k,q=p+1;
        indices.push(p,q,p+stride,q,q+stride,p+stride);
      }
    }
  }
  const geometry=patternGeometry(positions,indices,colors,uv);mergeLoopNormals(geometry,stride,slices);
  // Name/shape anchored seam assets. The closure is flattened ribbon with
  // pliable fabric thickness rather than a round shiny tube across the chest.
  function binding(point,width=.031,depth=.0018, count=31){
    const p=[],ix=[],u=[];
    const steps=4;
    for(let i=0;i<=count;i++){
      const t=i/count, [y,a]=point(t),taper=.24+.76*Math.sin(TAU_HALF*t)**.34;
      for(let j=0;j<=steps;j++){
        const w=(2*j/steps-1),a1=a+w*width*taper;
        p.push(...sample(y,a1,depth+.0017*(1-w*w)));u.push(t*2.75,j*.07);
        if(i<count&&j<steps){
          const k=i*(steps+1)+j,nx=k+steps+1;
          ix.push(k,k+1,nx,k+1,nx+1,nx);
        }
      }
    }
    return patternGeometry(p,ix,null,u);
  }
  const closure=binding(t=>{const y=mix(.922,1.438,t);return [y,seam(y)];},.025,.0011,38);
  const overlap=binding(t=>{const y=mix(.938,1.438,t);return [y,seam(y)-.064];},.024,.0016,32);
  const dart=(sign)=>binding(t=>{const y=mix(.976,1.386,t);return [y,sign*(sidePanel(y)+.014*Math.sin(t*6))];},.012,.0017,23);
  // Separate hem path is sampled directly below the outer cut for a
  // lightweight underlap; no UV sticker with trim pretends to be an opening.
  const hp=[],hi=[];
  for(let j=0;j<=63;j++){
    const a=TAU*j/63,y=.853+.003*Math.cos(a*3);
    hp.push(...sample(y-.008,a,-.009),...sample(y+.007,a,-.001));
    if(j<63){const p=2*j;hi.push(p,p+2,p+1,p+1,p+2,p+3);}
  }
  // A shared construction rule, not decoration: four planar pattern pieces
  // meet along a lifted shoulder dart. Densely sampled back onto fabric so
  // its 0.5 mm surface is not an armor plate. No contrasting pigment.
  const pieces=[
    [[1.377,-.38],[1.396,-.641],[1.353,-1.046],[1.299,-.735]],
    [[1.299,-.733],[1.353,-1.049],[1.331,-1.205],[1.267,-.930]],
    [[1.357,.51],[1.390,.681],[1.344,1.041],[1.313,.753]],
  ];
  const panelP=[],panelI=[],panelUV=[];
  function surfacePanel(boundary){
    const avg=boundary.reduce((sum,p)=>[sum[0]+p[0]/boundary.length,sum[1]+p[1]/boundary.length],[0,0]);
    const base=panelP.length/3,n=6,count=boundary.length*n,radialSteps=6;
    for(let s=0;s<=radialSteps;s++){
      const r=Math.max(.011,s/radialSteps);
      for(let k=0;k<count;k++){
        const index=Math.floor(k/n),rr=k%n/n;
        const a=boundary[index],b=boundary[(index+1)%boundary.length];
        const y=mix(avg[0],mix(a[0],b[0],rr),r),phi=mix(avg[1],mix(a[1],b[1],rr),r);
        panelP.push(...sample(y,phi,.00135+.00049*(1-r*r)));
        panelUV.push(phi*1.36,y*10.7);
        if(s<radialSteps){
          const p=base+s*count+k,q=base+s*count+(k+1)%count;
          panelI.push(p,q,p+count,q,q+count,p+count);
        }
      }
    }
  }
  for(const p of pieces)surfacePanel(p);
  // All patches face the fabric's local outside, regardless of the mirrored
  // sewing order. Flat front projection is sufficient within |phi|<π/2.
  for(let i=0;i<panelI.length;i+=3){
    const j=3*panelI[i],k=3*panelI[i+1],l=3*panelI[i+2];
    const z=(panelP[k]-panelP[j])*(panelP[l+1]-panelP[j+1])-(panelP[k+1]-panelP[j+1])*(panelP[l]-panelP[j]);
    if(z<0){const f=panelI[i+1];panelI[i+1]=panelI[i+2];panelI[i+2]=f;}
  }
  return {geometry,sample,seam,closure,overlap,darts:[dart(-1),dart(1)],
    hem:patternGeometry(hp,hi),shoulderPanels:patternGeometry(panelP,panelI,null,panelUV)};

}

const sleeve=[
  [0,.023,.026],[.08,.046,.044],[.16,.051,.048],[.24,.051,.047],[.43,.044,.039],
  [.54,.037,.034],[.66,.038,.035],[.81,.032,.030],[.94,.027,.026],[1,.025,.023],
];
const trousers=[
  [0,.074,.075],[.09,.082,.076],[.23,.076,.071],[.39,.064,.058],[.49,.054,.050],
  [.60,.057,.054],[.72,.052,.048],[.85,.044,.037],[.95,.038,.033],[1,.035,.030],
];
/**
 * One cloth skin from shoulder to wrist / from hip to ankle. Simpler bones
 * still drive it, but joints only bend the fabric, never expose a socket.
 */
export function makeClothLimb(kind,side){
  const arm=kind==='sleeve', profile=arm?sleeve:trousers;
  const n=22, rows=18,stride=n+1,count=stride*(rows+1);
  const positions=new Float32Array(count*3),color=new Float32Array(count*3),normals=new Float32Array(count*3),faces=[],insetFaces=[],uv=[];
  const previous=new Float64Array(9).fill(NaN);
  const across=new T.Vector3(),depth=new T.Vector3(),center=new T.Vector3(),d1=new T.Vector3(),d2=new T.Vector3(),d=new T.Vector3();
  const roll=arm?.535:.504;
  const data=[];
  const tint=new T.Color(),body=new T.Color(1,1,1);
  const shaded=new T.Color(.91,.91,.91),hem=new T.Color(.955,.955,.955);
  for(let h=0;h<=rows;h++){
    const t=h/rows;
    const index=Math.max(1,profile.findIndex(r=>r[0]>=t));
    const a=profile[index-1],b=profile[index],s=clamp((t-a[0])/(b[0]-a[0]));
    for(let k=0;k<=n;k++){
      const phi=TAU*k/n,cuff=arm?bell(t-.925,.043):0;
      uv.push(k/n*(arm?4.4:5.8)+.040*cuff*Math.sin(3*phi),t*(arm?5.5:8.8)+.169*cuff);
      const w=mix(a[1],b[1],s),v=mix(a[2],b[2],s);
      // Cloth gathers along the inner elbow and above the ankle. Weighted
      // colors follow the cut, creating detail without a surface repaint.
      const joint=bell(t-roll+.010*Math.sin(phi),.109);
      const distal=bell(t-.90,.101);
      const creases=(arm?.0043:.0070)*joint*Math.sin(t*90+Math.sin(2*phi)*2.9)
                   +(.0042*distal+.0007)*Math.sin(phi*(arm?3:5)+t*68)
                   +.0016*bell(Math.sin(phi)*side-.94,.12)*bell(t-.48,.44);
      const front=Math.cos(phi),away=Math.sin(phi)*side;
      data.push([t,Math.sin(phi)*(w+creases),front*(v+creases),
        -.75*Math.min(0,front)*joint*Math.sin(t*154+away*2)]);
      const rib=bell(away-.936,.083)*(front<.49&&front>-.62?1:0)*.18;
      const shade=.025+.077*joint*(1.0-front)+rib+.17*bell(t-.976,.017);
      const wristFold=arm?ramp(.91,.975,t)*.22:ramp(.975,1,t)*.22;
      tint.copy(body).lerp(shaded,shade).lerp(hem,wristFold)
        .multiplyScalar(1+.006*grain(h,k===n?0:k)+.012*joint*Math.sin(t*95+phi*3));
      color.set([tint.r,tint.g,tint.b],(h*stride+k)*3);
      if(h<rows&&k<n){
        const p=h*stride+k,q=p+1;
        // One segmented forearm panel with a sloped waist line, stitched
        // into the moving skin; belongs to a single extra draw group.
        const tc=(h+.5)/rows,ac=wrapped(TAU*(k+.5)/n-.68*side);
        const span=.59-.92*Math.abs(tc-.735);
        const isPanel=arm&&tc>.61&&tc<.91&&ac+(tc-.73)*side*.98>-span&&ac+(tc-.73)*side*.98<span;
        (isPanel?insetFaces:faces).push(p,p+stride,q,q,p+stride,q+stride);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',new T.BufferAttribute(color,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(arm){
    geometry.addGroup(0,faces.length,0);geometry.addGroup(faces.length,insetFaces.length,1);
    faces.push(...insetFaces);
  }
  geometry.setIndex(faces);
  // Limb vertices are body-local; keep a conservative fixed animated bound.
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.87,0),1.16);
  function deform(start,hinge,end){
    const p=previous;
    if(start.x===p[0]&&start.y===p[1]&&start.z===p[2]&&
       hinge.x===p[3]&&hinge.y===p[4]&&hinge.z===p[5]&&
       end.x===p[6]&&end.y===p[7]&&end.z===p[8])return;
    p[0]=start.x;p[1]=start.y;p[2]=start.z;p[3]=hinge.x;p[4]=hinge.y;p[5]=hinge.z;p[6]=end.x;p[7]=end.y;p[8]=end.z;
    d1.subVectors(hinge,start).normalize();d2.subVectors(end,hinge).normalize();
    const turn=1-d1.dot(d2);
    for(let h=0;h<=rows;h++){
      const t=h/rows;
      if(t<roll)center.copy(start).lerp(hinge,t/roll);
      else center.copy(hinge).lerp(end,(t-roll)/(1-roll));
      const wt=clamp((t-roll+.133)/.266);
      d.copy(d1).lerp(d2,wt*wt*(3-2*wt)).normalize();
      across.set(-d.y,d.x,0).normalize();
      depth.crossVectors(across,d).normalize().negate();
      for(let k=0;k<=n;k++){
        const v=h*stride+k,i=v*3,[,x,z,wrinkle]=data[v];
        const l=z+.014*wrinkle*turn;
        positions[i]=center.x+across.x*x+depth.x*l;
        positions[i+1]=center.y+across.y*x+depth.y*l;
        positions[i+2]=center.z+across.z*x+depth.z*l;
      }
    }
    normals.fill(0);
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;
      const ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2];
      const vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
      normals[a]+=x;normals[a+1]+=y;normals[a+2]+=z;
      normals[b]+=x;normals[b+1]+=y;normals[b+2]+=z;
      normals[c]+=x;normals[c+1]+=y;normals[c+2]+=z;
    }
    for(let i=0;i<normals.length;i+=3){
      const len=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;
      normals[i]/=len;normals[i+1]/=len;normals[i+2]/=len;
    }
    mergeLoopNormals(geometry,stride,rows);
    geometry.attributes.position.needsUpdate=true;geometry.attributes.normal.needsUpdate=true;
  }
  return {geometry,deform};
}

/**
 * Single sewn-looking volume for the lob. Dense color fibers travel across
 * the crown along the swept cap, instead of dozens of individually glossy tubes.
 */
export function makeFiberLob(){
  const n=94,rows=21,positions=[],colors=[],indices=[],uv=[];
  const rootTone=new T.Color('#78613e'),midtone=new T.Color('#bca06c'),lightTone=new T.Color('#e9d29b'),
    shadeTone=new T.Color('#ab895f');
  const dye=new T.Color();
  function scalp(a,t,layer=0){
    const part=wrapped(a-.36),cross=bell(part,.11)*bell(t-.34,.30);
    // Real crown-to-temple sweep. Near the viewer the edge has different
    // lengths, leaving the right ear and the left cheek edge readable.
    const phi=a-.52*(1-t)**2 + .14*Math.sin(a+.44)*t
      +.074*Math.sin(3.2*a+3.7*t)*t;
    const front=clamp((Math.cos(phi+.05)+.18)/1.18);
    const ears=.059*bell(wrapped(phi-1.27),.31)+.030*bell(wrapped(phi+1.18),.38);
    const bunch=1-front**.51;
    const wave=.0112*bunch*(.54*Math.sin(a*5.0-1.1)+.32*Math.sin(a*9.0+.89)+.14*Math.sin(a*17.0-.42));
    const tuck=.0177*bell(wrapped(phi-1.38),.37)*bell(t-.66,.26);
    const sweep=.017*bell(wrapped(phi+.68),.69)*Math.sin(Math.PI*Math.min(t,.99))**.77;
    const rearTurn=.0062*bell(wrapped(phi-2.81),1.23)*Math.sin(4*a-4.4*t)*bell(t-.78,.23);
    const lace=(.0027*Math.sin(a*30.1+.8)+.0012*Math.sin(a*46.0))*front**.7;
    const ends=1.496+.216*front**1.20+ears+wave+.019*Math.sin(phi-.29)+lace
      +.012*bell(wrapped(phi-.43),.28)-.008*bell(wrapped(phi+.88),.31)
      -layer*(.009+.031*bunch);
    const y=mix(1.7757,ends,t)+.007*bell(part-.29,.55)*Math.sin(Math.PI*t)*Math.sin(1.65*a+.6)
      +.002*layer*(1-t)*Math.sin(Math.PI*t);
    const skull=Math.sqrt(clamp(1-((y-1.630)/.146)**2));
    const follow=mix(skull,.95,clamp((1.651-y)/.168));
    const partSink=.007*cross;
    const grain=.0017*Math.sin(a*21+t*4.9+1.15*Math.sin(a*4.2))+
      .0012*Math.sin(a*37-t*3.0);
    const off=(grain*Math.sin(Math.PI*t*.89)**.73+
      .009*Math.sin(5*a-t*7.4)*bell(t-.76,.22)*bunch+
      .0045*layer*t*t);
    const rx=(.092+off)*follow-.67*partSink-.007*ears*(1+3*t)+sweep-tuck+rearTurn;
    const rz=(.106+off)*follow-partSink+.82*sweep-.34*tuck+.62*rearTurn;
    return [Math.sin(phi)*rx+.007*Math.sin(Math.PI*t)*Math.sin(a+.77),
      y,-.018+Math.cos(phi)*rz+.005*front*t,partSink];
  }
  function tint(a,t,k,p){
    const parting=clamp(.54*(1-t)**4+20*p);
    const longitudinal=(.5+.5*Math.cos(a*40.5+t*3.1+1.07*Math.sin(a*6.8)))**1.8;
    const ribbon=(.5+.5*Math.sin(a*12+t*1.26))**2;
    dye.copy(midtone).lerp(rootTone,parting).
      lerp(lightTone,.055+.23*longitudinal+.16*ribbon).lerp(shadeTone,.17*t**2)
      .multiplyScalar(.981+.019*Math.cos(k*1.29+a*37+t*2.4));
    colors.push(dye.r,dye.g,dye.b);
  }
  for(let j=0;j<=rows;j++){
    const t=j/rows;
    for(let k=0;k<n;k++){
      const a=TAU*k/n,[x,y,z,p]=scalp(a,t);
      positions.push(x,y,z);tint(a,t,k,p);uv.push(k/n,t);
      if(j<rows){
        const p=j*n+k,q=j*n+(k+1)%n;
        indices.push(p,p+n,q,q,p+n,q+n);
      }
    }
  }
  // These are curved cloth-thin wedges of hair, not tubular cords. Their
  // long arcs leave staggered gaps on the ends and taper back to the scalp.
  const locks=[
    [.16,-.93,.14,.93,.060,.017,.54], [.21,-1.04,.235,1.012,.074,.018,.83],
    [.28,-1.26,.19,.98,.052,.012,.90], [.34,-1.43,.25,1.003,.072,.015,.85],
    [.45,-1.66,.25,1.044,.093,.018,.75], [.27,-1.92,.30,1.004,.069,.012,.92],
    [.19,-2.07,.33,1.018,.073,.011,.78], [.16,-2.31,.35,1.014,.060,.013,.82],
    [.58,1.03,.22,.92,.069,.009,.78], [.66,1.14,.27,.975,.069,.012,.74],
    [.71,1.39,.33,1.013,.075,.011,.64], [.81,1.58,.34,1.028,.059,.010,.83],
    [1.08,1.95,.42,1.017,.079,.009,.70], [1.42,2.18,.40,1.025,.094,.009,.85],
    [1.71,2.48,.37,1.018,.076,.010,.79], [2.32,2.89,.39,1.036,.083,.014,.91],
    [2.91,3.24,.41,1.018,.083,.009,.72], [3.29,3.61,.43,1.028,.095,.012,.88],
    [3.77,3.99,.37,1.020,.075,.009,.86], [4.15,4.47,.36,1.028,.092,.012,.96],
  ];
  for(let i=0;i<locks.length;i++){
    const [start,end,t0,t1,width,rise,bend]=locks[i];
    const base=positions.length/3,steps=15,cols=4;
    for(let j=0;j<=steps;j++){
      const u=j/steps,t=mix(t0,t1,u);
      const w=width*Math.sin(Math.PI*u**.81)**.71+.0008;
      const center=mix(start,end,u**.78)+.11*Math.sin(2.42*u)*(start>end?-1:1);
      for(let k=0;k<=cols;k++){
        const v=k/cols,round=Math.sin(Math.PI*v)**.71,a=center+(v*2-1)*w;
        const [x,y,z,p]=scalp(a,t,round*(.27+.73*u));
        const side=Math.atan2(x,z+.018),gap=rise*Math.sin(Math.PI*u*.75)**1.5*round+.00028;
        const flick=.0185*bend*Math.sin(u*4.5)*u*u*(.56+.44*round);
        positions.push(x+Math.sin(side)*gap+Math.cos(side)*flick,y+.005*Math.sin(u*5.3)*(1-round),
          z+Math.cos(side)*gap-Math.sin(side)*flick);
        tint(a,t,k+i*7,p);uv.push(v,t);
        if(j<steps&&k<cols){
          const p=base+j*(cols+1)+k,q=p+1,nx=p+cols+1;
          indices.push(p,nx,q,q,nx,nx+1);
        }
      }
    }
  }
  // Few actual fine wisps rise above the silhouette rather than a painted
  // halo. Two face-local layers use different loops so ears are partly open.
  for(let i=0;i<36;i++){
    const small=i<13,steps=8,base=positions.length/3;
    const lane=small?-.18-(i%13)*.112:.92+(i-13)*.252;
    const bow=.15*Math.sin(i*3.105),height=.007+.021*Math.sin(i*1.16+.31)**2;
    for(let j=0;j<=steps;j++){
      const t=j/steps,u=(small?.17:.60)+t*(small?.78:.42);
      const a=lane+bow*t+.13*Math.sin(Math.PI*t),[x,y,z,p]=scalp(a,u,.29);
      const side=Math.atan2(x,z+.018),open=height*Math.sin(Math.PI*t)**.77;
      const w=(.00026+.00012*Math.sin(i*5.1)**2)*(.18+.82*Math.sin(Math.PI*t)**.38);
      for(let k=-1;k<=1;k+=2){
        positions.push(x+Math.sin(side)*open+k*Math.cos(side)*w,
          y+open*(small?.78:.43),z+Math.cos(side)*open-k*Math.sin(side)*w);
        tint(a,u,k+i,p);uv.push((k+1)/2,u);
      }
      if(j<steps){const p=base+j*2;indices.push(p,p+2,p+1,p+1,p+2,p+3);}
    }
  }
  const g=patternGeometry(positions,indices,colors,uv);
  return g;
}
