import {exact,ID,SYSTEM,MODES,VIEWS,SOURCES,BOUNDARY,viewGain} from './model.js';
const open=new WeakMap();
function elm(d,k,text){const a=d.createElement(k);if(text)a.textContent=text;return a;}
function knob(d,key,value,text,fn){
 const b=elm(d,'button',text);b.type='button';b.dataset[key]=value;b.onclick=fn;return b;
}
function style(d){
 if(d.getElementById('carina-polar-css'))return;
 const s=elm(d,'style',`
 [data-carina-polar]{position:fixed;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:29;box-sizing:border-box;width:min(760px,calc(100% - 18px));padding:9px 12px;background:#0f1c2be8;color:#e4f2fb;border:1px solid #5f8ba5;border-radius:11px;font:13px/1.4 system-ui,sans-serif}
 [data-carina-polar] :is(header,section){display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:5px}
 [data-carina-polar] header strong{flex:1;font-size:14px;color:#d8eff3}
 [data-carina-polar] section small{width:42px;color:#a9bfce}
 [data-carina-polar] button{border:1px solid #6b8c9f;border-radius:6px;background:#19324a;color:#deeef7;font:inherit;padding:3px 8px;min-height:32px;touch-action:manipulation}
 [data-carina-polar] button[aria-pressed=true]{background:#2c5269;border-color:#b2e1ed}
 [data-carina-polar] :focus-visible{outline:2px solid #c4eaf1;outline-offset:2px}
 [data-carina-polar] output{display:block;color:#c5deec;padding:3px 0}
 [data-carina-polar] details{font-size:12px;color:#b3c6d3}
 [data-carina-polar] a{display:inline-block;color:#b5def4;margin-right:11px}
 [data-carina-polar] p{margin:5px 0}
 [data-carina-polar][data-quiet=true]{width:auto;left:auto;right:10px;bottom:10px;transform:none;padding:0;border:0;background:none}
 [data-carina-polar][data-quiet=true] header{margin:0}
 [data-carina-polar][data-quiet=true] :is(strong,section,details,output,[data-cp-play],[data-cp-exit]){display:none}
 body:has([data-carina-polar]) :is(#cinematic-dive-hud,.scan-toast){display:none!important}
 body:has([data-carina-polar][data-quiet=true]) :is(#ribbon-settings,.bridge-topbar,.bridge-controls,.overview-mode-chip,.space-markers,.colony-panel){display:none!important}
 @media(max-width:600px){[data-carina-polar] button{min-height:40px}}
 `);
 s.id='carina-polar-css';d.head.append(s);
}
export function syncCarinaPolar(d,scene,reset){
 const state=scene.wonderDive,old=open.get(d);
 const valid=state?.active&&scene.currentSystemId===SYSTEM&&state.systemId===SYSTEM&&state.bodyId===ID;
 if(old&&(!valid||old.state!==state)){
  old.model.setMode('natural');old.panel.remove();open.delete(d);
 }
 if(!valid||old?.state===state)return;
 const model=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh.userData.carinaPolar;
 if(!model)return;
 style(d);model.setMode('natural');
 const panel=elm(d,'aside'),head=elm(d,'header'),views=elm(d,'section'),modes=elm(d,'section'),read=elm(d,'output'),note=elm(d,'details');
 panel.dataset.carinaPolar=ID;panel.dataset.quiet='false';panel.setAttribute('aria-label','湛蓝远轨 · 南极云环与盘缘');
 read.setAttribute('aria-live','polite');
 note.append(elm(d,'summary','虚构天体 · 海王星南极的观测和模型边界'),elm(d,'p',BOUNDARY));
 for(const [label,url] of SOURCES){
  const l=elm(d,'a',label);l.href=url;l.target='_blank';l.rel='noopener noreferrer';note.append(l);
 }
 let view='motion';
 const sync=()=>{
  panel.dataset.view=view;panel.dataset.mode=model.mode;
  for(const b of views.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.cpView===view));
  for(const b of modes.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.cpMode===model.mode));
  read.dataset.cpReadout=model.mode;
  const v=Math.round(viewGain(.25,model.mode)*100);
  read.textContent=MODES[model.mode][1]+' · 示例：同样照明、与表面法线夹角约 76°，视角乘数 '+v+'%（仅模型）。';
  play.textContent=state.paused?'继续飞近':'暂停飞近';
 };
 const play=knob(d,'cpPlay','1','',()=>{reset();state.paused=!state.paused;if(!state.paused)view='motion';sync();});
 const leave=knob(d,'cpExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=knob(d,'cpQuiet','1','清爽取景',()=>{
   const q=panel.dataset.quiet!=='true';panel.dataset.quiet=String(q);state.carinaPolarQuiet=q;
   quiet.textContent=q?'显示观测':'清爽取景';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');head.append(elm(d,'strong','湛蓝远轨 / 南极云环'),play,leave,quiet);
 views.append(elm(d,'small','机位'));
 for(const [id,[u,txt]] of Object.entries(VIEWS))views.append(knob(d,'cpView',id,txt,()=>{
  reset();state.u=u;state.paused=true;view=id;sync();
 }));
 modes.append(elm(d,'small','视角'));
 for(const [id,[txt]] of Object.entries(MODES))modes.append(knob(d,'cpMode',id,txt,()=>{if(model.setMode(id))sync();}));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(head,views,modes,read,note);d.body.append(panel);open.set(d,{state,panel,model});sync();
}
