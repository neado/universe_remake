/** Target-only orbit plates for the fictional volcanic planet dyson-relay-inner. */
export const DYSON_RELAY = Object.freeze({
  id:'dyson-relay-inner', route:'atlas-orbit:dyson-relay-inner', system:'dyson-horizon',
  name:'聚能熔岩前哨星', displayName:'Inner Relay', parent:'Helios-IX Dyson',
  kind:'fictional rocky planet', evidence:'procedural fiction, schematic scale', supportsSurfaceMode:false,
});
const PI=Math.PI, TAU=2*PI, rad=a=>a*PI/180, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const smooth=(a,b,v)=>{const p=clamp((v-a)/(b-a));return p*p*(3-2*p);};
const unit=(x,y,z)=>{const a=Math.hypot(x,y,z)||1;return [x/a,y/a,z/a];};
const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
const seed=s=>()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};
const shot=(id,label,copy,mode,lon,tilt,roll,x,y,r,light,star)=>Object.freeze({
  id,label,copy,mode,lon,tilt,roll,x,y,r,light:Object.freeze(light),star:star&&Object.freeze(star)
});
export const DYSON_RELAY_SHOTS=Object.freeze([
  shot('arrival','First light','Beyond the obsidian world, individual collector wings trace the inner stellar array.','visible',20,12,15,.66,.55,.305,[-.60,-.57,.65],[.77,.38,.064,1.0]),
  shot('basalt','Obsidian provinces','Immense cooled plates form hard ridges around exposed hot channels. The colours are modeled.','visible',-36,12,-22,.652,.54,.383,[-.65,-.44,.62],null),
  shot('transit','Collector transit','Dark module gaps break up the illuminated array. No solid Dyson shell is implied.','visible',57,7,11,.652,.54,.23,[.65,-.35,-.66],[.72,.42,.041,1.27]),
  shot('nightside','Night currents','Localized vents and modeled melt veins remain visible across the unlit hemisphere.','night',103,-16,-18,.664,.52,.368,[-.82,-.32,-.54],null),
  shot('thermal','Thermal synthesis','The false-colour palette shows relative emission only. No sensor, temperature scale, or survey data.','thermal',24,-19,28,.645,.529,.35,[-.62,-.21,.68],null),
  shot('grazing','Grazing shadow','Low-angle light outlines the dark crust and a thin, stylized atmospheric rim.','visible',-112,9,-12,.68,.53,.35,[-.95,-.18,.29],null),
  shot('polar','South polar fold','The steep oblique view separates the fracture basins without implying a surface mission.','visible',86,-66,25,.657,.538,.355,[-.53,-.76,.60],null),
  shot('departure','Outbound array','The volcanic planet draws away from layered collector orbits on this schematic departure view.','visible',-149,21,35,.62,.63,.20,[.69,-.58,.52],[.79,.33,.059,.86]),
]);
const byId=new Map(DYSON_RELAY_SHOTS.map(v=>[v.id,v]));
export function resolveDysonRelayShot(id='arrival'){
  const v=byId.get(id);if(!v)throw new RangeError('Unknown Inner Relay plate: '+id);return v;
}
/** Strict target routing; labels and nearby Dyson entries cannot collide. */
export function isDysonRelayRoute(route){return route===DYSON_RELAY.route;}

