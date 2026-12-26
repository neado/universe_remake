import * as T from 'three';
import { ELYSANTHEM_PALETTE as color } from './elysanthem-palette.js';

const pearl = () => new T.MeshStandardMaterial({color:color.pearlColor,roughness:.27,metalness:.18});
const frame = () => new T.MeshStandardMaterial({color:color.subframeColor,roughness:.32,metalness:.37});
const gold = () => new T.MeshStandardMaterial({color:color.goldLiteColor,roughness:.25,metalness:.45});
const rim = () => new T.MeshBasicMaterial({color:color.guideCyanColor});
function part(parent,geometry,material,x=0,y=0,z=0) {
  const node = new T.Mesh(geometry,material);
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}
function rail(parent,points,width,material) {
  const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return part(parent,new T.TubeGeometry(path,22,width,6,false),material);
}

// Child of the same normalized, feet-aligned placement as the skinned model.
export function mountGear(model) {
  const boards = new T.Group(), wings = new T.Group();
  boards.name='Meadow • runners';
  wings.name='Meadow • mantles';
  boards.visible=wings.visible=false;
  model.add(boards,wings);
  const shell=pearl(), stripe=gold(), light=rim(), dark=frame();
  const membrane=new T.MeshStandardMaterial({color:0x64d6ef,emissive:0x195286,
    emissiveIntensity:.43,opacity:.69,transparent:true,side:T.DoubleSide,depthWrite:false});
  for (const side of [-1,1]) {
    const ski = new T.Group();
    boards.add(ski);
    ski.position.set(side*.168,.134,.045);
    ski.rotation.y=side*.038;
    part(ski,new T.BoxGeometry(.151,.049,1.55),shell);
    part(ski,new T.BoxGeometry(.135,.056,.48),dark,0,.036,.018);
    const tip=[[0,0,.76],[0,.018,.88],[0,.086,1],[0,.147,1.035]];
    rail(ski,tip,.075,shell).scale.y=.75;
    for (const edge of [-1,1]) rail(ski,[[edge*.065,.024,-.8],[edge*.068,.023,.55],
      [edge*.061,.026,.81],[edge*.034,.1,1.04]],.012, edge===side ? light : stripe);
    const sail = new T.Group();
    wings.add(sail);
    sail.scale.x=side;
    const vertices=[[.03,0,0],[.58,.24,.04],[1.49,.32,-.27],[2.38,.21,-.94],[1.38,-.12,-.76],
      [.88,-.28,-.9],[.28,-.34,-.57],[.21,-.15,-.18]];
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));
    geo.setIndex([0,1,7,1,2,4,1,4,7,2,3,4,4,5,7,7,5,6]);
    geo.computeVertexNormals();
    part(sail,geo,membrane);
    const curve = (ids,r,mat) => rail(sail,ids.map(i=>vertices[i]),r,mat);
    curve([0,1,2,3],.047,shell);
    curve([0,1,4,3],.021,stripe);
    curve([0,7,5,4,3],.022,light);
    curve([7,2],.019,shell);
    curve([0,6,5],.02,stripe);
  }
  part(wings,new T.OctahedronGeometry(.165),light,0,.01,-.1).scale.y=1.75;
  return m => {
    boards.visible = !!m?.skating;
    wings.visible = !!m?.wing;
    if (boards.visible) {
      boards.position.set(.09*m.grab,.31*m.grab,.17*m.grab);
      boards.rotation.z = -.075*m.carve-.27*m.grab;
      boards.rotation.x = m.airborne ? -.105-.22*m.grab : -Math.atan(m.slope);
    }
    if (wings.visible) {
      wings.position.set(0,1.45,-.24);
      wings.scale.set(.14+.86*m.glide,1,.5+.5*m.glide);
      wings.rotation.set(.16,0,-.23*m.carve);
    }
  };
}

export function makeTrainingLane(course,ground) {
  const group=new T.Group();
  group.name='West garden • traverse lane';
  const shell=pearl(), dark=frame(), stripe=gold(), light=rim();
  for (const {x,y,z,r,h} of course.pads) {
    const drum=(r1,r2,height,material,dy) =>
      part(group,new T.CylinderGeometry(r1,r2,height,32),material,x,y+dy,z);
    drum(r*.8,r,h+.44,dark,-h/2-.26);
    drum(r,r*.81,h*.45,shell,-h*.26);
    drum(r*1.01,r,.068,stripe,-.066);
    drum(r*.97,r,.04,dark,-.015);
    part(group,new T.TorusGeometry(r*.87,.023,6,40),light,x,y+.015,z).rotation.x=Math.PI/2;
    for(const s of [-1,1]) rail(group,[[x+s*.27,y+.025,z+.18],[x,y+.025,z-.16]],.027,light);
  }
  const w=course.wall;
  part(group,new T.BoxGeometry(.48,4.5,w.half*2),dark,w.x,w.top-2.25,w.z);
  for (const side of [-1,1]) {
    const x=w.x+side*.25;
    for (let i=-2;i<=2;i++) {
      const z=w.z+i*1.83;
      part(group,new T.BoxGeometry(.05,3.4,1.77),shell,x,w.top-2.25,z);
      rail(group,[[x+side*.05,w.top-2.76,z+.35],[x+side*.05,w.top-2.2,z-.28],
        [x+side*.05,w.top-1.64,z+.35]],.063,stripe);
    }
    for (const h of [.16,3.1]) rail(group,[[x,w.top-h,w.z-w.half],[x,w.top-h,w.z+w.half]],.037,light);
    const path=[];
    for(let i=0;i<=23;i++) path.push([-17+side*1.43,ground(-17+side*1.43,-4-i)+.051,-4-i]);
    rail(group,path,.037,stripe);
  }
  return group;
}
