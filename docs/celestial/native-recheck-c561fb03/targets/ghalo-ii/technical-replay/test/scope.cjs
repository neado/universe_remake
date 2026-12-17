'use strict';
const build="553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d";
const sourceCommit="c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b";
const products={"atlas-drift.html": "d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a", "explore/atlas-explore.html": "c6e30fb5ddee50c96c25ab7737447d098b29c52d5e9190d9a7c37a30358bb295"};
const targets=Object.fromEntries([
  ['velad-i','vela-pulsar','vela-d','Remnant I','velac-i','[data-remnant-orbit="velad-i"]','断崖：低角度地形 → 层理假色','uBand'],
  ['cygd-i','cygnus-binary','cygnus-d','Cygnus M1','cygd-ii','[data-cygd-i="cygd-i"]','断层：暖侧 → 冷侧','iceWeights'],
  ['dgarden-i','dyson-horizon','dyson-garden','Aurelia-D','dyson-garden','[data-dg-orbit="dgarden-i"]','白冠峰：自然色 → 斜照','uMode + uLight'],
  ['cygd-ii','cygnus-binary','cygnus-d','Cygnus M2','cygc-i',null,'34°：密环 → 狭缝','透过率 %、法向光深、视场'],
  ['ghalo-ii','gargantua','gargantua-halo','Horizon II','ghalo-i',null,'05 透镜：定性弯光 → 平盘示意','背景吸积盘 uLens'],
  ['dyson-relay-inner','dyson-horizon',null,'聚能熔岩前哨星','dyson-garden',null,'凌日：采集翼相位 0% → 100%','恒星盘内的采集翼遮挡'],
].map(([id,system,parent,name,neighbor,inline,action,metric])=>[id,{id,name,system,parent,neighbor,inline,action,metric,
  route:'atlas-orbit:'+id,launcher:inline||'[data-atlas-observation="'+id+'"]',
  panel:inline||'dialog[open][data-atlas6="'+id+'"]',
  kind:inline?'flight-scene':'native-instrument',channel:inline?'main-renderer':'instrument-renderer'}]));
module.exports={build,sourceCommit,products,targets};

module.exports.readyBytes='17b95b34950f08dc41b40266ed0b930a57dc9d396aa1ee5fffa19a3bb031bfc8';
module.exports.checkerBytes='2405a39b4c0b6da9bf5f10169159b82d56862a4df863f58e2491dbc18a54a9ce';
