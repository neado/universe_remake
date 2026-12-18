// Apply ONLY to private replay copies; the official forward route is owned by integration.
import fs from 'node:fs';import path from 'node:path';
const f=path.resolve(process.argv[2]||'.','src/explore/cinematic-dives.js'),s=fs.readFileSync(f,'utf8');
const imp="import { wakeTrack } from '../celestial-observers/bet-hotjup/trajectory.mjs';\n";
const key="  } else if (spec.planetType === 'gas' || spec.planetType === 'iceGiant') {";
const scoped="  } else if (ctx.systemId === 'betelgeuse-supergiant' && spec.id === 'bet-hotjup') {\n    const path=wakeTrack(r,u,rel);pts=path.pts;lookTarget=path.aim;fov=51;targetWeight=.97;camDist=12;camElev=2.2;camSide=-1.8;bank=.06*Math.sin(u*6.28);\n";
if(s.includes(imp)&&s.includes(scoped))process.exit(0);if(s.includes(imp)||s.split(key).length!==2)throw Error('route patch requires fresh supported development replay tree');fs.writeFileSync(f,imp+s.replace(key,scoped+key));
