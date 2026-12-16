/** Glacies: a fictional, airless ice satellite. No source imagery or ephemeris. */
export const GLACIES = Object.freeze({
  id: 't1g-i', name: 'Glacies', parentId: 'trappist-1g', route: 'atlas-orbit:t1g-i',
  evidenceClass: 'fictional satellite; analytical ice terrain',
});
export const SITES = Object.freeze([
  { name:'Harrow Basin', lon:0.29, lat:0.09, radius:.37, description:'An old impact basin with a bright, incomplete ejecta ring.' },
  { name:'Glass Meridian', lon:-0.86, lat:-.22, radius:.20, description:'A dark scarp crosses the fractured reservoir-facing hemisphere.' },
  { name:'Blue Crown', lon:1.39, lat:.53, radius:.26, description:'A compact crater crown sits above several crossing ridges.' },
  { name:'Far Rim', lon:2.67, lat:-.06, radius:.28, description:'A layered crater rim marks the far hemisphere.' },
].map(Object.freeze));
const tau = 2*Math.PI;
const clip = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
const wrap = x => x - tau*Math.floor((x+Math.PI)/tau);
const sq = x => x*x;
const bell = (x,s) => Math.exp(-sq(x/s));
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = (lon,lat) => [Math.sin(lon)*Math.cos(lat), Math.sin(lat), Math.cos(lon)*Math.cos(lat)];
const fract = x => x - Math.floor(x);
function random(i) {
  let x = i|0;
  x = Math.imul(x ^ (x>>>16), 0x45d9f3b);
  x = Math.imul(x ^ (x>>>16), 0x45d9f3b);
  return ((x ^ (x>>>16))>>>0)/4294967296;
}
const craters = [
  ...SITES.map(p=>[unit(p.lon,p.lat),p.radius,1]),
  ...Array.from({length:65},(_,i)=>[
    unit((random(i*21+12)-.5)*tau,Math.asin(2*random(i*23+93)-1)),
    .017+.125*Math.pow(random(i*13+50),3),
    .33+.60*random(i*11+4),
  ]),
];
const presets = Object.freeze([
  { name:'Approach', lon:.24, lat:.07, sun:-.93, zoom:1, mode:'visible', site:0 },
  { name:'Terminator', lon:-.48, lat:-.1, sun:-1.36, zoom:1.14, mode:'visible', site:1 },
  { name:'North Crown', lon:1.25, lat:.64, sun:-.67, zoom:1.06, mode:'visible', site:2 },
  { name:'Far Hemisphere', lon:2.7, lat:.05, sun:.88, zoom:1, mode:'visible', site:3 },
  { name:'Near Relief', lon:.4, lat:.13, sun:-.95, zoom:1.25, mode:'relief', site:0 },
  { name:'Southern Pass', lon:-.72, lat:-.72, sun:.74, zoom:1.13, mode:'relief', site:1 },
  { name:'High Latitude', lon:-2.12, lat:.69, sun:.29, zoom:.88, mode:'visible', site:null },
  { name:'Dark Pass', lon:1.82, lat:-.26, sun:1.73, zoom:1.18, mode:'relief', site:null },
].map(Object.freeze));

