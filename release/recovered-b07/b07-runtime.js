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
  const room=new T.Scene(), cam=new T.Camera(64,1,.035,130);
  room.name='B07_LakesideTransfer';
  const pbr=(color,roughness,metalness=0,emissive=0)=>new T.Standard({color,roughness,metalness,emissive});
  const ink=color=>new T.Basic({color,toneMapped:false});
  const shell=pbr(0xc7cbc2,.42,.34,0x101612), ceramic=pbr(0xbfb5a2,.77,.03,0x1b1309);
  const nickel=pbr(0x93826c,.36,.68,0x14100a), slate=pbr(0x304750,.59,.28,0x081217);
  const basalt=pbr(0x41494a,.83,.08,0x101412), slate2=pbr(0x4c5553,.73,.10,0x131819);
  const walnut=pbr(0x73513a,.67,.12,0x200d05), fabric=pbr(0xb09a81,.94,0,0x161007);
  const stone=pbr(0x798885,.68,.12,0x151d1c), dark=pbr(0x18292d,.66,.35,0x080e10);
  const outdoor=pbr(0x3b5660,.58,.25,0x111c22);
  const glass=new T.Basic({color:0x91bfd0,transparent:true,opacity:.031,depthWrite:false});
  const cold=ink(0x91c9cc), warm=ink(0xeac395), dim=ink(0x516b68);
  const paper=ink(0xd8e3db), graph=ink(0x6f9ca3), screen=ink(0x101f25);
  const signal=ink(0x738d89), ice=ink(0xa1d0ce), amber=ink(0xeecd99);
  const bank=new Set([shell,ceramic,nickel,slate,basalt,slate2,walnut,fabric,stone,dark,outdoor,glass,cold,warm,dim,paper,graph,screen,signal,ice,amber]);
  const batches=new Map(), anchor=(object,name)=>{object.name=name;room.add(object);return object;};
  const boxGeo=(x,y,z)=>new T.Box(x,y,z);
  function put(group,m,g,x=0,y=0,z=0,ry=0){
    if(ry)g.rotateY(ry);
    g.translate(x,y,z);
    const key=group+'|'+m.id;
    if(!batches.has(key))batches.set(key,{group,m,items:[]});
    batches.get(key).items.push(g);
  }
  const box=(group,m,x,y,z,a,b,c)=>put(group,m,boxGeo(a,b,c),x,y,z);
  const temp=boxGeo(1,1,1), Attr=temp.getAttribute('position').constructor;
  temp.dispose();
  function geometry(pos,index){
    const g=boxGeo(1,1,1);
    g.clearGroups();g.deleteAttribute('uv');g.deleteAttribute('normal');
    g.setAttribute('position',new Attr(pos,3));g.setIndex(index);g.computeVertexNormals();
    return g;
  }
  function bevel(w,h,l,b){
    const x=w/2,y=h/2,z=l/2;
    b=Math.min(b,x*.90,y*.90,z*.90);
    const profile=[[-x+b,-y],[x-b,-y],[x,-y+b],[x,y-b],[x-b,y],[-x+b,y],[-x,y-b],[-x,-y+b]];
    const pos=[-z,-z+b,z-b,z].flatMap((v,i)=>profile.flatMap(([sx,sy])=>[
      sx-(i===0||i===3? Math.sign(sx)*b*.53:0),sy-(i===0||i===3? Math.sign(sy)*b*.53:0),v]));
    const index=[];
    for(let j=0;j<3;j++)for(let i=0;i<8;i++){
      const a=j*8+i,b=j*8+(i+1)%8;index.push(a,b,b+8,a,b+8,a+8);
    }
    for(let i=1;i<7;i++)index.push(0,i+1,i,24,24+i,25+i);
    const indexed=geometry(pos,index), shaded=indexed.toNonIndexed();indexed.dispose();return shaded;
  }
  const trim=(g,m,x,y,z,a,b,c,r=.09)=>put(g,m,bevel(a,b,c,r),x,y,z);
  function diagonal(g,m,x,y,z,xx,yy,a,b){
    const q=boxGeo(a,Math.hypot(xx-x,yy-y),b).rotateZ(-Math.atan2(xx-x,yy-y));
    put(g,m,q,(x+xx)/2,(y+yy)/2,z);
  }
  function stitch(){
    for(const {group,m,items} of batches.values()){
      const pos=[],norm=[];
      for(const item of items){
        const g=item.index?item.toNonIndexed():item;
        const a=g.getAttribute('position').array,b=g.getAttribute('normal').array;
        for(let i=0;i<a.length;i++){pos.push(a[i]);norm.push(b[i]);}
        g.dispose();if(g!==item)item.dispose();
      }
      const g=boxGeo(1,1,1);g.setIndex(null);g.clearGroups();g.deleteAttribute('uv');
      g.setAttribute('position',new Attr(pos,3));g.setAttribute('normal',new Attr(norm,3));
      g.computeBoundingSphere();
      anchor(new T.Mesh(g,m),group);
    }
    batches.clear();
  }

  // SECTION 1: Short pressure lock, then a double-height concourse.
  box('Slab',dark,0,-.175,-6.1,7.8,.34,15.4);
  for(let j=0;j<12;j++)for(let i=0;i<5;i++){
    const z=1.17-j*1.29,x=(i-2)*1.48;
    box('Stone_Pavers',(j*7+i*3)%9<4?basalt:slate2,x,-.005,z,1.465,.02,1.274);
  }
  trim('Pressure_Lock',slate,0,2.475,.0,6.15,.31,3.2,.08);
  trim('Pressure_Lock',shell,0,2.38,-1.58,6.35,.28,.48,.045);
  for(const side of [-1,1]){
    trim('Pressure_Lock',slate,side*2.92,1.13,.04,.38,2.24,3.16,.12);
    trim('Hatch_Jamb',shell,side*2.58,1.19,1.13,.31,2.37,.55,.055);
    box('Hatch_Seal',nickel,side*2.42,1.21,1.11,.035,2.25,.12);
    trim('Hatch_Intercom',dark,side*2.41,1.08,.61,.20,.32,.12,.022);
    box('Hatch_Intercom',cold,side*2.41,1.13,.55,.048,.13,.012);
  }
  for(const z of [1.32,-1.62]){
    trim('Threshold',nickel,0,.011,z,5.25,.019,.09,.006);
    box('Safety_Threshold',dim,0,.022,z-.105,5.25,.017,.026);
  }
  box('Lock_Cove',warm,0,2.311,-.04,4.58,.019,.17);

  // SECTION 2: Pearl structural timbers. The upper left has daylight,
  // the high right-hand service bulkhead is braced rather than a glass copy.
  const profile=[[-3.57,.29],[-3.62,2.33],[-3.47,3.47],[-2.85,4.38],
    [-1.78,4.77],[-.53,4.81],[.83,4.68],[2.22,4.09],[3.12,3.24]];
  for(const [z,heavy] of [[-2.76,1],[-7.26,0],[-11.55,1]]){
    for(let i=0;i<profile.length-1;i++){
      const [x,y]=profile[i],[xx,yy]=profile[i+1];
      diagonal('Elliptic_Bents',shell,x,y,z,xx,yy,heavy?.268:.178,heavy?.39:.24);
      diagonal('Elliptic_Bents_Seam',nickel,x*.974,y-.135,z+.11,xx*.974,yy-.135,.055,.036);
    }
    trim('Anchor_Block',stone,-3.59,.2,z,.45,.39,.66,.05);
    trim('Anchor_Block',slate,3.05,1.75,z,.31,3.50,.56,.07);
  }
  // Angular overhead panels slope down over the service side. Avoid
  // black reflections: the lighting lives in ledges, not a painted glow.
  for(let i=0;i<7;i++){
    const x=-2.78+i*.878, h=4.62-Math.max(x-.32,0)*.39;
    const g=boxGeo(.858,.108,11.64).rotateZ(x>.55?-.33:0);
    put('Acoustic_Soffit',i%3===0?stone:shell,g,x,h,-7.69);
  }
  box('Pressure_Shell_Back',slate,-.20,4.946,-7.69,7.22,.12,11.88);
  box('Upper_Bulkhead',dark,3.26,4.02,-7.69,.135,1.75,11.83);
  box('Warm_Cove',nickel,2.49,3.94,-7.45,.52,.12,10.92);
  box('Warm_Cove',warm,2.40,3.835,-7.48,.193,.021,10.64);
  box('Daylight_Moulding',slate,-3.44,3.88,-7.74,.145,.11,11.93);
  box('Daylight_Moulding',cold,-3.39,3.814,-7.77,.047,.022,11.48);
  for(const z of [-3.0,-7.17,-11.45]) box('Crossing_Cove',warm,.60,3.866,z,1.1,.018,.08);

  // Big inclined lake glazing: one unobstructed sightline, without neon
  // outlines or a dark flat curtain. The original ring renders behind it.
  for(const z of [-4.27,-8.55,-12.0]){
    const g=boxGeo(.022,3.24,z===-12?3.16:4.08).rotateZ(-.083);
    put('Lake_Window',glass,g,-3.65,2.32,z);
  }
  trim('Lake_Sill',stone,-3.71,.36,-7.75,.42,.73,11.98,.11);
  trim('Lake_Rail',nickel,-3.47,1.01,-7.75,.093,.065,11.49,.022);
  box('Lake_Cap',nickel,-3.77,3.99,-7.7,.08,.055,12.08);
  box('Lake_End_Glass',glass,-1.53,2.14,-13.71,4.17,3.1,.022);
  trim('Lake_End_Sill',slate,-1.58,.36,-13.59,4.42,.72,.37,.085);
  for(const x of [-3.55,-1.14,.57]){
    trim('Lake_End_Mullion',shell,x,2.28,-13.58,.19,3.95,.23,.04);
  }
  trim('Overlook_Head',stone,-1.45,4.13,-13.57,4.41,.33,.33,.073);
  for(const z of [-3.76,-8.90,-13.0]){
    trim('Exterior_Service_Catwalk',outdoor,-4.68,-.87,z,1.73,.21,3.95,.066);
    box('Exterior_Service_Rail',nickel,-5.41,-.14,z,.065,.09,3.88);
    box('Exterior_Datum',cold,-5.452,-.18,z,.026,.045,.33);
    trim('Exterior_Load_Post',outdoor,-5.42,-.39,z,.16,.93,.16,.024);
  }

  // SECTION 3: Quiet curved seating terraces sit OUTSIDE the original
  // +-2.28 m collision envelope. A03 return path and desk range stay put.
  for(const z of [-4.34,-10.82]){
    trim('Quiet_Window_Bay',slate,-2.89,.073,z,1.21,.16,2.64,.07);
    trim('Quiet_Window_Bay',walnut,-2.99,.34,z,.87,.41,2.37,.145);
    trim('Quiet_Seat',fabric,-2.97,.585,z,.69,.17,2.27,.08);
    trim('Quiet_Back',fabric,-3.30,.82,z,.205,.54,2.27,.087);
    for(const q of [-.695,0,.695]){
      trim('Quiet_Seams',walnut,-2.98,.667,z+q+.34,.57,.016,.022,.007);
      box('Quiet_Seams',walnut,-3.187,.88,z+q+.34,.022,.31,.018);
    }
    for(const q of [-1.22,1.21]){
      trim('Low_Armrest',nickel,-2.92,.803,z+q,.59,.068,.097,.025);
      trim('Low_Armrest',walnut,-2.66,.551,z+q,.09,.51,.104,.029);
    }
    box('Warm_Bay_Bounce',warm,-2.72,.211,z,.22,.026,2.18);
  }
  // Two material routes: pale brass into the warm bays, silver-blue
  // service path to the platform. Accents are flush and not self-lit except kiosks.
  for(let i=0;i<12;i++){
    const z=1.19-i*1.28;
    box('Guidance_Warm',nickel,-2.24,.016,z,.045,.013,1.19);
    box('Guidance_Cool',graph,1.89,.014,z,.052,.012,1.18);
    if(i%3===0)for(const r of [-1,1]){
      put('Directional_Inlay',slate2,boxGeo(.082,.014,.35).rotateY(r*.52),1.89+.105*r,.023,z+.21);
    }
  }

  // Service wall becomes the warm solid counterpoint to one uninterrupted lake side.
  trim('Service_Bulkhead',ceramic,3.29,1.73,-7.8,.35,3.45,11.84,.11);
  for(const z of [-3.09,-4.12,-5.22,-10.98,-11.95,-13.03]){
    trim('Service_Membranes',stone,3.068,1.725,z,.146,3.11,1.003,.065);
    box('Panel_Joint',nickel,2.989,1.14,z,.018,.027,.79);
  }
  trim('Operations_Locker',slate,2.88,1.395,-11.96,.69,2.58,1.17,.137);
  trim('Operations_Hatch',dark,2.514,1.33,-11.95,.11,1.98,.88,.044);
  box('Operations_Hatch_Grip',nickel,2.447,1.23,-11.65,.04,.24,.056);
  box('Operations_Hatch_Grip',warm,2.446,1.62,-12.21,.023,.057,.058);
  trim('Service_Aisle_End',ceramic,1.72,1.73,-13.57,2.43,3.44,.34,.09);

  // Ice route board. Honours the existing x/d interaction trigger, with
  // a recessed transit diagram instead of a whole emissive panel.
  trim('Cryo_Desk_Pedestal',slate,2.93,.465,-desk,.89,.93,2.87,.17);
  trim('Cryo_Desk_Walnut',walnut,2.86,1.005,-desk,.94,.151,2.91,.065);
  trim('Cryo_Desk_Under_Lip',nickel,2.40,.948,-desk,.031,.027,2.75,.009);
  trim('Cryo_Board_Bezel',shell,2.785,1.90,-desk,.38,1.57,2.80,.16);
  trim('Cryo_Board_Recess',dark,2.585,1.91,-desk,.092,1.405,2.598,.041);
  box('Cryo_Board_Ink',screen,2.53,1.89,-desk,.025,1.275,2.476);
  trim('Ice_Sample_Case',stone,2.83,1.134,-desk+.99,.45,.192,.37,.056);
  for(const [x,y,z,a,b,c] of [[2.813,1.27,-desk+.99,.19,.18,.26],[2.756,1.35,-desk+.95,.10,.15,.15],[2.869,1.3,-desk+1.055,.15,.11,.11]]){
    put('Ice_Lattice',ice,bevel(a,b,c,.05).rotateZ(.34),x,y,z,.38);
  }

  const glyph={
    'A':['01110','10001','10001','11111','10001','10001','10001'],
    'B':['11110','10001','10001','11110','10001','10001','11110'],
    'C':['01111','10000','10000','10000','10000','10000','01111'],
    'E':['11111','10000','10000','11110','10000','10000','11111'],
    'F':['11111','10000','10000','11110','10000','10000','10000'],
    'G':['01111','10000','10000','10111','10001','10001','01111'],
    'H':['10001','10001','10001','11111','10001','10001','10001'],
    'I':['111','010','010','010','010','010','111'],
    'K':['10001','10010','10100','11000','10100','10010','10001'],
    'L':['1000','1000','1000','1000','1000','1000','1111'],
    'N':['10001','11001','11001','10101','10011','10011','10001'],
    'O':['01110','10001','10001','10001','10001','10001','01110'],
    'R':['11110','10001','10001','11110','10100','10010','10001'],
    'S':['01111','10000','10000','01110','00001','00001','11110'],
    'T':['11111','00100','00100','00100','00100','00100','00100'],
    'U':['10001','10001','10001','10001','10001','10001','01110'],
    'V':['10001','10001','10001','10001','10001','01010','00100'],
    'W':['10001','10001','10001','10101','10101','11011','10001'],
    '0':['01110','10001','10001','10001','10001','10001','01110'],
    '1':['010','110','010','010','010','010','111'],
    '2':['01110','10001','00001','00010','00100','01000','11111'],
    '3':['11110','00001','00001','01110','00001','00001','11110'],
    '7':['11111','00001','00010','00100','01000','01000','01000'],
    '/':['0001','0001','0010','0010','0100','0100','1000']
  };
  function stencil(name,m,value,start,high,plane,pixel,side){
    let shift=0;
    for(const char of value){
      const picture=glyph[char];
      if(!picture){shift+=4;continue;}
      for(let y=0;y<7;y++)for(let x=0;x<picture[y].length;x++)if(picture[y][x]==='1'){
        const across=start+(shift+x)*pixel;
        if(side)box(name,m,plane,high-y*pixel,across,.012,pixel*.934,pixel*.934);
        else box(name,m,across,high-y*pixel,plane,pixel*.94,pixel*.94,.012);
      }
      shift+=picture[0].length+1;
    }
  }
  trim('Overlook_Sign_Hanger',nickel,-.96,3.55,-13.55,2.75,.084,.165,.025);
  trim('Overlook_Sign_Enamel',slate,-.96,2.9,-13.478,2.67,1.18,.15,.063);
  stencil('B07_Wayfinding',paper,'B07',-1.97,3.32,-13.375,.087,0);
  stencil('B07_Wayfinding',paper,'LAKE TRANSFER',-1.956,2.463,-13.375,.030,0);
  stencil('A03_Return_Marker',paper,'A03',-2.18,2.226,-1.84,.041,0);
  stencil('Ice_Board_Title',paper,'ICE / ROUTE 07',-desk-.98,2.412,2.509,.025,1);
  stencil('Ice_Dispatch_Map',graph,'B07',-desk-.91,1.822,2.50,.025,1);
  stencil('Ice_Dispatch_Map',graph,'H02',-desk+.46,1.822,2.50,.025,1);
  stencil('Ice_Dispatch_Map',paper,'RING HOTHOUSE',-desk-.90,1.498,2.503,.0185,1);
  for(const z of [-desk-.82,-desk+.67]){
    trim('Ice_Map_Ports',graph,2.496,1.95,z,.018,.093,.102,.008);
    box('Ice_Map_Ports',screen,2.482,1.95,z,.008,.052,.061);
  }
  box('Ice_Route_Schematic',graph,2.498,1.95,-desk-.082,.013,.025,1.409);
  box('Ice_Route_Schematic',graph,2.498,2.015,-desk-.2,.013,.155,.021);
  box('Ice_Validity_Trace',dim,2.505,1.336,-desk,.012,.043,1.75);
  box('Ice_Observed_Trace',signal,2.49,2.06,-desk,.02,.021,.48);
  box('A03_Reservation_Trace',signal,2.487,1.333,-desk+.54,.02,.029,.53);
  stitch();
  const observed=room.getObjectByName('Ice_Observed_Trace');
  const booked=room.getObjectByName('A03_Reservation_Trace');

  // The window is the cool key, service recess a short-range warm fill.
  // Two lamps and one ambient fixture; no geometry lights/particles/post changes.
  const daylight=new T.Point(0xcde5ed,18,11,2);daylight.position.set(-3.14,3.35,-7.72);
  const amberKey=new T.Point(0xffe2bc,21,10,2);amberKey.position.set(1.87,3.65,-7.45);
  room.add(daylight,amberKey,new T.Hemi(0xe5f1f2,0x7d6761,2.03));
  return{
    camera:cam,
    pose(s,aspect,fov=64){if(cam.aspect!==aspect||cam.fov!==fov){cam.aspect=aspect;cam.fov=fov;cam.updateProjectionMatrix();}
      cam.position.set(s.x,1.66,-s.d);cam.rotation.set(s.pitch,-s.yaw,0,'YXZ');
      observed.material=s.seen?ice:signal;booked.material=s.booked?amber:signal;},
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
        route.step(dt);room.pose(route.read(),aspect,frame.fov);const cam=room.camera;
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
