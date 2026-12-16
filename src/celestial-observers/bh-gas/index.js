import {BOUNDARY,ID,SYSTEM,MODES,SOURCES,VIEWS,exact,reading} from './model.js';

const active=new WeakMap();
const css=`
 [data-umbra-ring=bh-gas]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(680px,calc(100% - 16px));padding:8px 11px;max-height:49dvh;overflow:auto;color:#eef0fa;background:#091620f2;border:1px solid #587585;border-radius:8px;font:13px/1.4 system-ui,sans-serif}
 [data-umbra-ring=bh-gas] :is(header,section){display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:0 0 5px}
 [data-umbra-ring=bh-gas] strong{flex:1;min-width:180px;color:#f5d9ae}
 [data-umbra-ring=bh-gas] small{min-width:39px;color:#cec6dc}
 [data-umbra-ring=bh-gas] button{min-height:39px;touch-action:manipulation;box-sizing:border-box;padding:4px 8px;color:#f2effa;background:#143342;border:1px solid #88809a;border-radius:5px;font:inherit}
 [data-umbra-ring=bh-gas] button[aria-pressed=true]{color:#211a32;background:#f3d69d;border-color:#f9e1ee}
 [data-umbra-ring=bh-gas] :focus-visible{outline:2px solid #f5dcb5;outline-offset:2px}
 [data-umbra-ring=bh-gas] output{display:block;margin:4px 0;color:#f4e7f3}
 [data-umbra-ring=bh-gas] details{font-size:12px;color:#dfd4e5}
 [data-umbra-ring=bh-gas] a{display:inline-block;margin:2px 11px 2px 0;color:#cde9ff}
 [data-umbra-ring=bh-gas] p{margin:5px 0}
 [data-umbra-ring=bh-gas][data-quiet=true]{left:auto;right:9px;transform:none;width:auto;background:none;padding:0;border:none}
 [data-umbra-ring=bh-gas][data-quiet=true] :is(strong,section,output,details,[data-umbra-quit],[data-umbra-play]){display:none}
 [data-umbra-ring=bh-gas][data-quiet=true] header{margin:0}
 body:has([data-umbra-ring=bh-gas]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-umbra-ring=bh-gas][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings,#ribbon-settings > summary,#sky-pass,#sky-cue){visibility:hidden!important}
 @media(max-width:540px){
  [data-umbra-ring=bh-gas]{padding:6px;max-height:45dvh;overflow:auto}
  [data-umbra-ring=bh-gas] button{min-height:44px;padding:4px 6px}
 }
`;
function make(doc,tag,text){
 const e=doc.createElement(tag);if(text)e.textContent=text;return e;
}
function button(doc,key,value,text,action){
 const b=make(doc,'button',text);b.type='button';b.dataset[key]=value;b.onclick=action;return b;
}
function guideFocus(doc){
 const win=doc.defaultView, key=doc.getElementById('btn-colony');if(!win||!key)return;
 let tries=0;
 const next=()=>{
  if(active.has(doc)||![doc.body,key].includes(doc.activeElement))return;
  if(key.getClientRects().length&&win.getComputedStyle(key).visibility==='visible'){key.focus({preventScroll:true});return;}
  if(++tries<14)win.requestAnimationFrame(next);
 };
 win.requestAnimationFrame(next);
}
export function syncUmbraRing(doc,scene,reset){
 const d=scene.wonderDive,old=active.get(doc);
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(old&&(!valid||old.d!==d)){
  const focused=old.panel.contains(doc.activeElement);
  old.control.reset();old.panel.remove();active.delete(doc);
  if(focused&&!valid&&scene.currentSystemId===SYSTEM)guideFocus(doc);
 }
 if(!valid||old?.d===d)return;
 const control=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.umbraRing;
 if(!control)return;
 if(!doc.getElementById('umbra-ring-style')){
  const style=make(doc,'style',css);style.id='umbra-ring-style';doc.head.append(style);
 }
 control.setMode('north');
 const panel=make(doc,'aside');panel.dataset.umbraRing=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','深渊巨星环影观测');
 const header=make(doc,'header'),views=make(doc,'section'),modes=make(doc,'section');
 const note=make(doc,'output');note.dataset.umbraReadout='true';note.setAttribute('aria-live','polite');
 const details=make(doc,'details');details.append(make(doc,'summary','虚构天体 · 卡西尼实拍依据'),make(doc,'p',BOUNDARY),
  make(doc,'p','卡西尼拍到土星的环影从北半球移向赤道，收成细线，再在南半球展开。选「正午经线」固定机位，切换北照与南照。读数为固定环带在模型云顶投影的星心纬度；环盘上缺光的部分则是行星的投影。'));
 for(const [text,href] of SOURCES){const a=make(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 let view='motion';
 const redraw=()=>{
  const mode=control.mode();
  panel.dataset.mode=mode;panel.dataset.view=view;
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  note.textContent=reading(mode);
  for(const el of views.querySelectorAll('[data-umbra-view]'))el.setAttribute('aria-pressed',String(el.dataset.umbraView===view));
  for(const el of modes.querySelectorAll('[data-umbra-mode]'))el.setAttribute('aria-pressed',String(el.dataset.umbraMode===mode));
 };
 const park=id=>{reset();view=id;d.u=VIEWS[id][0];d.paused=true;};
 const play=button(doc,'umbraPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused){view='motion';control.setMode('north');}redraw();});
 const quit=button(doc,'umbraQuit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=button(doc,'umbraQuiet','1','清爽取景',()=>{
  const next=panel.dataset.quiet!=='true';panel.dataset.quiet=String(next);d.umbraRingQuiet=next;
  quiet.textContent=next?'显示观测控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!next));
 });
 quiet.setAttribute('aria-expanded','true');
 header.append(make(doc,'strong','深渊巨星 / 影子如何越过赤道？'),play,quit,quiet);
 views.append(make(doc,'small','机位'));
 for(const [id,[,text]] of Object.entries(VIEWS))views.append(button(doc,'umbraView',id,text,()=>{park(id);redraw();}));
 modes.append(make(doc,'small','光源'));
 for(const [id,[,text]] of Object.entries(MODES))modes.append(button(doc,'umbraMode',id,text,()=>{
  // A seasonal comparison never changes the committed camera. Freeze current motion first.
  reset();d.paused=true;control.setMode(id);redraw();
 }));
 modes.append(button(doc,'umbraReset','1','重置',()=>{park('wide');control.setMode('north');redraw();}));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(header,views,modes,note,details);doc.body.append(panel);
 active.set(doc,{d,panel,control});redraw();
}

// Read-only geometric warning used to time paired exposures. Never remove
// or move foreground asteroids. The conservative cone encloses the globe,
// not the entire ring; gap and sky may contain genuine passing objects.
function nearSightline(scene,planet){
 const eye=scene.camera.position,center=planet.mesh.getWorldPosition(eye.clone());
 const aim=center.sub(eye),distance=aim.length(),radius=planet.spec.radius;
 const edge=radius/Math.sqrt(Math.max(.01,distance*distance-radius*radius));
 aim.normalize();
 const q=eye.clone(),hits=[];
 for(const entry of scene.wonderMeshes){
  const rocks=entry.mesh?.userData?.rockInst;
  if(!rocks?.visible||!entry.mesh.visible||!rocks.isInstancedMesh)continue;
  const m=rocks.matrixWorld.clone();
  for(let i=0;i<rocks.count;i++){
   rocks.getMatrixAt(i,m);m.premultiply(rocks.matrixWorld);
   q.setFromMatrixPosition(m).sub(eye);
   const along=q.dot(aim);
   if(along<=0||along>=distance)continue;
   const apparent=edge*along+1.32*m.getMaxScaleOnAxis();
   if(q.lengthSq()-along*along<apparent*apparent)hits.push([entry.spec.id,i]);
  }
 }
 return hits;
}
export function getUmbraRingProbe(scene){
 const d=scene.wonderDive;
 if(!d?.active||d.bodyId!==ID||d.systemId!==SYSTEM||scene.currentSystemId!==SYSTEM)return null;
 const planet=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec));
 const ctrl=planet?.mesh?.userData?.umbraRing;
 const q=ctrl?.read(scene.camera);
 return q?{...q,nearSightline:nearSightline(scene,planet),stockOverlay:scene.skyLayer?.root.visible===true}:null;
}
