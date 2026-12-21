/* app/boot */
(()=>{
/* Start: load this device's saved copy, set light or dark, show the sign-in or the app, then connect to the shared system */
B.views = B.views || {};
(async () => {
  await B.sync.boot();
  const fresh = B.load();
  B.sync.start(fresh);
  await B.autoClear();
  // quotation 007487's client gets the phone and email printed on the original
  B.clientData?.fix();
  B.sync.on('data', () => B.autoClear());
  B.theme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', B.theme);
  if (B.resume()) B.renderShell(); else B.gate();
  // every device signs in to the server by itself and shares its work once the admin has linked it
  const link = async () => { try { await B.supa.auto(); } catch {} return B.syncUI.connect(); };
  link().then(() => B.signup?.load());
  addEventListener('online', () => { if (!B.sync.backend) link(); });
  setInterval(() => { if (!B.sync.backend && navigator.onLine !== false && !document.hidden) link(); }, 60000);
})();

})();