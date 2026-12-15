// Gate at the tool-only arrival boundary. It never accepts a destination,
// remote request, captain ID, saved coordinates or a browser message.
export function createNativeGate(isArrived) {
  let generation=0, active=null;
  return {
    open() {
      if (active!==null || isArrived()!==true) return null;
      active=++generation;
      return active;
    },
    current: ticket => active!==null && ticket===active,
    close() {
      if (active===null) return false;
      active=null;
      return true;
    },
  };
}
export function nativePayloadLocation(href) {
  const page=new URL(href);
  if(page.protocol!=='http:' || !['127.0.0.1','localhost','[::1]'].includes(page.hostname)
    || page.username || page.password) return null;
  return new URL('./native-frame.html',page);
}
export const FRAME_SANDBOX = 'allow-scripts';
export const NATIVE_COPY_POLICY = [
  "default-src 'none'", "script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: data:",
  "style-src 'unsafe-inline'", "connect-src data: blob:", "img-src data: blob:",
  "font-src data:", "worker-src blob:", "media-src data: blob:",
  "base-uri 'none'", "form-action 'none'", "object-src 'none'",
].join('; ');

export function prepareNativeCopy(html) {
  // Builder-only pin of the existing deep-link. srcdoc has no URL query.
  const entry=/new URLSearchParams\(location\.search\)\.get\((["'])system\1\)/g;
  if([...html.matchAll(entry)].length!==1) throw Error('Existing native entry changed; no frame generated');
  if(!/<head[^>]*>/i.test(html)) throw Error('No identifiable native document head');
  return html.replace(entry,'"imperial-core"')
    .replace(/<link\b[^>]*\brel=(["'])(?:preconnect|dns-prefetch|prefetch|modulepreload)\1[^>]*>/gi,'')
    .replace(/<head[^>]*>/i,head=>head+
      `<meta http-equiv="Content-Security-Policy" content="${NATIVE_COPY_POLICY.replaceAll('"','&quot;')}">`+
      '<style>#btn-back-atlas,#btn-atlas-home{display:none!important}</style>');
}

export function inlineCityModule(html, shell, code) {
  const src='<script type="module" src="./visual.mjs"></script>';
  const start=html.indexOf(src);
  if (start<0||start!==html.lastIndexOf(src)||/<\/script/iu.test(code))
    throw Error('Unexpected city module or inline script');
  return html.replace(/<script type="importmap">[^<]*<\/script>/u,'')
    // A callback is required: minified JavaScript can contain literal $&, $' and $`.
    .replace(src,()=>shell+'\n<script>'+code+'</script>');
}