function makeSurface() {
  const w=512, h=256;
  const data=new Float32Array(w*h*3);
  for(let y=0;y<h;y++) {
    const lat=(.5-(y+.5)/h)*Math.PI;
    for(let x=0;x<w;x++) {
      const lon=((x+.5)/w-.5)*tau;
      const n=unit(lon,lat); const [nx,ny,nz]=n;
      const flow=Math.sin(nz*25+ny*17+2.3*Math.sin(nx*6+ny*2));
      const crossing=Math.sin(nx*37-1.7*Math.sin(ny*14+nz*10)+nz*11);
      const scarp = bell(flow,.13)*clip(.44+.64*Math.sin(nx*5-nz*3+ny*2));
      const finer = bell(crossing,.14)*clip(.53+.61*Math.sin(ny*9+nx*5));
      const grain=Math.sin(nx*107+ny*89)*Math.cos(nz*113-ny*78)
        +.56*Math.sin(nz*171+nx*143)*Math.cos(ny*251-nx*121);
      const exposed=clip(.43+.26*Math.sin(9*nx+7*ny+4*nz)
        +.16*Math.sin(12*nz-8*ny+2*Math.sin(nx*11))-.54*scarp-.13*finer);
      let b=.33+.45*exposed+.033*grain, e=.52+.075*flow-.16*scarp-.04*finer+.033*grain;
      for(const [p,r,strength] of craters) {
        const delta=2*(1-dot(n,p)), extent=r*1.75;
        if(delta>extent*extent) continue;
        const v=Math.sqrt(Math.max(0,delta))/r;
        const rim=bell(v-1,.12), dish=1-clip((v-.6)/.40);
        const outer=bell(v-1.18,.38)*(.70+.25*Math.sin(nx*173+ny*132+nz*82));
        e += strength*(.16*rim-.19*dish+.035*outer);
        b += strength*(.13*rim+.06*outer-.14*dish);
      }
      const j=(y*w+x)*3;
      data[j]=clip(b); data[j+1]=clip(e); data[j+2]=clip(exposed);
    }
  }
  return {w,h,data};
}
let terrain;
function getTerrain(){ return terrain ??= makeSurface(); }
function color(b, e, clean, mode, light, out, at) {
  const ice = mode==='relief' ? [.12+1.18*e,.16+.9*b+.16*(1-e),.39+.54*clean] : [.23+.67*b-.09*clean,.29+.66*b,.36+.66*b+.11*clean];
  out[at]  = 255*clip(.007+light*ice[0]);
  out[at+1]= 255*clip(.012+light*ice[1]);
  out[at+2]= 255*clip(.018+light*ice[2]);
  out[at+3]= 255;
}
export function createGlaciesGlobe(THREE, radius, {mode='visible'}={}) {
  if(!Number.isFinite(radius)||radius<=0||!['visible','relief'].includes(mode)) throw new RangeError('Invalid Glacies radius or channel');
  const {w,h,data}=getTerrain(), pixels=new Uint8Array(w*h*4), heights=new Uint8Array(w*h*4);
  for(let i=0;i<w*h;i++){
    color(data[3*i],data[3*i+1],data[3*i+2],mode,1,pixels,4*i);
    heights.fill(Math.round(data[3*i+1]*255),i*4,i*4+3);
    heights[i*4+3]=255;
  }
  const surface=new THREE.DataTexture(pixels,w,h), bumps=new THREE.DataTexture(heights,w,h);
  surface.colorSpace=THREE.SRGBColorSpace;
  for(const texture of [surface,bumps]) {
    texture.flipY=true;
    texture.wrapS=THREE.RepeatWrapping;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.generateMipmaps=true; texture.needsUpdate=true;
  }
  const obj=new THREE.Mesh(new THREE.SphereGeometry(radius,96,64), new THREE.MeshStandardMaterial({
    map:surface,bumpMap:bumps,bumpScale:radius*.036,roughness:.96,metalness:0,
  }));
  obj.name='glacies-ice-shell';
  obj.userData.glacies={ ...GLACIES, mode };
  return obj;
}

