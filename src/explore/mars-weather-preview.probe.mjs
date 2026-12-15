import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createExpeditionWeather } from '../scene/expedition-weather.js';
import { getExpeditionBiome } from '../scene/surface-expedition.js';
import { chooseMarsWeather,canPreviewMarsWeather,marsWeatherModes } from './mars-weather-preview.js';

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

test('actual Explore wiring is opt-in and resets the condition on fresh transition and return to the ship',()=>{
  const source=readFileSync(new URL('./atlas-session.js',import.meta.url),'utf8');
  const html=readFileSync(new URL('../../explore.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('./explore.css',import.meta.url),'utf8');
  assert.match(source,/get\('weather-preview'\)==='mars'/);
  assert.match(source,/chooseMarsWeather\(s,ui.weather.value,previewMarsWeather,active\)/);
  assert.match(source,/s.surfaceTarget=s.survey=s.approach=s.orbitBody=null;\s*s.weatherMode='auto'/);
  assert.match(source,/function beginApproach\(direction\)[\s\S]{0,190}s.weatherMode='auto'/);
  assert.match(source,/active=ship.sessionSuspended=false;\s*s.weatherMode='auto'/);
  assert.match(html,/<label id="session-weather-panel" hidden>/);
  assert.match(css,/#session-weather \{ height: 44px/);
});
