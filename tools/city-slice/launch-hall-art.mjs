import * as THREE from 'three';
import { FIXTURES, LAYOUT } from './journey.mjs';

// The art builder owns only this group's resources. Journey remains the sole
// authority on interlocks, hand range and whether this walk is complete.
export const LAUNCH_HALL_COLORS = Object.freeze({
  ceramic: '#bcc8c8', underside: '#839897', edge: '#8ea6a6',
  spine: '#253b44', skin: '#657f82', stone: '#526b6b',
  mint: '#74b7af', amber: '#c39f70', board: '#182e3a', ink: '#e4eeeb',
});
const { gap, gate, panelTravel } = LAYOUT;
const z0 = -.75, z1 = 10.20, roofEast = 3.25;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const min = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const labelDefinitions = [
  { name:'entry', text:'发射接驳 · 前厅 ↑', code:'R / 01', x:0, y:2.64, z:gate-.162, w:2.28, h:.33, forward:false },
  { name:'return', text:'返回住区 ↑', code:'R / 01', x:0, y:2.64, z:gate+.162, w:2.28, h:.33, forward:true },
  { name:'reader', text:'通行核验', code:'E', x:1.60, y:1.51, z:gate-.097, w:.74, h:.153, forward:false },
  { name:'lobby', text:'接驳确认', code:'R / 01', x:FIXTURES.counter.x, y:1.231, z:FIXTURES.counter.z-.190, w:.54, h:.141, forward:false },
];
export const launchHallRoofBounds = Object.freeze({ minX:-3.16, maxX:3.25, minY:3.05, maxY:4.91, minZ:z0, maxZ:z1 });

export function launchHallRoofPoint(u, v, top=false) {
  const h = Math.sin(Math.PI*u);
  return [mix(roofEast, -2.72-.44*h*h, v),
    mix(3.05+.26*h, 3.88+.72*Math.sin(Math.PI*u/2)+.22*h, v)
    +.18*Math.sin(Math.PI*v)*h + (top ? .20+.12*(1-v)**2 : 0), mix(z0,z1,u)];
}

function roofHeightAt(x,z,top=false) {
  const u=min((z-z0)/(z1-z0),0,1), h=Math.sin(Math.PI*u);
  const v=min((roofEast-x)/(roofEast+2.72+.44*h*h),0,1);
  return launchHallRoofPoint(u,v,top)[1];
}

function geo(positions,indices) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function roofSheet(top) {
  const rows=24, cols=5, p=[], indices=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    p.push(...launchHallRoofPoint(i/rows,j/cols,top));
    if(i===rows||j===cols)continue;
    const a=i*(cols+1)+j, b=a+cols+1;
    indices.push(...(top ? [a,a+1,b,a+1,b+1,b] : [a,b,a+1,a+1,b,b+1]));
  }
  return geo(p,indices);
}

function roofEdge() {
  const p=[], ix=[];
  const edges=[
    [24, f=>[f,0], true], [24, f=>[f,1], false],
    [5, f=>[0,f], false], [5, f=>[1,f], true],
  ];
  for(const [n, uv, flip] of edges) {
    const offset=p.length/3;
    for(let i=0;i<=n;i++){
      const [u,v]=uv(i/n);
      p.push(...launchHallRoofPoint(u,v),...launchHallRoofPoint(u,v,true));
      if(i===n)continue;
      const a=offset+2*i;
      ix.push(...(flip?[a,a+1,a+2,a+1,a+3,a+2]:[a,a+2,a+1,a+1,a+2,a+3]));
    }
  }
  return geo(p,ix);
}

function foldedSupport(p) {
  const x0=p.x-.182, x1=p.x+.182, dz=p.d/2;
  const vertices=[
    [x0-p.w/2,.07,p.z-dz],[x0+p.w/2,.07,p.z-dz],
    [x0+p.w/2,.07,p.z+dz],[x0-p.w/2,.07,p.z+dz],
    [x1-p.w/2,0,p.z-dz],[x1+p.w/2,0,p.z-dz],
    [x1+p.w/2,0,p.z+dz],[x1-p.w/2,0,p.z+dz],
  ];
  for(const v of vertices.slice(4))v[1]=roofHeightAt(v[0],v[2])+.017;
  return geo(vertices.flat(),[0,1,2,0,2,3,4,7,6,4,6,5,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]);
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
    ctx.fillRect(15,y+8,5,48);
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
  for(let i=0;i<labelDefinitions.length;i++){
    const {x,y,z,w,h,forward}=labelDefinitions[i], a=i*4, sx=forward?1:-1;
    p.push(x-sx*w/2,y-h/2,z, x+sx*w/2,y-h/2,z, x+sx*w/2,y+h/2,z, x-sx*w/2,y+h/2,z);
    const hi=1-(i*64+2)/256, lo=1-(i*64+62)/256;
    uv.push(0,lo,1,lo,1,hi,0,hi);
    ix.push(a,a+1,a+2,a,a+2,a+3);
  }
  const g=geo(p,ix);
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const m=new THREE.Mesh(g,mat);
  m.name='HallWayfinding';
  m.userData.labels=labelDefinitions.map(item=>({...item}));
  return m;
}