function contextFor(s) {
  return {
    f:unit(s.lon,s.lat),
    u:[Math.cos(s.lon),0,-Math.sin(s.lon)],
    v:[-Math.sin(s.lon)*Math.sin(s.lat),Math.cos(s.lat),-Math.cos(s.lon)*Math.sin(s.lat)],
    wx:Math.sin(s.sun)*.95, wy:.312, wz:Math.cos(s.sun)*.95,
  };
}
function drawSurface(canvas,state) {
  const W=canvas.width, H=canvas.height, ctx=canvas.getContext('2d',{alpha:false});
  const {w,h,data}=getTerrain(), b=contextFor(state);
  const {f,u,v,wx,wy,wz}=b;
  const CX=W*.483, CY=H*.505, R=Math.min(H*.377,W*.28)*state.zoom;
  ctx.fillStyle='#050d19';ctx.fillRect(0,0,W,H);
  const halo=ctx.createRadialGradient(CX-53,CY-20,18,CX,CY,H*.75);
  halo.addColorStop(0,'#193446');halo.addColorStop(.45,'#101e32');halo.addColorStop(1,'#050b16');
  ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
  for(let k=0;k<224;k++) {
    const x=Math.floor(random(821+k*7)*W),y=Math.floor(random(14+k*23)*H);
    const a=.1+.43*random(412+k*13), size=random(2+k*5)>.968?2:1;
    ctx.fillStyle='rgba(190,220,247,'+a+')';ctx.fillRect(x,y,size,size);
  }
  // The backdrop parent is stylized and fixed in this observer's composition, not an ephemeris.
  const parentX=W*.83, parentY=H*.26;
  ctx.save();ctx.translate(parentX,parentY);ctx.rotate(-.27);
  ctx.beginPath();ctx.arc(0,0,52,0,tau);ctx.clip();
  const p=ctx.createLinearGradient(-56,-48,32,49);
  p.addColorStop(0,'#8dbac0');p.addColorStop(.45,'#507e95');p.addColorStop(.83,'#203044');p.addColorStop(1,'#080e1b');
  ctx.fillStyle=p;ctx.fillRect(-54,-54,108,108);
  for(let i=0;i<21;i++){
    const y=-52+i*5;ctx.fillStyle=i%4===0?'#bfd8d829':'#11193023';ctx.fillRect(-52,y,105,2);
  }
  ctx.restore();
  ctx.strokeStyle='#597b8d8a';ctx.beginPath();ctx.moveTo(parentX+33,parentY+47);ctx.lineTo(parentX+49,parentY+64);ctx.lineTo(Math.min(W-17,parentX+101),parentY+64);ctx.stroke();
  ctx.textAlign='right';ctx.font='10px monospace';ctx.fillStyle='#95aeba';
  ctx.fillText('TRAPPIST-1g / ART',Math.min(W-17,parentX+101),parentY+78);
  const l=Math.max(0,Math.floor(CX-R-1)), t=Math.max(0,Math.floor(CY-R-1));
  const rw=Math.min(W-l,Math.ceil(2*R+3)), rh=Math.min(H-t,Math.ceil(2*R+3));
  const im=ctx.getImageData(l,t,rw,rh);
  for(let y=0;y<rh;y++){
    const sy=(CY-y-t-.5)/R;
    for(let x=0;x<rw;x++){
      const sx=(x+l+.5-CX)/R, d=1-sx*sx-sy*sy;
      if(d<0)continue;
      const z=Math.sqrt(d), nx=sx*u[0]+sy*v[0]+z*f[0], ny=sy*v[1]+z*f[1];
      const nz=sx*u[2]+sy*v[2]+z*f[2];
      const px=Math.min(w-1,Math.floor((.5+Math.atan2(nx,nz)/tau)*w));
      const py=Math.min(h-1,Math.floor((.5-Math.asin(clip(ny,-1,1))/Math.PI)*h));
      const j=3*(py*w+px), b0=data[j], e=data[j+1];
      const dx=e-data[3*(py*w+(px+1)%w)+1], dy=e-data[3*(Math.min(py+1,h-1)*w+px)+1];
      const lambert=sx*wx+sy*wy+z*wz;
      const illumination=.065+.99*Math.pow(clip(lambert+(wx*dx-wy*dy)*2.9),.72);
      color(b0,e,data[j+2],state.mode,illumination,im.data,4*(y*rw+x));
    }
  }
  ctx.putImageData(im,l,t);
  // Screen-native optical rim scale and projected site tags.
  ctx.strokeStyle='#70a4b469';ctx.lineWidth=1;ctx.beginPath();ctx.arc(CX,CY,R+5,-1.2,-.4);ctx.stroke();
  ctx.beginPath();ctx.arc(CX,CY,R+5,1.95,2.68);ctx.stroke();
  for(let i=0;i<SITES.length;i++){
    const site=SITES[i], n=unit(site.lon,site.lat), z=dot(n,f);
    if(z<.31)continue;
    const X=CX+dot(n,u)*R,Y=CY-dot(n,v)*R;
    ctx.beginPath();ctx.arc(X,Y,i===state.site?7:4,0,tau);
    ctx.strokeStyle=i===state.site?'#ffbb7b':'#a5f2ddaa';ctx.stroke();
    if(i===state.site) {
      ctx.beginPath();ctx.moveTo(X-8,Y+7);ctx.lineTo(X-25,Y+24);ctx.lineTo(X-79,Y+24);ctx.stroke();
      ctx.textAlign='right';ctx.font='bold 11px monospace';
      ctx.fillStyle='#ffd1a8';ctx.fillText(site.name.toUpperCase(),X-29,Y+38);
    }
  }
  ctx.fillStyle='#9bc2ce';ctx.font='11px monospace';ctx.textAlign='left';
  ctx.fillText('FRAME / ORTHOGRAPHIC',16,24);
  ctx.fillText((Math.round(state.lat*180/Math.PI))+'° LAT  /  '+(Math.round(state.lon*180/Math.PI))+'° LON',16,42);
  ctx.fillStyle='#c0e7df';ctx.textAlign='right';
  ctx.fillText(state.mode==='relief'?'SYNTHETIC RELIEF · FALSE COLOR':'SYNTHETIC VISIBLE · MODEL',W-16,H-16);
}

