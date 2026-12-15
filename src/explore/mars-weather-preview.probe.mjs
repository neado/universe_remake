import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createExpeditionWeather } from '../scene/expedition-weather.js';
import { getExpeditionBiome } from '../scene/surface-expedition.js';
import { chooseMarsWeather,canPreviewMarsWeather,marsWeatherModes } from './mars-weather-preview.js';
import { withExploreSurfaceProbe } from './atlas-session.probe-host.mjs';

const mars = { id:'mars', systemId:'sol', procedural:false, isMoon:false };
const openSurface = (body=mars)=>({view:'surface',approach:null,surfaceTarget:{...body},weatherMode:'auto',player:{flying:false}});
const realMars = () => createExpeditionWeather('ATLAS-7:mars',getExpeditionBiome('ATLAS-7:mars',true));
const dust = weather => weather.getObjectByName('dust-volume-particles');
const update = (weather,mode,n=150,reduced=false,quality=1)=>{
  let v;
  for(let i=0;i<n;i++)v=weather.userData.update({time:i/60,dt:1/60,mode,reduced,quality});
  return v;
};

test('local weather selector is opt-in, on-foot, and scoped to actual Solar System Mars',()=>{
  const s=openSurface();
  assert(canPreviewMarsWeather(s,true,true));
  assert(!canPreviewMarsWeather(s,false,true) && !canPreviewMarsWeather(s,true,false));
  for(const [mode] of marsWeatherModes){assert(chooseMarsWeather(s,mode,true,true)); assert.equal(s.weatherMode,mode);}
  for(const other of [
    openSurface({...mars,systemId:'generated-sol'}),
    openSurface({...mars,procedural:true}),
    openSurface({...mars,id:'moon',isMoon:true}),
    openSurface({...mars,systemId:undefined}),
    {...openSurface(),approach:{direction:-1}},
    {...openSurface(),view:'orbit'},
    {...openSurface(),player:{flying:true}},
  ]){
    assert(!chooseMarsWeather(other,'mars-storm',true,true));
    assert.equal(other.weatherMode,'auto');
  }
  assert(!chooseMarsWeather(s,'storm',true,true));
  assert(!chooseMarsWeather(s,'__proto__',true,true));
});

test('real surface Clear / Haze / Storm shift existing fog and dust smoothly, then return to the default cycle',()=>{
  const w=realMars(), p=dust(w);
  assert.equal(w.children.length,1);
  const low=update(w,'mars-clear');
  assert.equal(p.count,0);
  const first=update(w,'mars-haze',1);
  assert(first.fog>low.fog && first.fog-low.fog<.01);
  const haze=update(w,'mars-haze'), hazeCount=p.count;
  const storm=update(w,'mars-storm'), stormCount=p.count;
  assert(low.fog<haze.fog && haze.fog<storm.fog);
  assert(low.dim<haze.dim && haze.dim<storm.dim);
  assert(hazeCount>0 && hazeCount<stormCount && stormCount<=900);
  const done=update(w,'auto',150);
  assert.deepEqual(done,update(realMars(),'auto',150));
  assert.equal(w.children[0],p,'unchanged one-batch material and geometry');
});

test('reduced motion has settled dust, limits particle counts, and can still change visibility conditions',()=>{
  const w=realMars(), p=dust(w);
  const haze=update(w,'mars-haze',150,true);
  const step=update(w,'mars-storm',150,true);
  assert(step.fog>haze.fog && p.count>0 && p.count<=105);
  const a=new THREE.Matrix4();
  p.getMatrixAt(0,a);
  update(w,'mars-storm',12,true);
  const b=new THREE.Matrix4();
  assert(p.getMatrixAt(0,b)===undefined);
  assert.deepEqual(a.elements,b.elements);
  update(w,'mars-storm',12,false,.24);
  p.getMatrixAt(0,b);
  assert.notDeepEqual(a.elements,b.elements);
  assert(p.count<=327);
});

test('Moon is near-vacuum, and a rust-canyon lookalike cannot opt into a Mars mode',()=>{
  const vacuum=createExpeditionWeather('ATLAS-7:moon',getExpeditionBiome('ATLAS-7:moon'));
  assert.deepEqual(update(vacuum,'mars-storm'),{ label:'无大气', wind:0,clouds:0,fog:0,dim:0 });
  assert.equal(vacuum.children.length,0);
  const g=getExpeditionBiome('ATLAS-7:generated-world-3',false);
  assert.equal(g.name,'rust-canyon');
  const calc=mode=>update(createExpeditionWeather('ATLAS-7:generated-world-3',g),mode);
  assert.deepEqual(calc('mars-storm'),calc('auto'));
});

