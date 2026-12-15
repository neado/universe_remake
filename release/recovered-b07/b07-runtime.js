/* New implementation against the exact saved ATLAS DRIFT 12:33 build. */
(function (G) {
'use strict';
const angle=.068, desk=8.4, limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const moves = new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
function createTransfer(){
  let station='a03',trip=null,armed=false,booked=false,seen=false,x=0,d=0,yaw=0,pitch=0,guide=0;
  const held=new Set(), hall=()=>station==='b07'&&!trip;
  const atDesk=()=>Math.abs(d-desk)<1.1 && Math.abs(x)<1.8;
  const atDoor=()=>d<1.05 && Math.abs(x)<1.15;
  const reset=()=>{held.clear();guide=0;};
  return {
    hall, reset,
    select(w){if(trip||station!=='a03'||!w.atLookout||w.guide||w.rail.aboard||
      !['passing','arriving','ready'].includes(w.rail.phase))return false;armed=true;return true;},
    cancel(){armed=false;return true;},
    beginOut(){if(!armed||trip||station!=='a03')return false;armed=false;trip='out';return true;},
    beginBack(){if(!hall()||!booked||!atDoor()||guide)return false;trip='back';reset();return true;},
    alight(phase){if(!trip||phase!=='returned')return false;station=trip==='out'?'b07':'a03';
      trip=null;booked=false;x=d=yaw=pitch=0;reset();return true;},
    inspect(){if(!hall()||!atDesk()||guide||seen)return false;seen=true;return true;},
    reserve(){if(!hall()||!atDesk()||guide||booked)return false;booked=true;return true;},
    walk(dir){if(!hall()||(dir!==1&&dir!==-1))return false;reset();guide=dir;return true;},
    key(k,on){if(!on)held.delete(k);else if(hall()&&moves.has(k)){guide=0;held.add(k);}},
    look(dx,dy){if(hall()&&Number.isFinite(dx)&&Number.isFinite(dy)){
      yaw=Math.atan2(Math.sin(yaw+dx*.0045),Math.cos(yaw+dx*.0045));pitch=limit(pitch-dy*.0045,-.8,.65);}},
    step(dt){
      if(!hall())return;const t=limit(Number.isFinite(dt)?dt:0,0,.25), v=2.6*t;
      if(guide){
        const dest=guide===1?desk:0;x+=limit(-x,-v*.64,v*.64);d+=limit(dest-d,-v*.8,v*.8);
        if(Math.abs(d-dest)<.04&&Math.abs(x)<.06)guide=0;return;
      }
      const k=(...codes)=>Number(codes.some(c=>held.has(c)));
      const f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'), l=k('KeyD')-k('KeyA');
      this.look(270*t*(k('ArrowRight')-k('ArrowLeft')),0);
      const p=v/Math.max(1,Math.hypot(f,l));
      d=limit(d+p*(f*Math.cos(yaw)-l*Math.sin(yaw)),0,12.5);
      x=limit(x+p*(f*Math.sin(yaw)+l*Math.cos(yaw)),-2.28,2.28);
    },
    offset(progress){const p=limit(progress||0,0,1),e=p*p*(3-2*p);
      return trip==='out'?angle*e:trip==='back'?angle*(1-e):hall()?angle:0;},
    read(){return {station,trip,armed,booked,seen,x,d,yaw,pitch,guide,atDesk:atDesk(),atDoor:atDoor()};}
  };
}
function makeHall(T){
  const room=new T.Scene(),cam=new T.Camera(64,1,.035,130);
  const steel=new T.Standard({color:0x263847,roughness:.52,metalness:.5});
  const pearl=new T.Standard({color:0xd4dee4,roughness:.29,metalness:.35});
  const wood=new T.Standard({color:0x855a3d,roughness:.79});
  const glass=new T.Basic({color:0x68bfe0,transparent:true,opacity:.085,depthWrite:false});
  const lit=new T.Basic({color:0x78eee7,toneMapped:false}), gold=new T.Basic({color:0xffc380,toneMapped:false});
  const off=new T.Basic({color:0x30525b,toneMapped:false});
  const bank=[steel,pearl,wood,glass,lit,gold,off];
  function box(m,x,y,z,a,b,c){const mesh=new T.Mesh(new T.Box(a,b,c),m);mesh.position.set(x,y,z);room.add(mesh);return mesh;}
  box(steel,0,-.2,-6.1,5.75,.40,15.5);box(wood,0,.01,-6.1,3.4,.02,15.5);
  box(steel,0,3.36,-6.1,5.75,.23,15.5);box(pearl,0,1.59,-13.91,5.75,3.2,.2);
  for(const side of [-1,1]){
    box(glass,side*2.78,1.7,-6.1,.04,2.54,15.2);box(steel,side*2.79,.31,-6.1,.14,.62,15.2);
    for(let j=0;j<6;j++){
      const z=1.25-j*2.8;
      box(pearl,side*2.76,1.6,z,.22,3.2,.22);
      box(gold,side*2.625,.18,z,.032,.032,2.61);
      box(lit,side*2.6,3.21,z,.04,.03,2.55);
    }
    for(const z of [-3,-6,-11.5]){
      box(steel,side*2.68,.16,z,.35,.32,1.36);
      box(wood,side*2.54,.4,z,.46,.13,1.4);
    }
    box(pearl,side*1.26,1.33,1.34,.15,2.66,.22);
    box(lit,side*1.24,1.1,1.22,.04,1.35,.027);
  }
  for(const z of [1.32,-3.1,-6.85,-10.76,-13.6]){
    const a=new T.Mesh(new T.Torus(2.61,.061,7,40,Math.PI),pearl);
    a.scale.y=.54;a.position.set(0,2,z);room.add(a);
  }
  box(pearl,0,2.67,1.33,2.66,.13,.2);
  box(steel,2.62,.56,-desk,.42,1.12,1.9);
  box(pearl,2.59,1.16,-desk,.42,.2,1.87);
  const a=box(off,2.375,1.35,-desk,.035,.29,.97),b=box(off,2.374,1.56,-desk,.03,.085,.78);
  const light=new T.Point(0xffe2af,3);light.position.set(0,2.7,-7);room.add(light,new T.Hemi(0xbceaff,0x322936,1.8));
  return{
    camera:cam,
    pose(s,aspect){if(cam.aspect!==aspect){cam.aspect=aspect;cam.updateProjectionMatrix();}
      cam.position.set(s.x,1.66,-s.d);cam.rotation.set(s.pitch,-s.yaw,0,'YXZ');
      a.material=s.seen?lit:off;b.material=s.booked?gold:off;},
    draw(r){const clear=r.autoClear;try{r.autoClear=false;r.clearDepth();r.render(room,cam);}finally{r.autoClear=clear;}},
    dispose(){room.traverse(o=>o.geometry?.dispose());bank.forEach(m=>m.dispose());room.clear();}
  };
}
function wrapPort(base,T){
  const route=createTransfer(),axis=new T.Vector(0,1,0);
  let room=null,disposed=false;
  const walker={
    key(k,on){return route.hall()?route.key(k,on):base.walker.key(k,on);},
    guide(k){return route.hall()?route.walk(k):base.walker.guide(k);},
    reset(){route.reset();base.walker.reset();},
    read(){return route.hall()?route.read():base.walker.read();}
  };
  function board(){if(route.hall()||route.read().trip||!base.boardTrain())return false;route.beginOut();return true;}
  function off(){
    const s=route.read(),phase=base.read().rail.phase;
    if(!s.trip)return route.hall()?false:base.getOffTrain();
    if(phase!=='returned'||!base.getOffTrain()||!route.alight(phase))return false;
    if(route.hall()&&!room)room=makeHall(T);
    return true;
  }
  return {
    walker, boardTrain:board, getOffTrain:off, callTrain:()=>!route.hall()&&base.callTrain(),
    look(x,y){return route.hall()?route.look(x,y):base.look(x,y);},
    read(){const w=base.read(), s=route.read();
      return route.hall()?{...w,atGate:false,atLookout:false,guide:s.guide,progress:s.d/12.5,
        toLookout:Math.abs(s.d-desk),toGate:Math.hypot(s.x,s.d),recovered:s}:{...w,recovered:s};},
    pose(dt,aspect,world,frame){
      base.pose(dt,aspect,world,frame);
      const {rail}=base.read();const s=route.read();
      if(s.armed&&['passing','departing'].includes(rail.phase))route.cancel();
      const yawOffset=route.offset(rail.progress);
      if(route.hall()){
        route.step(dt);room.pose(route.read(),aspect);const cam=room.camera;
        frame.worldEye.copy(T.anchor).add(cam.position.clone().applyMatrix4(T.orient).multiplyScalar(T.scale));
        frame.worldAim.copy(frame.worldEye).addScaledVector(cam.getWorldDirection(new T.Vector()).transformDirection(T.orient),80);
        for(const v of [frame.worldEye,frame.worldAim])v.applyMatrix4(world);
        frame.worldUp.set(-1,0,0).transformDirection(world);
      }
      if(yawOffset){
        const inv=world.clone().invert();
        for(const v of [frame.worldEye,frame.worldAim])v.applyMatrix4(inv).applyAxisAngle(axis,yawOffset).applyMatrix4(world);
        frame.worldUp.transformDirection(inv).applyAxisAngle(axis,yawOffset).transformDirection(world);
      }
    },
    draw(r){return route.hall()?room.draw(r):base.draw(r);},
    dispose(){if(disposed)return;disposed=true;room?.dispose();base.dispose();},
    recoveredCommand(action){
      if(disposed)return false;
      const w=base.read(),s=route.read();
      switch(action){
      case 'select':
        if(!route.select(w))return false;
        if(w.rail.phase==='ready')return board();
        if(w.rail.phase==='arriving')return true;
        if(base.callTrain())return true;
        route.cancel();return false;
      case 'cancel':return route.cancel();
      case 'board':return s.armed&&board();
      case 'off':return off();
      case 'lookout':return route.walk(1);
      case 'door':return route.walk(-1);
      case 'inspect':return route.inspect();
      case 'reserve':return route.reserve();
      case 'return':
        return route.hall()&&s.booked&&s.atDoor&&!s.guide&&base.boardTrain()&&route.beginBack();
      default:return false;
      }
    }
  };
}
function mount(scene,refresh){
  const by=id=>document.getElementById(id),root=by('recovery-b07'),station=by('recovery-station');
  const title=by('recovery-title'),text=by('recovery-desc'),where=by('port-walk-location-label'),range=by('port-walk-distance');
  const buttons=Object.fromEntries([...root.querySelectorAll('[data-b07]')].map(b=>[b.dataset.b07,b]));
  const ordinary=['btn-port-lookout','btn-port-rail','btn-port-back'].map(by);
  const hide=(e,v)=>{if(e.hidden!==v)e.hidden=v;};
  const set=(e,v)=>{if(e.textContent!==v)e.textContent=v;};
  const current=()=>scene.homeportArrival?.walk;
  let previous=null;
  for(const [k,b] of Object.entries(buttons))b.onclick=()=>{if(current()?.recoveredCommand(k)){refresh(scene.getHomeportArrival());b.blur();}};
  // Registered before the original A03 keyboard capture listener.
  window.addEventListener('keydown',e=>{
    if(e.code!=='Escape')return;
    const s=current()?.read().recovered;
    if(!s||!s.trip&&s.station!=='b07')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)set(by('recovery-status'),s.trip?'停稳后方可下车。':'请从站厅预约回程，不直接跳回飞船。');
  },true);
  window.addEventListener('blur',()=>current()?.walker.reset());
  return receipt=>{
    const w=receipt?.walk,s=w?.recovered,b07=s?.station==='b07'&&!s.trip;
    const stationEdge=!!s&&!w.rail.aboard&&w.atLookout&&!w.guide&&['passing','arriving','ready'].includes(w.rail.phase);
    const mode=s?.trip??(b07?'hall':stationEdge?'dock':null);
    hide(root,!mode);set(station,b07?'B07':'A03');
    if(mode!==previous){set(by('recovery-status'),'');previous=mode;}
    if(!mode)return;
    const visible=new Set();
    if(s.trip){
      ordinary.forEach(b=>hide(b,true));
      set(title,s.trip==='out'?'A03 → B07 环内接驳':'B07 → A03 回程');
      set(where,'环轨车 · 实时窗景');set(range,w.rail.phase==='returned'?'车已停稳':'沿环壁驶向换乘站');
      set(text,w.rail.phase==='returned'?'停稳后请主动下车。':'可拖动看窗外。');
      set(buttons.off,s.trip==='out'?'下车 · B07':'下车 · A03');
      if(w.rail.phase==='returned')visible.add('off');
    }else if(b07){
      ordinary.forEach(b=>hide(b,true));
      set(title,'B07 换乘厅 · 冰料观察线');set(where,'临窗换乘厅');
      set(range,s.atDesk?'已到线路板':s.booked?'距车门 '+Math.hypot(s.x,s.d).toFixed(1)+' m':'距线路板 '+Math.abs(s.d-desk).toFixed(1)+' m');
      set(text,s.seen?'冰料已核对，运往环城温室。本次到访提示，不写存档。':'去线路板核对冰料去向，也可直接预约回程。');
      if(!s.atDesk||s.guide)visible.add('lookout');
      if(s.atDesk&&!s.guide&&!s.seen)visible.add('inspect');
      if(s.atDesk&&!s.guide&&!s.booked)visible.add('reserve');
      if(s.booked&&(!s.atDoor||s.guide))visible.add('door');
      if(s.booked&&s.atDoor&&!s.guide)visible.add('return');
    }else{
      set(title,'A03 观景台 · B07 接驳');
      set(text,s.armed?'已选 B07，列车停稳后登车。':'原 A03 观景车照常。可搭 B07 车去临窗站厅。');
      if(s.armed){visible.add('cancel');hide(ordinary[1],true);if(w.rail.phase==='ready')visible.add('board');}
      else visible.add('select');
    }
    for(const [k,b] of Object.entries(buttons))hide(b,!visible.has(k));
  };
}
const api={createTransfer,wrapPort,install(make,bind,T){
 return{makePort:r=>wrapPort(make(r),T),bind(scene,reset,refresh){
   const observe=mount(scene,refresh),original=bind(scene,reset,refresh);
   return r=>{original(r);observe(r);};
 }};
}};
if(typeof module==='object'&&module.exports) module.exports=api;else G.ATLAS_B07_RECOVERED=api;
})(globalThis);