export function mountGlaciesObserver(root, {onExit=()=>{}, trigger=null}={}) {
  const doc=root.ownerDocument, win=doc.defaultView;
  if(!win || typeof onExit!=='function') throw new TypeError('Expected DOM root and onExit callback');
  const state={...presets[0]};
  const view=doc.createElement('section');view.className='glacies-instrument';
  view.setAttribute('aria-label','Glacies orbit observer');
  view.innerHTML = [
    '<header class="gl-head"><div><div class="gl-kicker">A T L A S &nbsp; / &nbsp; O R B I T &nbsp; / &nbsp; G—01</div>',
    '<h1>Glacies<span> · 冰脊卫星</span></h1></div><button type="button" data-exit>Exit orbit</button></header>',
    '<div class="gl-status"><span>● &nbsp; OBSERVER ACTIVE</span><span>FICTIONAL SATELLITE / 虚构卫星</span></div>',
    '<div class="gl-window"><canvas width="880" height="448" tabindex="0" aria-label="Model globe. Arrow keys orbit, drag to rotate, wheel to zoom, Escape exits."></canvas></div>',
    '<div class="gl-readout"><div><label>OBSERVATION PROGRAM<select aria-label="Observation program"></select></label>',
    '<button type="button" data-channel aria-pressed="false">Channel: Visible</button></div>',
    '<div class="gl-field" aria-live="polite"><strong data-site></strong><span data-detail></span></div></div>',
    '<footer>PROCEDURAL TERRAIN &nbsp;·&nbsp; NOT OBSERVED IMAGERY <span>DRAG / ARROWS · WHEEL · ESC</span></footer>',
  ].join('');
  root.append(view);
  const canvas=view.querySelector('canvas'), select=view.querySelector('select'), button=view.querySelector('[data-channel]');
  const label=view.querySelector('[data-site]'), detail=view.querySelector('[data-detail]');
  presets.forEach((p,i)=>{const opt=doc.createElement('option');opt.value=String(i);opt.textContent=p.name;select.append(opt);});
  let alive=true, raf=null, drag=null;
  const controller=new win.AbortController();
  const listen=(node,ev,fn,opts={})=>node.addEventListener(ev,fn,{...opts,signal:controller.signal});
  function paint(){raf=null;drawSurface(canvas,state);}
  function setState(p) {
    Object.assign(state,p);state.lon=wrap(state.lon);state.lat=clip(state.lat,-1.34,1.34);state.zoom=clip(state.zoom,.72,1.36);
    const site=SITES[state.site];
    canvas.dataset.channel=state.mode;
    canvas.dataset.pose=[state.lon,state.lat,state.zoom].map(v=>v.toFixed(3)).join('/');
    button.textContent='Channel: '+(state.mode==='relief'?'Relief':'Visible');
    button.setAttribute('aria-pressed',String(state.mode==='relief'));
    label.textContent=site?.name??'Unmapped hemisphere';
    detail.textContent=site?.description??'No catalogued landmarks on this pass.';
    if(raf===null)raf=win.requestAnimationFrame(paint);
  }
  function destroy(){
    if(!alive)return;alive=false;controller.abort();
    if(raf!==null)win.cancelAnimationFrame(raf);
    drag=null;view.remove();
  }
  function exit(){
    if(!alive)return;
    destroy();onExit();
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
  }
  const channel=()=>setState({mode:state.mode==='visible'?'relief':'visible'});
  listen(view.querySelector('[data-exit]'),'click',exit);
  listen(button,'click',channel);
  listen(select,'change',()=>setState(presets[Number(select.value)]));
  function dragStop(e){if(drag?.id===e.pointerId){drag=null;canvas.removeAttribute('data-dragging');}}
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}; canvas.setPointerCapture(e.pointerId);canvas.dataset.dragging='true';
  });
  listen(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    setState({lon:state.lon+(e.clientX-drag.x)*.009,lat:state.lat+(e.clientY-drag.y)*.009});
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,ev,dragStop);
  listen(canvas,'wheel',e=>{e.preventDefault();setState({zoom:state.zoom*Math.exp(-e.deltaY*.0013)});},{passive:false});
  listen(view,'keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();exit();return;}
    if(e.target!==canvas)return;
    const n=.14;
    const a={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowDown:[0,-n],ArrowUp:[0,n]}[e.key];
    if(a){e.preventDefault();setState({lon:state.lon+a[0],lat:state.lat+a[1]});}
    else if(e.key.toLowerCase()==='m'){e.preventDefault();channel();}
  });
  setState(state);
  canvas.focus({preventScroll:true});
  return Object.freeze({destroy, snapshot:()=>({...state})});
}
