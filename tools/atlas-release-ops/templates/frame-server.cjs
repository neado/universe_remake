const http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto');
const token='__TOKEN__';
const argv=(name,fallback)=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:fallback;
const out=path.join(__dirname,'captures');
const names={'hall':'ATLAS-DRIFT-B07-01-hall.jpg','terminal':'ATLAS-DRIFT-B07-02-terminal.jpg'};
const staticFiles={'/':'index.html','/index.html':'index.html','/frozen-room.js':'frozen-room.js','/three.module.js':'three.module.js','/three.core.js':'three.core.js'};
const origin=/^http:\/\/(?:localhost|127\.0\.0\.1):4173$/;
function send(r,n,t,b){r.writeHead(n,{'Content-Type':t,'Content-Length':Buffer.byteLength(b),'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});r.end(b);}
async function body(q,max){const chunks=[];let n=0;for await(const b of q){n+=b.length;if(n>max)throw Error('size');chunks.push(b);}return Buffer.concat(chunks);}
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
http.createServer(async(q,r)=>{
 try{
   const url=new URL(q.url,'http://preview.invalid');
   if(q.method==='GET'&&url.pathname==='/healthz')return send(r,200,'application/json',JSON.stringify({token,format:'atlas-private-capture',version:1}));
   if(q.method==='GET'&&Object.hasOwn(staticFiles,url.pathname)){
       const n=staticFiles[url.pathname],b=await fs.readFile(path.join(__dirname,'www',n));
       return send(r,200,n.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8',b);
   }
   if(q.method!=='POST'||url.searchParams.get('token')!==token||!origin.test(q.headers.origin||''))return send(r,404,'text/plain','Not found');
   const m=/^\/frame\/(hall|terminal)$/.exec(url.pathname);
   if(m&&q.headers['content-type']==='image/jpeg'){
     const b=await body(q,3000000);
     if(b.length<5000||b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)return send(r,400,'text/plain','Not JPEG');
     const file=names[m[1]];await fs.writeFile(path.join(out,file),b,{flag:'wx'});
     return send(r,201,'application/json',JSON.stringify({file,sha256:sha(b),bytes:b.length}));
   }
   if(url.pathname==='/finish'&&q.headers['content-type']==='application/json'){
     const msg=JSON.parse(await body(q,128));
     if(!Number.isSafeInteger(msg.browserMs)||msg.browserMs<0||msg.browserMs>60000)return send(r,400,'text/plain','Invalid timing');
     const payload={browserMs:msg.browserMs,browserHealth:token,frames:{}};
     for(const name of Object.values(names))payload.frames[name]=sha(await fs.readFile(path.join(out,name)));
     await fs.writeFile(path.join(out,'capture-evidence.json'),JSON.stringify(payload,null,2)+'\n',{flag:'wx'});
     return send(r,201,'application/json',JSON.stringify(payload));
   }
   return send(r,404,'text/plain','Not found');
 }catch(e){return send(r,e.code==='EEXIST'?409:e.code==='ENOENT'?404:500,'text/plain',e.code==='EEXIST'?'Fresh capture run required':'Private capture failed');}
}).listen(Number(argv('--port',4173)),argv('--host','127.0.0.1'),()=>{console.log('Private capture process is listening');});
