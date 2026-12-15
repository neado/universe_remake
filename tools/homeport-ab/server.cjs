const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const arg=(k,v)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:v;
const allowed=new Set(['/','/before.html','/after.html','/before.js','/after.js','/assets.json','/manifest.json']);
http.createServer(async(q,r)=>{
  let uri;try{uri=new URL(q.url,'http://local.invalid');}catch{return r.writeHead(400).end();}
  if(q.method==='POST'&&uri.pathname==='/result'){
    if(!/^http:\/\/(?:127\.0\.0\.1|localhost):4173$/.test(q.headers.origin||''))return r.writeHead(403).end();
    let payload='';for await(const b of q){payload+=b;if(payload.length>155000)return r.writeHead(413).end();}
    try{const a=JSON.parse(payload);if(!Array.isArray(a.samples) || a.samples.length>4 || !Array.isArray(a.errors))return r.writeHead(400).end();
      fs.writeFileSync(path.join(__dirname,'result.json'),JSON.stringify(a,null,2));return r.writeHead(204).end();
    }catch{return r.writeHead(400).end();}
  }
  if(q.method!=='GET'||!allowed.has(uri.pathname))return r.writeHead(404).end();
  const ext=path.extname(uri.pathname);
  r.writeHead(200,{'Cache-Control':'no-store','Content-Type':ext==='.js'?'text/javascript; charset=utf-8':ext==='.json'?'application/json':'text/html; charset=utf-8'});
  fs.createReadStream(path.join(__dirname,uri.pathname==='/'?'index.html':uri.pathname.slice(1))).pipe(r);
}).listen(Number(arg('--port',4173)),arg('--host','127.0.0.1'));
