/* views/chat */
(()=>{
/* Team chat: one room for everyone, private messages between people, and announcements from the admin */
const U = B.ui, E = B.esc;
let ch = 'all';
const dm = (a, b) => 'dm:' + [a, b].sort().join('|');
const mine = c => c === 'all' || c.split(/[:|]/).includes(B.session);
B.chat = {};
B.chat.unread = (c = null) => { const u = B.me(); if (!u) return 0; const r = u.read || {}; return B.D.messages.filter(m => mine(m.ch) && (!c || m.ch === c) && m.from !== u.id && m.at > (r[m.ch] || '')).length; };
B.chat.announcement = () => { const u = B.me(); return B.D.messages.find(m => m.ann && m.at > (u?.annSeen || '')); };
// a clock while a message waits for the internet, a tick once everyone can get it
const tick = m => !B.sync.backend ? '' : !B.sync.isSent('messages~' + m.id) ? `<i class="mt wait" title="Waiting to send">${B.ic('clock')}</i>` : `<i class="mt sent" title="Sent">${B.ic('check')}</i>`;
const when = iso => { const d = new Date(iso), today = B.ymd(d) === B.today(); return today ? d.toTimeString().slice(0, 5) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + d.toTimeString().slice(0, 5); };

B.views.chat = (root, arg) => {
  const me = B.me(), again = () => B.views.chat(root);
  if (arg) ch = arg.startsWith('dm:') || arg === 'all' ? arg : dm(me.id, arg);
  if (!mine(ch)) ch = 'all';
  // read up to the newest message here (saved only when that changes, so devices don't keep re-saving it)
  const newest = B.D.messages.reduce((t, m) => (m.ch === ch && m.at > t ? m.at : t), '');
  if (newest && (me.read?.[ch] || '') < newest) { (me.read = me.read || {})[ch] = newest; B.save(); }
  const others = B.D.users.filter(u => u.active && u.id !== me.id);
  const msgs = B.D.messages.filter(m => m.ch === ch).sort((a, b) => a.at.localeCompare(b.at)).slice(-80);
  const title = ch === 'all' ? 'Everyone' : B.name('users', ch.slice(3).split('|').find(x => x !== me.id));
  root.innerHTML = `<div class="content" style="margin-top:4px"><div class="chat card">
  <aside class="rooms"><h3>Chats</h3><button class="room ${ch === 'all' ? 'on' : ''}" data-c="all"><span class="av">${B.ic('people')}</span><span><b>Everyone</b><small>The whole team</small></span>${B.chat.unread('all') ? `<i class="badge">${B.chat.unread('all')}</i>` : ''}</button>
  ${others.map(u => { const c = dm(me.id, u.id), n = B.chat.unread(c), last = B.D.messages.filter(m => m.ch === c).at(-1); return `<button class="room ${ch === c ? 'on' : ''}" data-c="${c}"><span class="av">${E(B.initials(u.name))}</span><span><b>${E(u.name)}</b><small>${last ? E(last.text.slice(0, 34)) : E(B.role(u)?.name || '')}</small></span>${n ? `<i class="badge">${n}</i>` : ''}</button>`; }).join('')}</aside>
  <section class="talk"><header><button class="btn icon ghost sm bk" aria-label="Back to chats">${B.ic('arrow')}</button><b>${E(title)}</b></header>
  <div class="msgs" aria-live="polite">${msgs.map(m => `<div class="msg ${m.from === me.id ? 'me' : ''} ${m.ann ? 'ann' : ''}">${m.from !== me.id && ch === 'all' ? `<small>${E(B.name('users', m.from))}</small>` : ''}${m.ann ? `<small>${B.ic('bolt')} Announcement</small>` : ''}<p>${E(m.text).replace(/\n/g, '<br>')}</p><time>${when(m.at)}${m.from === me.id ? tick(m) : ''}</time></div>`).join('') || '<p class="muted" style="text-align:center;margin:auto">No messages yet. Say hello.</p>'}</div>
  <form class="send"><textarea rows="1" placeholder="Write a message" aria-label="Message" maxlength="2000"></textarea>${B.isAdmin() && ch === 'all' ? `<label class="check" title="Shows at the top of everyone's dashboard"><input type="checkbox" class="an"><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>Announce</label>` : ''}<button class="btn pri icon" aria-label="Send">${B.ic('arrow')}</button></form></section></div>
  ${!B.sync.backend ? '<p class="sample" style="margin-top:10px">Messages are saved on this device. They reach everyone once this device is connected to the shared online system.</p>' : B.sync.state === 'offline' ? '<p class="sample" style="margin-top:10px">You are offline. Keep writing: your messages send by themselves when the internet is back.</p>' : ''}</div>`;
  const box = U.$('.msgs', root); box.scrollTop = box.scrollHeight;
  U.$('.chat', root).classList.toggle('open', !!arg || ch !== 'all' || innerWidth > 760);
  U.$$('.room', root).forEach(b => (b.onclick = () => { ch = b.dataset.c; location.hash = '#chat/' + ch; }));
  U.$('.bk', root).onclick = () => U.$('.chat', root).classList.remove('open');
  const ta = U.$('textarea', root);
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); U.$('.send', root).requestSubmit(); } };
  U.$('.send', root).onsubmit = e => {
    e.preventDefault(); const t = ta.value.trim(); if (!t) return U.shake(ta);
    const ann = !!U.$('.an', root)?.checked;
    B.D.messages.push({ id: 'm' + B.uid(), ch, from: me.id, at: new Date().toISOString(), text: t, ann }); B.save();
    if (ann) B.log('Announcement sent');
    again(); U.$('textarea', root)?.focus();
  };
  ta.focus({ preventScroll: true });
};
B.seedChat = d => {
  const T = B.today(), at = (ago, h, m) => `${B.addDays(T, -ago)}T${B.pad(h, 2)}:${B.pad(m, 2)}:00.000Z`, u = i => d.users[i]?.id;
  d.messages = [
    { id: 'm1', ch: 'all', from: 'u_admin', at: at(3, 6, 5), text: 'Good morning team. From Monday, every enquiry goes into Enquiries the moment it comes in, so nothing is missed.', ann: true },
    { id: 'm2', ch: 'all', from: u(2), at: at(3, 6, 20), text: 'Noted, thank you.' },
    { id: 'm3', ch: 'all', from: u(5), at: at(1, 9, 40), text: 'Truck BCK 4418 is back from the workshop. Clutch done.' },
    { id: 'm4', ch: 'all', from: u(3), at: at(0, 7, 15), text: 'Has anyone got the latest price for 110 mm HDPE pipes? A client is asking.' },
    { id: 'm5', ch: 'dm:' + ['u_admin', u(1)].sort().join('|'), from: u(1), at: at(0, 8, 2), text: 'Payroll for December is ready for you to check when you have a minute.' }
  ];
};

})();