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
  // a device linked to the server belongs to one person: only they can sign in on it. Everyone else needs
  // their own device linked by the admin, so nobody can pick another person's name and set a PIN for them.
  const server = !!B.supa?.config?.(), owner = B.supa?.linked?.()?.app_user;
  const users = B.D.users.filter(u => u.active && (!owner || u.id === owner)).sort((a, b) => (a.id === 'u_admin' ? -1 : b.id === 'u_admin' ? 1 : a.name.localeCompare(b.name)));
  document.getElementById('root').innerHTML = `<div class="field" aria-hidden="true"><i></i><i></i></div><div class="gate"><div class="panel glassy"><img class="logo" src="${B_IMG.full}" alt="Bandachi Enterprises Ltd"><p class="tagline">Top-quality supply solutions tailored to the unique demands of a wide range of industries.</p><div class="step"></div>
    <p class="credit-line">Developed by <img src="${B_IMG.isell}" alt="iSell"> Powered by <img src="${B_IMG.mp}" alt="M&amp;P Developers"></p></div></div>`;
  host = U.$('.gate .step');
  const pick = () => {
    host.onkey = null;
    // not linked yet: no names, no sample data, only the ways in (staff ask the admin, the admin uses an admin code)
    if (server && !owner) {
      host.innerHTML = `<h1>Set up this device</h1><p class="muted">This device is not linked to Bandachi yet, so it shows no work. Staff tap Create an account or Sign in, and the admin lets them in from the admin's computer.</p>${B.signup?.entry() || ''}`;
      B.signup?.bind(host, pick, who); return;
    }
    if (owner && !users.length) {
      host.innerHTML = `<h1>Getting your details</h1><p class="muted">This device is linked. Your details are coming from the Bandachi server…</p><div class="su-spin" aria-hidden="true"></div><button class="btn ghost gt-re" style="margin-top:14px">Reload</button>`;
      U.$('.gt-re', host).onclick = () => location.reload();
      const t = setInterval(() => { if (!host.isConnected) return clearInterval(t); if (B.get('users', owner)) { clearInterval(t); pick(); } }, 1500);
      return;
    }
    host.innerHTML = `<h1>${owner ? 'Welcome back' : 'Who is signing in?'}</h1><p class="muted">${owner ? 'Tap your name, then type your 5-digit PIN.' : 'Tap your name, then type your 5-digit PIN.'}</p><div class="people">${users.map(u => `<button class="person" data-u="${u.id}"><span class="av">${E(B.initials(u.name))}</span><b>${E(u.name)}</b><small>${E(B.role(u)?.name || '')}</small></button>`).join('')}</div>${owner ? `<p class="muted" style="margin-top:16px;font-size:13px">This device is linked to ${E(users[0]?.name || 'one person')}. Anyone else signs in on their own device.</p>` : B.signup?.entry() || ''}`;
    U.$$('.person', host).forEach(b => (b.onclick = () => who(B.get('users', b.dataset.u))));
    B.signup?.bind(host, pick, who);
  };
  const who = u => {
    if (!u || (owner && u.id !== owner)) return pick();
    if (!u.pinHash) {
      let first = '';
      const p = pad(host, `Hi ${u.name.split(' ')[0]}, set your PIN`, 'Choose 5 digits only you know. You will use them every time you sign in.', async d => {
        if (!first) { if (/^(\d)\1{4}$/.test(d) || '0123456789'.includes(d) || '9876543210'.includes(d)) return 'Too easy to guess. Pick another five digits.'; first = d; U.$('h1', host).textContent = 'Type it once more'; return ''; }
        if (d !== first) { first = ''; U.$('h1', host).textContent = `Hi ${u.name.split(' ')[0]}, set your PIN`; return 'Those did not match. Start again.'; }
        u.pinHash = await B.crypto.pinMake(u.id, d); B.log(`${u.name} set a PIN`); enter(u); return '';
      }, pick);
      return p;
    }
    if (!B.role(u)?.admin && B.pinReset.state(u) === 'approved') return B.pinReset.setNew(host, u, pick, enter);
    const p = pad(host, `Welcome back, ${u.name.split(' ')[0]}`, 'Type your 5-digit PIN.', async d => {
      const wait = lockFor(u); if (wait) return `Too many wrong tries. Wait ${Math.ceil(wait / 1000)} seconds.`;
      const ck = await B.crypto.pinCheck(u.id, d, u.pinHash);
      if (ck.ok) { if (ck.upgrade) u.pinHash = await B.crypto.pinMake(u.id, d); enter(u); return ''; }
      u.fails = (u.fails || 0) + 1;
      if (u.fails % 5 === 0) { u.lockUntil = Date.now() + 60e3 * 2 ** (u.fails / 5 - 1); B.log(`${u.name}'s sign-in locked after ${u.fails} wrong PINs`); }
      B.save();
      const w2 = lockFor(u); return w2 ? `Locked for ${Math.ceil(w2 / 1000)} seconds after 5 wrong tries.` : `That PIN is not right. ${5 - (u.fails % 5)} tries left before a short lock.`;
    }, pick);
    if (lockFor(u)) p.say(`Too many wrong tries. Wait ${Math.ceil(lockFor(u) / 1000)} seconds.`);
    if (!B.role(u)?.admin) B.pinReset.button(host, u, p);
    if (B.role(u)?.admin) { // forgot the admin PIN: only the owner of this online system can clear it (the shared store lets only the owner read it)
      host.insertAdjacentHTML('beforeend', '<button class="btn ghost sm forgot">Forgot your PIN?</button>');
      U.$('.forgot', host).onclick = async e => {
        const b = e.currentTarget; b.disabled = true; b.textContent = 'Checking you are the owner…';
        let ok = false, why = 'Only the owner of this Bandachi system can reset the admin PIN, from their own Claude account.';
        try { if (!window.claude?.use) why = 'This copy is not connected to the online system. Open the online Bandachi system as its owner to reset the PIN.'; else { const db = await Promise.race([window.claude.use('db'), new Promise((_, r) => setTimeout(() => r(new Error('slow')), 15000))]); await db.collection('sync').doc('settings~main').get(); ok = true; } }
        catch (err) { if (navigator.onLine === false) why = 'Connect to the internet first, so the system can check you are its owner.'; }
        if (!ok) { b.disabled = false; b.textContent = 'Forgot your PIN?'; p.say(why); return; }
        u.pinHash = ''; u.fails = 0; u.lockUntil = 0; B.save(); B.log('Admin PIN reset by the owner of the system');
        who(u);
      };
    }
  };
  addEventListener('keydown', onKey);
  pick();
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
    u.pinHash = await B.crypto.pinMake(u.id, d); B.save(); B.log(`${u.name} changed their PIN`); sh.close(); U.success('PIN changed', 'Use the new PIN next time you sign in.'); return '';
  }, sh.close);
  const k = e => box.onkey?.(e); addEventListener('keydown', k); const old = sh.close; sh.close = () => { removeEventListener('keydown', k); old(); };
  run();
};

})();