// Test boundary only: run the real Explore controller, input callbacks,
// station ground and walker without a browser GPU or an existing save.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { bindAtlasSession } from './atlas-session.js';
import { terrainHeight } from '../world-data.js';
import { createExpeditionStation } from '../scene/expedition-station.js';
import { getExpeditionBiome } from '../scene/surface-expedition.js';
import { createSurfaceObstacles } from '../aurora-motion.js';
import { createSurvey } from '../aurora-survey.js';

export function withExploreSurfaceProbe(search, exercise) {
  const nodes = new Map();
  const html = readFileSync(new URL('../../explore.html',import.meta.url),'utf8');
  let doc;
  class Element {
    constructor(attributes='') {
      this.hidden=/\bhidden\b/.test(attributes);
      this.value=''; this.children=[];
    }
    focus(){doc.activeElement=this;}
    blur(){doc.activeElement=null;}
    querySelector(selector) {
      if(selector==='.session-sky')return nodes.get('surface-canvas');
      const match=/^\[value="(.*)"\]$/.exec(selector);
      assert.ok(match,'Unexpected query in probe: '+selector);
      return this.children.find(option=>String(option.value)===match[1]);
    }
    querySelectorAll(){return [];}
    append(child){this.children.push(child);}
    replaceChildren(...children){this.children=children;}
    setAttribute(){}
    addEventListener(){}
    matches(){return false;}
  }
  for(const match of html.matchAll(/<[a-z][\w-]*\b([^<>]*?\bid="([^"]+)"[^<>]*)>/gi)){
    nodes.set(match[2],new Element(match[1].replace(/"[^"]*"/g,'""')));
  }
  const root=nodes.get('atlas-session');
  root.classList={add(){},remove(){}};
  nodes.set('surface-canvas',new Element());
  const ui=id=>nodes.get('session-'+id);
  const body={classList:{add(){},remove(){}}};
  doc={body,hidden:false,activeElement:null,createElement:()=>new Element(),
    getElementById:id=>nodes.get(id),addEventListener(){}};
  let time=0;
  const replacements={
    document:doc, window:{addEventListener(){}}, location:{search,hash:''}, matchMedia:()=>({matches:false}),
    Option:class{constructor(text,value){this.value=value;this.textContent=text;}},
    performance:{now:()=>time},
  };
  const saved=Object.fromEntries(Object.keys(replacements).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  try {
    for(const [key,value] of Object.entries(replacements)){
      Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
    }
    const seed='ATLAS-7:mars';
    const world={id:'mars',systemId:'sol',isMoon:false,procedural:false,seed};
    const biome=getExpeditionBiome(seed,true), ground=(x,z)=>terrainHeight(x,z,seed);
    const station=createExpeditionStation(seed,terrainHeight,biome,{mars:true}).userData;
    const obstacles=createSurfaceObstacles(ground,{stationAnchor:station.stationAnchor,
      stationObstacles:station.obstacles,sites:createSurvey(world,new Set()).sites,shipDocked:true});
    const renderer={autoClear:true,domElement:{clientWidth:960,clientHeight:600},
      shadowMap:{enabled:false},toneMappingExposure:1,getPixelRatio:()=>1,
      setPixelRatio(){},setRenderTarget(){},resetState(){},render(){},renderLists:{dispose(){}},
      getContext:()=>({isContextLost:()=>false})};
    const ship={renderer,clock:{getDelta(){}},warpState:'idle',currentSystemId:'imperial-core',timeScale:1,
      setTimeScale(){},resize(){},update(){},steerShip(){}};
    const ledger={state:{names:{},discoveries:[]},visit(){},discover(){return false;},updateQuest(){}};
    const atlas={renderer,scene:new T.Scene(),camera:new T.PerspectiveCamera(),view:'galaxy',scale:5,
      solarTime:0,data:{biome},diagnostics:{renderCount:0}, resize(){},
      getSurfaceStationInfo:()=>station,getSurfaceObstacles:()=>obstacles,
      setState(state){this.view=state.view;this.scale=state.scaleId;this.state=state;},
      update(){this.diagnostics.renderCount++;}};
    const audio={volume:1,orbitalBurn(){},portalCross(){}};
    const session=bindAtlasSession({host:{atlas,settings:{pixelRatio:1,exposure:1,shadows:false}},
      ship,ledger,audio,resetFlight(){},stopTour(){}});
    const frame=()=>{time+=50;session.frame({});};
    const until=(ready,label,limit=400)=>{
      for(let i=0;i<limit&&!ready();i++)frame();
      assert.ok(ready(),label);
    };
    const open=()=>nodes.get('btn-atlas-session').onclick();
    const click=id=>ui(id).onclick({detail:1});
    const select=(id,value)=>{ui(id).value=value;ui(id).onchange();};
    return exercise({control:ui,open,click,select,frame,until,status:session.status,
      weatherMode:()=>atlas.state?.weatherMode,approach:()=>atlas.state?.approach});
  } finally {
    for(const [key,descriptor] of Object.entries(saved)){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
}
