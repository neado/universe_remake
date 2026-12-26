import { AtlasScene, observationZoomLimits } from '../scene.js';
import { bindVenusObservation } from '../ui/venus-observation.js';
import { marsWeatherModes, canPreviewMarsWeather, chooseMarsWeather } from './mars-weather-preview.js';
import { decodeAtlasReturn } from '../atlas-return.js';
import { buildStarCatalog } from '../star-catalog.js';
import { terrainHeight } from '../world-data.js';
import { createMotion, queueMove, surfaceGravity } from '../aurora-motion.js';
import { createSurvey, GLYPHS, siteDistance, surveyAction, surveyText } from '../aurora-survey.js';
import { walkSurface, wingNames } from './surface-walk.js';
import { MARS_AIRLOCK_ROUTE, marsAirlockSite, atMarsAirlock, createMarsChamber,
  chamberAction, chamberView, stepMarsChamber } from './mars-airlock.js';
import { createMarsChamberVisual, marsAirlockGroundCue } from './mars-airlock-visual.js';
import { marsReturnPose } from '../scene/mars-entry.js';
import { flightWorld, flightProfile, flightReadout } from '../scene/earth-moon-flight.js';
import { captureEntryView, moveFlightOrbit } from '../scene/entry-view.js';
import { advanceApproach, ORBIT_LEVEL, approachLabel, takeEarthHelm, stepEarthHelm, earthHelmStatus } from '../scene/planet-approach.js';
import { updateEarthFlightDisplay } from '../scene/earth-flight-display.js';
import { STAR_SYSTEMS } from './explore-systems-catalog.js';
import { connectSessionInput } from './session-input.js';
import { canLand, describeBody, label, members, scales, sectorSystem, solarSystem } from './session-catalog.js';
import { getAtlasSystem } from '../data/atlas-systems.js';
import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { atlasSystemId, locateFlightSystem } from '../data/explore-route-registry.js';
import { ORION_ARM_LANDMARKS } from '../scene/orion-arm.js';
import { HudOverlayRenderer } from '../ui/hud-overlays.js';
import { MILKY_WAY_EXPLORE_MAP } from '../scene/milky-way-extras.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const cameraSettings = renderer => ({
  pixelRatio:renderer.getPixelRatio(), exposure:renderer.toneMappingExposure, shadows:renderer.shadowMap.enabled,
});
function restore(renderer, settings) {
  renderer.setRenderTarget(null);
  renderer.resetState();
  renderer.setPixelRatio(settings.pixelRatio);
  renderer.toneMappingExposure = settings.exposure;
  renderer.shadowMap.enabled = settings.shadows;
  renderer.renderLists.dispose();
}
const pilot = () => ({ x:0, y:0, z:0, orbitY:0, yaw:0, pitch:-.61, bank:0, camera:'third',
  altitude:0, flying:false, throttle:0, flightSpeed:0, jetpackHeight:0, jetpackVel:0, jetpacking:false });
const entry = id => document.getElementById('session-' + id);
const choices = (el, rows) => el.replaceChildren(...rows.map(([value,text]) => new Option(text,value)));

export function createAtlasHost(canvas) {
  const atlas = new AtlasScene(canvas);
  const settings = cameraSettings(atlas.renderer);
  atlas.renderer.shadowMap.enabled = false;
  return { atlas, settings };
}