export function buildLaunchHallArt({
  makeCanvas=typeof document==='object'?()=>document.createElement('canvas'):undefined,
}={}) {
  const group=new THREE.Group();
  group.name='AtlasFoldTideLaunchHall';
  const materials=new Set(), owned=new Set(), cameraSolids=[];
  const palette=LAUNCH_HALL_COLORS;
  function material(name, roughness, extra={}) {
    const m=new THREE.MeshStandardMaterial({color:palette[name],roughness,...extra});
    materials.add(m);return m;
  }
  const ceramic=material('ceramic',.62), underside=material('underside',.79),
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
  mesh(roofSheet(true),ceramic,'HallRoofCeramic',group,true);
  mesh(roofSheet(false),underside,'HallRoofUnderside',group,true);
  mesh(roofEdge(),edge,'HallRoofEdges',group,true);
  mesh(lightLip(),edge,'HallWestSeam');
  mesh(eastSpan(),spine,'HallEastLoadSpine',group,true);
  for(const [i,p] of FIXTURES.supports.entries()){
    mesh(foldedSupport(p),spine,'HallSupport'+i,group,true);
    const b=p.pedestal;
    batch(stone,'HallPedestals',b.x,.27,b.z,b.w,.56,b.d,true);
  }
  // The closed/open art follows exactly the existing gap and leaf travel.
  // Structural cheeks stay inside the guard plane's visible half-thickness.
  batch(spine,'HallGateFrame',0,2.646,gate,6.74,.346,.298,true);
  const wingEdge=3.395, leafWidth=gap/2;
  for(const side of [-1,1]){
    const wing=wingEdge-gap/2, x=side*(wingEdge+gap/2)/2;
    batch(skin,'HallGateCheeks',x,1.208,gate,wing,2.416,.18,true);
    batch(spine,'HallGateFrame',side*(gap/2+.06),1.224,gate-.016,.120,2.448,.158,true);
    batch(ceramic,'HallCeramicJamb',side*2.34,1.388,gate-.093,1.76,1.55,.006);
    batch(stone,'HallFloorCurb',x,.073,gate-.102,wing,.146,.022);
    // Short recessed vents outside the swept take-up slots; not a passage.
    batch(skin,'HallPortalInsets',side*2.73,1.73,gate-.097,.69,.41,.008,true);
    batch(spine,'HallJoinery',side*2.73,1.73,gate-.104,.57,.025,.008);
    batch(spine,'HallJoinery',side*2.73,1.65,gate-.104,.57,.025,.008);
  }
  const leaves=[-1,1].map(side=>{
    const node=new THREE.Group();node.name=side<0?'HallLeafNegative':'HallLeafPositive';
    node.position.z=gate;
    group.add(node);
    box(spine,'MovingGate',0,1.178,0,leafWidth,2.35,.122,node,true);
    box(underside,'LeafPanel',0,.80,-.065,leafWidth-.18,.98,.008,node);
    box(edge,'LeafLeadingEdge',-side*(leafWidth/2-.022),1.175,0,.044,2.19,.144,node);
    return node;
  });
  const reader=LAYOUT.reader;
  // Reader is built into the jamb, no freestanding post at the hand anchor.
  batch(spine,'HallReaderRecess',1.245,1.279,gate-.099,.24,.381,.027);
  const gateDot=box(amber,'GateAccessStatus',1.245,1.27,gate-.119,.095,.053,.008);
  batch(stone,'HallFloorCurb',reader.x,.006,reader.z,.39,.010,.18);
  // The broken stripe and quiet waiting area are inlaid flush, not obstacles.
  batch(mint,'HallGuideInlay',0,.006,2.24,.048,.009,3.10);
  batch(mint,'HallGuideInlay',-.17,.006,4.49,.048,.009,1.41);
  batch(mint,'HallGuideInlay',-.36,.006,5.85,.048,.009,1.29);
  batch(stone,'HallWaitingInlay',-1.65,.004,6.84,1.11,.008,3.34);
  const {x,z,w,d}=FIXTURES.counter;
  batch(spine,'HallCounterFoot',x,.498,z,w-.075,.996,d-.095,true);
  batch(ceramic,'HallCounterTop',x,1.047,z,w,.090,d,true);
  batch(spine,'HallCounterConsole',x,1.205,z-.093,w-.041,.211,d-.155,true);
  const deskDot=box(amber,'HallDeskStatus',x,1.313,z-.073,.298,.011,.042);
  for(const s of FIXTURES.seats){
    batch(spine,'HallSeatingFrame',s.x,.185,s.z,s.w-.19,.37,s.d-.23,true);
    batch(stone,'HallSeatSurface',s.x,.421,s.z,s.w,.102,s.d,true);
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
