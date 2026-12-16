import {BANDS,BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,exact} from './model.js';
const mounted=new WeakMap();
function el(doc,k,txt){const e=doc.createElement(k);if(txt)e.textContent=txt;return e;}
function button(doc,k,v,txt,fn){const b=el(doc,'button',txt);b.type='button';b.dataset[k]=v;b.addEventListener('click',fn);return b;}
function style(doc){
 if(doc.getElementById('outer-azure-style'))return;
 const s=el(doc,'style',`
  [data-outer-azure]{position:fixed;z-index:28;box-sizing:border-box;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(720px,calc(100% - 16px));padding:8px 11px;background:#101b2bdd;color:#e5f0ff;border:1px solid #7398bc;border-radius:11px;font:13px/1.38 system-ui,sans-serif}
  [data-outer-azure] :is(header,section){display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 6px}
  [data-outer-azure] header strong{flex:1;color:#e2f0ff;font-size:14px}
  [data-outer-azure] section small{width:42px;color:#a9bdcf}
  [data-outer-azure] button{background:#1b314b;border:1px solid #6d8db0;border-radius:6px;min-height:31px;padding:4px 8px;font:inherit;color:#e8f1fa}
  [data-outer-azure] button[aria-pressed=true]{background:#284c72;border-color:#b9defd}
  [data-outer-azure] button:focus-visible{outline:2px solid #d4edff;outline-offset:1px}
  [data-outer-azure] output{display:block;color:#bfe0f7;margin-bottom:3px}
  [data-outer-azure] details{font-size:12px;color:#acbed0;margin-top:5px}
  [data-outer-azure] p{margin:6px 1px}
  [data-outer-azure] a{color:#b1daf5;display:inline-block;margin-right:11px}
  [data-outer-azure][data-quiet=true]{width:auto;bottom:11px;right:11px;left:auto;transform:none;background:none;border:0;padding:0}
  [data-outer-azure][data-quiet=true] header{margin:0}
  [data-outer-azure][data-quiet=true] :is(strong,section,details,output,[data-az-play],[data-az-exit]){display:none}
  body:has([data-outer-azure]) :is(#cinematic-dive-hud,.scan-toast){display:none!important}
  body:has([data-outer-azure][data-quiet=true]) :is(#ribbon-settings,.bridge-topbar,.bridge-controls,.overview-mode-chip,.space-markers,.colony-panel){display:none!important}
  @media(max-width:570px){[data-outer-azure] button{min-height:40px;padding:4px 7px}}
 `);
 s.id='outer-azure-style';doc.head.append(s);
}
export function syncOuterAzure(doc,scene,reset){
 const d=scene.wonderDive,old=mounted.get(doc);
 const match=d?.active&&d.systemId===SYSTEM&&scene.currentSystemId===SYSTEM&&d.bodyId===ID;
 if(old&&(!match||old.d!==d)){
   const focused=old.panel.contains(doc.activeElement);
   old.optics.setBand('visible');old.panel.remove();mounted.delete(doc);
   if(focused)doc.defaultView?.requestAnimationFrame(()=>{
     const b=doc.getElementById('btn-colony');
     if(!scene.wonderDive?.active&&doc.activeElement===doc.body&&b?.getClientRects().length&&doc.defaultView.getComputedStyle(b).visibility==='visible')
       b.focus({preventScroll:true});
   });
 }
 if(!match||old?.d===d)return;
 const it=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec)),os=it?.mesh?.userData.outerAzure;
 if(!os)return;
 style(doc);os.setBand('visible');
 const panel=el(doc,'aside'),head=el(doc,'header'),look=el(doc,'section'),bands=el(doc,'section'),out=el(doc,'output');
 panel.dataset.outerAzure=ID;panel.dataset.quiet='false';panel.setAttribute('aria-label','外缘蔚蓝 · 同一大气的波段对照');
 out.dataset.azReadout='visible';out.setAttribute('aria-live','polite');
 const details=el(doc,'details');
 details.append(el(doc,'summary','虚构天体 · 查看海王星观测与模型边界'),el(doc,'p',BOUNDARY));
 for(const [txt,link] of SOURCES){const a=el(doc,'a',txt);a.href=link;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 let view='motion',band='visible';
 const update=()=>{
  panel.dataset.view=view;panel.dataset.band=band;
  out.dataset.azReadout=band;out.textContent=BANDS[band].detail;
  for(const b of look.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.azView===view));
  for(const b of bands.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.azBand===band));
  play.textContent=d.paused?'继续飞近':'暂停飞近';
 };
 const play=button(doc,'azPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';update();});
 const exit=button(doc,'azExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=button(doc,'azQuiet','1','清爽取景',()=>{
  const on=panel.dataset.quiet!=='true';panel.dataset.quiet=String(on);d.outerAzureQuiet=on;
  quiet.textContent=on?'显示观测':'清爽取景';quiet.setAttribute('aria-expanded',String(!on));
 });
 quiet.setAttribute('aria-expanded','true');
 head.append(el(doc,'strong','外缘蔚蓝 / 云层与暗涡'),play,exit,quiet);
 look.append(el(doc,'small','机位'));
 for(const [v,[u,text]] of Object.entries(VIEWS))
  look.append(button(doc,'azView',v,text,()=>{reset();d.u=u;d.paused=true;view=v;update();}));
 bands.append(el(doc,'small','波段'));
 for(const [k,b] of Object.entries(BANDS))bands.append(button(doc,'azBand',k,b.label,()=>{if(os.setBand(k)){band=k;update();}}));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(head,look,bands,out,details);doc.body.append(panel);mounted.set(doc,{d,optics:os,panel});update();
}
