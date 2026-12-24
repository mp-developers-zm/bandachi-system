/* app/lock */
(()=>{
/* Sign-in: pick your name, then your own 5-digit PIN. First time, you set it. Five wrong tries lock that account for a minute, then longer. */
const U = B.ui, E = B.esc, SK = 'bandachi-session', IDLE = 15 * 60e3;
B.session = null;
const lockFor = u => Math.max(0, (u.lockUntil || 0) - Date.now());

// a PIN pad that resolves with five digits; Escape or Back cancels
const pad = (host, title, sub, onDone, onBack) => {
  let pin = '';
  host.innerHTML = `<button class="btn ghost sm back">${B.ic('arrow')}Back</button><h1>${E(title)}</h1><p class="muted">${E(sub)}</p>
  <div class="dots" aria-hidden="true">${'<i></i>'.repeat(B.PIN_LEN)}</div><p class="msg" aria-live="polite" style="min-height:20px;color:var(--bad);margin:0"></p>
  <div class="pad-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}" aria-label="${n}">${n}</button>`).join('')}<span></span><button data-n="0" aria-label="0">0</button><button class="fn" data-n="del" aria-label="Delete">${B.ic('x')}</button></div>`;
  const dots = U.$$('.dots i', host), msg = U.$('.msg', host);
  const draw = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const key = k => {
    if (k === 'del') pin = pin.slice(0, -1); else if (/^\d$/.test(k) && pin.length < B.PIN_LEN) pin += k;
    draw();
    if (pin.length === B.PIN_LEN) { const p = pin; pin = 'xxxxx'; setTimeout(async () => { let err = ''; try { err = await onDone(p); } catch { err = 'Something went wrong. Try again.'; } if (err) { msg.textContent = err; U.shake(U.$('.dots', host)); } if (err || pin === 'xxxxx') { pin = ''; draw(); } }, 140); }
  };
  U.$$('.pad-keys button', host).forEach(b => (b.onclick = () => key(b.dataset.n)));
  U.$('.back', host).onclick = onBack;
  host.onkey = e => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); else if (e.key === 'Escape') onBack(); };
  return { say: t => (msg.textContent = t) };
};

const enter = u => {
  B.session = u.id; u.fails = 0; u.lockUntil = 0; u.lastIn = new Date().toISOString(); B.save();
  try { sessionStorage.setItem(SK, JSON.stringify({ id: u.id, at: Date.now() })); } catch {}
  B.log(`${u.name} signed in`); removeEventListener('keydown', onKey); B.renderShell();
};
let host = null;
const onKey = e => host?.onkey?.(e);

// the PIN pad, shared with the office check-in screen
B.pinPad = (...a) => pad(...a); B.pinLockFor = u => lockFor(u);
B.gate = () => {
  B.session = null; document.body.classList.remove('drawer');
  document.getElementById('root').innerHTML = `<div class="field" aria-hidden="true"><i></i><i></i></div><div class="gate"><div class="panel glassy"><img class="logo" src="${B_IMG.full}" alt="Bandachi Enterprises Ltd"><p class="tagline">Top-quality supply solutions tailored to the unique demands of a wide range of industries.</p><div class="step"></div>
    <p class="credit-line">Developed by <img src="${B_IMG.isell}" alt="iSell"> Powered by <img src="${B_IMG.mp}" alt="M&amp;P Developers"></p></div></div>`;
  host = U.$('.gate .step');
  /* With the server: everyone signs in on any device with their own name and PIN, checked by the server.
     The device then gets that person's data (the admin gets everything). Without the server: this device's people. */
  const SB = B.supa, server = !!SB?.config?.(), PK = 'bandachi-people';
  const owner = () => SB?.linked?.()?.app_user || '';
  const local = () => B.D.users.filter(u => u.active).sort((a, b) => (a.id === 'u_admin' ? -1 : b.id === 'u_admin' ? 1 : a.name.localeCompare(b.name))).map(u => ({ id: u.id, name: u.name, role: B.role(u)?.name || '' }));
  let people = server ? (() => { try { return JSON.parse(localStorage.getItem(PK) || 'null'); } catch { return null; } })() : null;
  const list = () => people || local();
  let onList = false;
  const pick = () => {
    host.onkey = null; onList = true;
    const ps = list();
    if (server && !ps.length) host.innerHTML = `<h1>Sign in</h1><p class="muted">${navigator.onLine === false ? 'Connect to the internet to sign in.' : 'Getting the list of people…'}</p><div class="su-spin" aria-hidden="true"></div>${B.signup?.entry() || ''}`;
    else host.innerHTML = `<h1>Who is signing in?</h1><p class="muted">Tap your name, then type your 5-digit PIN.</p><div class="people">${ps.map(p => `<button class="person" data-u="${E(p.id)}"><span class="av">${E(B.initials(p.name))}</span><b>${E(p.name)}</b><small>${E(p.role || '')}</small></button>`).join('')}</div>${server ? B.signup?.entry() || '' : ''}`;
    U.$$('.person', host).forEach(b => (b.onclick = () => who(ps.find(p => p.id === b.dataset.u))));
    B.signup?.bind(host, pick, who);
  };
  // the up-to-date list of people from the server
  const refresh = async () => {
    if (!server) return;
    try { await SB.auto(); const r = await SB.loginPeople(); if (Array.isArray(r) && r.length) { const fresh = r.map(x => ({ id: x.id, name: x.name, role: x.role || '' })); const changed = JSON.stringify(fresh) !== JSON.stringify(people); people = fresh; try { localStorage.setItem(PK, JSON.stringify(people)); } catch {} if (changed && onList && host.isConnected && !U.$('.pad-keys, .su-form', host)) pick(); } } catch {}
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // after the server accepted the PIN: this device now works as that person
  const arrive = async (p, d, say) => {
    say('Getting your data…');
    try { await SB.whoami(); } catch {}
    try { await B.syncUI.connect(); } catch {}
    let u = null;
    for (let i = 0; i < 40 && !(u = B.get('users', p.id)); i++) { if (i % 6 === 5) { try { await B.sync.flush(); } catch {} } await wait(700); }
    if (!u) return 'Signed in, but your details did not arrive. Check the internet and try again.';
    u.pinHash = await B.crypto.pinMake(u.id, d); // so this device also works offline for this person
    enter(u); return '';
  };
  const who = p => {
    onList = false;
    if (!p) return pick();
    const u = B.get('users', p.id), first = String(p.name || '').split(' ')[0];
    const pd = pad(host, `Welcome, ${first}`, 'Type your 5-digit PIN.', async d => {
      const wait0 = u ? lockFor(u) : 0; if (wait0 && !server) return `Too many wrong tries. Wait ${Math.ceil(wait0 / 1000)} seconds.`;
      const localOk = async () => !!(u?.pinHash && (await B.crypto.pinCheck(u.id, d, u.pinHash)).ok);
      if (server && navigator.onLine !== false) {
        let r = null, key = '';
        const was = owner();
        // everything typed on this device goes to the server: the last person's unsent work goes up first, under their own sign-in
        if (was && was !== p.id && B.sync.pending) { pd.say('Uploading the last person\'s work…'); try { await Promise.race([B.sync.flush(), wait(12000)]); } catch {} pd.say(''); }
        try { if (!(await SB.auto())) throw new Error('no session'); key = await B.crypto.loginKey(p.id, d); r = await SB.login(p.id, key); } catch { r = null; }
        if (r === 'ok') { if (was !== p.id) B.sync.switchTo(was, p.id); return arrive(p, d, t => pd.say(t)); }
        if (r === 'wrong') return 'That PIN is not right.';
        if (r === 'reset') return setReset(p, u, was);
        if (typeof r === 'string' && r.startsWith('locked:')) return `Too many wrong tries. Wait ${Math.ceil(+r.slice(7) / 60)} minute(s), then try again.`;
        if (r === 'inactive') return 'This account is switched off. Ask the admin.';
        if (r === 'no pin') {
          // first time with the server: the PIN this person already uses on their own device becomes their PIN everywhere
          if (was === p.id && u && (await localOk())) { try { await SB.setLogin(key); } catch {} B.log?.(`${u.name}'s PIN now works on every device`); enter(u); return ''; }
          if (was === p.id && u && !u.pinHash) return setFirst(p, u, d);
          return `${first} has no PIN yet. Tap Forgot your PIN? below to ask the admin, then set one here once they approve.`;
        }
        if (r != null) return 'Could not sign in. Try again.';
      }
      // no internet: the person this device last worked as can still get in
      if (owner() === p.id || !server) {
        if (u && !u.pinHash && !server) return setFirst(p, u, d);
        if (await localOk()) { enter(u); return ''; }
        if (u) { u.fails = (u.fails || 0) + 1; if (u.fails % 5 === 0) u.lockUntil = Date.now() + 60e3 * 2 ** (u.fails / 5 - 1); B.save(); }
        return 'That PIN is not right.';
      }
      return 'Connect to the internet to sign in.';
    }, pick);
    if (server && p.id !== 'u_admin') B.pinReset?.serverButton(host, p, pd);
    return pd;
  };
  // the admin approved a new PIN: choose it twice, then sign in
  const setReset = (p, u, was) => {
    const easy = x => /^(\d)\1{4}$/.test(x) || '0123456789'.includes(x) || '9876543210'.includes(x), nm = String(p.name || '').split(' ')[0];
    let first = '';
    setTimeout(() => { const pp = pad(host, `${nm}, set your new PIN`, 'The admin approved a new PIN for you. Choose 5 digits. Only you know them.', async d => {
      if (!first) { if (easy(d)) return 'Too easy to guess. Pick another five digits.'; first = d; U.$('h1', host).textContent = 'Type it once more'; return ''; }
      if (d !== first) { first = ''; U.$('h1', host).textContent = `${nm}, set your new PIN`; return 'Those did not match. Start again.'; }
      let r = null; try { r = await SB.pinSetReset(p.id, await B.crypto.loginKey(p.id, d)); } catch { r = null; }
      if (r === 'not approved') return 'The approval has run out. Ask the admin again.';
      if (r !== 'ok') return 'Could not save the new PIN. Check the internet and try again.';
      if (was !== p.id) B.sync.switchTo(was, p.id);
      return arrive(p, d, t => pp.say(t));
    }, pick); }, 0);
    return '';
  };
  // a person with no PIN at all yet (a new account on its own device): choose one, and it works everywhere
  const setFirst = (p, u, typed = '') => {
    const easy = x => /^(\d)\1{4}$/.test(x) || '0123456789'.includes(x) || '9876543210'.includes(x);
    let first = typed && !easy(typed) ? typed : '';
    setTimeout(() => { pad(host, first ? 'Type your new PIN once more' : `Hi ${p.name.split(' ')[0]}, choose your PIN`, 'This is your first sign-in. These five digits become your PIN on every device.', async d => {
      if (!first) { if (easy(d)) return 'Too easy to guess. Pick another five digits.'; first = d; U.$('h1', host).textContent = 'Type it once more'; return ''; }
      if (d !== first) { first = ''; U.$('h1', host).textContent = `Hi ${p.name.split(' ')[0]}, choose your PIN`; return 'Those did not match. Start again.'; }
      u.pinHash = await B.crypto.pinMake(u.id, d);
      if (server) { try { await SB.setLogin(await B.crypto.loginKey(u.id, d)); } catch {} }
      B.log(`${u.name} set a PIN`); enter(u); return '';
    }, pick); if (typed && !first) U.$('.msg', host).textContent = 'Too easy to guess. Pick another five digits.'; }, 0);
    return '';
  };
  addEventListener('keydown', onKey);
  pick(); refresh();
};

