import assert from 'node:assert/strict';
import { createMillerClockObservation, syncMillerClockObservation, millerClockComparison, isMillerClockTarget,
  millerClockBoundary, millerClockSources, JULIAN_YEAR_MINUTES } from '../src/miller-clock-observatory.js';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';

const system='gargantua', body='gargantua-miller', deepSystem='gargantua-bh', deepBody='bh-ice';
assert(getStarSystemPreset(system).planets.some(planet=>planet.id===body));
assert(STAR_SYSTEMS.find(sector=>sector.id===deepSystem).wonders.some(planet=>planet.id===deepBody));
assert(isMillerClockTarget(system,body));
assert(isMillerClockTarget(deepSystem,deepBody));
for (const [s,b] of [[system,deepBody],[deepSystem,body],[system,'gargantua-star'],[deepSystem,'bh-core'],
  ['generated',body],[system,body+'-copy'],[null,deepBody]]) assert(!isMillerClockTarget(s,b));
assert.equal(millerClockComparison(0).farMinutes,0);
assert.equal(millerClockComparison(1).farMinutes,61362);
assert.equal(millerClockComparison(1).farMinutes/1440,42.6125);
assert.equal(millerClockComparison(30).farYears,3.5);
assert.equal(millerClockComparison(60).farYears,7);
assert.equal(millerClockComparison(61).farYears,7);
assert.equal(millerClockComparison(-1).localMinutes,0);
assert.equal(millerClockComparison(NaN).localMinutes,0);
assert.equal(millerClockComparison(32,true).farMinutes,32);
assert.equal(millerClockComparison(60,true).farYears,60/JULIAN_YEAR_MINUTES);
assert.match(millerClockSources.story,/caltech\.edu/);
assert.match(millerClockSources.real,/nist\.gov/);
assert.match(millerClockBoundary,/科幻设定.*不是观测.*也不更改游戏时钟/);

class El {
  constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.attributes={};this.style={};this.handlers={};}
  setAttribute(name,value){this.attributes[name]=value;if(name==='value')this.value=value;}
  addEventListener(name,fn){this.handlers[name]=fn;}
  append(...elements){for(const el of elements){el.parent=this;this.children.push(el);}}
  remove(){this.parent.children=this.parent.children.filter(el=>el!==this);this.parent=null;}
  get isConnected(){return this.root || this.parent?.isConnected || false;}
  showModal(){this.open=true;}
  close(){if(this.open){this.open=false;this.handlers.close?.();}}
  focus(){this.ownerDocument.focused=this;}
  click(){this.handlers.click?.();}
}
const doc={
  querySelector(){return this.head.children.find(x=>x.attributes['data-miller-clock-style']!=null);},
  createElement(tag){return new El(this,tag);},
  createTextNode(text){const n=new El(this,'#text');n.textContent=text;return n;},
};
doc.head=new El(doc,'head');
doc.head.root=true;
const app=new El(doc,'main');
app.root=true;
const get=(e,n,value=null)=>{
  if (e.attributes[n]!=null && (value===null || value===e.attributes[n])) return e;
  for (const c of e.children){const match=get(c,n,value);if(match)return match;}
  return null;
};
let resetCalls=0;
const sync=(s,b)=>syncMillerClockObservation(app,s,b,()=>resetCalls++);
sync(system,body);
sync(system,body);
assert.equal(app.children.length,1);
assert.equal(doc.head.children.length,1);
let panel=app.children[0];
let dialog=get(panel,'data-miller-clock-dialog');
const launch=get(panel,'data-miller-clock-launch');
launch.click();
assert(dialog.open);
assert.equal(resetCalls,1);
assert.equal(get(dialog,'data-miller-clock-local').textContent,'0 分钟');
assert.equal(get(dialog,'data-miller-clock-far').textContent,'0 分钟');
const preset = at=>get(dialog,'data-miller-clock-preset',String(at)).click();
preset(1);
assert.equal(get(dialog,'data-miller-clock-far').textContent,'42.6 天');
preset(60);
assert.equal(get(dialog,'data-miller-clock-far').textContent,'7.00 年');
const input=get(dialog,'data-miller-clock-time');
input.value='30';
input.handlers.input();
assert.equal(get(dialog,'data-miller-clock-local').textContent,'30 分钟');
assert.match(input.attributes['aria-valuetext'],/3.50 年/);
get(dialog,'data-miller-clock-mode','same').click();
assert.equal(get(dialog,'data-miller-clock-far').textContent,'30 分钟');
assert.match(get(dialog,'data-miller-clock-explanation').textContent,/不表示远方钟停止/);
let interrupted=false;
dialog.handlers.keydown({ stopPropagation(){interrupted=true;} });
assert(interrupted);
get(dialog,'data-miller-clock-close').click();
assert(!dialog.open);
assert.equal(doc.focused,launch);
launch.click();
assert.equal(get(dialog,'data-miller-clock-mode','story').attributes['aria-pressed'],'true');
assert.equal(get(dialog,'data-miller-clock-local').textContent,'0 分钟');
sync(system,'gargantua-star');
assert.equal(app.children.length,0);
assert(!dialog.open);
launch.click();
assert(!dialog.open,'cannot activate old control');
sync(deepSystem,deepBody);
assert.equal(app.children.length,0,'atlas entry cannot take the Explore alias');

const beyond=createMillerClockObservation(deepSystem,deepBody,()=>resetCalls++,doc);
assert(beyond);
assert(!createMillerClockObservation(system,body,null,doc));
assert(!createMillerClockObservation(deepSystem,'bh-core',null,doc));
app.append(beyond);
panel=beyond;
dialog=get(panel,'data-miller-clock-dialog');
get(panel,'data-miller-clock-launch').click();
assert(dialog.open);
preset(5);
assert.equal(get(dialog,'data-miller-clock-far').textContent,'213.1 天');
get(dialog,'data-miller-clock-close').click();
assert(!dialog.open);
assert.equal(doc.head.children.length,1,'both aliases share a stylesheet');
console.log('PASS Miller: both aliases, fixed fiction ratio and same-rate baseline, distinct references, life cycle and restore.');
