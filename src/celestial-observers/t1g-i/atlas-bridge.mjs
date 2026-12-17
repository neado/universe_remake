import { GLACIES, mountGlaciesObserver } from './glacies.mjs';

export function mountGlaciesAtlas(host, { route, onExit } = {}) {
  if (route !== GLACIES.route) throw new RangeError('Expected ' + GLACIES.route);
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const root = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  // Isolate the component controls from the shared dialog's button styles.
  style.textContent = __GLACIES_CSS__;
  root.append(style);
  return mountGlaciesObserver(root, {
    onExit,
    workerFactory() {
      const url = win.URL.createObjectURL(new win.Blob([__GLACIES_WORKER__], { type: 'text/javascript' }));
      try { return new win.Worker(url); }
      finally { win.URL.revokeObjectURL(url); }
    },
  });
}