B.signOut = () => { const u = B.me(); if (u) B.log(`${u.name} signed out`); try { sessionStorage.removeItem(SK); } catch {} B.gate(); };
B.resume = () => {
  try { const s = JSON.parse(sessionStorage.getItem(SK) || 'null'); const u = s && B.get('users', s.id); if (u && u.active && u.pinHash && Date.now() - s.at < IDLE) { B.session = u.id; return true; } } catch {}
  return false;
};
// keep the session fresh while someone is using it; lock after 15 quiet minutes
let idleT;
const touch = () => { if (!B.session) return; try { sessionStorage.setItem(SK, JSON.stringify({ id: B.session, at: Date.now() })); } catch {} clearTimeout(idleT); idleT = setTimeout(() => B.session && B.signOut(), IDLE); };
['pointerdown', 'keydown'].forEach(t => addEventListener(t, touch, { passive: true }));

B.changePin = () => {
  const u = B.me(), sh = U.sheet({ title: 'Change my PIN', body: `<div class="gate-mini"></div>` }), box = U.$('.gate-mini', sh.el);
  let step = 0, next = '';
  const run = () => pad(box, ['Type your current PIN', 'Choose a new PIN', 'Type the new PIN again'][step], 'Five digits.', async d => {
    if (step === 0) { if (!(await B.crypto.pinCheck(u.id, d, u.pinHash)).ok) return 'That is not your current PIN.'; step = 1; run(); return ''; }
    if (step === 1) { if (/^(\d)\1{4}$/.test(d) || '0123456789'.includes(d)) return 'Too easy to guess.'; next = d; step = 2; run(); return ''; }
    if (d !== next) { step = 1; run(); return 'Those did not match.'; }
    u.pinHash = await B.crypto.pinMake(u.id, d); B.save(); if (B.supa?.config?.()) { try { if ((await B.supa.setLogin(await B.crypto.loginKey(u.id, d))) !== 'ok') return 'Could not change it on the server. Check the internet.'; } catch { return 'Could not change it on the server. Check the internet.'; } } B.log(`${u.name} changed their PIN`); sh.close(); U.success('PIN changed', 'Use the new PIN next time you sign in.'); return '';
  }, sh.close);
  const k = e => box.onkey?.(e); addEventListener('keydown', k); const old = sh.close; sh.close = () => { removeEventListener('keydown', k); old(); };
  run();
};

})();