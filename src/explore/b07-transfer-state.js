export const B07_DESK=8.4;
const angle=.068, desk=B07_DESK, limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const moves = new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
export function createTransfer(reduced=false){
  let station='a03',trip=null,armed=false,booked=false,seen=false,x=0,d=0,yaw=0,pitch=0,guide=0;
  const held=new Set(), hall=()=>station==='b07'&&!trip;
  const atDesk=()=>Math.abs(d-desk)<1.1 && Math.abs(x)<1.8;
  const atDoor=()=>d<1.05 && Math.abs(x)<1.15;
  const reset=()=>{held.clear();guide=0;};
  return {
    hall, reset,
    select(w){if(armed||trip||station!=='a03'||!w.atLookout||w.guide||w.rail.aboard||
      !['passing','arriving','ready'].includes(w.rail.phase))return false;armed=true;return true;},
    cancel(){armed=false;return true;},
    beginOut(){if(!armed||trip||station!=='a03')return false;armed=false;trip='out';return true;},
    beginBack(){if(!hall()||!booked||!atDoor()||guide)return false;trip='back';reset();return true;},
    alight(phase){if(!trip||phase!=='returned')return false;station=trip==='out'?'b07':'a03';
      trip=null;booked=false;x=d=yaw=pitch=0;reset();return true;},
    inspect(){if(!hall()||!atDesk()||guide||seen)return false;seen=true;return true;},
    reserve(){if(!hall()||!atDesk()||guide||!seen||booked)return false;booked=true;return true;},
    walk(dir){if(!hall()||(dir!==1&&dir!==-1))return false;reset();guide=dir;return true;},
    key(k,on){if(!on)held.delete(k);else if(hall()&&moves.has(k)){guide=0;held.add(k);}},
    look(dx,dy){if(hall()&&Number.isFinite(dx)&&Number.isFinite(dy)){
      yaw=Math.atan2(Math.sin(yaw+dx*.0045),Math.cos(yaw+dx*.0045));pitch=limit(pitch-dy*.0045,-.8,.65);}},
    step(dt){
      if(!hall())return;const t=limit(Number.isFinite(dt)?dt:0,0,.25), v=2.6*t;
      if(guide){
        // Enter under the low threshold, then turn right to actually see the route board.
        const reading=guide===1, dest=reading?desk:0, to=reading?.55:0;
        const f=limit(1-Math.abs(d-dest)/3,0,1);
        const a=reading?Math.PI/2*(f*f*(3-2*f)):Math.PI;
        const k=reduced?1:1-Math.exp(-7*t);
        yaw+=Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))*k;
        pitch+=((reading?.11*f:0)-pitch)*k;
        x+=limit(to-x,-v*.64,v*.64);
        d+=limit(dest-d,-v*.8,v*.8);
        if(Math.abs(d-dest)<.04&&Math.abs(x-to)<.06&&Math.cos(a-yaw)>.999){
          guide=0;d=dest;x=to;yaw=a;
        }
        return;
      }
      const k=(...codes)=>Number(codes.some(c=>held.has(c)));
      const f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'), l=k('KeyD')-k('KeyA');
      this.look(270*t*(k('ArrowRight')-k('ArrowLeft')),0);
      const p=v/Math.max(1,Math.hypot(f,l));
      d=limit(d+p*(f*Math.cos(yaw)-l*Math.sin(yaw)),0,12.5);
      // Keep a shoulder width from the jamb and intercom at the pressure lock.
      const width=d<2?1.95:2.16;
      x=limit(x+p*(f*Math.sin(yaw)+l*Math.cos(yaw)),-width,width);
    },
    offset(progress){const p=limit(progress||0,0,1),e=p*p*(3-2*p);
      return trip==='out'?angle*e:trip==='back'?angle*(1-e):hall()?angle:0;},
    read(){return {station,trip,armed,booked,seen,x,d,yaw,pitch,guide,atDesk:atDesk(),atDoor:atDoor()};}
  };
}
