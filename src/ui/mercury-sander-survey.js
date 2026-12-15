import * as THREE from 'three';
import {runMercuryAssetWorker} from '../scene/mercury-pds-worker.js';
import {stageSanderSurvey,SANDER_VIEWS} from '../scene/mercury-sander-study.js';

const sourceUrl='https://planetarydata.jpl.nasa.gov/img/data/messenger/MDIS/MDIS/messdem_1001/DEM/REGIONAL/IMG/';
const css=`
.atlas-sander-dialog{padding:0;width:min(920px,calc(100% - 2rem));max-height:calc(100dvh - 2rem);overflow:auto;
 border:1px solid #67818c;color:#f4f3ed;background:#101619;font:14px system-ui,sans-serif;border-radius:15px;box-shadow:0 22px 110px #000d}
.atlas-sander-dialog::backdrop{background:#080b10cf}
.atlas-sander-dialog header,.atlas-sander-dialog footer{padding:1rem 1.2rem}
.atlas-sander-dialog header{display:flex;gap:1rem;align-items:center;justify-content:space-between}
.atlas-sander-dialog h2{font-size:1.35rem;margin:.28rem 0 0}
.atlas-sander-dialog .eyebrow{color:#a9dbdf;letter-spacing:.08em}
.atlas-sander-dialog .surveyStage{position:relative;width:100%;height:min(55vh,520px);min-height:195px;background:#080a0d;overflow:hidden}
.atlas-sander-dialog .surveyStage canvas{display:block;width:100%;height:100%}
.atlas-sander-dialog .surveyStatus{position:absolute;inset:0;display:grid;place-items:center;padding:1.5rem;text-align:center;margin:0}
.atlas-sander-dialog .surveyStatus[hidden]{display:none}
.atlas-sander-dialog .surveyBar{display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:.6rem}
.atlas-sander-dialog button{font:inherit;color:#e9f7f6;background:#1a272d;border:1px solid #597481;padding:.56rem .74rem;border-radius:.45rem}
.atlas-sander-dialog button:not(:disabled){cursor:pointer}
.atlas-sander-dialog button:focus-visible,.atlas-sander-dialog a:focus-visible{outline:2px solid #9ce7ec}
.atlas-sander-dialog button[aria-pressed=true]{background:#31515b;border-color:#8ac7c8}
.atlas-sander-dialog button:disabled{opacity:.5}
.atlas-sander-dialog .surveyNote{margin:.35rem 0;color:#c0cfd1;font-size:.86rem;line-height:1.55}
.atlas-sander-dialog a{color:#b7eef0}
`;

export function openMercurySanderSurvey({mayStayOpen,onClose,loadTile=()=>import('../scene/mercury-sander-tile.js')}={}){
  const dialog=document.createElement('dialog');
  dialog.className='atlas-sander-dialog';
  dialog.setAttribute('aria-labelledby','atlas-sander-title');
  dialog.innerHTML=`<style>${css}</style>
  <header><div><small class="eyebrow">水星 · 低空测绘 · MESSENGER / MDIS</small><h2 id="atlas-sander-title">桑德坑 · 真实地形测绘</h2></div><button type="button" class="surveyClose" autofocus>返回近轨</button></header>
  <div class="surveyStage"><p class="surveyStatus" role="status">正在载入独立的测绘数据…</p></div>
  <footer><div class="surveyBar" aria-label="观测视角">
    ${Object.entries(SANDER_VIEWS).map(([key,p])=>`<button type="button" data-sander-view="${key}" aria-pressed="${key==='oblique'}" disabled>${p.label}</button>`).join('')}
  </div><p class="surveyNote">地形来自 160 米/像元立体测高，明暗参考独立正射影像。视角与受光可变，不是探测器实拍；微型洼地的单体深度不由此网格推定。</p>
  <p class="surveyNote">资料：<a href="${sourceUrl}" target="_blank" rel="noopener noreferrer">NASA PDS / MESSENGER / ASU，SANDR18 V06 ↗</a></p></footer>`;
  const stage=dialog.querySelector('.surveyStage');
  const status=dialog.querySelector('.surveyStatus');
  const switches=Array.from(dialog.querySelectorAll('[data-sander-view]'));
  const restoreFocus=document.activeElement;
  let active=true,ticket,renderer,study,resize,frame,meshBuild,mode='oblique';
  const cleanupViewport=()=>{
    if(frame!=null) cancelAnimationFrame(frame);
    frame=null;
    meshBuild=null;
    resize?.disconnect();
    resize=null;
    renderer?.domElement.removeEventListener('webglcontextlost',lost);
    renderer?.domElement.remove();
    study?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    study=null;
    renderer=null;
  };
  function lost(event){
    event.preventDefault();
    fallback();
  }
  function fallback(){
    if(!active)return;
    cleanupViewport();
    for(const el of switches) el.disabled=true;
    status.hidden=false;
    status.textContent='测绘数据或图形环境暂不可用，返回近轨不会影响飞行进度。';
  }
  function close(){
    if(!active)return;
    active=false;
    ticket?.abort();
    cleanupViewport();
    dialog.remove();
    if(restoreFocus?.isConnected && !restoreFocus.hidden) restoreFocus.focus({preventScroll:true});
    onClose?.();
  }
  function draw(){
    frame=null;
    if(!active || !renderer||!study)return;
    if(mayStayOpen && !mayStayOpen()){close();return;}
    const width=stage.clientWidth,height=stage.clientHeight;
    if(!width||!height)return;
    try {
      renderer.setSize(width,height,false);
      study.aim(mode,width/height);
      renderer.render(study.scene,study.camera);
    } catch {
      fallback();
    }
  }
  function queueDraw(){ if(active && frame==null) frame=requestAnimationFrame(draw); }
  dialog.querySelector('.surveyClose').addEventListener('click',close);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  // Local capture only: the underlying page won't interpret keys as flight controls.
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  for(const button of switches) button.addEventListener('click',()=>{
    mode=button.dataset.sanderView;
    for(const el of switches)el.setAttribute('aria-pressed',String(el===button));
    queueDraw();
  });
  document.body.append(dialog);
  try {
    dialog.showModal();
  } catch(e) {
    close();
    throw e;
  }
  let tile;
  ticket=runMercuryAssetWorker(async()=>{
    tile=await loadTile();
    return tile.surveyTile;
  });
  function workViewport(){
    frame=null;
    if(!active)return;
    if(mayStayOpen && !mayStayOpen()){close();return;}
    try{
      const deadline=performance.now()+2.5;
      let part;
      do {
        part=meshBuild.next();
        if(part.done)break;
      } while(performance.now()<deadline);
      if(!part.done){frame=requestAnimationFrame(workViewport);return;}
      meshBuild=null;
      study=part.value;
      renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,1.4));
      renderer.domElement.setAttribute('aria-label','桑德坑测绘视口');
      renderer.domElement.addEventListener('webglcontextlost',lost);
      stage.append(renderer.domElement);
      status.hidden=true;
      for(const el of switches) el.disabled=false;
      resize=new ResizeObserver(queueDraw);
      resize.observe(stage);
      draw();
    }catch{
      fallback();
    }
  }
  void ticket.promise.then(data=>{
    if(!active)return;
    if(mayStayOpen && !mayStayOpen()){close();return;}
    meshBuild=stageSanderSurvey(data,tile.surveyTile,tile.surveyMetadata);
    frame=requestAnimationFrame(workViewport);
  }).catch(fallback);
  return { close };
}
