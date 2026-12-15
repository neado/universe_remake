import * as THREE from 'three';
import { FIXTURES, LAYOUT } from './journey.mjs';
import { portColor } from '../../src/explore/elysanthem-design.js';
import { CITY_TRANSIT_FINISH as rail,crystalFaces } from './city-crystal-materials.mjs';

// The art builder owns only this group's resources. Journey remains the sole
// authority on interlocks, hand range and whether this walk is complete.
export const LAUNCH_HALL_COLORS = Object.freeze({
  ceramic: '#e6e2d5', underside: '#cfdbd7', edge: '#b8b6a2',
  spine: '#506a70', skin: '#92a6a7', stone: '#a5b1a9',
  mint: '#74b7af', amber: '#c39f70', board: '#133437', ink: '#e6f3e9',
});
const { gap, gate, panelTravel } = LAYOUT;
const z0 = -.75, z1 = 10.20, roofEast = 3.25;
const roofRows=24, span=[0,.25,.51,.69,.84,1];
// Three openings in one continuous airside clerestory. The two short
// connection webs carry the outer blade to the inner spine; not a hole in a
// pressure boundary (the ring bay is already open air and railed).
const windowColumn=3;
export const launchHallDaylightBays=Object.freeze([[4,10],[11,16],[17,21]].map(Object.freeze));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const min = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const labelDefinitions = [
  { name:'entry', text:'发射接驳 · 前厅 ↑', code:'R / 01', x:0, y:2.909, z:gate-.157, w:2.22, h:.191, forward:false },
  { name:'return', text:'返回住区 ↑', code:'R / 01', x:0, y:2.909, z:gate+.157, w:2.22, h:.191, forward:true },
  { name:'reader', text:'通行核验', code:'E', x:1.60, y:1.51, z:gate-.155, w:.74, h:.147, forward:false },
  { name:'lobby', text:'接驳确认', code:'R / 01', x:FIXTURES.counter.x, y:1.231, z:FIXTURES.counter.z-.190, w:.54, h:.135, forward:false },
];
export const launchHallRoofBounds = Object.freeze({ minX:-3.16, maxX:3.25, minY:3.05, maxY:4.91, minZ:z0, maxZ:z1 });

export function launchHallRoofPoint(u, v, top=false) {
  const h = Math.sin(Math.PI*u);
  const outer=-2.48-.68*h**.85;
  const bend=Math.sin(Math.PI*v);
  const sectionY=mix(3.05+.27*h,3.83+.68*Math.sin(Math.PI*u/2)+.235*h,v)+.28*bend*h;
  const longitudinalZ=mix(z0,z1,u)+.38*(1-2*u)*bend*bend;
  const thickness=.171+.062*h+.08*(1-v)**2;
  return [mix(roofEast,outer,v),sectionY+(top?thickness:0),longitudinalZ];
}

function roofHeightAt(x,z,top=false) {
  const get=u=>{
    const h=Math.sin(Math.PI*u);
    return launchHallRoofPoint(u,min((roofEast-x)/(roofEast+2.48+.68*h**.85),0,1),top);
  };
  let low=0, high=1;
  for(let i=0;i<15;i++){
    const u=(low+high)/2;
    if(get(u)[2]<z)low=u;else high=u;
  }
  return get((low+high)/2)[1];
}

function geo(positions,indices) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function roofSheet(top) {
  const cols=span.length-1, p=[], indices=[], bounce=[];
  for(let i=0;i<=roofRows;i++)for(let j=0;j<=cols;j++){
    const u=i/roofRows,v=span[j];
    p.push(...launchHallRoofPoint(u,v,top));
    if(!top){
      // Static skylight mask with subdued waves near the minimum two joins.
      // No sampled shadows, new renderer program hooks, extra lamps or exposure.
      const distance=Math.min(Math.abs(v-span[3]),Math.abs(v-span[4]));
      const opening=Math.sin(Math.PI*u);
      const s=.27*opening*Math.exp(-5.2*distance);
      bounce.push(.76+s,.81+.72*s,.84+.54*s);
    }
    if(i===roofRows||j===cols)continue;
    if(j===windowColumn && launchHallDaylightBays.some(([a,b])=>i>=a&&i<b))continue;
    const a=i*(cols+1)+j, b=a+cols+1;
    indices.push(...(top ? [a,a+1,b,a+1,b+1,b] : [a,b,a+1,a+1,b,b+1]));
  }
  const geometry=geo(p,indices);
  if(!top)geometry.setAttribute('color',new THREE.Float32BufferAttribute(bounce,3));
  return geometry;
}

