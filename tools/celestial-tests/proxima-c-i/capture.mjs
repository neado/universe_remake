import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {createBoreasRenderer, geometry} from '../../../src/celestial-observers/proxima-c-i/index.mjs';

// Optional evidence runner. Use an environment with @napi-rs/canvas already installed.
const require = createRequire(import.meta.url);
const {createCanvas} = require('@napi-rs/canvas');
if(!process.argv[2]) throw Error('Usage: node tools/celestial-tests/proxima-c-i/capture.mjs NEW_OUTPUT_DIR');
const output=resolve(process.argv[2]);
await mkdir(output);
const cases = [
  [
    "01-natural-gibbous.png",
    "64° · 可见光初始盈凸相",
    64,
    "natural",
    false
  ],
  [
    "02-natural-full.png",
    "0° · 可见光满相及全部冰面台地",
    0,
    "natural",
    false
  ],
  [
    "03-quarter-labels.png",
    "90° · 明暗分界及地貌引线",
    90,
    "natural",
    true
  ],
  [
    "04-natural-crescent.png",
    "150° · 可见光细月相",
    150,
    "natural",
    false
  ],
  [
    "05-survey-labels.png",
    "150° · 测绘，不受光照影响，伪彩图与地貌引线",
    150,
    "survey",
    true
  ],
  [
    "06-occultation-core.png",
    "88° · 近全遮，几何亮面仍为 51.7%",
    88,
    "occultation",
    true
  ],
  [
    "07-occultation-egress.png",
    "107° · 离开合成半影时的逐步增亮",
    107,
    "occultation",
    false
  ],
  [
    "08-natural-dark-disk.png",
    "180° · 新相，黑面仅保留模型底光",
    180,
    "natural",
    false
  ]
];
const canvas = createCanvas(1000, 530);
const render = createBoreasRenderer(canvas,{createElement(tag) {
  if(tag!=='canvas') throw Error('Only Canvas layers are expected');
  return createCanvas(1,1);
}},{evidence:true});
const pictures = [];
for(const [file,note,phase,mode,marks] of cases) {
  render(geometry(phase,mode),mode,marks);
  const bytes=canvas.encodeSync('png');
  const sha256=createHash('sha256').update(bytes).digest('hex');
  await writeFile(join(output,file),bytes,{flag:'wx'});
  pictures.push({file,note,phase,mode,marks,bytes:bytes.length,sha256});
}
if(new Set(pictures.map(p=>p.sha256)).size!==pictures.length) throw Error('Duplicate captures');
const manifest={scope:'actual 1000x530 production Canvas 2D component render; not browser/UI/native or telescope imagery',format:'PNG',pictures};
await writeFile(join(output,'capture.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(manifest));
