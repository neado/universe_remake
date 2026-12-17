import {BOUNDARY,ID,SYSTEM,MODES,SOURCES,VIEWS,exact,reading} from './model.js';

const active=new WeakMap();
const css=`
 [data-helios-spokes=dys-gas]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(680px,calc(100% - 16px));padding:8px 11px;max-height:58dvh;overflow:auto;color:#eef0fa;background:#091620f2;border:1px solid #587585;border-radius:8px;font:13px/1.4 system-ui,sans-serif}
 [data-helios-spokes=dys-gas] :is(header,section){display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:0 0 5px}
 [data-helios-spokes=dys-gas] strong{flex:1;min-width:180px;color:#f5d9ae}
 [data-helios-spokes=dys-gas] small{min-width:39px;color:#cec6dc}
 [data-helios-spokes=dys-gas] button{min-height:35px;touch-action:manipulation;box-sizing:border-box;padding:4px 8px;color:#f2effa;background:#143342;border:1px solid #88809a;border-radius:5px;font:inherit}
 [data-helios-spokes=dys-gas] button[aria-pressed=true]{color:#211a32;background:#f3d69d;border-color:#f9e1ee}
 [data-helios-spokes=dys-gas] :focus-visible{outline:2px solid #f5dcb5;outline-offset:2px}
 [data-helios-spokes=dys-gas] output{display:block;margin:4px 0;color:#f4e7f3}
 [data-helios-spokes=dys-gas] details{font-size:12px;color:#dfd4e5}
 [data-helios-spokes=dys-gas] a{display:inline-block;margin:2px 11px 2px 0;color:#cde9ff}
 [data-helios-spokes=dys-gas] p{margin:5px 0}
 [data-helios-spokes=dys-gas][data-quiet=true]{left:auto;right:9px;transform:none;width:auto;background:none;padding:0;border:none}
 [data-helios-spokes=dys-gas][data-quiet=true] :is(strong,section,output,details,[data-helios-exit],[data-helios-play]){display:none}
 [data-helios-spokes=dys-gas][data-quiet=true] header{margin:0}
 body:has([data-helios-spokes=dys-gas]) :is(#cinematic-dive-hud,#scan-toast){display:none!important}
 body:has([data-helios-spokes=dys-gas][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings,#ribbon-settings > summary,#sky-pass,#sky-cue){visibility:hidden!important}
 body:has([data-helios-spokes=dys-gas][data-quiet=true]) #ribbon-settings{display:none!important}
 @media(max-width:540px){
  [data-helios-spokes=dys-gas]{padding:6px;max-height:45dvh;overflow:auto}
  [data-helios-spokes=dys-gas] button{min-height:44px;padding:4px 6px}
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
export function syncHeliosSpokes(doc,scene,reset){
 const d=scene.wonderDive,old=active.get(doc);
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(old&&(!valid||old.d!==d)){
  const focused=old.panel.contains(doc.activeElement);
  old.control.reset();old.panel.remove();active.delete(doc);
  if(focused&&!valid&&scene.currentSystemId===SYSTEM)guideFocus(doc);
 }
 if(!valid||old?.d===d)return;
 const control=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.heliosSpokes;
 if(!control)return;
 if(!doc.getElementById('helios-spokes-style')){
  const style=make(doc,'style',css);style.id='helios-spokes-style';doc.head.append(style);
 }
 control.setMode('near');
 const panel=make(doc,'aside');panel.dataset.heliosSpokes=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','赫利俄斯 · 星环辐条观测');
 const header=make(doc,'header'),views=make(doc,'section'),modes=make(doc,'section');
 const note=make(doc,'output');note.dataset.heliosReadout='true';note.setAttribute('aria-live','polite');
 const details=make(doc,'details');details.append(make(doc,'summary','虚构行星 · 土星环观测依据'),make(doc,'p',BOUNDARY));
 for(const [text,href] of SOURCES){const a=make(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 let view='motion';
 const redraw=()=>{
  const mode=control.mode;
  panel.dataset.mode=mode;panel.dataset.view=view;
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  note.textContent=reading(mode,control.dust,view);
  panel.dataset.dust=String(control.dust);
  dust.textContent=control.dust?'移除细尘':'放回细尘';
  for(const el of views.querySelectorAll('[data-helios-view]'))el.setAttribute('aria-pressed',String(el.dataset.heliosView===view));
  for(const el of modes.querySelectorAll('[data-helios-mode]'))el.setAttribute('aria-pressed',String(el.dataset.heliosMode===mode));
 };
 const park=id=>{reset();view=id;d.u=VIEWS[id][0];d.paused=true;};
 const play=button(doc,'heliosPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused){view='motion';control.setMode('near');control.setDust(true);}redraw();});
 const quit=button(doc,'heliosExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=button(doc,'heliosQuiet','1','净画面',()=>{
  const next=panel.dataset.quiet!=='true';panel.dataset.quiet=String(next);d.heliosSpokesQuiet=next;
  quiet.textContent=next?'显示观测控制':'净画面';quiet.setAttribute('aria-expanded',String(!next));
 });
 quiet.setAttribute('aria-expanded','true');
 header.append(make(doc,'strong','赫利俄斯 · 为什么暗斑会变亮？'),play,quit,quiet);
 views.append(make(doc,'small','机位'));
 for(const [id,[,text]] of Object.entries(VIEWS))views.append(button(doc,'heliosView',id,text,()=>{park(id);redraw();}));
 modes.append(make(doc,'small','对照'));
 for(const [id,[,text]] of Object.entries(MODES))modes.append(button(doc,'heliosMode',id,text,()=>{
  // The quoted phase applies at the centre of the locked spoke view.
  park('trace');control.setMode(id);redraw();
 }));
 const dust=button(doc,'heliosDust','1','',()=>{
  if(view==='motion')park('trace');
  control.setDust(!control.dust);redraw();
 });
 modes.append(dust);
 modes.append(button(doc,'heliosReset','1','重置',()=>{park('trace');control.setMode('near');control.setDust(true);redraw();}));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape'&&e.key!=='Escape')e.stopPropagation();});
 panel.append(header,views,modes,note,details);doc.body.append(panel);
 active.set(doc,{d,panel,control});redraw();
}