function rock(x,y,z,detail=true){
  const s=Math.sin, c=Math.cos;
  const f=s(6.1*x+8.2*y-4.8*z), g=s(11.5*x-2.9*y+7.2*z+1.24*f), h=s(18.5*y+8.3*z-9.2*x+1.16*g);
  const t=14.2*x+17.4*y-9.2*z+1.98*f+1.16*g+.46*h;
  const b=-10.1*x+13.7*y+21.3*z+1.8*g+1.09*h;
  const split=Math.abs(s(t)), split2=Math.abs(s(b));
  const high=s(26*x+11*y-19*z+2.1*g), low=s(-5.4*x+6.1*y+4.5*z);
  const spark=s(137*x-49*y+72*z)*s(102*y+89*z+45*x);
  const heatMask=smooth(-.28,.46,.54*g+.26*h+.26*low);
  const branch=(1-smooth(.026,.12,Math.min(split,split2+.021))) * heatMask;
  const wide=(1-smooth(.05,.30,Math.min(split,split2+.05)))*heatMask;
  const edges=(1-smooth(.06,.34,Math.abs(s(t+.19))))*.13;
  const ash=smooth(-.9,.92,.44*g+.30*f+.2*h+.16*high);
  const grain=detail ? .032*spark : 0;
  const texture=.14+.146*ash+.028*high+.018*low+grain+edges*(1-.67*branch);
  const relief=clamp(.58+.28*g+.14*h+.065*high-.23*wide);
  // Local tangent normal slopes from the large static folds; deliberately no pseudo-scale.
  const n1=c(t),n2=c(b);
  return {texture,relief,beam:clamp(branch*(.78+.19*s(45*y+21*x)+.095*spark)),warm:wide,
    dx:.11*n1+.077*n2,dy:.16*n1+.15*n2,dz:-.08*n1+.19*n2};
}
export function sampleDysonRelaySurface(lon,lat){
  if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>90)throw new RangeError('Invalid survey coordinate');
  const l=rad(lon),p=rad(lat),f=rock(Math.sin(l)*Math.cos(p),Math.sin(p),Math.cos(l)*Math.cos(p));
  return Object.freeze({relief:f.relief,emission:f.beam,albedo:f.texture});
}