// Independent kinked lamellae at the edge of the obsidian blade. Shallow
// ridges grow out of real splice bays, never over the sampled skylight.
function eaveCrystalSplices() {
  const p=[],ix=[];
  const sections=[
    [[.022,.87],[.242,.94],[.319,.99],[.109,.985],[.141,.943,.086]],
    [[.259,.86],[.479,.90],[.577,.999],[.391,.985],[.395,.923,.171]],
    [[.470,.863],[.683,.932],[.768,.994],[.585,.982],[.610,.938,.101]],
    [[.69,.864],[.895,.903],[.972,.993],[.810,.987],[.811,.949,.153]],
    [[.035,.08],[.245,.03],[.364,.20],[.124,.237],[.167,.119,.125]],
    [[.420,.045],[.647,.017],[.826,.14],[.522,.211],[.600,.110,.073]],
    [[.741,.040],[.921,.014],[.997,.11],[.860,.176],[.896,.097,.119]],
  ];
  for(const spec of sections){
    const a=p.length/3;
    for(const [u,v,lift=.006] of spec){
      const [x,y,z]=launchHallRoofPoint(u,v,true);p.push(x,y+lift,z);
    }
    for(let i=0;i<4;i++)ix.push(a+i,a+(i+1)%4,a+4);
  }
  return geo(p,ix);
}

function roofEdge() {
  const p=[], ix=[];
  const edges=[
    [roofRows,f=>[f,0],true],[roofRows,f=>[f,1],false],
    [span.length-1,(_f,i)=>[0,span[i]],false],[span.length-1,(_f,i)=>[1,span[i]],true],
  ];
  const v0=span[windowColumn],v1=span[windowColumn+1];
  for(const [a,b] of launchHallDaylightBays){
    const u0=a/roofRows,u1=b/roofRows;
    edges.push([b-a,f=>[mix(u0,u1,f),v0],false],[b-a,f=>[mix(u0,u1,f),v1],true],
      [1,f=>[u0,mix(v0,v1,f)],true],[1,f=>[u1,mix(v0,v1,f)],false]);
  }
  for(const [n, uv, flip] of edges) {
    const offset=p.length/3;
    for(let i=0;i<=n;i++){
      const [u,v]=uv(i/n,i);
      p.push(...launchHallRoofPoint(u,v),...launchHallRoofPoint(u,v,true));
      if(i===n)continue;
      const a=offset+2*i;
      ix.push(...(flip?[a,a+1,a+2,a+1,a+3,a+2]:[a,a+2,a+1,a+1,a+2,a+3]));
    }
  }
  return geo(p,ix);
}

function foldedSupport(p) {
  const p3=[],ix=[0,1,2,0,2,3], cuts=4;
  for(let i=0;i<=cuts;i++){
    const t=i/cuts, mid=p.x+mix(-.182,.182,smooth(t));
    const hw=p.w/2*(1-.23*Math.sin(Math.PI*t)), dz=p.d/2;
    for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const x=mid+sx*hw,z=p.z+sz*dz;
      p3.push(x,mix(.07,roofHeightAt(x,z)+.019,t),z);
    }
    if(i===cuts)continue;
    for(let j=0;j<4;j++){
      const a=i*4+j,b=i*4+(j+1)%4;
      ix.push(a,a+4,b+4,a,b+4,b);
    }
  }
  const c=cuts*4;ix.push(c,c+3,c+2,c,c+2,c+1);
  return geo(p3,ix);
}

function eastSpan() {
  const p=[], ix=[], steps=14;
  // Roof-load path, stays wholly above walk/camera space.
  for(let i=0;i<=steps;i++){
    const z=mix(.13,9.84,i/steps), xl=2.50, xr=3.19;
    p.push(xl,roofHeightAt(xl,z)-.18,z, xr,roofHeightAt(xr,z)-.19,z,
      xr,roofHeightAt(xr,z)+.012,z, xl,roofHeightAt(xl,z)+.012,z);
    if(i===steps)continue;
    for(let j=0;j<4;j++){
      const a=i*4+j,b=i*4+(j+1)%4;
      ix.push(a,b,b+4,a,b+4,a+4);
    }
  }
  ix.push(0,3,2,0,2,1);
  const c=steps*4;
  ix.push(c,c+1,c+2,c,c+2,c+3);
  return geo(p,ix);
}

