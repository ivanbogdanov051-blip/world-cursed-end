// Install button in the menu. Browsers only allow installing from a web address, never from an opened file.
(() => {
  const $ = id => document.getElementById(id), row = $('inst'), btn = $('binst'), tip = $('insttip');
  const installed = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
  if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:')
    navigator.serviceWorker.register('sw.js').catch(() => { });

  let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; row.hidden = false; });
  addEventListener('appinstalled', () => { ask = null; row.hidden = true; });
  btn.onclick = async () => {
    if (ask) { const a = ask; ask = null; row.hidden = true; a.prompt(); return; }
    tip.hidden = !tip.hidden;
  };
  // iPhones and iPads have no install popup, so show where the option is
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !installed() && location.protocol !== 'file:') row.hidden = false;
})();