function surface(owner,w,h){
  const cnv=owner?.ownerDocument?.createElement('canvas') ??
    (typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null);
  if(!cnv)throw new TypeError('Canvas factory unavailable');
  cnv.width=w;cnv.height=h;return cnv;
}
function contextSize(c){
  if(!c?.canvas||typeof c.createImageData!=='function')throw new TypeError('Expected Canvas 2D context');
  const {width:w,height:h}=c.canvas;if(w<200||h<200)throw new RangeError('Inner Relay requires 200×200 canvas');
  return [w,h];
}
function aperture(c,x,y,r){
  const g=c.createRadialGradient(x,y,.2,x,y,r);
  g.addColorStop(0,'#fffbed');g.addColorStop(.69,'#fff1bc');g.addColorStop(.94,'#fce4ae');g.addColorStop(1,'#efb872');
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function field(c,w,h){
  const bg=c.createLinearGradient(0,0,w,h);
  bg.addColorStop(0,'#050612');bg.addColorStop(.58,'#101426');bg.addColorStop(1,'#11131d');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  const mist=c.createRadialGradient(w*.79,h*.38,0,w*.79,h*.38,h*.98);
  mist.addColorStop(0,'#392728');mist.addColorStop(.44,'rgba(47,29,34,.45)');mist.addColorStop(1,'rgba(15,13,22,0)');
  c.fillStyle=mist;c.fillRect(0,0,w,h);
  const random=seed(0x6d9ab2), cols=[[242,189,164],[175,212,230],[241,227,211],[202,205,240]];
  for(let i=0;i<566;i++){
    const x=random()*w,y=random()*h,t=random(),r=(.56+.9*t**7)*h/700; const [a,b,d]=cols[i%4];
    c.fillStyle=rgba(a,b,d,.065+.44*t*t);c.fillRect(x,y,r,r);
    if(t>.996){c.fillStyle=rgba(a,b,d,.15);c.fillRect(x-r*3,y+.2,r*7,.8);c.fillRect(x+.15,y-r*3,.8,r*7);}
  }
}

// Eight broken collector arcs, projected as an explanatory scene, not a Dyson engineering design.
function collectors(c,w,h,v){
  const [px,py,pr,k]=v.star,x=px*w,y=py*h,r=pr*h;
  const halo=c.createRadialGradient(x,y,r*.3,x,y,r*9);
  halo.addColorStop(0,rgba(255,187,103,.73));halo.addColorStop(.19,rgba(255,131,64,.23));
  halo.addColorStop(.44,rgba(237,103,71,.095));halo.addColorStop(1,rgba(255,121,80,0));
  c.fillStyle=halo;c.fillRect(x-r*9,y-r*9,r*18,r*18);
  const axis=-.34+v.roll/105, cs=Math.cos(axis),sn=Math.sin(axis);
  const geom=(a,r,tilt)=>{
    const X=Math.cos(a)*r,Y=Math.sin(a)*r*tilt;
    return [x+cs*X-sn*Y,y+sn*X+cs*Y];
  };
  function curve(lo,hi,R,e){
    c.beginPath();for(let a=0;a<=54;a++){const [X,Y]=geom(lo+(hi-lo)*a/54,R,e);if(a)c.lineTo(X,Y);else c.moveTo(X,Y);}
  }
  for(let arc=0;arc<8;arc++){
    const layer=Math.floor(arc/2), R=h*(.23+layer*.065)*k, e=.20+layer*.06, lo=.15+Math.PI*(arc%2)+layer*.07+v.lon/220, hi=lo+.80+layer*.08;
    curve(lo-.29,hi+.20,R,e);c.strokeStyle=rgba(239,180,137,.22);c.lineWidth=.74;c.stroke();
    curve(lo,hi,R,e);c.strokeStyle=rgba(246,167,129,.46);c.lineWidth=2.1*h/720;c.stroke();
    const panels=arc%2===0?15:18;
    for(let j=0;j<panels;j++){
      const a=lo+(hi-lo)*(j+.5)/panels;const [q1,q2]=geom(a,R,e),[u1,u2]=geom(a+.006,R,e);
      const angle=Math.atan2(u2-q2,u1-q1), thickness=(Math.abs(Math.sin(a))*.58+.48)*h*.008;
      const span=h*.009*(.82+layer*.17);
      c.save();c.translate(q1,q2);c.rotate(angle);
      c.fillStyle='#1f2834';c.fillRect(-span,-thickness/2,span*2,thickness);
      c.strokeStyle=rgba(145,201,216,.36+(j%4)*.066);c.lineWidth=.65;
      c.strokeRect(-span,-thickness/2,span*2,thickness);
      c.fillStyle=rgba(255,161,106,.56+(j%3)*.07);c.fillRect(-span,-thickness/2,span*2,.78);
      c.strokeStyle=rgba(125,186,211,.29);c.beginPath();c.moveTo(0,-thickness/2);c.lineTo(0,thickness/2);c.stroke();c.restore();
    }
  }
  aperture(c,x,y,r);
  c.strokeStyle=rgba(255,178,117,.32);c.lineWidth=1;c.beginPath();c.arc(x,y,r*1.21,0,TAU);c.stroke();
}

function planet(c,w,h,v,compact){
  const cx=(compact ? .55 : v.x)*w,cy=(compact ? .547 : v.y)*h,R=Math.min(v.r*h,w*(compact ? .422 : .393));
  const rimW=h*.035,l=Math.max(0,Math.floor(cx-R-rimW)),t=Math.max(0,Math.floor(cy-R-rimW));
  const sw=Math.min(w,Math.ceil(cx+R+rimW))-l,sh=Math.min(h,Math.ceil(cy+R+rimW))-t;
  const im=c.createImageData(sw,sh), d=im.data;
  const longitude=rad(v.lon),latitude=rad(v.tilt),roll=rad(v.roll);
  const X0=[Math.cos(longitude),0,-Math.sin(longitude)],Y0=[-Math.sin(longitude)*Math.sin(latitude),Math.cos(latitude),-Math.cos(longitude)*Math.sin(latitude)];
  const n0=[Math.sin(longitude)*Math.cos(latitude),Math.sin(latitude),Math.cos(longitude)*Math.cos(latitude)];
  const cr=Math.cos(roll),sr=Math.sin(roll),u0=X0.map((x,i)=>x*cr+Y0[i]*sr),v0=Y0.map((x,i)=>x*sr-X0[i]*cr);
  const [lx,ly,lz]=unit(...v.light);
  const L=u0.map((u,i)=>u*lx+v0[i]*ly+n0[i]*lz);
  const geo=(p,q,r)=>[u0[0]*p+v0[0]*q+n0[0]*r,u0[1]*p+v0[1]*q+n0[1]*r,u0[2]*p+v0[2]*q+n0[2]*r];
  const gamma=n=>255*Math.pow(clamp(n),.86);
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
    const p=(l+i+.5-cx)/R,q=(t+j+.5-cy)/R, r2=p*p+q*q;
    if(r2>1.18)continue;
    const edge=Math.sqrt(r2),z=Math.sqrt(Math.max(0,1-r2)), k=4*(j*sw+i);
    if(edge>1+.64/R){
      const air=(1-smooth(1,1.05,edge))**2*clamp(-.17+p*lx+q*ly+.58);
      if(air>.002){d[k]=255;d[k+1]=128;d[k+2]=57;d[k+3]=255*air*.32;}
      continue;
    }
    const [x,y,g]=geo(p,q,z), f=rock(x,y,g), n=x*f.dx+y*f.dy+g*f.dz;
    const nx=x-f.dx+n*x,ny=y-f.dy+n*y,nz=g-f.dz+n*g;
    const sun=clamp((nx*L[0]+ny*L[1]+nz*L[2])/(Math.hypot(nx,ny,nz)||1));
    const horizon=(1-z)**3, quiet=f.texture*(.63+.37*f.relief);
    let R1,G1,B1;
    if(v.mode==='thermal'){
      // Deliberately unitless synthetic relative intensity; no estimated temperatures.
      const heat=clamp(.04 + .20*sun + .29*f.warm+.66*f.beam);
      R1=.021+.94*heat**1.18;G1=.038+.61*heat**2.6;B1=.10+.28*(1-heat)**2+.23*heat**4;
      const contour=(Math.abs(Math.sin(f.relief*33))<.11?.035:0);R1+=contour;G1+=contour;B1+=contour;
    }else{
      const lit=v.mode==='night' ? .038+sun*.47 : .043+.84*sun;
      const molten=f.beam*(.90-.31*sun), warm=f.warm*(.20-.089*sun), atmosphere=.13*horizon*sun;
      R1=quiet*lit*1.21+molten*1.21+warm*.82+atmosphere;
      G1=quiet*lit*.88+molten**1.35*.57+warm*.22+atmosphere*.33;
      B1=quiet*lit*.82+molten**3*.31+warm*.077+atmosphere*.12;
    }
    d[k]=gamma(R1);d[k+1]=gamma(G1);d[k+2]=gamma(B1);d[k+3]=255*clamp((1-edge)*R+.62);
  }
  const a=surface(c.canvas,sw,sh);
  a.getContext('2d').putImageData(im,0,0);c.drawImage(a,l,t);
}

