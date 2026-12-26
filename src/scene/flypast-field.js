import { Color, Group, MathUtils, Object3D, Vector3 } from 'three';
import { solidBatch, filamentBatch, trailBatch } from './flypast-optics.js';
import { addBeltRidge, addPassageWings, chartPassages, createPassageWing } from './chart-passage.js';

// Profiles describe local scenery, not navigational targets or colliders.
// Both charts use the same local units, roughly one third of a hull length.
const profiles = {
  sol:                  ['ice', 0xffe3bd, 0xaca394, .09],
  'alpha-centauri':     ['survey',0xffca85,0x9c9896,-.42],
  'trappist-1':         ['survey',0x89d7ff,0xc0d8ff,.35],
  sirius:               ['wind',0x96bfff,0xfbfbff,.78],
  vega:                 ['ice',0xffdfad,0xd6b898,-.19],
  carina:               ['ice',0xd8d6ff,0x9e92ac,.28],
  'carina-pillars':     ['ice',0xd0e7ff,0xaaa5bf,-.23],
  'arrakis-dune':       ['ice',0xffba59,0xc58154,.33],
  'trappist-seven':     ['survey',0x99e5ff,0xa1b6d1,-.46],
  'kepler-oceanica':    ['aurora',0x58ffd8,0x8a97ff,1.26],
  'imperial-core':      ['fleet',0xa7ecff,0xf4d896,.18],
  'ancient-gate':       ['fleet',0x86ddff,0xc4c2df,-.32],
  'elysian-sanctum':    ['fleet',0xead9aa,0x82ccff,.51],
  'dyson-horizon':      ['fleet',0xffce78,0xccdfff,-.51],
  gargantua:            ['wind',0xffb659,0xffdf9f,.11],
  'gargantua-bh':       ['wind',0xff8037,0xffcf79,-.13],
  'betelgeuse-supergiant':['wind',0xff672a,0xffbf57,.53],
  'cygnus-binary':      ['wind',0xffaf6c,0x87c7ff,.31],
  'vela-pulsar':        ['wind',0x7fcfff,0xe4ceff,1.12],
  'crab-nebula':        ['wind',0xf89978,0x9fe1ff,-.58],
};

const forward = new Vector3(0,0,-1);
const PI = Math.PI;
const grains = 670, half = 52;
const smooth = MathUtils.smootherstep;
const wrap = x => x - 2*half*Math.floor((x+half)/(2*half));

export class FlypastField {
  root = new Group();
  sun = new Vector3();
  previous = new Vector3();
  delta = new Vector3();
  axis = new Vector3();
  across = new Vector3();
  above = new Vector3();
  course = new Vector3();
  dustOffset = new Vector3();
  tmp = new Vector3();
  camera = new Vector3();
  pose = new Object3D();
  time = {value:0};
  distance = 0;
  serial = 0;
  passes = 0;
  clusters = [];
  visible = 0;

  constructor(scene,id,position,unit,chart=false) {
    this.unit=unit;
    this.passage=chart ? chartPassages[id] : null;
    this.previous.copy(position);
    const key=id.replace(/^flight-/,'');
    const [kind,hot,cold,incline]=profiles[key] ?? profiles['alpha-centauri'];
    this.kind=kind;
    this.disk=key==='gargantua-bh' || key==='gargantua';
    this.incline=this.passage?.tilt ?? incline;
    this.hot=new Color(hot);
    this.cold=new Color(cold);
    this.seed=23;
    for(const letter of key)this.seed=Math.imul(this.seed,31)+letter.charCodeAt(0);
    this.root.name='Local flight parallax';
    // The distant lensed disk is itself a transparent plane (order 2).
    // Keep foreground filaments in front, with opaque depth testing intact.
    this.root.renderOrder=3;
    this.root.visible=false;
    this.root.scale.setScalar(unit);
    const rocks=kind==='ice'||kind==='survey';
    const ships=kind!=='wind';
    if(rocks)this.rocks=solidBatch(false,160,this.sun);
    if(ships)this.ships=solidBatch(true,16,this.sun);
    if(kind==='wind'||kind==='aurora')this.flow=filamentBatch(40,this.time,this.passage);
    if(this.passage?.variant)this.wings=createPassageWing(this.passage,this.sun);
    this.lines=trailBatch(grains+32);
    this.batches=[this.rocks,this.ships,this.flow,this.wings].filter(Boolean);
    for(const m of [...this.batches,this.lines]){
      if(!m)continue;
      m.frustumCulled=false;
      this.root.add(m);
    }
    this.grains=Array.from({length:grains},()=>new Vector3(this.jitter(half),this.jitter(half),this.jitter(half)));
    scene.add(this.root);
  }