function lightLip() {
  const p=[],ix=[];
  for(let i=0;i<=16;i++){
    const u=mix(.13,.87,i/16), [x,y,z]=launchHallRoofPoint(u,1,true);
    // A short metallic inlay on the bevel, not a glowing thread.
    p.push(x-.004,y-.045,z, x-.004,y-.072,z);
    if(i<16){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  return geo(p,ix);
}

// A shallow superelliptic sleeve, not a full-height rectangular frame.
// The inner curve stays outside the original 2.14 m aperture up to torso
// and camera height; the wider top is drawn only where the sleeve bears.
const railPigments = {
  pearl: portColor('PearlSilk').lerp(new THREE.Color(LAUNCH_HALL_COLORS.ceramic),.42),
  rebate: portColor('AzureGlass').lerp(new THREE.Color(LAUNCH_HALL_COLORS.spine),.24),
  lip: portColor('GoldFrame').lerp(new THREE.Color(LAUNCH_HALL_COLORS.edge),.63),
};
function continuousPortal() {
  const p=[],idx=[],colors=[],steps=16;
  const coords=t=>[1.14*Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**.43,
    .05+2.61*Math.sin(t)**.43];
  for(let i=0;i<=steps;i++){
    const i2=i/steps,t=Math.PI*(1-Math.cos(Math.PI*i2))*.5;
    const [x,y]=coords(t), [bx,by]=coords(Math.max(0,t-.003)),[ex,ey]=coords(Math.min(Math.PI,t+.003));
    const nx=ey-by,ny=bx-ex, inv=1/Math.max(.0001,Math.hypot(nx,ny));
    for(const [offset,d,col] of [[-.062,-.126,'rebate'],[.087,-.074,'pearl'],
      [.087,.081,'pearl'],[-.062,.119,'lip']]){
      const c=railPigments[col];
      p.push(x+nx*inv*offset,y+ny*inv*offset,gate+d);colors.push(c.r,c.g,c.b);
    }
    if(i===steps)continue;
    for(let r=0;r<4;r++){
      const a=i*4+r,b=i*4+(r+1)%4;
      idx.push(a,b,b+4,a,b+4,a+4);
    }
  }
  const g=geo(p,idx);
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return g;
}

// The two pearl shoulders are bowed solids with a slim compression seam.
// They are local covers over the real door-pocket walls, not extra portals.
function railFamilyShoulders() {
  const positions=[],indices=[],colors=[],steps=4;
  for(const side of [-1,1])for(const face of [-1,1])for(const band of [0,1]){
    const a=positions.length/3;
    const base=railPigments[band?'pearl':'rebate'];
    for(let i=0;i<=steps;i++){
      const t=i/steps, swell=Math.sin(Math.PI*t), x=mix(1.34,3.31,t);
      const center=mix(1.31,1.61,t)+.05*swell;
      const yPair=band?[center+.071,mix(2.37,1.97,t)+.11*swell]:[center-.077,center+.071];
      for(const y of yPair){
        const z=gate+face*(.094+.045*swell+(band?.006:0));
        const tint=(band?.94:1)+.052*swell;
        positions.push(side*x,y,z);colors.push(base.r*tint,base.g*tint,base.b*tint);
      }
      if(i===steps)continue;
      const b=a+2*i;
      indices.push(...(side*face>0?[b,b+2,b+1,b+1,b+2,b+3]:[b,b+1,b+2,b+1,b+3,b+2]));
    }
  }
  const g=geo(positions,indices);
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return g;
}

function counterSpine(w,d){
  const count=9,positions=[],idx=[];
  for(const [y,sz,drift] of [[.006,.82,.005],[.51,.56,.025],[1.02,.93,-.006]]){
    for(let i=0;i<count;i++){
      const q=i/count*Math.PI*2,s=Math.sin(q),c=Math.cos(q), e=v=>Math.sign(v)*Math.abs(v)**.57;
      positions.push(.5*w*sz*e(s),y,.5*d*sz*e(c)+drift);
    }
  }
  for(let j=0;j<2;j++)for(let i=0;i<count;i++){
    const a=j*count+i,b=j*count+(i+1)%count;
    idx.push(a,a+count,b+count,a,b+count,b);
  }
  return geo(positions,idx);
}

function mergeOwned(geometries) {
  const p=[],ix=[],color=[],useColor=geometries.every(g=>g.attributes.color);
  for(const g of geometries){
    const n=p.length/3;
    p.push(...g.attributes.position.array);
    if(useColor)color.push(...g.attributes.color.array);
    for(const i of g.index.array)ix.push(n+i);
    g.dispose();
  }
  const out=geo(p,ix);
  if(useColor)out.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  return out;
}

function insetLeafPanel(width) {
  // The leaf stays on its original collision proxy. The window-like sight
  // mark is an opaque inlay only on the originally-visible approach face.
  const h=width/2-.105, z=-.066;
  const g=geo([-h,.70,z,-h,.95,z,h,1.05,z,h,.80,z],[0,1,2,0,2,3]);
  const c=railPigments.rebate;
  g.setAttribute('color',new THREE.Float32BufferAttribute([...c.toArray(),...c.toArray(),...c.toArray(),...c.toArray()],3));
  return g;
}

function labelAtlas(makeCanvas) {
  if(typeof makeCanvas!=='function')return null;
  const c=makeCanvas(1024,256);
  if(!c)return null;
  c.width=1024;c.height=256;
  const ctx=c.getContext('2d');
  if(!ctx)return null;
  ctx.fillStyle=LAUNCH_HALL_COLORS.board;ctx.fillRect(0,0,1024,256);
  ctx.textBaseline='middle';
  for(let i=0;i<labelDefinitions.length;i++){
    const label=labelDefinitions[i], y=i*64;
    ctx.fillStyle=i===0?LAUNCH_HALL_COLORS.mint:i===2?LAUNCH_HALL_COLORS.amber:LAUNCH_HALL_COLORS.edge;
    ctx.fillRect(15,y+13,6,39);
    ctx.fillRect(22,y+55,280,1);
    ctx.fillRect(897,y+11,100,1);
    ctx.fillStyle=LAUNCH_HALL_COLORS.ink;
    ctx.font='600 46px system-ui, "Microsoft YaHei", sans-serif';
    // The plaque is much narrower in world ratio than 1024×64 atlas cells.
    // Expand lettering horizontally in the atlas so it reads naturally on the mesh.
    ctx.save();
    ctx.translate(48,y+32);
    ctx.scale(i===0?1.65:i===1?1.9:2.28,1);
    ctx.fillText(label.text,0,0,430);
    ctx.restore();
    ctx.fillStyle='#9fbbbe';ctx.font='600 24px system-ui,sans-serif';
    ctx.fillText(label.code,824,y+33,172);
  }
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  return t;
}

function createLabels(mat) {
  const p=[],uv=[],ix=[];
  // No thick canvas sign shell: these clipped silhouettes are equal-plane
  // surfaces kept just outside the real conductor and door latch.
  const edge=[[.026,0],[.973,0],[1,.5],[.973,1],[.026,1],[0,.5]];
  for(let i=0;i<labelDefinitions.length;i++){
    const {x,y,z,w,h,forward}=labelDefinitions[i], a=p.length/3, sx=forward?1:-1;
    const hi=1-(i*64+2)/256, lo=1-(i*64+62)/256;
    p.push(x,y,z);uv.push(.50,(hi+lo)*.5);
    for(const [u,v] of edge){p.push(x+sx*(u-.50)*w,y+(v-.50)*h,z);uv.push(u,mix(lo,hi,v));}
    for(let k=0;k<edge.length;k++)ix.push(a,a+1+k,a+1+(k+1)%edge.length);
  }
  const g=geo(p,ix);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const m=new THREE.Mesh(g,mat);
  m.name='HallWayfinding';
  m.userData.labels=labelDefinitions.map(item=>({...item}));
  m.userData.medium='conformal-energy-display';
  return m;
}

export function buildLaunchHallArt({
  makeCanvas=typeof document==='object'?()=>document.createElement('canvas'):undefined,
  crystal=false,
}={}) {
  const group=new THREE.Group();
  group.name='AtlasFoldTideLaunchHall';
  const materials=new Set(), owned=new Set(), cameraSolids=[];
  const palette=crystal?{...LAUNCH_HALL_COLORS,ceramic:rail.pearl,underside:rail.silver,edge:rail.champagne,
    spine:rail.azure,skin:rail.smoke,stone:rail.silver,board:rail.azure}:LAUNCH_HALL_COLORS;
  function material(name, roughness, extra={}) {
    const m=new THREE.MeshStandardMaterial({color:palette[name],roughness,...extra});
    materials.add(m);return m;
  }
  const railFinish=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.69,metalness:.17});
  materials.add(railFinish);
  const ceramic=material('ceramic',.59), underside=material('underside',.81,
      {vertexColors:true,emissive:'#becdc5',emissiveIntensity:.115}),
    edge=material('edge',.51,{metalness:.17,side:THREE.DoubleSide}),
    spine=material('spine',.76), skin=material('skin',.68), stone=material('stone',.83),
    mint=material('mint',.66,{emissive:palette.mint,emissiveIntensity:.09}),
    amber=material('amber',.70,{emissive:palette.amber,emissiveIntensity:.095});
  function mesh(g,m,name,parent=group,blocksCamera=false) {
    const out=new THREE.Mesh(g,m);out.name=name;owned.add(g);parent.add(out);
    if(blocksCamera)cameraSolids.push(out);
    return out;
  }
  function box(m,name,x,y,z,w,h,d,parent=group,blocksCamera=false) {
    const b=mesh(new THREE.BoxGeometry(w,h,d),m,name,parent,blocksCamera);
    b.position.set(x,y,z);return b;
  }
  // A handful of material batches for inset trim, same-footprint podiums and
  // fixtures. Camera blockers are tagged on the resulting actual meshes.
  const boxBatches=new Map();
  function batch(mat,name,x,y,z,w,h,d,blocksCamera=false) {
    const key=mat.uuid+':'+blocksCamera;
    if(!boxBatches.has(key))boxBatches.set(key,{mat,blocksCamera,names:new Set(),p:[],ix:[]});
    const b=boxBatches.get(key), g=new THREE.BoxGeometry(w,h,d);
    b.names.add(name);
    const ps=g.attributes.position, off=b.p.length/3;
    for(let i=0;i<ps.count;i++)b.p.push(ps.getX(i)+x,ps.getY(i)+y,ps.getZ(i)+z);
    for(const i of g.index.array)b.ix.push(i+off);
    g.dispose();
  }
  // Smoke-obsidian facets sit inside the precise original load paths.
  // Open bays use real apertures; the glass assembly needs no transmission
  // target, added light or depth pass.
  let glass,smoke,rims,facetOccupy,roofBody;
  if(crystal){
    glass=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.38,roughness:.28,
      transparent:true,opacity:.70,depthWrite:false});
    smoke=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.30,roughness:.57,
      transparent:true,opacity:.78,depthWrite:false});
    rims=new THREE.MeshStandardMaterial({color:rail.champagne,metalness:.27,roughness:.46,side:THREE.DoubleSide});
    facetOccupy=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.31,roughness:.49,side:THREE.DoubleSide});
    roofBody=new THREE.MeshStandardMaterial({color:rail.crystal,metalness:.32,roughness:.43,
      transparent:true,opacity:.53,depthWrite:false,side:THREE.DoubleSide});
    for(const m of [glass,smoke,rims,facetOccupy,roofBody])materials.add(m);
  }
  const finish=(g,tone)=>crystal?crystalFaces(g,tone):g;
  const top=mesh(finish(roofSheet(true),rail.smoke),glass??ceramic,'HallRoofCeramic',group,true);
  const lower=mesh(finish(roofSheet(false),rail.pearl),smoke??underside,'HallRoofUnderside',group,true);
  if(crystal){
    top.renderOrder=1;lower.renderOrder=1;
    const eave=mesh(crystalFaces(eaveCrystalSplices(),rail.crystal),glass,'Obsidian facets along interleaved roof splices',group,true);
    eave.renderOrder=2;
  }
  mesh(roofEdge(),rims??edge,'HallRoofEdges',group,true);
  mesh(lightLip(),rims??edge,'HallWestSeam');
  mesh(finish(eastSpan(),rail.smoke),facetOccupy??spine,'HallEastLoadSpine',group,true);
  for(const [i,p] of FIXTURES.supports.entries()){
    mesh(finish(foldedSupport(p),rail.crystal),facetOccupy??skin,'HallSupport'+i,group,true);
    const b=p.pedestal;
    batch(stone,'HallPedestals',b.x,.27,b.z,b.w,.56,b.d,true);
  }
  // The closed/open art follows exactly the existing gap and leaf travel.
  // Structural cheeks stay inside the guard plane's visible half-thickness.
  mesh(finish(mergeOwned([continuousPortal(),railFamilyShoulders()]),rail.crystal),facetOccupy??railFinish,'HallContinuousPortal',group,true);
  const wingEdge=3.395, leafWidth=gap/2;
  for(const side of [-1,1]){
    const wing=wingEdge-gap/2, x=side*(wingEdge+gap/2)/2;
    batch(roofBody??skin,'HallGateCheeks',x,1.208,gate,wing,2.416,.18,true);

    batch(stone,'HallFloorCurb',x,.073,gate-.102,wing,.146,.022);
  }
  const leaves=[-1,1].map(side=>{
    const node=new THREE.Group();node.name=side<0?'HallLeafNegative':'HallLeafPositive';
    node.position.z=gate;
    group.add(node);
    box(spine,'MovingGate',0,1.178,0,leafWidth,2.35,.122,node,true);
    mesh(insetLeafPanel(leafWidth),railFinish,'LeafPanel',node);
    box(edge,'LeafLeadingEdge',-side*(leafWidth/2-.022),1.175,0,.044,2.19,.144,node);
    return node;
  });
  const reader=LAYOUT.reader;
  // Reader is built into the jamb, no freestanding post at the hand anchor.
  batch(spine,'HallReaderRecess',1.245,1.279,gate-.099,.24,.381,.027);
  const gateDot=box(amber,'GateAccessStatus',1.245,1.27,gate-.119,.095,.053,.008);
  batch(stone,'HallFloorCurb',reader.x,.006,reader.z,.39,.010,.18);
  // The broken stripe and quiet waiting area are inlaid flush, not obstacles.
  // A flush conformal weather-strip at the pedestrian threshold on the
  // inhabited ring. This grounded architectural cue is not a new solid,
  // shield state or dome; it shares the existing wayfinding material/batch.
  batch(mint,'HallThresholdWeatherSeal',0,.0055,gate,gap-.17,.006,.039);
  batch(mint,'HallGuideInlay',0,.006,2.24,.048,.009,3.10);
  batch(mint,'HallGuideInlay',-.17,.006,4.49,.048,.009,1.41);
  batch(mint,'HallGuideInlay',-.36,.006,5.85,.048,.009,1.29);
  batch(stone,'HallWaitingInlay',-1.65,.004,6.84,1.11,.008,3.34);
  const {x,z,w,d}=FIXTURES.counter;
  const counter=mesh(mergeOwned([counterSpine(w,d),new THREE.BoxGeometry(w,.090,d).translate(0,1.047,0)]),
    ceramic,'HallCounterTop',group,true);
  counter.position.set(x,0,z);
  // The readout is a projected surface above the counter, not a boxed
  // terminal. Its physical floor-to-counter collision footprint is unchanged.
  const deskDot=box(amber,'HallDeskStatus',x,1.097,z-.104,.298,.011,.042);
  for(const s of FIXTURES.seats){
    batch(spine,'HallSeatingFrame',s.x,.185,s.z,s.w-.19,.37,s.d-.23,true);
    batch(crystal?ceramic:stone,'HallSeatSurface',s.x,.421,s.z,s.w,.102,s.d,true);
  }
  for(const b of boxBatches.values()){
    const part=mesh(geo(b.p,b.ix),b.mat,b.names.values().next().value,group,b.blocksCamera);
    part.userData.sections=[...b.names];
  }
  const atlas=labelAtlas(makeCanvas);
  const signMat=new THREE.MeshBasicMaterial(atlas?{map:atlas,toneMapped:false}:{color:palette.board,toneMapped:false});
  materials.add(signMat);
  const signs=createLabels(signMat);group.add(signs);owned.add(signs.geometry);
  let dead=false;
  function update(state={}) {
    if(dead)return;
    const p=Number.isFinite(state.panel)?min(state.panel,0,1):0;
    const slide=panelTravel*smooth(p);
    for(let i=0;i<leaves.length;i++)leaves[i].position.x=(i===0?-1:1)*(leafWidth/2+slide);
    gateDot.material=state.door==='open'?mint:amber;
    // As this board has no schedule, no invented data slide or success glow.
    deskDot.material=state.complete?mint:amber;
  }
  function dispose(){
    if(dead)return;dead=true;group.removeFromParent();
    for(const g of owned)g.dispose();
    for(const m of materials)m.dispose();
    atlas?.dispose();
  }
  update();
  return {group,update,dispose,roofBounds:launchHallRoofBounds,cameraSolids:Object.freeze([...cameraSolids])};
}