const land=(ui,fromOrbit=false)=>{
  if(fromOrbit)ui.click('action');
  else{ui.select('scale',8);ui.select('body','mars');ui.select('scale',9);}
  ui.click('skip');
  ui.until(()=>ui.status().view==='surface'&&ui.status().approach===undefined,'Mars landing did not complete');
  assert.equal(ui.weatherMode(),'auto');
};
const storm=ui=>{
  assert.equal(ui.control('weather-panel').hidden,false);
  ui.select('weather','mars-storm');
  // Both underlying state and the actual select must have accepted the storm;
  // using an invalid alias would otherwise make the reset tests pass with auto.
  assert.equal(ui.weatherMode(),'mars-storm');
  assert.equal(ui.control('weather').value,'mars-storm');
};

test('the Explore panel without ?weather-preview=mars cannot activate Mars Storm',()=>{
  withExploreSurfaceProbe('',ui=>{
    ui.open();
    land(ui);
    assert.equal(ui.control('weather-panel').hidden,true);
    ui.select('weather','mars-storm');
    assert.equal(ui.weatherMode(),'auto');
    assert.equal(ui.control('weather').value,'auto');
  });
});

test('actual Explore routes reset Storm on ascent, landing, scale change and return to the ship',()=>{
  withExploreSurfaceProbe('?weather-preview=mars',ui=>{
    ui.open();
    land(ui);
    assert.deepEqual(ui.control('weather').children.map(choice=>[choice.value,choice.textContent]),marsWeatherModes);
    storm(ui);

    ui.click('action'); // board or follow the real ground route toward the lander
    ui.until(()=>ui.approach()?.direction===1,'boarded guide did not start ascent');
    assert.equal(ui.weatherMode(),'auto','weather must reset before ascent finishes');
    assert.equal(ui.control('weather-panel').hidden,true);
    ui.click('skip');
    ui.until(()=>ui.status().view==='orbit','ascent never reached orbit');
    assert.equal(ui.weatherMode(),'auto');
    land(ui,true);
    assert.equal(ui.control('weather-panel').hidden,false);
    assert.equal(ui.control('weather').value,'auto');

    storm(ui);
    ui.select('scale',8);
    ui.frame();
    assert.equal(ui.status().view,'solar');
    assert.equal(ui.control('weather-panel').hidden,true);
    assert.equal(ui.weatherMode(),'auto','leaving the surface for a chart resets Storm');
    land(ui);

    storm(ui);
    ui.click('return'); // leave the chart for the player's ship
    assert.equal(ui.status().active,false);
    assert.equal(ui.weatherMode(),'auto','closing the chart resets Storm');
    ui.open();
    ui.frame();
    assert.equal(ui.status().view,'surface','reopen returns to the same landed chart');
    assert.equal(ui.control('weather-panel').hidden,false);
    assert.equal(ui.control('weather').value,'auto');
  });
});

test('a short Mars airlock round trip preserves the selected Storm on the surface',()=>{
  withExploreSurfaceProbe('?weather-preview=mars',ui=>{
    ui.open();
    land(ui);
    storm(ui);
    ui.click('mars-gate');
    ui.until(()=>ui.control('mars-gate').textContent==='进入密闭接驳舱','walking guide never reached the Mars airlock');
    const outside=ui.status().player;
    ui.click('mars-gate');
    assert.equal(ui.status().marsChamber?.phase,'sealed');
    ui.click('mars-use');
    ui.until(()=>ui.status().marsChamber?.phase==='open','chamber inner gate did not open');
    assert.equal(ui.weatherMode(),'mars-storm');
    ui.click('mars-use'); // no sightseeing; returning from the arrival side is valid
    ui.until(()=>ui.status().marsChamber===null,'chamber did not return to the surface');
    assert.deepEqual(ui.status().player,outside);
    assert.equal(ui.weatherMode(),'mars-storm');
    assert.equal(ui.control('weather').value,'mars-storm');
  });
});
