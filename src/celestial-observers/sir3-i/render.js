export const views = Object.freeze([
  {id:'survey',short:'全貌',title:'冰月与蓝色母星',description:'低日照下的冰月轮廓；远处的母星与星环并非实测对象。',lat:.14,lon:.29, moon:[.58,.43,.295],planet:[.18,.38,.152],tilt:.27,phase:.91},
  {id:'basin',short:'盆地',title:'断环盆地',description:'侧光突出坑壁与坍塌台地。盆地形态借鉴卡西尼影像，布局完全虚构。',lat:.16,lon:.20,moon:[.56,.48,.62],planet:null,phase:.71},
  {id:'limb',short:'弦月',title:'无大气弦月',description:'没有蓝色大气辉光；窄亮弧是冰质表面的斜射反光。',lat:-.27,lon:1.6,moon:[.56,.46,.38],planet:[.18,.23,.113],tilt:-.24,phase:.26},
  {id:'ringpass',short:'环掠',title:'环带掩越',description:'前景冰月掠过行星环的视线投影，不表示与环带发生物理交叠。',lat:.05,lon:-.72,moon:[.48,.49,.128],planet:[.57,.40,.277],tilt:.12,phase:.56},
  {id:'relief',short:'地形',title:'假色地形剖察',description:'假色强调程序生成的高度起伏；不是光谱测量，也不代表元素丰度。',lat:.28,lon:.24,moon:[.51,.42,.405],planet:null,phase:1,instrument:true,map:true},
  {id:'scarps',short:'崖带',title:'极区沟壑',description:'互相切叠的沟切和撞击坑用于表达相对年代，不提供年代测定。',lat:.92,lon:-1.08,moon:[.61,.66,.79],planet:null,phase:.80},
  {id:'shadow',short:'夜面',title:'夜面伴照',description:'暗面只保留微弱母星反照：示意强度，不是对 Sirius 系辐照度的解算。',lat:-.35,lon:-.67,moon:[.65,.50,.33],planet:[.26,.37,.187],tilt:-.36,phase:.13},
  {id:'depart',short:'离轨',title:'后撤航标',description:'拉远确认冰月与环带分离。结束观测后由宿主恢复原视角。',lat:.78,lon:2.2,moon:[.31,.34,.143],planet:[.68,.42,.23],tilt:.37,phase:.88},
].map(v=>Object.freeze(v)));
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
}
const rand=random(927314);
const stars=Array.from({length:233},()=>[rand(),rand(),rand(),rand()]);
const rockRand=random(77593);
function fromLatLon(lat,lon){return [Math.sin(lon)*Math.cos(lat), Math.sin(lat), Math.cos(lon)*Math.cos(lat)];}
function impact(lat,lon,r,strength=1){
  return [...fromLatLon(lat,lon),r,strength];
}
const impacts=[
  impact(.19,.26,.39,1.55),impact(.48,.71,.14,1.2),impact(-.26,-.04,.19,.8),
  impact(.65,-.79,.15,1.15),impact(.92,-1.07,.28,1.2),impact(-.31,2.38,.27,.85),
  ...Array.from({length:25},()=>impact(Math.asin(2*rockRand()-1),Math.PI*(2*rockRand()-1),.035+.09*rockRand(),.37+.58*rockRand())),
];
function terrain(X,Y,Z){
  const n = Math.sin(17*X+5*Y)*Math.sin(15*Z+8*X)*Math.cos(12*Y-4*Z);
  const drift = 1.67*Math.sin(12*X-7*Y+8*Z);
  const grit = Math.sin(49*X+11*Z+drift) * Math.sin(56*Y-18*X+1.3*drift)*Math.cos(42*Z+19*Y+1.5*drift);
  const micro = Math.sin(89*X-65*Y+drift)*Math.cos(71*Z+45*X+drift);
  const h0=.026*n+.012*grit+.003*micro;
  let h=h0, albedo=.63+.10*n+.034*grit+.018*micro;
  for(const [cx,cy,cz,r,weight] of impacts){
    const q2=2-2*(X*cx+Y*cy+Z*cz);
    if(q2 > r*r*1.87) continue;
    const q=Math.sqrt(Math.max(0,q2))/r + .05*n + .015*grit;
    const rim=sm(.75,.97,q)*(1-sm(.99,1.21,q));
    const bowl=(1-sm(.59,.93,q));
    const terrace=sm(.64,.75,q)*(1-sm(.77,.89,q));
    const peak=(1-sm(.04,.22,q));
    h+=(.046*rim-.066*bowl+.024*terrace+.037*peak)*weight;
    albedo+=(.17*rim-.073*bowl+.043*terrace+.016*peak)*weight;
  }
  const faultLine=.079*Math.sin(8*X-3*Z)+.027*Math.sin(17*Z+5*Y);
  const f=(Z+.7*X+.39*Y-.65+faultLine)*13;
  if(Y>.16&&X>-.86&&X<.57){
    const stripe=Math.pow(Math.max(0,Math.cos(13*f+Math.sin(Y*8))),12)*Math.exp(-.21*f*f)*sm(.16,.55,Y);
    h-=.035*stripe;
    albedo-=.16*stripe;
  }
  return [h,albedo];
}
function blob(ctx,x,y,a,color) {
  const grad=ctx.createRadialGradient(x,y,0,x,y,a);
  grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
  ctx.fillStyle=grad;ctx.fillRect(x-a,y-a,a*2,a*2);
}
function ring(ctx,x,y,r,rot,angle,far){
  const flat=Math.max(.079,Math.abs(rot)*.96);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const bins=[
    [1.18,.075,'rgba(132,166,184,0.15)'],[1.28,.06,'rgba(150,190,212,0.29)'],
    [1.43,.22,'rgba(177,205,216,0.36)'],[1.53,.013,'rgba(212,239,239,0.39)'],
    [1.61,.015,'rgba(218,241,238,0.40)'],[1.75,.16,'rgba(185,224,233,0.57)'],
    [1.81,.02,'rgba(214,244,237,0.45)'],[1.94,.03,'rgba(164,198,220,0.29)'],
    [2.02,.012,'rgba(164,198,220,0.25)'],[2.19,.006,'rgba(185,218,234,0.25)'],
  ];
  if(far)ctx.globalAlpha=.7;
  for(const [rad,width,color] of bins){
    ctx.beginPath();ctx.ellipse(0,0,r*rad,r*rad*flat,0,far?Math.PI:0,far?Math.PI*2:Math.PI);
    ctx.lineWidth=Math.max(.5,r*width*flat*1.6);ctx.strokeStyle=color;ctx.stroke();
  }
  ctx.restore();
}
function globe(ctx,w,h,x,y,r,options) {
  const l=Math.max(0,Math.floor(x-r-1)),t=Math.max(0,Math.floor(y-r-1));
  const rw=Math.min(w,Math.ceil(x+r+1))-l,rh=Math.min(h,Math.ceil(y+r+1))-t;
  if(rw<1||rh<1) return;
  // Read existing sky pixels so edge antialiasing and all occlusions stay correct.
  const data=ctx.getImageData(l,t,rw,rh);
  const cLat=Math.cos(options.lat),sLat=Math.sin(options.lat),cLon=Math.cos(options.lon),sLon=Math.sin(options.lon);
  const zLight=options.phase*1.75-.84;
  const xLight=-Math.sqrt(Math.max(0,1-zLight*zLight))*.96;
  const lit=(a,b,c)=>Math.max(0,a*xLight+b*.28+c*zLight);
  const orient=(xx,yy,zz)=>{
    const a=zz*cLat-yy*sLat;
    return [xx*cLon+a*sLon,zz*sLat+yy*cLat,-xx*sLon+a*cLon];
  };
  const gas=options.gas,map=options.map;
  for(let j=0;j<rh;j++)for(let i=0;i<rw;i++){
    const a=(l+i+.5-x)/r,b=(y-t-j-.5)/r,s=a*a+b*b;
    if(s>=1)continue;
    const c=Math.sqrt(1-s),[X,Y,Z]=orient(a,b,c);
    let R,G,B;
    if(gas){
      const cloud=.55+.14*Math.sin(Y*38+1.2*Math.sin(X*12)+Math.sin(Z*20))+.13*Math.sin(Y*80+Math.sin(X*30))*Math.cos(X*4)+.08*Math.sin(Y*116+X*23);
      const sun=(.076+.91*lit(a,b,c));
      const limb=Math.pow(1-c,4);
      const shade=1-.46*Math.exp(-Math.pow((b+a*.17-.12)*42,2));
      R=(135*cloud+19)*sun*shade+48*limb*sun;
      G=(203*cloud+32)*sun*shade+76*limb*sun;
      B=(239*cloud+51)*sun*shade+92*limb*sun;
    }else{
      const [e,albedo]=terrain(X,Y,Z);
      const ns=orient(a-.006,b+.007,c);
      const [en]=terrain(...ns);
      const light=clamp(lit(a,b,c)+(e-en)*10*sm(0,.23,lit(a,b,c)));
      if(map){
        const ed=clamp((e+.093)*8.3);
        const contour=1-.48*Math.pow(.5+.5*Math.cos(380*e),16);
        R=mix(36,235,Math.pow(ed,1.5))*contour*(.49+.51*c);
        G=mix(121,229,ed)*contour*(.54+.46*c);
        B=mix(169,126,ed)*contour*(.66+.34*c);
      }else{
        const warm=sm(.05,.59,light),bounce=.027+.047*clamp(a*.7-.12)*(1-options.phase);
        const tint=clamp(.58+1.7*e);
        const v=albedo*(bounce+Math.pow(light,.78)*1.12)*255;
        R=v*(.74+.20*warm)+5*tint;
        G=v*(.86+.12*warm)+6*tint;
        B=v*(.98+.02*warm)+9*tint;
      }
    }
    const off=(j*rw+i)*4,alpha=clamp((1-Math.sqrt(s))*r);
    data.data[off]=mix(data.data[off],R,alpha);
    data.data[off+1]=mix(data.data[off+1],G,alpha);
    data.data[off+2]=mix(data.data[off+2],B,alpha);
  }
  ctx.putImageData(data,l,t);
}

