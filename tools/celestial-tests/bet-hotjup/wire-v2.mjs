// Isolated replay only. The coordinator owns this one shared route option.
import fs from 'node:fs';import path from 'node:path';
const file=path.join(process.argv[2]||'.','src/explore/native-six-flight.js'),s=fs.readFileSync(file,'utf8');
const a="['bet-hotjup', ['betelgeuse-supergiant', escapeWake, '大气逃逸包层对照', null]]",b=a.replace('null]]','null, {defaultOnEntry:true}]]');
if(s.includes(b))process.exit(0);if(s.split(a).length!==2)throw Error('Unexpected route; do not patch');
fs.writeFileSync(file,s.replace(a,b));
