// Decode native datasets away from the render thread. This classic worker
// has no runtime imports: build:html can inline its program unchanged.
function mercuryDecodeWorker() {
  async function restore(spec) {
    const size=spec.width*spec.height*4;
    if (!Number.isSafeInteger(size) || size<=0 || size>4*1024*1024 ||
        typeof spec.encoded!=='string' || spec.encoded.length>4*1024*1024) {
      throw new Error('Invalid Mercury texture size');
    }
    const text=atob(spec.encoded);
    const input=new Uint8Array(text.length);
    for (let i=0;i<text.length;i++) input[i]=text.charCodeAt(i);
    const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const restored=new Uint8Array(size);
    let offset=0;
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      if (offset+value.length>size) {
        void reader.cancel();
        throw new Error('Mercury texture expands past its declared size');
      }
      restored.set(value,offset);
      offset+=value.length;
    }
    if (offset!==size) throw new Error('Mercury texture is incomplete');
    if (spec.delta) {
      const stride=spec.width*4;
      for (let end=stride;end<=size;end+=stride) {
        for (let i=end-stride+4;i<end;i++) restored[i]+=restored[i-4];
      }
    }
    return restored.buffer;
  }
  self.onmessage=async ({data})=>{
    try {
      // Sequential recovery limits the worker's peak allocations.
      const world=await restore(data[0]);
      const caloris=await restore(data[1]);
      self.postMessage({world,caloris},[world,caloris]);
    } catch (err) {
      self.postMessage({error:err.message || 'Mercury terrain decode failed'});
    }
  };
  self.postMessage({ready:typeof DecompressionStream==='function'});
}

export function runMercuryAssetWorker(load, timeoutMs=25000) {
  let worker, url, timer, done=false, started=false, fail;
  const cleanup=()=>{
    clearTimeout(timer);
    worker?.terminate();
    if (url) { URL.revokeObjectURL(url); url=null; }
  };
  const promise=new Promise((resolve,reject)=>{
    const finish=(error,data)=>{
      if (done) return;
      done=true;
      cleanup();
      if (error) reject(error);else resolve(data);
    };
    fail=error=>finish(error);
    try {
      url=URL.createObjectURL(new Blob(['('+mercuryDecodeWorker.toString()+')();'],{type:'text/javascript'}));
      worker=new Worker(url,{name:'atlas-mercury-pds'});
      timer=setTimeout(()=>fail(new Error('Mercury terrain worker timed out')),timeoutMs);
      worker.onerror=event=>{event.preventDefault?.();fail(new Error('Mercury terrain worker unavailable'));};
      worker.onmessageerror=()=>fail(new Error('Mercury terrain worker reply unreadable'));
      worker.onmessage=({data})=>{
        if (done) return;
        if (!started) {
          if (!data?.ready) { fail(new Error('Mercury worker cannot decompress gzip'));return; }
          started=true;
          // A blocked/unsupported Worker doesn't even request the two chunks.
          if (url) { URL.revokeObjectURL(url);url=null; }
          void load().then(inputs=>{ if (!done) worker.postMessage(inputs); }).catch(fail);
          return;
        }
        if (data?.error) fail(new Error(data.error));
        else finish(null,data);
      };
    } catch (err) { fail(err); }
  });
  return {promise,abort:()=>fail(new DOMException('Mercury terrain load cancelled','AbortError'))};
}

