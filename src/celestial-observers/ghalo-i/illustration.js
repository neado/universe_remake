import { directFraction, model } from './model.js';
const W=660,H=348;
const paint=(g,style)=>{g.fillStyle=style;g.fillRect(0,0,W,H);};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7+31.6)*43758.5453;return v-Math.floor(v);};
const smooth=t=>t*t*(3-2*t);
function noise(x,y) {
  const i=Math.floor(x),j=Math.floor(y),s=smooth(x-i),t=smooth(y-j);
  return (hash(i,j)*(1-s)+hash(i+1,j)*s)*(1-t)+(hash(i,j+1)*(1-s)+hash(i+1,j+1)*s)*t;
}
const craters=Array.from({length:27},(_,i)=>[
  (hash(i,3)-.5)*1.92,(hash(i,4)-.5)*1.92,.022+hash(i,5)**2*.17,
]);
craters.push([-.28,-.30,.24],[.33,.17,.17],[.14,.51,.21]);
function height(x,y,z) {
  let h=(noise(3*x+7*z,3*y+5*z)-.5)*.090+(noise(x*7.3,y*7.3)-.5)*.045
       +(noise(x*21+31,y*21)-.5)*.025+(noise(x*64,y*64)-.5)*.010;
  for(const [cx,cy,rr] of craters) {
    const d=Math.hypot(x-cx,(y-cy)*1.13)/rr;
    if(d>1.52) continue;
    h+=rr*(-.52*Math.exp(-d*d*3.4)+.16*Math.exp(-((d-.89)**2)*29));
  }
  return h;
}

export function buildHorizonIllustration(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false}),doc=canvas.ownerDocument;
  const make=(w,h)=>{
    const e=doc.createElement('canvas');e.width=w;e.height=h;return e;
  };
  const backdrop=make(W,H),g=backdrop.getContext('2d');
  const glow=g.createRadialGradient(300,154,5,300,154,331);
  glow.addColorStop(0,'#213036');glow.addColorStop(.55,'#101e28');glow.addColorStop(1,'#071018');paint(g,glow);
  g.strokeStyle='#5d788363';g.lineWidth=1;
  for(let i=0;i<19;i++){
    const y=22+i*16.7;g.beginPath();g.moveTo(13,y);g.lineTo(i%5===0?29:20,y);g.stroke();
    g.beginPath();g.moveTo(647,y);g.lineTo(i%5===0?631:640,y);g.stroke();
  }
  for(let i=0;i<315;i++) {
    const x=hash(i,14)*W,y=hash(i,7)*H,s=hash(i,17);
    g.fillStyle=s>.97?'#e3ceb3aa':s>.84?'#d5e0dc55':'#adcacf29';
    g.fillRect(x,y,s>.97?1.5:.7,s>.97?1.5:.7);
  }
  g.strokeStyle='#94b5b528';g.lineWidth=1;g.setLineDash([2,6]);
  g.beginPath();g.arc(318,160,144,0,2*Math.PI);g.stroke();g.setLineDash([]);
  g.strokeStyle='#94b5b550';
  for(const [x,y] of [[165,160],[471,160],[318,14],[318,306]]){
    g.beginPath();g.moveTo(x-4,y);g.lineTo(x+4,y);g.moveTo(x,y-4);g.lineTo(x,y+4);g.stroke();
  }
  g.font='600 12px system-ui,sans-serif';g.fillStyle='#c9dce0';
  g.fillText('HORIZON I',36,32);
  g.font='10px system-ui,sans-serif';g.fillStyle='#92abb2';g.fillText('FICTIONAL MOON / DISK MODEL',36,49);

  const S=288,R=130,mid=S/2, moon=make(S,S),m=moon.getContext('2d');
  const pixels=m.createImageData(S,S), points=[];
  for(let py=0;py<S;py++)for(let px=0;px<S;px++){
    const x=(px+.5-mid)/R,y=(py+.5-mid)/R,r2=x*x+y*y;
    if(r2>1.015) continue;
    const z=Math.sqrt(Math.max(0,1-r2));
    const h=height(x,y,z),q=.006;
    const dx=(height(x+q,y,z)-h)/q,dy=(height(x,y+q,z)-h)/q;
    const nx=x-dx*.41,ny=y-dy*.41,norm=Math.hypot(nx,ny,z)||1;
    const mu=clamp((nx*-.40+ny*-.28+z*.86)/norm,0,1);
    const large=noise(x*3.4+32,y*3.4+18),grain=hash(px,py);
    const alb=clamp(.39+large*.37+h*.36+noise(x*24,y*20)*.18+grain*.09,.22,1);
    const rays=craters.slice(-3).reduce((sum,[cx,cy,rr])=>{
      const d=Math.hypot(x-cx,y-cy)/rr, a=Math.atan2(y-cy,x-cx);
      return sum+(d>1&&d<3.2?Math.max(0,Math.cos(28*a+noise(x*7,y*7)*3))**14*(3.2-d)*.035:0);
    },0);
    const high=19+227*(mu**.73)*clamp(alb+rays,.25,1)+Math.max(0,mu-.62)*23;
    const alpha=Math.round(255*clamp((1-Math.sqrt(r2))*R+.45,0,1));
    points.push([(py*S+px)*4,x*model.displayMoonRadius,y*model.displayMoonRadius,high,alpha]);
  }

  return (result,lamp)=>{
    ctx.drawImage(backdrop,0,0);
    const {x,b,flux}=result, radius=lamp==='finite'?model.angularRadius:0;
    const data=pixels.data;
    for(const [i,mx,my,high,alpha] of points){
      const p=directFraction(Math.hypot(x+mx,b-my),radius);
      // Illustrative display floor keeps relief visible, not modeled direct
      // radiation, atmospheric scattering or accretion background.
      const v=high*(.117+.883*p**.62);
      data[i]=v*1.05;data[i+1]=v*.96;data[i+2]=v*.82+4;data[i+3]=alpha;
    }
    m.putImageData(pixels,0,0);ctx.drawImage(moon,318-mid,160-mid);
    // Display the separate scientific sample taken at the disk centre.
    ctx.strokeStyle=flux>0?'#d5f4db':'#bad7c2';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(318,160,3.2,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(308,160);ctx.lineTo(313,160);ctx.moveTo(323,160);ctx.lineTo(328,160);ctx.stroke();
    ctx.font='600 12px system-ui,sans-serif';ctx.fillStyle='#a4c4c5';
    ctx.fillText(lamp==='finite'?'EXTENDED DISK':'POINT CONTROL',37,309);
    ctx.font='10px system-ui,sans-serif';ctx.fillStyle='#8eaaae';
    ctx.fillText('NONLINEAR DISPLAY / FAINT DISPLAY FLOOR',37,324);
    ctx.textAlign='right';ctx.fillStyle='#e9d9b6';ctx.font='600 12px system-ui,sans-serif';
    ctx.fillText((100*flux).toFixed(1)+'%  /  CENTRE SAMPLE',623,309);
    ctx.fillStyle='#99b2b6';ctx.font='10px system-ui,sans-serif';ctx.fillText('DIRECT MODEL LIGHT',623,324);ctx.textAlign='left';
  };
}