  random() {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  jitter(span){return (this.random()*2-1)*span;}

  // Choose a cross-section upstream only at birth. Once encountered the
  // objects keep their world trajectories even if the pilot turns back.
  spawn(distance,speed) {
    const serial=this.serial++;
    const sign=serial%2===0?1:-1;
    const angle=this.incline+this.jitter(this.passage?.thickness ? .076 : .21);
    const cross=this.across.clone().applyAxisAngle(this.axis,angle);
    const lift=this.above.clone().applyAxisAngle(this.axis,angle);
    const origin=this.axis.clone().multiplyScalar(distance);
    const items=[];
    const at=(x,y,z)=>origin.clone().addScaledVector(cross,x).addScaledVector(lift,y).addScaledVector(this.axis,z);
    if(this.rocks){
      const n=this.kind==='ice' ? (this.passage ? 18 : 32) : (this.passage ? 6 : 12);
      for(let i=0;i<n;i++){
        const side=(i%2?-1:1)*sign;
        const x=side*(i<2?7+this.random()*5:5+this.random()**1.65*49);
        const size=i===0?2.2+this.random()*1.38:i===1?1.6:i===2?4.4:.14+this.random()**3*1.52;
        const p=at(x+side*size,this.jitter(this.passage?.thickness ?? 4.5)+sign*1.2,
          this.jitter(8)+x*(this.passage?.slope ?? .32));
        items.push({batch:this.rocks,p,size,v:cross.clone().multiplyScalar(.5*sign),
          tint:this.cold.clone().lerp(this.hot,this.random()*.46).multiplyScalar(.48+this.random()*.7),
          spin:this.jitter(.68)/Math.max(size,.6),phase:this.jitter(PI)});
      }
      if(this.passage)addBeltRidge(this,items,at,sign);
    }
    if(this.wings && serial%2===0)addPassageWings(this,items,at,cross,lift,sign*(serial%4===0 ? 1 : -1));
    if(this.flow){
      const aurora=this.kind==='aurora';
      // The strands straddle the flight corridor. A roll reveals that the
      // sheets are separate arcs at staggered depths, not an overlay.
      const count=this.disk ? 4 : aurora ? 5 : 7;
      for(let i=0;i<count;i++){
        const side=i<Math.ceil(count*.6)?sign:-sign;
        const size=(this.disk?11:15)+this.random()*(this.disk?13:22);
        const streaming=this.passage && i<2;
        const depth=streaming ? (i ? 17 : -3) : this.jitter(15);
        const lateral=streaming ? side*(i ? 13 : 5.8) : side*(7+this.random()*12);
        items.push({batch:this.flow,p:at(this.jitter(15),lateral,depth),
          v:cross.clone().multiplyScalar(aurora?.45:3.6*sign),size:streaming?size*1.36:size,
          tint:(i<Math.ceil(count*.6)?this.hot:this.cold).clone().multiplyScalar(i%3===0?.83:.46),
          span:aurora?8+this.random()*11:4+this.random()*6,
          cross:cross.clone().addScaledVector(this.axis,streaming?side*.85:this.jitter(.65))
            .addScaledVector(lift,this.jitter(aurora?.44:.16)).normalize(),roll:this.jitter(.56)});
      }
    }
    if(this.ships && (this.kind==='fleet'||serial%3===0)){
      const n=this.kind==='fleet'?3:2;
      const velocity=cross.clone().multiplyScalar(-sign*(9+this.random()*6))
        .addScaledVector(this.axis,-(7+this.random()*9));
      const encounter=Math.min(4.2,(distance+4)/(speed-velocity.dot(this.axis)));
      for(let i=0;i<n;i++){
        const p=at(sign*(4+i*5),sign*(5.4+i*1.5),i*6).addScaledVector(cross,-velocity.dot(cross)*encounter);
        items.push({batch:this.ships,p,v:velocity.clone(),size:(i===0?2.65:1.69)*(this.kind==='fleet'?1.34:1),
          tint:new Color(0xffffff),roll:sign*(.37+i*.12)});
      }
    }
    this.clusters.push({origin,items,age:0});
    if(this.clusters.length>5)this.clusters.shift();
  }

  followAnchor(delta){this.previous.add(delta);}

  line(x,y,z,dx,dy,dz,color,gain) {
    const a=this.lines.geometry.attributes;
    const i=this.segments++*2;
    a.position.setXYZ(i,x,y,z);a.position.setXYZ(i+1,x+dx,y+dy,z+dz);
    a.color.setXYZ(i,color.r*gain,color.g*gain,color.b*gain);
    a.color.setXYZ(i+1,0,0,0);
  }

  update(dt,position,attitude,velocity,camera,star) {
    const step=this.delta.subVectors(position,this.previous).multiplyScalar(1/this.unit);
    this.previous.copy(position);
    this.root.position.copy(position);
    this.root.visible=true;
    this.camera.subVectors(camera.position,position).multiplyScalar(1/this.unit);
    if(star)this.sun.subVectors(star,position);
    else this.sun.copy(position).negate();
    if(this.sun.lengthSq()<1e-5)this.sun.set(1,.5,.3);
    this.sun.normalize();
    this.time.value+=dt;
    const speed=velocity.length()/this.unit;
    this.axis.copy(forward).applyQuaternion(attitude);
    this.across.set(1,0,0).applyQuaternion(attitude);
    this.above.set(0,1,0).applyQuaternion(attitude);
    if(step.lengthSq()>220*220)this.clusters.length=0;
    for(const group of this.clusters){
      group.origin.sub(step);
      group.age+=dt;
      for(const item of group.items)item.p.sub(step).addScaledVector(item.v,dt);
    }
    this.distance-=step.length();
    if(!this.clusters.length){
      this.spawn(this.passage ? 29 : 22,Math.max(12,speed));
      this.spawn(61,Math.max(12,speed));
      this.distance=33;
      this.course.copy(this.axis);
    } else if(this.distance<=0 || (speed>1 && this.course.dot(this.axis)<(this.passage ? .73 : .36))){
      const ahead=this.passage ? 44+Math.min(56,speed*.46) : 84+Math.min(55,speed*.64);
      this.spawn(ahead,speed);
      this.distance=this.passage ? 31+this.random()*14 : 32+this.random()*25;
      this.course.copy(this.axis);
    }
    this.segments=0;
    this.visible=0;
    for(const batch of this.batches)batch.count=0;
    for(const group of this.clusters){
      const fade=smooth(group.age,0,this.passage ? .34 : .62);
      for(const obj of group.items){
        const {p,batch,v}=obj;
        const dist=p.length(),near=p.distanceTo(this.camera);
        if(!obj.passed && dist<18){obj.passed=true;this.passes++;}
        const scale=fade*(1-smooth(dist,108,162))*smooth(near,2,6+obj.size*.22);
        if(scale<.005||batch.count>=batch.instanceMatrix.count)continue;
        const pose=this.pose, size=obj.size*scale;
        pose.position.copy(p);
        if(batch===this.wings){
          pose.quaternion.copy(obj.orientation);
          pose.scale.setScalar(size);
        } else if(batch===this.rocks){
          pose.rotation.set(obj.phase+group.age*obj.spin,obj.phase*4,group.age*.22);
          pose.scale.set(size,size*.64,size*.79);
        } else if(batch===this.flow){
          pose.quaternion.setFromUnitVectors(X,obj.cross);
          pose.rotateX(obj.roll);
          pose.scale.set(size,obj.span*scale,obj.span*.6*scale);
        } else {
          pose.quaternion.setFromUnitVectors(forward,this.tmp.copy(v).normalize());
          pose.rotateZ(obj.roll);
          pose.scale.setScalar(size);
          for(const side of [-1,1]){
            const tip=this.tmp.set(.085*side,-.085,.79).multiplyScalar(size).applyQuaternion(pose.quaternion).add(p);
            this.line(tip.x,tip.y,tip.z,-v.x*.52,-v.y*.52,-v.z*.52,engine,scale*.92);
          }
        }
        pose.updateMatrix();
        batch.setMatrixAt(batch.count,pose.matrix);
        batch.setColorAt(batch.count++,obj.tint);
        this.visible++;
      }
    }
    for(const batch of this.batches){
      batch.visible=batch.count>0;
      if(batch.visible){batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true;}
    }
    const offset=this.dustOffset.add(step);
    offset.set(wrap(offset.x),wrap(offset.y),wrap(offset.z));
    const strength=smooth(speed,.25,9);
    const exposure=Math.min(.073,(this.passage?5.4:4.2)/Math.max(speed,1))/this.unit;
    for(let i=0;i<this.grains.length && strength>0;i++){
      const p=this.grains[i],x=wrap(p.x-offset.x),y=wrap(p.y-offset.y),z=wrap(p.z-offset.z);
      const dist=x*x+y*y+z*z;
      if(dist>half*half||dist<5)continue;
      const gain=(1-smooth(dist,500,half*half))*strength*(i%9===0?.72:.25)
        *(this.passage ? 1+.82*(1-smooth(dist,100,900)) : 1);
      this.line(x,y,z,velocity.x*exposure,velocity.y*exposure,velocity.z*exposure,i%3?this.hot:this.cold,gain);
    }
    const lines=this.lines.geometry;
    lines.attributes.position.needsUpdate=lines.attributes.color.needsUpdate=true;
    lines.setDrawRange(0,2*this.segments);
  }

  dispose(){
    this.root.removeFromParent();
    for(const obj of this.root.children){
      obj.geometry.dispose();
      obj.material.dispose();
      if(obj.isInstancedMesh)obj.dispose();
    }
  }
}

const X=new Vector3(1,0,0), engine=new Color(0x7affff);
