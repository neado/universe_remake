import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {verifyNativePair} from './assembly.mjs';
const base=resolve(import.meta.dirname,'../../dist/city-origin-connection');
const port=Number(process.argv[2]??4188);
if(!Number.isSafeInteger(port)||port<1024||port>65535||port===4173)
  throw Error('Choose a dedicated port other than shared preview 4173.');
// Serve a single verified snapshot. A rebuild cannot splice two versions
// together between the initial request and the walk to the desk.
const city=await readFile(resolve(base,'index.html'));
const native=await readFile(resolve(base,'native-explore.html'));
verifyNativePair(city.toString('utf8'),native);
const files=new Map([['/',city],['/index.html',city],['/native-explore.html',native]]);
http.createServer((req,res)=>{
  // Hard bind loopback only. No API, query-controlled path, cookies, redirects or uploads.
  const html=files.get(req.url);
  if(req.method!=='GET'||!html){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Cross-Origin-Opener-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
  res.end(html);
}).listen(port,'127.0.0.1');
