/* core/samples */
(()=>{
/* The system starts empty for real work. The made-up sample records can be cleared, and brought back from Settings by the admin.
   Kept when clearing: the roles, the admin sign-in, company settings, document numbers, Bandachi's real compliance papers,
   and, in the private build, the real client with its quotation 007487. */
const KEEP = B.KEEP = { users: u => u.id === 'u_admin', docs: () => true }; // core/client-data adds the real client and quotation 007487 (kept out of the public code)
const SKIP = new Set(['roles', 'activity']);
const parts = () => B.COLLS.filter(c => !SKIP.has(c));

// take the sample records out of a data set (used for a brand-new device)
B.stripSamples = d => {
  parts().forEach(c => { d[c] = (d[c] || []).filter(x => x.made || (KEEP[c] || (() => false))(x)); });
  d.settings.cashNow = ''; d.settings.samplesCleared = true; d.settings.samplesLoaded = false;
  return d;
};
// how many sample-looking records are still here
B.sampleCount = () => parts().reduce((n, c) => n + (B.D[c] || []).filter(x => !x.made && !(KEEP[c] || (() => false))(x)).length, 0);

// clear them from this device and, through syncing, from the shared system. A copy stays on this device.
// all: the first clear of the old demo, when nothing real had been entered yet; otherwise only records marked as samples go
B.clearSamples = async (all = false) => {
  await B.sync.keep('before-clear', { at: new Date().toISOString(), data: structuredClone(B.D) });
  if (all) B.stripSamples(B.D); else { parts().forEach(c => { B.D[c] = B.D[c].filter(x => !x.sample); }); B.D.settings.samplesCleared = true; B.D.settings.samplesLoaded = false; }
  B.save(); B.log('Sample data cleared so real records can be entered');
  return true;
};
// clear left-over samples once, unless the admin chose to load them
B.autoClear = async () => { const s = B.D.settings; if (s.samplesCleared || s.samplesLoaded || !B.sampleCount()) return false; await B.clearSamples(true); if (B.session && B.cur) B.route(); return true; };
// put the copy back (only on the device that cleared)
B.restoreCleared = async () => {
  const k = await B.sync.kept('before-clear'); if (!k?.data) return false;
  parts().forEach(c => { const have = new Set(B.D[c].map(x => x.id)); (k.data[c] || []).forEach(x => { if (!have.has(x.id)) B.D[c].push(x); }); });
  B.save(); B.log('Cleared sample data brought back'); return true;
};
// fresh samples, for training or a demo; they come in next to real records and are marked so they can be cleared again
B.loadSamples = () => {
  const d = B.seed(); B.seedFix(d);
  let n = 0;
  parts().forEach(c => { const have = new Set(B.D[c].map(x => x.id)); (d[c] || []).forEach(x => { if (have.has(x.id) || (c === 'users' && x.id === 'u_admin')) return; x.sample = true; B.D[c].push(x); n++; }); });
  B.D.settings.samplesCleared = false; B.D.settings.samplesLoaded = true; B.save(); B.log(`Sample data loaded (${n} records)`); return n;
};
})();
