/** Shared lifetime and keyboard behavior; targets own every observation and graphic. */
export function createObservationShell({ id, label, matches, render }) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new TypeError('Invalid observation ID');
  const roots = new WeakMap();
  return function sync(app, systemId, targetId, resetInput) {
    if (!app) return;
    const previous = roots.get(app);
    if (!matches(systemId, targetId)) {
      if (previous) {
        roots.delete(app);
        previous.launch.remove();
        if (previous.dialog?.open) previous.dialog.close();
        previous.dialog?.remove();
      }
      return;
    }
    if (previous) { previous.resetInput = resetInput; return; }
    const doc = app.ownerDocument;
    const launch = doc.createElement('button');
    const style = doc.createElement('style');
    style.textContent = `
      .atlas-observation-launch{position:absolute;bottom:max(98px,env(safe-area-inset-bottom));left:16px;z-index:7;min-height:44px;padding:7px 14px;background:#132731;color:#f0fcff;border:1px solid #83b9c9;border-radius:9px;pointer-events:auto}
      #app:is(.hud-hidden,.clean-view,.warp-active) .atlas-observation-launch{display:none}
      .atlas-observation-shell{box-sizing:border-box;width:min(var(--observation-width,830px),calc(100vw - 18px));max-height:calc(100dvh - 18px);overflow:auto;color:#eef7ff;background:var(--observation-bg,#111d30);border:1px solid var(--observation-accent,#87bbc9);border-radius:14px;padding:clamp(9px,2.1vw,20px);font:14px/1.45 system-ui,sans-serif;color-scheme:dark}
      .atlas-observation-shell::backdrop{background:#070a17d6}
      .atlas-observation-header{display:flex;align-items:start;justify-content:space-between;gap:10px}
      .atlas-observation-header h2{margin:0;font-size:clamp(18px,3.7vw,27px);line-height:1.17}
      .atlas-observation-header small,.atlas-observation-shell a{color:var(--observation-accent,#9fe4eb)}
      .atlas-observation-shell button{min-height:42px;touch-action:manipulation;color:inherit;background:#153448;border:1px solid #7599ae;border-radius:7px;padding:5px 10px}
      .atlas-observation-shell button[aria-pressed=true]{background:#235a66;border-color:var(--observation-accent,#8bdae2)}
      .atlas-observation-shell :focus-visible,.atlas-observation-launch:focus-visible{outline:2px solid #fff;outline-offset:2px}
      .atlas-observation-shell :is(svg,canvas){max-width:100%}
      .atlas-observation-shell input[type=range]{accent-color:var(--observation-accent,#8bdae2)}
      @media(max-width:520px){.atlas-observation-launch{left:10px;bottom:calc(146px + env(safe-area-inset-bottom))}}
    `;
    if (!doc.getElementById('atlas-observation-shell-style')) {
      style.id = 'atlas-observation-shell-style'; doc.head.append(style);
    }
    launch.type = 'button';
    launch.className = 'atlas-observation-launch';
    launch.dataset.atlasObservation = id;
    launch.textContent = label;
    launch.setAttribute('aria-haspopup', 'dialog');
    const state = { launch, resetInput, dialog: null };
    roots.set(app, state);
    launch.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
    });
    launch.addEventListener('click', () => {
      if (state.dialog?.open || roots.get(app) !== state) return;
      state.resetInput?.();
      const dialog = doc.createElement('dialog');
      dialog.className = 'atlas-observation-shell';
      dialog.dataset.atlasObservationPanel = id;
      const header = doc.createElement('header'), words = doc.createElement('div');
      const eyebrow = doc.createElement('small'), heading = doc.createElement('h2');
      const close = doc.createElement('button'), body = doc.createElement('div');
      const headingId = 'atlas-observation-' + id + '-title';
      header.className = 'atlas-observation-header';
      heading.id = headingId;
      heading.textContent = label;
      body.className = 'atlas-observation-body';
      close.type = 'button'; close.textContent = '关闭'; close.dataset.atlasObservationClose = id;
      close.addEventListener('click', () => dialog.close());
      words.append(eyebrow, heading); header.append(words, close); dialog.append(header, body);
      dialog.setAttribute('aria-labelledby', headingId);
      dialog.addEventListener('keydown', event => event.stopPropagation());
      const afterOpen = render({ doc, dialog, body, heading, eyebrow, close });
      dialog.addEventListener('close', () => {
        dialog.remove();
        if (state.dialog === dialog) state.dialog = null;
        if (launch.isConnected && roots.get(app) === state && !state.dialog?.open) launch.focus();
      }, { once: true });
      state.dialog = dialog;
      doc.body.append(dialog);
      dialog.showModal();
      (body.querySelector('[autofocus]') ?? close).focus();
      if (typeof afterOpen === 'function') afterOpen();
    });
    app.append(launch);
  };
}
