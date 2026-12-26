// Optional developer overlay for comparing an identical flight on the
// same device. Frame intervals include GPU / compositor waits. CPU time
// here only measures the scene update and render submission on the JS thread.
export function createFlightTiming() {
  if (new URLSearchParams(location.search).get('flightTiming')!=='1') return null;
  const out=document.createElement('pre');
  out.id='flight-timing';
  out.style.cssText='position:fixed;left:8px;top:clamp(78px,14vh,116px);max-width:calc(100vw - 28px);overflow:hidden;margin:0;pointer-events:none;z-index:40;color:white;background:#030c16d9;padding:6px;font:clamp(8px,2.6vw,11px)/1.35 monospace';
  document.body.append(out);
  const groups=new Map();
  let last=0,prev,rendered=0,flight,firstDraw,fullSky,preflight;
  const max=(rows,key)=>Math.round(Math.max(...rows.map(row=>row[key])));
  const percentile=(rows,key,q)=>{
    const sorted=rows.map(row=>row[key]).sort((a,b)=>a-b);
    return Math.round(sorted[Math.floor((sorted.length-1)*q)]);
  };
  return (scene,now,cpu)=>{
    out.hidden=scene.view!=='surface' || !scene.data?.approach?.profile || document.getElementById('app')?.classList.contains('hud-hidden');
    if (out.hidden) {
      if (scene.view!=='surface' || !scene.data?.approach?.profile)flight=undefined;
      prev=undefined;
      return;
    }
    const d=scene.data;
    const starting=flight!==d.approach;
    if(starting) {
      flight=d.approach;
      firstDraw=Math.round(performance.now());
      fullSky=preflight=0;
      d.flightProbe={resize:0,prime:0,draw:0};
      groups.clear();
      prev=undefined;
      rendered=0;
    }
    const info=scene.renderer.info;
    const sky=d.earthSky?.budget;
    if (!fullSky && d.approach.entryDome.userData.fullReady)fullSky=Math.round(performance.now());
    if (!preflight && !d.prepareLanding)preflight=Math.round(performance.now());
    const {approach}=scene.state;
    const height=approach?.manual?.height ?? (approach ? d.approach.entryDome.material.uniforms.h.value : 0);
    const id=approach ? height>5000?'5km+':height>1360?'5k-1360':height>420?'1360-420':height>90?'420-90':height>15?'90-15':'15-0' : 'landed';
    const running=!document.hidden && !scene.state.paused && !approach?.hold;
    if (prev && running) {
      const bucket=groups.get(prev.id) ?? [];
      if (bucket.length<2000) bucket.push({...prev,delta:now-last});
      groups.set(prev.id,bucket);
    }
    // The first rAF timestamp predates the initial shader link. That work
    // belongs to firstDraw, not the steady flight histogram.
    prev=running && !starting?{id,cpu,h:height,scaled:sky?.width ? 1 : 0,calls:info.render.calls,programs:info.programs.length,tri:info.render.triangles/1000}:undefined;
    last=now;
    if (now-rendered<500) return;
    rendered=now;
    out.textContent=['m        N p50 p95 max CPU95 CPUmax peak@m calls P kTri scaled',
      ...Array.from(groups,([name,r])=>[name,r.length,percentile(r,'delta',.5),percentile(r,'delta',.95),max(r,'delta'),
        percentile(r,'cpu',.95),max(r,'cpu'),Math.round(r.reduce((a,b)=>a.delta>b.delta?a:b).h),
        max(r,'calls'),max(r,'programs'),max(r,'tri'),r.filter(frame=>frame.scaled).length].join(' ')),
      'scale '+(d.renderScale??1).toFixed(2)+' · '+Math.round(height)+' m · sky '+(sky?.width?sky.width+'x'+sky.height:'native'),
      'draw / sky / preflight ms '+[firstDraw,fullSky,preflight].join(' '),
      'max resize / prime / draw ms '+Object.values(d.flightProbe).map(Math.round).join(' ')].join('\n');
  };
}