export function drawCanis(canvas,view) {
  const narrow = canvas.clientWidth < 620;
  const scale = narrow ? .8 : .60;
  const w=Math.min(900,Math.round(canvas.clientWidth*scale)),h=Math.min(800,Math.round(canvas.clientHeight*scale));
  if(w<1||h<1)return;
  if (canvas.width!==w)canvas.width=w;
  if (canvas.height!==h)canvas.height=h;
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}),size=Math.min(w,h);
  ctx.fillStyle='#030811';ctx.fillRect(0,0,w,h);
  blob(ctx,.55*w,.54*h,Math.max(w,h)*.58,'#142b3f');
  blob(ctx,.27*w,.35*h,size*.62,'rgba(44,75,109,0.24)');
  for(const [x,y,lum,sz] of stars){
    ctx.fillStyle=`rgba(${lum>.8?'194,230,255':'185,211,226'},${(lum*.78+.08).toFixed(2)})`;
    const r=sz>.986?2:sz>.87?1.5:1;
    ctx.fillRect(Math.floor(x*w),Math.floor(y*h),r,r);
    if(sz>.987){
      ctx.strokeStyle='rgba(133,203,250,.28)';ctx.beginPath();
      ctx.moveTo(x*w-4,y*h+.5);ctx.lineTo(x*w+5,y*h+.5);ctx.moveTo(x*w+.5,y*h-4);ctx.lineTo(x*w+.5,y*h+5);ctx.stroke();
    }
  }
  const coords=([x,y,r])=>[x*w,(y-(narrow?.073:0))*h,r*size*(narrow?1.16:1)];
  if(view.planet){
    const [x,y,r]=coords(view.planet),angle=(view.tilt<0?1:-1)*.32;
    ring(ctx,x,y,r,view.tilt,angle,true);
    globe(ctx,w,h,x,y,r,{gas:true,lat:-.16,lon:-.21,phase:clamp(.41+view.phase*.47)});
    ring(ctx,x,y,r,view.tilt,angle,false);
  }
  globe(ctx,w,h,...coords(view.moon),view);
}
