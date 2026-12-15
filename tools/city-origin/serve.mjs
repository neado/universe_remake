import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const base=resolve(import.meta.dirname,'../../dist/city-origin-connection');
const files=new Map([['/','index.html'],['/index.html','index.html'],['/native-explore.html','native-explore.html']]);
const port=Number(process.argv[2]??4188);
if(!Number.isSafeInteger(port)||port<1024||port>65535||port===4173)
  throw Error('Choose a dedicated port other than shared preview 4173.');
http.createServer(async(req,res)=>{
  // Hard bind loopback only. No API, query-controlled path, cookies, redirects or uploads.
  const clean=files.get(req.url);
  if(req.method!=='GET'||!clean){res.writeHead(404).end();return;}
  try{
    const html=await readFile(resolve(base,clean));
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Cross-Origin-Opener-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
    res.end(html);
  }catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1');
