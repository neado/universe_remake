import { mountEosObserver } from './index.mjs';

// Records are local to the current Atlas document and never change the save.
const records = new WeakMap();

export function mountEosAtlas(host, { route, onExit } = {}) {
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  return mountEosObserver(host, {
    route,
    onExit,
    record: records.get(doc),
    onRecord: ({ record }) => records.set(doc, record),
    workerFactory() {
      // Bundle the worker as a classic script so it also works on file://.
      const url = win.URL.createObjectURL(new win.Blob([__EOS_WORKER__], { type: 'text/javascript' }));
      try { return new win.Worker(url); }
      finally { win.URL.revokeObjectURL(url); }
    },
  });
}