function textLayer(c,w,h,v,compact){
  const x=Math.max(19,.057*w), right=w-x, top=h*.064, bottom=h*.906;
  const mono=(n)=>n+'px "DejaVu Sans Mono", monospace', sans='system-ui, "DejaVu Sans", sans-serif';
  const s=Math.max(10,Math.min(.018*h,.026*w));
  const heading=Math.min(.078*h,w*.080), p=Math.max(10,h*.022);
  if(!compact){
    const veil=c.createLinearGradient(0,0,w*.46,0);
    veil.addColorStop(0,'rgba(7,8,19,.98)');veil.addColorStop(.64,'rgba(7,8,19,.71)');veil.addColorStop(1,'rgba(7,8,19,0)');
    c.fillStyle=veil;c.fillRect(0,0,w*.46,h);
  }
  c.strokeStyle='#707c90';c.lineWidth=1;
  for(const xx of [x,right])for(const yy of [top,bottom]){
    const sign=xx===x?1:-1,dy=yy===top?1:-1;c.beginPath();c.moveTo(xx+sign*h*.058,yy);c.lineTo(xx,yy);
    c.lineTo(xx,yy+dy*h*.026);c.stroke();
  }
  const txt='#f2eee7', light='#ffb889', sub='#a2bacd';
  c.textBaseline='alphabetic';c.font=mono(s);c.fillStyle=sub;c.fillText('ATLAS / DYSON HORIZON',x,h*.122);
  c.fillStyle=light;c.fillText('FICTION / COMPONENT RENDER',x,h*.122+s*1.8,Math.max(1,right-x));
  c.font='600 '+heading+'px '+sans;c.fillStyle=txt;c.fillText('Inner Relay',x,compact?h*.239:h*.328);
  const y=compact?h*.284:h*.385;
  c.font='500 '+Math.min(h*.034,w*.043)+'px '+sans;c.fillStyle=light;c.fillText(v.label,x,y);
  c.font='400 '+p+'px '+sans;c.fillStyle=txt;
  if(!compact){
    let line='', y0=y+h*.052;for(const word of v.copy.split(' ')){
      const next=line?line+' '+word:word;
      if(line&&c.measureText(next).width>w*.237){c.fillText(line,x,y0);line=word;y0+=p*1.50;}else line=next;
    }
    if(line)c.fillText(line,x,y0);
    c.font=mono(s);c.fillStyle=sub;
    const baseY=Math.max(y0+p*2,h*.637);
    c.fillText('HELIOS-IX DYSON / PRIMARY',x,baseY);
    c.fillText(v.mode==='thermal'?'RELATIVE EMISSION / NO UNITS':'MAGMATIC OUTPOST / ORBIT VIEW',x,baseY+s*1.7);
    c.textAlign='right';c.fillText('DYSON-RELAY-INNER / '+String(DYSON_RELAY_SHOTS.indexOf(v)+1).padStart(2,'0'),right,h*.855);c.textAlign='left';
  }else c.fillText(v.copy,x,h*.834,Math.max(1,right-x));
  c.font=mono(s);c.fillStyle=sub;c.fillText('SCHEMATIC SCALE / NOT ASTRONOMICAL DATA',x,h*.951,Math.max(1,right-x));
}
function reset(c){c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';}
export function renderDysonRelay(ctx,{view='arrival'}={}){
  const [w,h]=contextSize(ctx), compact=w/h<1.23,v=resolveDysonRelayShot(view);
  ctx.save();
  try{reset(ctx);field(ctx,w,h);if(v.star)collectors(ctx,w,h,v);planet(ctx,w,h,v,compact);textLayer(ctx,w,h,v,compact);return v;}
  finally{ctx.restore();}
}

// One session owns one opaque plate and one opaque host return token, never a global cache.
export function createDysonRelayObserver(){
  let session=null,cache=null;
  return Object.freeze({
    enter(route,returnTo){
      if(!isDysonRelayRoute(route)||session)return false;
      session=Object.freeze({route,returnTo});return true;
    },
    observe(ctx,{view='arrival'}={}){
      if(!session)throw new Error('Inner Relay observer is not entered');
      const [w,h]=contextSize(ctx),state=resolveDysonRelayShot(view),owner=ctx.canvas.ownerDocument??null;
      if(!cache||cache.w!==w||cache.h!==h||cache.state!==state||cache.owner!==owner){
        const frame=surface(ctx.canvas,w,h);
        renderDysonRelay(frame.getContext('2d'),{view:state.id});
        cache={w,h,state,owner,frame};
      }
      ctx.save();try{reset(ctx);ctx.drawImage(cache.frame,0,0);}finally{ctx.restore();}
      return state;
    },
    exit(){const prior=session;session=null;cache=null;return prior;},
    isActive(){return session!==null;},
  });
}
