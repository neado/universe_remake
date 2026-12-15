import * as T from 'three';

// Field map units. Pick an actual local depression, then follow its terrain
// contour. This is the same landscape material and not a second water mesh.
export const MARS_POND=Object.freeze({x:-14.70,z:-10.10,rx:9.65,rz:7.60,lean:.15});
const POND_LEVEL_FROM=Object.freeze({x:-14.4,z:-8.7});
export const marsPondLevel=height=>height(POND_LEVEL_FROM.x,POND_LEVEL_FROM.z)+.19;
export function wetlandMasks(x,z,height,sourceX) {
  const {x:px,z:pz,rx,rz,lean}=MARS_POND;
  const s=T.MathUtils.smoothstep;
  const u=(x-px-lean*(z-pz))/rx,v=(z-pz)/rz,r=Math.hypot(u,v);
  const bend=-8.36+.63*Math.sin((x+23.6)*.32);
  const link=s(x,sourceX-.58,sourceX+.50)*(1-s(x,-15.2,-12.9))*
    (1-s(Math.abs(z-bend),.51,.88));
  if(r>=1.13)return {water:link,bank:link*.68,pond:0};
  // Keep a planted strip along the settlement-facing / access-road side.
  const verge=x+.38*Math.sin((z-pz)*.35);
  const edge=(1-s(r,.79,1.07))*(1-s(verge,-9.50,-8.30));
  const fill=marsPondLevel(height),ground=height(x,z);
  const pond=edge*(1-s(ground,fill-.049,fill+.023));
  // Follow the same contour for the exposed bank: the uphill part of the
  // ellipse is dry grass, not a second, pond-sized patch of service paving.
  const bank=edge*.78*(1-s(ground,fill+.023,fill+.087));
  return {water:Math.max(link,pond),bank:Math.max(link*.68,bank),pond};
}
const round=Math.PI*2;
function hash(n) {
  let x=Math.imul(n+39321,0x85ebca6b)>>>0;
  x=Math.imul(x^(x>>>15),0xc2b2ae35)>>>0;return ((x^(x>>>13))>>>0)/4294967296;
}
const sites=[
  {x:-17.0,z:-17.8,r:6.7,tall:6,shrub:10},
  {x:-25.8,z:-3.30,r:8.5,tall:6,shrub:13},
  {x:-17.0,z:20.2,r:7.1,tall:5,shrub:12},
  {x:25.4,z:-17.2,r:7.1,tall:6,shrub:13},
  {x:25.2,z:15.0,r:7.4,tall:5,shrub:13},
  {x:36.3,z:1.1,r:7.4,tall:5,shrub:12},
];
export function growMarsWetland(root,layout,height,cover) {
  const wood=new T.CylinderGeometry(.087,.138,1,7,1);
  const bough=new T.IcosahedronGeometry(1,1), shrub=new T.IcosahedronGeometry(1,0);
  const groundwood=new T.MeshStandardMaterial({color:0xb4ad8d,roughness:.88});
  const boughMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.84,flatShading:true});
  const shrubMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.90,flatShading:true});
  const olive=new T.Color('#596c3e'),linden=new T.Color('#8ea164'),fern=new T.Color('#688151'),
    ocher=new T.Color('#ad8851'),smallleaf=new T.Color('#788d4d');
  const {x:cx,z:cz}=layout.relay;
  const bator=new T.Object3D(),co=new T.Color();
  let number=0,shrubs=0,batches=0,facts=[];
  function select(center,want,margin,prior,key) {
    const placed=[];
    for(let i=0;i<want*18&&placed.length<want;i++){
      const n=key+i*13,u=hash(n)*round,r=(.18+.79*Math.sqrt(hash(n+1)))*center.r;
      const x=center.x+r*Math.cos(u),z=center.z+r*Math.sin(u);
      if(Math.hypot(x,z)>49.8 || [...prior,...placed].some(p=>Math.hypot(p.x-x,p.z-z)<margin*1.44))continue;
      if([[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin],[margin*.70,margin*.70],
       [-margin*.70,margin*.70],[margin*.70,-margin*.70],[-margin*.70,-margin*.70]]
       .some(([dx,dz])=>cover(x+dx,z+dz)[0]<.90))continue;
      const ground=height(cx+x,cz+z);
      if(Math.abs(height(cx+x+.62,cz+z)-height(cx+x-.62,cz+z))>.67||
        Math.abs(height(cx+x,cz+z+.62)-height(cx+x,cz+z-.62))>.67)continue;
      placed.push({x,z,y:ground,variety:hash(n+2),heading:hash(n+3)*round});
    }
    return placed;
  }
  function push(batch,i,p,{y=0,x=0,z=0,rx=1,ry=1,rz=1,a=0,tilt=0,c=null}={}) {
    bator.position.set(cx+p.x+x,p.y+y,cz+p.z+z);
    bator.rotation.set(0,a,tilt);bator.scale.set(rx,ry,rz);
    bator.updateMatrix();batch.setMatrixAt(i,bator.matrix);
    if(c)batch.setColorAt(i,c);
  }
  for(const [index,loc] of sites.entries()){
    const tall=select(loc,loc.tall,1.7,facts,804+index*631);
    const li=select(loc,loc.shrub,.59,[...facts,...tall],1407+index*443);
    facts.push(...tall,...li);
    if(tall.length){
      const stems=new T.InstancedMesh(wood,groundwood,tall.length);
      stems.name='Ecosphere / grove trunks';
      const crowns=new T.InstancedMesh(bough,boughMat,tall.length*3);
      crowns.name='Ecosphere / upper and side canopies';
      tall.forEach((p,i)=>{
        const h=1.84+p.variety*1.26,u=p.heading;
        push(stems,i,p,{y:h*.42,ry:h*.87,rx:.81+p.variety*.20,rz:.90,a:u,tilt:(p.variety-.5)*.013});
        for(let k=0;k<3;k++){
          const a=u+k*2.094, q=k===0?0:(.57+p.variety*.21);
          co.copy(k===0?linden:olive).lerp(fern,p.variety*.70);
          const long=p.variety<.49;
          push(crowns,i*3+k,p,{x:q*Math.cos(a),z:q*Math.sin(a),y:h+(k===0?.42:-.17),
            rx:k===0?(long?.89:.68):.72,ry:k===0?(long?.65:.83):.53,rz:k===0?.81:.65,a,tilt:.14*(k-1),c:co});
        }
      });
      for(const m of [stems,crowns]){m.computeBoundingSphere();m.instanceMatrix.needsUpdate=true;
        if(m.instanceColor)m.instanceColor.needsUpdate=true;root.add(m);batches++;}
      number+=tall.length;
    }
    if(li.length){
      const beds=new T.InstancedMesh(shrub,shrubMat,li.length*2);beds.name='Ecosphere / grouped silver-leaf shrubs';
      li.forEach((p,i)=>{
        co.copy(smallleaf).lerp(olive,p.variety*.72);
        push(beds,i*2,p,{y:.26,rx:.45+p.variety*.20,ry:.39,rz:.42,a:p.heading,c:co});
        co.copy(fern).lerp(ocher,p.variety*.45);
        push(beds,i*2+1,p,{x:Math.cos(p.heading)*.37,z:Math.sin(p.heading)*.37,y:.18,rx:.32,ry:.26,rz:.35,a:p.heading*.37,c:co});
      });
      beds.computeBoundingSphere();beds.instanceMatrix.needsUpdate=true;beds.instanceColor.needsUpdate=true;
      root.add(beds);batches++;shrubs+=li.length;
    }
  }
  return {trees:number,shrubs,batches,locations:facts,materials:[groundwood,boughMat,shrubMat]};
}
