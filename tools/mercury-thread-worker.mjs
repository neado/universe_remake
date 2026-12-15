import { Worker as Thread } from 'node:worker_threads';
import { resolveObjectURL } from 'node:buffer';
// Browser-compatible facade around a genuine background thread in Node tests.
// The Blob program, decompressor and transfer list execute unchanged.
export class MercuryThreadWorker {
  static created=0;
  static terminated=0;
  static block=false;
  #thread;
  #closed=false;
  constructor(url) {
    MercuryThreadWorker.created++;
    if (MercuryThreadWorker.block) return;
    void resolveObjectURL(url).text().then(src=>{
      if (this.#closed) return;
      const bridge='const {parentPort}=require("node:worker_threads");'
        +'globalThis.self=globalThis;globalThis.postMessage=(msg,transfer)=>parentPort.postMessage(msg,transfer);'
        +'parentPort.on("message",data=>self.onmessage({data}));';
      this.#thread=new Thread(bridge+src,{eval:true});
      this.#thread.on('message',data=>this.onmessage?.({data}));
      this.#thread.on('messageerror',()=>this.onmessageerror?.());
      this.#thread.on('error',()=>this.onerror?.({preventDefault(){}}));
    }).catch(()=>this.onerror?.({preventDefault(){}}));
  }
  postMessage(data) { this.#thread.postMessage(data); }
  terminate() {
    if (!this.#closed) {
      this.#closed=true;
      MercuryThreadWorker.terminated++;
      void this.#thread?.terminate();
    }
  }
}