export function bindAtlasSession({ host, ledger, ship, audio, resetFlight, stopTour, drift, openChart }) {
  const { atlas, settings } = host;
  const renderer = atlas.renderer;
  const root = document.getElementById('atlas-session');
  const labels = new HudOverlayRenderer(entry('labels'));
  const venusObservation=bindVenusObservation(document.getElementById('session-tools')?.parentElement ?? root,
    { redraw:()=>{atlas.renderDirty=true;} });
  const open = document.getElementById('btn-atlas-session');
  const ui = Object.fromEntries(['scale','body','route','return','title','detail','source','action','sail',
    'pad','rate','sound','volume','lines','tools','rename','naming','name','notice','survey','tune','wing','jump',
    'skip','hold','throttle','camera','earth-helm','air-controls','sun','weather-panel','weather','mars-gate','mars-chamber',
    'mars-chamber-title','mars-chamber-copy','mars-use','mars-abort','mars-zone'].map(id => [id,entry(id)]));
  const previewMarsWeather = new URLSearchParams(location.search).get('weather-preview')==='mars';
  if (previewMarsWeather) choices(ui.weather,marsWeatherModes);
  const touchThrottle = matchMedia('(any-pointer: coarse)');
  const initial = decodeAtlasReturn(new URLSearchParams(location.hash.slice(1)).get('atlas'));
  if (initial?.timeScale != null) ship.setTimeScale(initial.timeScale);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = {
    seed:'ATLAS-7', view:'galaxy', scaleId:5, player:pilot(), orbitLines:true,
    orbitMode:initial?.orbitMode ?? 'readable', bodyScaleMode:initial?.bodyScaleMode ?? 'balanced',
    userReducedMotion:reduced, reduceEffects:reduced, paused:false, followMode:'rear', weatherMode:'auto',
    galaxyDisplay:{ dust:1.09, arms:1.04, core:1, nebula:.81 },
    observation:{zoom:1}, surfaceTarget:null, approach:null, survey:null,
  };
  const views = new Map();
  let sectorId, sector, system, target, galaxy, savedRenderer, active=false, opened=false;
  let last = performance.now(), lastLabel = '', solarFocus=false, boardedFrom=null;
  let chamber=null, chamberVisual=null;
  const heldInput = {};
  const current = () => STAR_SYSTEMS.find(item => item.id === ship.currentSystemId);
  const selectedId = () => solarFocus ? 'sol-star' : target?.body.id;
  const displayName = body => {
    const alias = ledger.state.names[body.id];
    return alias ? alias + ' · ' + label(body) : label(body);
  };
  const cameraKey = () => [s.scaleId,system?.id,selectedId()].join('/');
  const remember = () => {
    if (s.view==='galaxy'||s.view==='solar') views.set(cameraKey(),{...s.observation});
  };
  const useCamera = () => { s.observation = views.get(cameraKey()) ?? {zoom:solarFocus ? 10 : 1}; };
  choices(ui.scale,scales.map(([id,name])=>[id,(id===10 ? '5B' : String(id).padStart(2,'0'))+' · '+name]));
  const rates = new Set([0,.25,.5,1,2,5,10,20,50,ship.timeScale]);
  choices(ui.rate,[...rates].sort((a,b)=>a-b).map(x=>[x,x ? x+'×' : '暂停公转']));
  choices(ui.route,[['','星域跃迁'],['chart','航行星图'],...STAR_SYSTEMS.map(row=>[row.id,row.name.split(' · ')[0]])]);

  function syncAudio() {
    ui.sound.textContent = audio.enabled ? '声音开' : '已静音';
    ui.sound.setAttribute('aria-pressed',String(audio.enabled));
    ui.volume.value = Math.round(audio.volume*100);
  }
  function updateOrbitCamera() {
    ui.camera.hidden=s.view!=='orbit'&&!s.approach;
    if (!ui.camera.hidden) ui.camera.textContent=s.player.camera==='first'?'切换追尾':'切换第一视角';
  }
  function toggleOrbitCamera() {
    if (s.view!=='orbit'&&!s.approach) return;
    s.player.camera=s.player.camera==='first'?'third':'first';
    updateOrbitCamera();
  }
  function sync() {
    const walking = s.view==='surface', orbit = s.view==='orbit', solar = s.view==='solar';
    const manual = s.approach?.manual;
    updateEarthFlightDisplay(root,manual,s.reduceEffects || s.userReducedMotion);
    ui['earth-helm'].hidden = !(orbit || walking) || s.scaleId!==8 || target?.body.id!=='earth' || !!manual;
    ui['air-controls'].hidden = !manual || !touchThrottle.matches;
    ui.sun.hidden = !manual;
    ui.scale.value = walking ? 9 : s.scaleId;
    ui.body.hidden = !solar && !(s.view==='galaxy' && [4,5,10,6].includes(s.scaleId));
    ui.body.value = solar ? selectedId() ?? '' : locateFlightSystem(s.selectedSystemId,5,ORION_ARM_LANDMARKS)?.systemId ?? '';
    const surface = ui.scale.querySelector('[value="9"]');
    surface.disabled = solarFocus || Boolean(target && !canLand(target.body));
    surface.textContent = '09 · ' + (surface.disabled ? '无固体地表' : (target ? label(target.body) : '火星') + '地表');
    ui.route.value = '';
    ui.pad.hidden = !orbit && (!walking || Boolean(s.approach)) && !manual;
    ui.rate.value = ship.timeScale;
    ui.lines.hidden = !solar && s.scaleId!==5;
    ui.lines.textContent = s.orbitLines ? '隐藏轨道' : '显示轨道';
    ui.action.disabled = orbit && !canLand(target?.body);
    ui.skip.hidden = ui.hold.hidden = !s.approach;
    ui.throttle.hidden = !s.approach || !!manual || !touchThrottle.matches;
    ui.skip.hidden ||= Boolean(manual);
    ui.hold.textContent = s.approach?.hold ? '继续' : '悬停';
    ui.skip.textContent = s.approach?.direction>0 ? '立即入轨' : '立即着陆';
    ui.action.disabled = manual ? !earthHelmStatus(s.approach).contact : ui.action.disabled;
    ui.action.textContent = manual ? '停泊' : walking ? (s.approach ? (s.approach.direction>0?'改为降落':'改为升空') : '再次升空')
      : orbit ? (ui.action.disabled?'无固体地表':'降落地表')
      : solarFocus ? '返回全景' : solar ? (target?'进入近轨':'选择行星') : '进入下一级';
    ui.source.textContent = walking ? '程序生成地表 · 模拟远征'
      : system ? system.origin ?? '恒星目录 · 行星外观为模拟' : s.scaleId===6 ? '近邻恒星目录 · 科学示意'
      : s.scaleId===5 ? '银河系 · 程序生成与目录标记' : '宇宙结构 · 科学示意';
    ui.title.textContent = target ? displayName(target.body)+(orbit?' · 近轨道':'')
      : system?.name ?? scales.find(([id])=>id===s.scaleId)?.[1];
    ui.detail.textContent = walking ? 'WASD 移动 · 拖动转向 · L 升空'
      : orbit ? 'W / S 推进 · A / D 横移 · 拖动转向 · V 切换视角' : describeBody(target?.body,target?.parent);
    if (solarFocus) {
      ui.title.textContent = '太阳';
      ui.detail.textContent = '光球颗粒、暗斑、日珥与日冕 · 动态模拟';
    }
    if (orbit && !canLand(target.body)) ui.detail.textContent = '仅限轨道飞行 · V 切换视角 · 选择其他尺度离开';
    ui.tools.hidden = !target;
    ui.rename.hidden = Boolean(s.approach);
    // The header already returns to the ship. At a gas giant, offer a nearby
    // solid moon directly, including from orbit where the body picker is hidden.
    const local = s.scaleId===7 && target?.body.expeditionSite && current()?.wonders.some(w=>w.id===target.body.id);
    const here = ship.skyPass?.id===selectedId();
    const moon = local && (orbit || here) && !canLand(target.body) && target.body.moons?.find(canLand);
    const destination = moon || (local && solar && !here && target.body);
    ui.sail.hidden = !destination;
    ui.sail.dataset.body = destination?.id ?? '';
    if (destination) ui.sail.textContent=moon ? '飞往'+label(moon) : '驾驶星舰飞往这里';
    ui['weather-panel'].hidden = !canPreviewMarsWeather(s,previewMarsWeather,active);
    if (!ui['weather-panel'].hidden) ui.weather.value = s.weatherMode;
    updateOrbitCamera();
    ui.survey.hidden = !walking || Boolean(s.approach);
    ui.jump.hidden = ui.survey.hidden;
    ui.wing.hidden = ui.survey.hidden || !s.station?.wingAnchor;
    ui['mars-gate'].hidden=ui.survey.hidden||!s.marsAirlockSite;
    ui.tune.hidden = true;
    setNaming(false);
    ui.notice.textContent = '';
    if (!ui.survey.hidden) renderSurvey();
    else ui['mars-zone'].hidden=true;
    lastLabel='';
    syncAudio();
  }

  function setNaming(open) {
    ui.naming.hidden = !open;
    ui.rename.setAttribute('aria-expanded', String(open));
    ui.rename.textContent = open ? '取消' : '命名';
    if (open) {
      controls.reset();
      if (s.survey) s.survey.navigate=false;
      ui.name.value = ledger.state.names[selectedId()] ?? '';
      ui.name.focus();
    }
  }
  ui.rename.onclick=()=>setNaming(ui.naming.hidden);
  ui.name.onkeydown=e=>{ if (e.key==='Escape') setNaming(false); };
  ui.naming.onsubmit=e=>{
    e.preventDefault();
    if (!target || !ledger.rename(selectedId(),ui.name.value)) {
      ui.notice.textContent='请填写有效名称';
      return;
    }
    sync();
    ui.notice.textContent=ledger.persistent ? '名称已保存到本地' : '名称仅本次会话有效';
  };
  function syncChamber() {
    if (!chamber) return;
    const [title,copy,action,enabled]=chamberView(chamber);
    for(const [key,value] of [['mars-chamber-title',title],['mars-chamber-copy',copy],['mars-use',action]]){
      if(ui[key].textContent!==value)ui[key].textContent=value;
    }
    ui['mars-use'].disabled=!enabled;
  }
  function dropChamberVisual(visual) {
    try{visual?.dispose();}catch(error){console.error('Mars chamber cleanup',error);}
  }
  function endChamber({message='',focus=true}={}) {
    if(!chamber)return;
    const previous=chamberVisual;
    chamber=chamberVisual=null;
    controls.reset();
    ui['mars-chamber'].hidden=true;
    root.classList.remove('mars-chamber');
    atlas.renderDirty=true;
    dropChamberVisual(previous);
    if(s.view==='surface'){
      sync();
      ui.notice.textContent=message;
      if(focus&&!ui['mars-gate'].hidden)ui['mars-gate'].focus({preventScroll:true});
    }
  }
  function visitMarsChamber() {
    if(chamber||!atMarsAirlock(s))return;
    try{
      chamberVisual=createMarsChamberVisual();
      // Outdoor motion is suspended while this branch renders. Keep its
      // existing navigate target exactly as it was, including ship/wing.
      chamber=createMarsChamber();
      controls.reset();
      ui.jump.hidden=true;
      ui['mars-chamber'].hidden=false;
      root.classList.add('mars-chamber');
      syncChamber();
      ui['mars-use'].focus({preventScroll:true});
    }catch(error){
      if(chamber)endChamber({message:'未启动接驳，仍在原地表位置。'});
      else {
        const failed=chamberVisual;
        chamberVisual=null;
        dropChamberVisual(failed);
        ui.notice.textContent='未启动接驳，仍在原地表位置。';
      }
      console.error('Mars chamber start',error);
    }
  }
  function chooseMarsGate() {
    if(s.view!=='surface'||s.approach||!s.marsAirlockSite||!s.survey||s.survey.syncing||chamber)return;
    const {survey}=s;
    if(atMarsAirlock(s))return visitMarsChamber();
    survey.navigate=survey.navigate===MARS_AIRLOCK_ROUTE?false:MARS_AIRLOCK_ROUTE;
    ui.notice.textContent='';
    renderSurvey();
    ui['mars-gate'].blur();
  }
  function useMarsChamber() {
    if(!chamber)return;
    if(chamberAction(chamber)){
      if(chamber.phase==='out-cycle'||chamber.phase==='in-cycle') controls.reset();
      syncChamber();
    }
  }
  ui['mars-gate'].onclick=chooseMarsGate;
  ui['mars-use'].onclick=useMarsChamber;
  ui['mars-abort'].onclick=()=>endChamber({message:'已结束体验，返回原地表位置。'});
  function renderSurvey() {
    const field=s.survey;
    const district=s.marsAirlockSite&&atlas.data?.field?.ecosphere;
    const zone=ui['mars-zone'];
    zone.hidden=!district;
    if(district) {
      const {x,z,altitude,jetpackHeight}=s.player;
      const location=district.sample({x,z,altitude:Math.max(0,altitude||0)+Math.max(0,jetpackHeight||0)});
      const line=location==='protected'?'护罩内 · 受控可呼吸空气'
        :location==='offline'?'生态区 · 保护场未稳定，保持 EVA':'护罩外 · 火星环境，保持 EVA';
      if(zone.textContent!==line) zone.textContent=line;
    }
    const info=surveyText(field,s.player);
    const toWing=field.navigate==='wing';
    const toMarsGate=field.navigate===MARS_AIRLOCK_ROUTE;
    const departing=field.navigate==='ship';
    const wing=s.station?.wingAnchor;
    const distance=wing ? siteDistance(s.player,wing) : Infinity;
    const line=departing ? '返回登陆舰 · '+Math.round(siteDistance(s.player,field.sites[0]))+' m'
      : toWing ? wingNames[s.station.archetype]+' · '+Math.round(distance)+' m'
      : toMarsGate && s.marsAirlockSite ? '生态站接驳圈 · '+Math.round(siteDistance(s.player,s.marsAirlockSite))+' m'
      : field.syncing
      ? '依次调谐 ' + field.order.map(i=>GLYPHS[i]).join(' → ') + ' · ' + field.match + '/3'
      : field.step===0 ? (target.parent ? '母星 · '+label(target.parent) : '距离登陆舰 '+Math.round(siteDistance(s.player,field.sites[0]))+' m')
      : info.title + ' · ' + (field.navigate ? info.site.name+' '+info.distance+' m' : info.hint);
    if (ui.detail.textContent!==line) ui.detail.textContent=line;
    const action=field.syncing?'退出调谐':(toWing || departing) && !info.near && field.step>0 ? '去目标' : info.action;
    const launch=departing?'取消返舰':'再次升空';
    if (ui.action.textContent!==launch) ui.action.textContent=launch;
    if (ui.survey.textContent!==action) ui.survey.textContent=action;
    if (ui.tune.hidden===field.syncing) ui.tune.hidden=!field.syncing;
    const wingButton=toWing?'停止引导':distance<7.5?'查看前哨':'去前哨';
    if (ui.wing.textContent!==wingButton) ui.wing.textContent=wingButton;
    ui.wing.hidden=!wing || field.syncing;
    ui['mars-gate'].hidden=!s.marsAirlockSite||field.syncing||Boolean(s.approach);
    if(!ui['mars-gate'].hidden){
      const gate=atMarsAirlock(s)?'进入密闭接驳舱':toMarsGate?'停止气闸引导':'去生态站气闸';
      if(ui['mars-gate'].textContent!==gate)ui['mars-gate'].textContent=gate;
    }
  }
  ui.wing.onclick=()=>{
    const {survey,station,player}=s;
    if (!station?.wingAnchor || !survey || s.approach) return;
    if (survey.navigate==='wing') survey.navigate=false;
    else if (siteDistance(player,station.wingAnchor)<7.5) {
      ui.notice.textContent=wingNames[station.archetype]+' · '+(ledger.persistent?'已记录':'仅本次会话有效');
    } else {
      survey.navigate='wing';
      ui.notice.textContent='';
    }
    renderSurvey();
    ui.wing.blur();
  };
  function interact(action) {
    if (s.view!=='surface' || s.approach || chamber) return;
    const field=s.survey, prev=field.step;
    if (field.navigate==='wing' || field.navigate==='ship' || field.navigate===MARS_AIRLOCK_ROUTE) field.navigate=false;
    const result=surveyAction(field,s.player,action,(id,kind,name)=>ledger.discover({
      id,kind,name,context:{world:s.surfaceTarget.name,site:s.surfaceTarget.id},
    }));
    if (result==='board') return act();
    if (prev!==field.step) {
      ledger.updateQuest('aurora:'+s.surfaceTarget.id,{
        stage:'step-'+field.step, progress:field.step/4, completed:field.step===4,
      });
      s.motion.gesture=prev===0?'scan':'sample';
      s.motion.gestureTime=0;
      atlas.triggerScanPulse(s.player.x,s.player.z);
      ui.notice.textContent=field.step+'/4 · '+(ledger.persistent?'已保存到本地':'仅本次会话有效');
    }
    renderSurvey();
  }
  ui.survey.onclick=e=>{
    interact(s.survey.syncing?'close':'use');
    if (e.detail) ui.survey.blur();
  };
  GLYPHS.forEach((glyph,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=glyph;
    button.onclick=()=>interact(i);
    ui.tune.append(button);
  });

  function selectBody(id) {
    solarFocus = s.scaleId===8 && id==='sol-star';
    target = system && members(system).find(item=>item.body.id===id);
    const primary = target?.parent ?? target?.body;
    s.selectedPlanet = s.scaleId===8 ? primary?.id ?? null : null;
    s.selectedSystemPlanet = s.scaleId===7 ? primary?.id ?? null : null;
    s.selectedMoon = target?.parent ? target.body.id : null;
    s.currentPlanetSpec = target?.body ?? null;
    useCamera();
    sync();
  }
  function setScale(id,bodyId,guided=false) {
    if(chamber)return;
    controls.reset();
    atlas.transfer=null;
    s.voyage=null;
    if (id===9) {
      if (solarFocus || (target && !canLand(target.body))) return sync();
      if (!target) setScale(8,'mars');
      beginApproach(-1);
      return;
    }
    remember();
    s.scaleId=id;
    s.view=id===7||id===8?'solar':'galaxy';
    s.player=pilot();
    s.surfaceTarget=s.survey=s.approach=s.orbitBody=s.marsAirlockSite=null;
    s.weatherMode='auto';
    if (id===5) galaxy ??= buildStarCatalog(s.seed,6200);
    s.galaxy=galaxy;
    system=id===7 ? sector : id===8 ? solarSystem : null;
    s.selectedSystemId=system?.id ?? null;
    s.systemSpec=id===7 ? sector : null;
    if (system) choices(ui.body,[['',system.name+' · 全景'],
      ...(id===8 ? [['sol-star','太阳 · 日冕']] : []),
      ...members(system).map(({body,parent})=>[body.id,(parent?'↳ ':'')+label(body)])]);
    if (!system && [4,5,10,6].includes(id)) choices(ui.body,[['','银河系航点'],
      ...[...MILKY_WAY_EXPLORE_MAP.values()].filter(pin=>pin.exploreId).map(pin=>[pin.id,pin.shortName])]);
    selectBody(bodyId);
    if (guided && !reduced) s.voyage={index:1};
  }
  function enterOrbit(fromPad=false) {
    s.marsAirlockSite=null;
    remember();
    controls.reset();
    const returning = fromPad && s.approach?.world ? marsReturnPose(s.player) : null;
    s.view='orbit';
    s.approach=null;
    s.survey=null;
    s.orbitBody=target.body;
    // Use the same horizon and camera handoff as the main atlas.
    s.player={...pilot(),pitch:-.06,camera:fromPad?'third':'first',flying:true,altitude:s.scaleId===8 ? flightProfile(flightWorld(target.body,Boolean(target.parent)))?.orbitKm ?? ORBIT_LEVEL : ORBIT_LEVEL,...returning};
    audio.portalCross();
    sync();
  }
  function beginApproach(direction) {
    if (s.approach?.manual) return;
    const body=target?.body;
    if (!canLand(body)) return;
    s.weatherMode='auto';
    s.marsAirlockSite=null;
    controls.reset();
    if (s.approach) {
      s.approach.direction=direction;
      s.approach.hold=false;
      s.approach.skip=false;
    } else {
      remember();
      const isMoon=Boolean(target.parent);
      const seed=s.seed+':'+body.id;
      s.surfaceTarget={...body,seed,isMoon,systemId:system?.id,procedural:s.scaleId===7,name:label(body),
        visualBody:body,gravityG:surfaceGravity(body,isMoon)};
      s.survey=createSurvey(s.surfaceTarget,new Set(ledger.state.discoveries.map(item=>item.id)));
      s.motion=createMotion();
      s.ground=(x,z)=>terrainHeight(x,z,seed);
      const look=direction>0 ? Math.atan2(Math.sin(s.player.yaw),Math.cos(s.player.yaw)) : 0;
      const world=flightWorld(s.surfaceTarget);
      const entryView=world && s.view==='orbit' ? captureEntryView(atlas,s.player) : null;
      const level=direction>0 ? 0 : ORBIT_LEVEL*(entryView?.fraction ?? 1);
      s.approach={direction,level,look,tilt:0,hold:false,align:direction>0,world,turn:0,entryView};
      s.player={...pilot(),pitch:0,flying:true,z:7,altitude:level,throttle:40,camera:entryView?.first?'first':'third'};
      s.view='surface';
    }
    audio.orbitalBurn();
    sync();
  }
  function openEarthHelm() {
    if (s.scaleId!==8 || target?.body.id!=='earth') return;
    if (!s.approach) {
      if (s.view==='surface' && (s.motion.airborne || siteDistance(s.player,s.survey.sites[0])>12)) {
        ui.notice.textContent='靠近登陆器后再登舰';
        return;
      }
      if (s.view!=='surface' && s.view!=='orbit') return;
      beginApproach(s.view==='orbit' ? -1 : 1);
    }
    if (takeEarthHelm(s.approach)) sync();
  }
  function act() {
    if(chamber)return useMarsChamber();
    if (s.view==='surface') {
      if (s.approach?.manual) {
        if (earthHelmStatus(s.approach).contact) {
          delete s.approach.manual;
          s.approach.direction=-1;
          s.approach.skip=true;
        }
        return;
      }
      if (s.approach) return beginApproach(-s.approach.direction);
      const field=s.survey;
      if (field.navigate==='ship') field.navigate=false;
      else if (!s.motion.airborne && siteDistance(s.player,field.sites[0])<=6.5) return beginApproach(1);
      else {
        field.syncing=false;
        field.navigate='ship';
        ui.notice.textContent='';
      }
      renderSurvey();
    }
    else if (s.view==='orbit') beginApproach(-1);
    else if (solarFocus) { remember(); selectBody(null); }
    else if (s.view==='solar') {
      if (target) enterOrbit();
      else selectBody(system.planets[0]?.id);
    } else if ([5,10].includes(s.scaleId) && s.selectedSystemId && getStarSystemPreset(atlasSystemId(s.selectedSystemId))) {
      const id=atlasSystemId(s.selectedSystemId);
      openDestination({scale:id==='sol'?8:7,systemId:id});
    } else if (s.scaleId===6) {
      const id=s.selectedSystemId;
      const preset=getStarSystemPreset(id);
      if (id==='sol') openDestination({scale:8,systemId:'sol'});
      else if (preset && !preset.isSol) openDestination({scale:7,systemId:id});
      else ui.detail.textContent=id ? '该恒星暂无目录全景，请选择图谱目录系统' : '请先选择邻近恒星';
    } else if (s.scaleId===10 && s.selectedSystemId==='local-bubble') {
      openDestination({scale:8,systemId:'sol'});
    } else setScale(scales[scales.findIndex(([id])=>id===s.scaleId)+1][0],null,true);
  }
  function pick(x,y) {
    if (s.view==='surface'||s.view==='orbit') return;
    const id=labels.labelAt(x,y);
    const hit=id ? {id,type:id==='homeport-ring'?'homeport':undefined} : atlas.hitTest(x,y,{notify:false});
    if (!hit) return;
    if (hit.type==='homeport' && ship.currentSystemId==='imperial-core') {
      if (ship.carrierAtBerth) { ui.detail.textContent='回到星舰离港后即可飞往巨环'; return; }
      close();
      ship.warpToWonder('homeport-ring');
    } else if (system && members(system).some(t=>t.body.id===hit.id)) {
      remember();selectBody(hit.id);
    } else if (s.view==='galaxy' && hit.id==='sol') setScale(8);
    else if (s.view==='galaxy') {
      s.selectedSystemId=hit.id;
      sync();
      showMapSelection(hit);
    }
  }
  function showMapSelection(destination) {
    const lm=s.scaleId===10 && ORION_ARM_LANDMARKS.find(item=>item.id===s.selectedSystemId);
    const flight=locateFlightSystem(s.selectedSystemId,5,ORION_ARM_LANDMARKS);
    const pin=MILKY_WAY_EXPLORE_MAP.get(flight?.systemId ?? s.selectedSystemId);
    ui.title.textContent=lm?.label ?? pin?.name ?? destination.name ?? s.selectedSystemId;
    ui.detail.textContent=lm?.sub ?? pin?.desc ?? destination.subtitle ?? '';
    if (pin) ui.action.textContent=pin.id==='sol' ? '进入太阳系' : '进入恒星系';
    else if (s.scaleId===10 && s.selectedSystemId==='local-bubble') ui.action.textContent='进入太阳系';
  }
  function turn(dx,dy) {
    if (!dx && !dy) return;
    if(chamber){chamber.yaw-=dx;chamber.pitch=clamp(chamber.pitch-dy,-.86,.86);return;}
    if (!active) { ship.steerShip(dx*160,dy*160,false); return; }
    if (s.approach) {
      s.approach.align=false;
      s.approach.look-=dx; s.approach.tilt=clamp(s.approach.tilt+dy,-.65,.65);
    } else if (s.view==='orbit'||s.view==='surface') {
      s.player.yaw-=dx; s.player.pitch=clamp(s.player.pitch-dy,-1.35,1.35);
    } else {
      const a=atlas.orbitAngles();
      s.observation.yaw=(s.observation.yaw ?? a.yaw)-dx;
      s.observation.pitch=clamp((s.observation.pitch ?? a.pitch)+dy,-1.25,1.25);
    }
  }
  function zoom(factor) {
    if (s.view==='surface'||s.view==='orbit'||factor===1) return;
    s.observation.zoom=clamp(s.observation.zoom*factor,...observationZoomLimits(s));
  }
  function close() {
    if (!active) return;
    if(chamber)return endChamber({message:'已结束体验，返回原地表位置。'});
    remember();controls.reset();
    active=ship.sessionSuspended=false;
    s.weatherMode='auto';
    venusObservation.sync(null);
    root.hidden=true;
    document.body.classList.remove('session-active');
    restore(renderer,savedRenderer);
    if (ship.cameraMode==='system') ship.setCameraMode('chase');
    labels.updateLabels([]);
    ship.resize();ship.clock.getDelta();
    open.focus({preventScroll:true});
  }
  function toggle(bodyId,fromAtlas=false) {
    if (active) return close();
    if (ship.warpState!=='idle'||ship.intraWarp?.active||ship.undockState?.active||ship.homeportArrival) return;
    stopTour();
    controls.reset();
    active=ship.sessionSuspended=true;
    savedRenderer=cameraSettings(renderer);
    restore(renderer,settings);
    document.body.classList.add('session-active');
    root.hidden=false;
    atlas.resize();
    atlas.frameReady=false;
    const changed=sectorId!==ship.currentSystemId;
    if (changed) {
      sectorId=ship.currentSystemId;
      const id=!opened && initial?.scaleId===7 ? initial.selectedSystemId : sectorId;
      sector=id?.startsWith('flight-') ? getAtlasSystem(id) : sectorSystem(current(),atlasSystemId(id ?? sectorId));
    }
    // In-flight context takes precedence over the atlas view that originally
    // launched the ship. Reopening at the same body preserves a surface walk.
    const anchor=typeof bodyId==='string' ? bodyId : ship.skyPass?.id ?? ship.lockedWonderId;
    const local=!fromAtlas && current().wonders.find(w=>w.id===anchor && w.planetType);
    if (local && (local.id!==boardedFrom || changed || typeof bodyId==='string')) {
      if (!members(sector).some(m=>m.body.id===local.id)) sector=sectorSystem(current());
      setScale(7,local.id);
    } else if (!opened && initial) {
      setScale(initial.scaleId,initial.selectedMoon ?? initial.selectedPlanet ?? initial.selectedSystemPlanet);
      s.observation={...initial.observation};
      if (s.view==='galaxy') s.selectedSystemId=initial.selectedSystemId;
    } else if (!opened || changed) {
      setScale(7,ship.lockedWonderId);
    }
    boardedFrom=local?.id ?? null;
    opened=true;
    last=performance.now();
    sync();
    root.querySelector('.session-sky').focus({preventScroll:true});
  }

  function openDestination(destination) {
    if (!destination || chamber) return false;
    const { scale, bodyId, moonId, landmarkId } = destination;
    const systemId = destination.systemId ?? (scale===7 ? atlasSystemId(ship.currentSystemId) : null);
    if (!scales.some(([id])=>id===scale)) return false;
    const preset = scale===7 ? (systemId?.startsWith('flight-') ? getAtlasSystem(systemId) : getStarSystemPreset(systemId)) : null;
    if (scale===7 && (!preset || preset.isSol)) return false;
    if ((scale===8 || scale===9) && systemId && systemId!=='sol') return false;
    const spec = scale===7 ? preset : scale===8 || scale===9 ? solarSystem : null;
    if (bodyId || moonId) {
      if (!spec || !members(spec).some(({body,parent})=>moonId
        ? body.id===moonId && parent?.id===bodyId
        : body.id===bodyId && !parent)) return false;
    }
    if (scale===9 && !canLand(members(solarSystem).find(({body})=>body.id===(bodyId ?? 'earth'))?.body)) return false;
    if (!active) toggle();
    if (!active) return false;
    if (scale===7) sector=preset;
    if (scale===9) {
      setScale(8,moonId ?? bodyId ?? 'earth');
      beginApproach(-1);
      if (s.approach) s.approach.skip=true;
    } else {
      setScale(scale,moonId ?? bodyId);
      if (s.view==='galaxy' && [5,6,10].includes(scale)) {
        s.selectedSystemId=landmarkId ?? systemId ?? null;
      }
    }
    sync();
    if (s.view==='galaxy' && s.selectedSystemId) {
      showMapSelection(destination);
    }
    root.querySelector('.session-sky').focus({preventScroll:true});
    return true;
  }

  const controls=connectSessionInput({root,active:()=>active,toggle,turn,zoom,pick,act,resetFlight,
    takeOver:code=>{
      if (s.view!=='solar' && s.view!=='galaxy') return false;
      if (code==='Digit1' || (code==='KeyW' && s.scaleId===7 && !target
          && atlasSystemId(system?.id)===atlasSystemId(ship.currentSystemId))) {
        close();
        ship.setCameraMode('chase');
        return true;
      }
      return false;
    },
    move:code=>{
      if (code==='KeyM') openEarthHelm();
      if (code==='KeyP' && s.approach?.manual) ui.hold.click();
      if(chamber)return;
      if ((s.view==='galaxy'||s.view==='solar') && (code==='Digit2'||code==='Digit3')) {
        const pin=locateFlightSystem(s.selectedSystemId,5,ORION_ARM_LANDMARKS);
        if (code==='Digit3') openDestination(pin ?? {scale:5});
        else if (s.selectedSystemId==='sol' || s.selectedSystemId==='local-bubble') setScale(8);
        else if (getStarSystemPreset(atlasSystemId(s.selectedSystemId))) {
          openDestination({scale:7,systemId:atlasSystemId(s.selectedSystemId)});
        } else ship.openAtlasScale('system');
        return;
      }
      if ((s.view==='orbit'||s.approach) && code==='KeyV') toggleOrbitCamera();
      else if (s.view==='surface'&&!s.approach) queueMove(s.motion,code);
    }});
  ui.weather.onchange=()=>{
    chooseMarsWeather(s,ui.weather.value,previewMarsWeather,active);
    ui.weather.value=s.weatherMode;
    ui.weather.blur();
  };
  ui.camera.onclick=()=>{toggleOrbitCamera();ui.camera.blur();};
  open.onclick=()=>toggle();
  ui.sail.onclick=()=>{
    const id=ui.sail.dataset.body;
    if (!id || ui.sail.hidden) return;
    if (ship.carrierAtBerth) { ui.notice.textContent='请先返回星舰并离港'; return; }
    close();
    if (ship.skyPass?.id===id) ship.setCameraMode('chase');
    else if (!drift(id)) { toggle(id); ui.notice.textContent='当前无法跃迁，请返回星舰再试。'; }
  };
  ui.return.onclick=close;
  ui.scale.onchange=()=>{
    const next=Number(ui.scale.value);
    const id=atlasSystemId(s.selectedSystemId);
    const location=locateFlightSystem(id,next,ORION_ARM_LANDMARKS);
    if (location?.scale===next) openDestination(location);
    else if (next===7 && id!=='sol' && getStarSystemPreset(id)) openDestination({scale:7,systemId:id});
    else setScale(next);
    ui.scale.blur();
  };
  ui.body.onchange=()=>{
    if (s.view==='galaxy') {
      const location=locateFlightSystem(ui.body.value,s.scaleId,ORION_ARM_LANDMARKS);
      if (location) openDestination(location);
      else setScale(s.scaleId);
    } else {remember();selectBody(ui.body.value);}
    ui.body.blur();
  };
  ui.route.onchange=()=>{
    const id=ui.route.value;
    if (!id) return;
    if (id==='chart') { close(); openChart(); return; }
    if (id!==ship.currentSystemId && ship.carrierAtBerth) {
      ui.route.value='';
      ui.detail.textContent='请先返回星舰并离港，再进行跃迁';
      return;
    }
    close();
    if (id!==ship.currentSystemId) ship.startWarp(id);
  };
  ui.action.onclick=()=>{act();ui.action.blur();};
  ui['earth-helm'].onclick=()=>{openEarthHelm();ui['earth-helm'].blur();};
  ui.sun.onclick=()=>{
    s.sunPreset=({auto:'day',day:'dusk',dusk:'night',night:'auto'})[s.sunPreset] ?? 'day';
    ui.sun.blur();
  };
  ui.hold.onclick=()=>{
    if (!s.approach) return;
    s.approach.hold=!s.approach.hold;
    sync();
    ui.hold.blur();
  };
  ui.skip.onclick=()=>{
    if (s.approach) s.approach.skip=true;
    ui.skip.blur();
  };
  ui.rate.onchange=()=>{ship.setTimeScale(Number(ui.rate.value));ui.rate.blur();};
  ui.lines.onclick=()=>{s.orbitLines=!s.orbitLines;sync();};
  ui.sound.onclick=()=>{audio.toggle();syncAudio();};
  ui.volume.oninput=()=>audio.setVolume(Number(ui.volume.value)/100);
  ui.volume.onchange=()=>ui.volume.blur();
  window.addEventListener('resize',()=>{if(active)atlas.resize();});
  window.addEventListener('pagehide',e=>{
    if (e.persisted) return;
    dropChamberVisual(chamberVisual);
    for (const composer of [ship.composer,atlas.bloomComposer]) {
      composer?.passes.forEach(pass=>pass.dispose?.());
      composer?.dispose();
    }
    audio.ctx?.close();
    atlas.dispose();
  });


  function updateSurface(dt,held,elapsed) {
    const p=s.player;
    s.surfaceDelta=dt;
    if (s.approach) {
      const route=s.approach;
      if (route.manual) {
        stepEarthHelm(route,p,dt,held,s.ground);
        updateEarthFlightDisplay(root,route.manual,s.reduceEffects || s.userReducedMotion);
        const status=earthHelmStatus(route);
        ui.action.disabled=!status.contact;
        const text=(route.hold?'悬停':'自由飞行')+' · '+status.text+
          (status.turning?' · A/D 转弯 · Space/Z 俯仰 · Shift 加力 · S 减速':' · W 推进 · A/D 横移 · Space/Z 升降');
        if (text!==lastLabel) ui.detail.textContent=lastLabel=text;
        return;
      }
      if (route.align) route.look*=Math.exp(-dt*1.65);
      const throttleInput=Number(held.has('KeyW'))-Number(held.has('KeyS'));
      p.throttle=clamp(p.throttle+45*dt*throttleInput,0,100);
      // Build the destination once before resolving an immediate landing.
      if (route.skip && atlas.view==='surface') route.level=route.direction>0?ORBIT_LEVEL:0;
      else advanceApproach(route,elapsed,.6+p.throttle/100);
      p.altitude=route.level;
      const stage=approachLabel(route.level,atlas.data?.biome?.airless,route.direction,
        route.world==='mars' ? 'dust' : atlas.data?.approach?.medium, route.world);
      const fraction=route.level/ORBIT_LEVEL;
      const progress=Math.floor(100*(route.direction>0?fraction:1-fraction));
      const hint=ui.throttle.hidden?'W/S':'＋/−';
      const reading=route.world ? flightReadout(route.level,ORBIT_LEVEL,route) : progress+'%';
      const turning=route.world && route.turn>0 && route.turn<1;
      const text=(route.hold?'悬停 · ':turning?'转向 · ':'')+stage+' '+reading+' · '+hint+' 油门 '+Math.round(p.throttle)+'%';
      if (text!==lastLabel) ui.detail.textContent=lastLabel=text;
      if (route.direction>0 && route.level>=ORBIT_LEVEL) enterOrbit(true);
      else if (route.direction<0 && route.level<=0) {
        s.approach=null;
        ledger.visit(s.surfaceTarget.id);
        if (s.scaleId===7 && current().wonders.some(w=>w.id===s.surfaceTarget.id)) {
          ledger.discover({id:'landing:'+s.surfaceTarget.id,kind:'着陆',name:label(s.surfaceTarget),
            context:{driftBody:s.surfaceTarget.id,driftSystem:ship.currentSystemId,world:label(s.surfaceTarget)}});
        }
        s.player={...pilot(),yaw:route.look,pitch:route.tilt};
        s.station=atlas.getSurfaceStationInfo();
        s.marsAirlockSite=marsAirlockSite(s.surfaceTarget,s.station,s.ground);
        if(s.marsAirlockSite&&!atlas.scene.getObjectByName('Mars EVA transfer stop / painted perimeter')){
          atlas.scene.add(marsAirlockGroundCue(s.marsAirlockSite,s.ground));
        }
        s.survey.wingAnchor=s.station?.wingAnchor;
        s.wingId=s.station ? 'station-wing:'+s.surfaceTarget.id+':'+s.station.archetype : null;
        s.wingKnown=ledger.state.discoveries.some(item=>item.id===s.wingId);
        sync();
      }
    } else {
      if (walkSurface(s,held,dt,reduced,atlas.getSurfaceObstacles() ?? [],s.station)) {
        beginApproach(1);
        return;
      }
      if (!s.wingKnown && s.station?.wingAnchor && siteDistance(p,s.station.wingAnchor)<7.5) {
        const archetype=s.station.archetype;
        const name=wingNames[archetype];
        s.wingKnown=ledger.discover({id:s.wingId,kind:'设施',name,
          context:{world:s.surfaceTarget.name,archetype}});
        if (s.wingKnown) ui.notice.textContent='发现 '+name+(ledger.persistent?'':' · 仅本次会话有效');
      }
      renderSurvey();
    }
  }
  function update(dt,held,elapsed) {
    const x=Number(held.has('KeyD'))-Number(held.has('KeyA'));
    const z=Number(held.has('KeyS'))-Number(held.has('KeyW'));
    if (s.view==='surface') updateSurface(dt,held,elapsed);
    else if (s.view==='orbit') {
      const p=s.player;
      const vertical=dt*22*(Number(held.has('Space'))-Number(held.has('KeyZ')));
      const stage=atlas.data?.grandOrbit;
      if(stage?.scale.flightWorld) moveFlightOrbit(stage,p,-z*34*dt,x*34*dt,vertical);
      else {
        p.x+=dt*34*(Math.cos(p.yaw)*x+Math.sin(p.yaw)*z);
        p.z+=dt*34*(Math.cos(p.yaw)*z-Math.sin(p.yaw)*x);
        p.orbitY+=vertical;
      }
      p.flightSpeed=-z*34;
    } else {turn(dt*x,0);zoom(Math.exp(-dt*z));}
    s.timeScale=ship.timeScale;
    atlas.setState(s);
    venusObservation.sync(atlas);
    // A solar close-up needs a narrower lens. Keep orbital distances intact
    // and restore the normal lens before rendering another target.
    const focusSun = solarFocus && atlas.scale===8 && atlas.view==='solar';
    if (atlas.data?.sunGlint) atlas.data.sunGlint.visible=!focusSun;
    const lens = focusSun ? 2.35 : 1;
    if (atlas.camera.zoom!==lens) {
      atlas.camera.zoom=lens;
      atlas.camera.updateProjectionMatrix();
    }
    atlas.update(dt,{animateGalaxy:!reduced,galaxySeconds:dt});
    labels.updateLabels((s.view==='solar' || s.view==='galaxy') && s.orbitLines && !solarFocus
      ? atlas.getProjectedOverlays(s).labels : []);
    if (!atlas.transfer) s.voyage=null;
  }
  return {
    openDestination, close,
    join:()=>{if (!active && initial) toggle(null,true);},
    openBody:id=>{if (!active) toggle(id);},
    status:()=>({ active, scale:s.view==='surface'?9:s.scaleId, view:active?s.view:'explore', body:selectedId(),
      sameRenderer:ship.renderer===atlas.renderer, system:ship.currentSystemId, atlasSystem:s.selectedSystemId, timeScale:ship.timeScale,
      approach:s.approach?.level, flightHeight:s.approach?.manual?.height, camera:s.view==='orbit'||s.approach?s.player.camera:undefined,
      biome:s.view==='surface'?atlas.data?.biome?.name:undefined,
      surveyStep:s.survey?.step, player:[s.player.x,s.player.z], frames:atlas.diagnostics.renderCount,
      marsChamber:chamber ? {phase:chamber.phase,pos:[chamber.x,chamber.z],inspected:chamber.inspected} : null,
      surface:s.view==='surface' && !s.approach ? {
        station:s.station?.archetype, wildlife:s.station?.wildlifeKinds, wingKnown:s.wingKnown,
        route:s.survey.navigate, blocked:s.motion.blocked, speed:s.motion.speed, jumping:s.motion.airborne,
        clearance:s.player.jetpackHeight, yaw:s.player.yaw, energy:s.motion.energy,
      } : null,
      audio:audio.enabled,volume:audio.volume, observation:{...s.observation},flightTime:atlas.solarTime }),
    frame(input) {
      // The corridor has its own long-frame cap. Keep the smaller physics
      // step for walking so slow frames cannot carry a player through walls.
      const now=performance.now(),elapsed=(now-last)/1000,dt=clamp(elapsed,0,.1);
      last=now;
      const held=controls.poll(dt);
      // Keep the orbital clock running through scale changes. updateSolar
      // advances it internally (capped at 40×), so only supply the remainder.
      const nextTime=atlas.solarTime+dt*ship.timeScale;
      if (active) {
        try {
          if(chamber){
            if(stepMarsChamber(chamber,held,dt))endChamber({message:'回程循环完成 · 已返回原地表位置。'});
            else{chamberVisual.draw(renderer,chamber);syncChamber();}
          } else update(dt,held,elapsed);
          atlas.solarTime=nextTime;
          return true;
        } catch (error) {
          console.error('Atlas session',error);
          if(chamber){endChamber({message:'接驳已中止，返回原地表。'});return true;}
          close();
        }
      }
      atlas.solarTime=nextTime;
      if (!held.size) ship.update(input);
      else {
        Object.assign(heldInput,input);
        for (const [code,action] of Object.entries({KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',Space:'up',KeyZ:'down'})) {
          heldInput[action]=input[action]||held.has(code);
        }
        ship.update(heldInput);
      }
      if (ship.arrivalOverview && !ship.sysIntro.active && ship.warpState==='idle') {
        ship.arrivalOverview=false;
        // Preserve the last cinematic frame across the change of coordinate
        // systems. Only sample once, while the WebGL buffer is still valid.
        const snapshot=!reduced && document.createElement('canvas');
        if (snapshot) {
          snapshot.width=renderer.domElement.width;
          snapshot.height=renderer.domElement.height;
          snapshot.getContext('2d')?.drawImage(renderer.domElement,0,0);
        }
        if (ship.openAtlasScale('system') && snapshot) {
          snapshot.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
          root.prepend(snapshot);
          requestAnimationFrame(()=>{
            snapshot.animate([{opacity:1},{opacity:0}],{duration:620,easing:'ease-in-out'})
              .finished.finally(()=>snapshot.remove());
          });
        }
      }
      return false;
    },
  };
}
