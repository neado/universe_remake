import * as T from 'three';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const bell=(x,w)=>Math.exp(-((x/w)**2));
const TAU=2*Math.PI;
const grain=(i,k)=>.49*Math.sin(i*7.987+k*3.808)+.33*Math.sin(i*5.246-k*6.931)+.17*Math.cos(i*3.371+k*8.627);
const mix=(a,b,t)=>a+(b-a)*t;

/** Pattern and folds are baked into the vertex colors and cut, not shadow decals. */
export function jacketSurface(rows){
  const n=52, positions=[], colors=[], indices=[];
  const cream=new T.Color('#dedccc'), slate=new T.Color('#99a8a8'), inside=new T.Color('#63757b');
  const c=new T.Color();
  function profile(y){
    const i=Math.max(1,rows.findIndex(r=>r[0]>=y));
    const a=rows[i-1],b=rows[i],t=clamp((y-a[0])/(b[0]-a[0]));
    return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)];
  }
  const seam=y=>-.44+1.28*clamp((1.442-y)/.48);
  function sample(y,phi){
    const [w,d,z]=profile(y);
    const angle=Math.atan2(Math.sin(phi),Math.cos(phi));
    const wrapped=Math.atan2(Math.sin(phi-seam(y)),Math.cos(phi-seam(y)));
    const hems=bell(y-.938,.040);
    const front=Math.max(0,Math.cos(angle));
    const signs=Math.sin(angle);
    const sideCompression=bell(y-1.081+signs*.011,.032)*Math.sin(y*118+angle*5)*signs**2;
    const wrinkles=(.0019*Math.sin(12*angle+72*y)+.0046*sideCompression)*(.33+.67*front);
    const lapel=.0035*bell(wrapped,.075)*clamp((y-.927)/.16);
    const taut=.0044*hems*(.3+.7*front);
    const dh=-hems*(.017*Math.cos(angle+.4)+.008*Math.sin(2*angle));
    return [Math.sin(phi)*(w+wrinkles+lapel+taut),y+dh,z+Math.cos(phi)*(d+wrinkles+lapel+taut)];
  }
  const slices=28;
  for(let h=0;h<=slices;h++){
    const y=mix(rows[0][0],rows.at(-1)[0],h/slices);
    for(let k=0;k<n;k++){
      const a=TAU*k/n,phi=Math.atan2(Math.sin(a),Math.cos(a));
      positions.push(...sample(y,phi));
      const coveredSide=clamp((Math.abs(Math.sin(a))-.76)/.18)*.45*(.53+.47*bell(y-1.080,.213));
      c.copy(cream).lerp(slate,coveredSide);
      const wrapped=Math.atan2(Math.sin(phi-seam(y)),Math.cos(phi-seam(y)));
      const edge=bell(wrapped,.028)*(1-.55*bell(y-.945,.031))*.32;
      c.lerp(inside,Math.min(.36,edge+bell(y-.938,.009)*.37)).multiplyScalar(1+.021*grain(h,k)+.025*Math.sin(5*phi+y*31));
      colors.push(c.r,c.g,c.b);
      if(h<slices){
        const p=h*n+k,q=h*n+(k+1)%n;
        indices.push(p,q,p+n,q,q+n,p+n);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  return {geometry:g,sample,seam};
}

const sleeve=[
  [0,.021,.025],[.08,.048,.045],[.16,.057,.050],[.24,.056,.050],[.43,.043,.040],
  [.54,.038,.034],[.65,.037,.034],[.81,.031,.029],[.94,.025,.024],[1,.024,.023],
];
const trousers=[
  [0,.077,.080],[.09,.078,.074],[.23,.077,.071],[.39,.066,.057],[.49,.052,.049],
  [.60,.054,.049],[.72,.047,.044],[.87,.039,.033],[.95,.035,.031],[1,.033,.030],
];
/**
 * One cloth skin from shoulder to wrist / from hip to ankle. Simpler bones
 * still drive it, but joints only bend the fabric, never expose a socket.
 */
export function makeClothLimb(kind,side){
  const arm=kind==='sleeve', profile=arm?sleeve:trousers;
  const n=22, rows=18,count=n*(rows+1);
  const positions=new Float32Array(count*3),color=new Float32Array(count*3),normals=new Float32Array(count*3),faces=[];
  const previous=new Float64Array(9).fill(NaN);
  const across=new T.Vector3(),depth=new T.Vector3(),center=new T.Vector3(),d1=new T.Vector3(),d2=new T.Vector3(),d=new T.Vector3();
  const roll=arm?.535:.504;
  const data=[];
  const tint=new T.Color(),body=new T.Color(arm?'#dedccc':'#8295a3');
  const shaded=new T.Color(arm?'#8e9da0':'#526873'),hem=new T.Color(arm?'#a0a9a5':'#627882');
  for(let h=0;h<=rows;h++){
    const t=h/rows;
    const index=Math.max(1,profile.findIndex(r=>r[0]>=t));
    const a=profile[index-1],b=profile[index],s=clamp((t-a[0])/(b[0]-a[0]));
    for(let k=0;k<n;k++){
      const phi=TAU*k/n;
      const w=mix(a[1],b[1],s),v=mix(a[2],b[2],s);
      // Cloth gathers along the inner elbow and above the ankle. Weighted
      // colors follow the cut, creating detail without a surface repaint.
      const joint=bell(t-roll+.010*Math.sin(phi),.109);
      const distal=bell(t-.90,.101);
      const creases=(arm?.0043:.0070)*joint*Math.sin(t*90+Math.sin(2*phi)*2.9)
                   +(.0031*distal+.0012)*Math.sin(phi*(arm?3:5)+t*68);
      const front=Math.cos(phi),away=Math.sin(phi)*side;
      data.push([t,Math.sin(phi)*(w+creases),front*(v+creases),
        -.75*Math.min(0,front)*joint*Math.sin(t*154+away*2)]);
      const rib=bell(away-.936,.083)*(front<.49&&front>-.62?1:0)*.18;
      const shade=.025+.090*joint*(1.0-front)+rib+.17*bell(t-.976,.017);
      tint.copy(body).lerp(shaded,shade).lerp(hem,clamp((t-.962)*17)*.62)
        .multiplyScalar(1+.026*grain(h,k)+.041*joint*Math.sin(t*95+phi*3));
      color.set([tint.r,tint.g,tint.b],(h*n+k)*3);
      if(h<rows){
        const p=h*n+k,q=h*n+(k+1)%n;
        faces.push(p,p+n,q,q,p+n,q+n);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',new T.BufferAttribute(color,3));geometry.setIndex(faces);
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
      for(let k=0;k<n;k++){
        const v=h*n+k,i=v*3,[,x,z,wrinkle]=data[v];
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
    geometry.attributes.position.needsUpdate=true;geometry.attributes.normal.needsUpdate=true;
  }
  return {geometry,deform};
}

/**
 * Single sewn-looking volume for the lob. Dense color fibers travel across
 * the crown along the swept cap, instead of dozens of individually glossy tubes.
 */
export function makeFiberLob(){
  const n=110,rows=24,positions=[],colors=[],indices=[];
  const base=new T.Color('#8c7053'),gold=new T.Color('#c9a66d'),highlight=new T.Color('#ebd6a5'),lower=new T.Color('#ba9868');
  const lock=new T.Color();
  function capPoint(a,t,overlay=0){
      const lean=Math.sin(a-.62);
      const phi=a-(1-t)**2*.58+Math.sin(a+.15)*.20*t+.056*Math.sin(3*a+t*2.4)*t;
      const front=clamp((Math.cos(phi+.12)+.21)/1.21);
      const temple=bell(Math.atan2(Math.sin(phi-1.10),Math.cos(phi-1.10)),.36);
      const otherTemple=bell(Math.atan2(Math.sin(phi+.98),Math.cos(phi+.98)),.53);
      const seam=bell(Math.atan2(Math.sin(a-.34),Math.cos(a-.34)),.104);
      const hem=1.482+.227*front**1.24+.060*temple+.045*otherTemple
        +.011*Math.sin(phi-.39)-overlay*(.009*temple+.049*otherTemple+.030*(1-front))
        +.012*Math.sin(5*a+1.55)*(1-front)+.0034*Math.cos(14*a)*(1-front)
        +.0014*Math.cos(38*a)*(1-front);
      const y=mix(1.766,hem,t)+.0035*lean*Math.sin(t*Math.PI)+.0025*overlay*(1-t);
      const skull=Math.sqrt(clamp(1-((y-1.629)/.146)**2));
      const follow=mix(skull,.98,clamp((1.649-y)/.153));
      const part=(.0072+.0011*Math.sin(t*7))*seam*bell(t-.29,.22);
      const ribbons=(.0025*Math.sin(a*14+Math.sin(a*4)*1.5+t*1.45)+.0007*Math.sin(a*33+t*4.2))
        *Math.sin(Math.PI*t*.83)**.9;
      const curl=.009*t**6*Math.cos(5*phi-1.2)-.004*t**5;
      const rx=(.096+curl+ribbons+.0049*overlay*t*t)*follow-.53*part-.010*temple*t*t-.0037*otherTemple*t*t;
      const rz=(.109+curl+ribbons+.0038*overlay*t*t)*follow-part;
      return [Math.sin(phi)*rx+.004*Math.sin(Math.PI*t)*Math.sin(2*a),y,
        -.019+Math.cos(phi)*rz+.007*front*t-.0067*temple*t*t*t,seam];
  }
  for(let j=0;j<=rows;j++){
    const t=j/rows;
    for(let k=0;k<n;k++){
      const a=TAU*k/n,[x,y,z,seam]=capPoint(a,t);
      positions.push(x,y,z);
      const strand=.5+.5*Math.sin(52*a+1.7*Math.sin(14*a)+.45*Math.sin(t*4));
      const sweep=.5+.5*Math.sin(a*17+.98*Math.sin(a*5+.2)+t*1.66);
      const root=(1-t)**4*.49+seam*bell(t-.21,.31)*.21;
      lock.copy(gold).lerp(base,clamp(root));
      lock.lerp(highlight,.12+.245*sweep+.20*strand)
        .lerp(lower,.23*t**3).multiplyScalar(.98+.029*grain(j,k)-.080*seam*bell(t-.21,.28)-.033*t**8*(1-strand));
      colors.push(lock.r,lock.g,lock.b);
      if(j<rows){
        const p=j*n+k,q=j*n+(k+1)%n;
        indices.push(p,p+n,q,q,p+n,q+n);
      }
    }
  }
  // Five unequal swept outer layers. Each begins against the crown; only
  // the taper lifts away. A genuine void behind the ends breaks the cap
  // silhouette and catches light without baking a dark stripe.
  const sections=[
    [-.25,-1.60,.23,.955,.185,.0026],
    [-.03,-1.14,.18,1.0,.226,.0038],
    [.54,1.31,.24,.96,.157,.0024],
    [1.86,2.88,.48,1.0,.205,.0042],
    [4.14,4.20,.37,1.0,.260,.0047],
  ];
  for(let si=0;si<sections.length;si++){
    const [start,end,t0,t1,width,rise]=sections[si];
    const base=positions.length/3,steps=19,cols=9;
    for(let j=0;j<=steps;j++){
      const u=j/steps,t=mix(t0,t1,u),w=width*Math.sin(Math.PI*u**.76)**.59+.007;
      const center=mix(start,end,u**.74)+.064*Math.sin(Math.PI*u);
      for(let k=0;k<=cols;k++){
        const v=k/cols,fall=Math.sin(Math.PI*v)**.74,a=center+(v*2-1)*w;
        const [x,y,z]=capPoint(a,t,Math.cos((v-.5)*Math.PI)*(.45+.55*u));
        const drift=rise*(.18+u**2)*fall+.0009;
        const away=Math.atan2(x,z+.019);
        const endRoll=.0036*(1-fall)*u**5;
        positions.push(x+Math.sin(away)*drift,y+.014*u**5*(1-fall)-endRoll,z+Math.cos(away)*drift);
        const grainColor=.5+.5*Math.sin(5.6*v*Math.PI+t*1.4+si*.83);
        lock.copy(gold).lerp(highlight,.18+.18*grainColor+.09*fall).lerp(lower,.065*(1-u));
        colors.push(lock.r,lock.g,lock.b);
        if(j<steps&&k<cols){
          const p=base+j*(cols+1)+k,q=p+1,nx=p+cols+1;
          indices.push(p,nx,q,q,nx,nx+1);
        }
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  return g;
}
