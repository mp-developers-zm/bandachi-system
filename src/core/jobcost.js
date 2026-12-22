/* core/jobcost */
(()=>{
/* Job costs: what we will pay to get the things on a client order.
   Each order has one job cost record. Staff put in the costs and send them; only the admin approves (the server
   checks this too). Approved costs go to Job costs in Money, one expense for each supplier, and follow the real
   price once something is marked as bought. The record never holds the client's selling prices, so staff who may
   not open orders can still put in costs. */
const J = (B.jobcost = {});
const n = B.n, r = B.round;

J.id = order => 'jc_' + order;
J.of = order => B.get('jobcosts', J.id(order));
J.canSee = () => B.isAdmin() || B.can('quotes') || B.can('stock');
J.amount = l => r(n(l.qty) * n(l.cost));
J.total = jc => r((jc?.lines || []).reduce((s, l) => s + J.amount(l), 0));
J.got = (jc, l) => jc?.bought?.[l.id];
J.paid = jc => r((jc?.lines || []).reduce((s, l) => s + n(J.got(jc, l)?.paid), 0));
// what it comes to now: the real price for what is bought, the approved cost for the rest
J.now = jc => r((jc?.lines || []).reduce((s, l) => s + (J.got(jc, l) ? n(J.got(jc, l).paid) : J.amount(l)), 0));
J.left = jc => (jc?.lines || []).filter(l => !J.got(jc, l));
J.started = jc => (jc?.lines || []).some(l => n(l.cost) > 0) || Object.keys(jc?.bought || {}).length > 0;
J.supplier = l => (l.supplier && B.get('suppliers', l.supplier)?.name) || 'Supplier not chosen yet';
// the step it is at: [name, colour]
J.step = jc => {
  if (!jc || jc.status === 'To cost') return jc?.cancelled ? ['Cancelled', ''] : ['Costs needed', ''];
  if (jc.cancelled) return ['Cancelled', ''];
  if (jc.status === 'Waiting') return ['Waiting for approval', 'warn'];
  if (jc.status === 'Sent back') return ['Sent back', 'bad'];
  const left = J.left(jc).length, all = jc.lines.length;
  return !left ? ['Bought', 'ok'] : left < all ? [`Bought ${all - left} of ${all}`, 'ok'] : ['Approved to buy', 'ok'];
};
J.note = (jc, t) => { (jc.log = jc.log || []).push({ id: B.uid(), at: new Date().toISOString(), by: B.session || '', t }); };
J.save = jc => { B.put('jobcosts', jc); J.post(jc); B.badges?.(); };

// every order gets its job cost page: the items and quantities only, no selling prices. Admin's device does this,
// because only the admin holds the orders.
J.ensure = o => {
  if (!B.isAdmin() || !o?.id) return null;
  const was = J.of(o.id), sig = JSON.stringify((o.lines || []).map(l => [l.desc, l.detail || '', n(l.qty)]));
  const jc = was ? structuredClone(was) : { id: J.id(o.id), made: Date.now(), order: o.id, status: 'To cost', bought: {}, log: [] };
  Object.assign(jc, { no: o.no, client: o.client || '', title: o.title || '', need: o.need || '', division: o.division || 'Supply', cancelled: o.status === 'Cancelled' });
  if (jc.osig !== sig) {
    if (!was || (jc.status === 'To cost' && !J.started(jc))) jc.lines = (o.lines || []).filter(l => l.desc).map(l => ({ id: B.uid(), desc: l.desc, detail: l.detail || '', qty: n(l.qty) || 1, unit: l.unit || '', product: l.product || '', supplier: '', cost: '' }));
    else jc.changed = true; // costs are already in: keep them, and say the order changed
    jc.osig = sig;
  }
  if (JSON.stringify(jc) !== JSON.stringify(was)) { B.put('jobcosts', jc); J.post(jc); }
  return J.of(o.id);
};
J.ensureAll = () => { if (B.isAdmin()) B.D.orders.filter(o => J.of(o.id) || !(o.status === 'Cancelled' || o.invoice || ['Invoiced', 'Approved'].includes(o.status))).forEach(J.ensure); };

// steps
J.send = jc => { jc.status = 'Waiting'; jc.sentBy = B.session || ''; jc.sentAt = new Date().toISOString(); delete jc.reason; J.note(jc, `Costs sent for approval: ${B.money(J.total(jc))}`); J.save(jc); B.log(`Job cost for ${jc.no} sent for approval`); };
J.approve = jc => {
  if (!B.isAdmin()) return false;
  Object.assign(jc, { status: 'Approved', approvedBy: B.session || '', approvedAt: new Date().toISOString(), approvedTotal: J.total(jc) });
  delete jc.reason; delete jc.changed;
  J.note(jc, `Approved to buy: ${B.money(jc.approvedTotal)}`); J.save(jc); B.log(`Job cost for ${jc.no} approved, ${B.money(jc.approvedTotal)}`); return true;
};
J.sendBack = (jc, why) => { if (!B.isAdmin()) return; jc.status = 'Sent back'; jc.reason = why || ''; J.note(jc, `Sent back${why ? ': ' + why : ''}`); J.save(jc); B.log(`Job cost for ${jc.no} sent back`); };
J.takeBack = jc => { if (!B.isAdmin()) return; jc.status = 'Waiting'; ['approvedBy', 'approvedAt', 'approvedTotal'].forEach(k => delete jc[k]); J.note(jc, 'Approval taken back'); J.save(jc); B.log(`Job cost approval for ${jc.no} taken back`); };
J.waiting = () => B.D.jobcosts.filter(j => j.status === 'Waiting' && !j.cancelled);
J.toCost = () => B.D.jobcosts.filter(j => ['To cost', 'Sent back'].includes(j.status) && !j.cancelled);
// what needs the person who is signed in
J.badge = () => (B.isAdmin() ? J.waiting().length : J.canSee() ? J.toCost().length : 0);

// Money: one job cost expense for each supplier. Before approval only what is already bought counts.
const canPost = () => B.isAdmin() || (B.can('expenses') && B.sees('finance'));
J.post = jc => {
  if (!canPost()) return;
  const live = jc.status === 'Approved' && !jc.cancelled, groups = {};
  (jc.lines || []).forEach(l => { if (J.got(jc, l) || live) (groups[l.supplier || 'none'] = groups[l.supplier || 'none'] || []).push(l); });
  const want = {};
  Object.entries(groups).forEach(([sup, ls]) => {
    const got = ls.map(l => J.got(jc, l)).filter(Boolean), last = got.map(g => g.date || '').sort().at(-1) || '';
    want[`${jc.id}_${sup}`] = {
      jc: jc.id, kind: 'job', order: jc.order, division: jc.division || 'Supply', cat: 'Goods for orders', payee: J.supplier(ls[0]),
      date: String(jc.approvedAt || '').slice(0, 10) || last || B.today(),
      items: ls.map(l => { const g = J.got(jc, l); return g ? { desc: `${l.desc} (${B.fmt(l.qty, 0)})`, qty: 1, price: n(g.paid) } : { desc: l.desc, qty: n(l.qty), price: n(l.cost) }; }),
      amount: r(ls.reduce((s, l) => s + (J.got(jc, l) ? n(J.got(jc, l).paid) : J.amount(l)), 0)),
      tobuy: got.length < ls.length, paidAmt: r(got.reduce((s, g) => s + n(g.paid), 0)), paidOn: last,
      receipt: [...new Set(got.map(g => g.receipt).filter(Boolean))].join(', '), method: got.at(-1)?.method || 'Bank',
      note: `Job cost for order ${jc.no}`, jcfiles: got.flatMap(g => g.files || [])
    };
  });
  Object.entries(want).forEach(([id, w]) => {
    const was = B.get('expenses', id), sig = JSON.stringify(w); if (was?.jcv === sig) return;
    const { jcfiles, ...rest } = w, own = (was?.files || []).filter(f => !f.jc);
    B.put('expenses', { ...(was || { id, made: Date.now(), by: B.session || '' }), ...rest, files: [...own, ...jcfiles.map(f => ({ ...f, jc: true }))], jcv: sig });
  });
  B.D.expenses.filter(e => e.jc === jc.id && !want[e.id]).forEach(e => B.del('expenses', e.id));
};
J.postAll = () => { if (canPost()) B.D.jobcosts.forEach(J.post); };
B.sync?.on('data', () => { if (B.me()) J.postAll(); });

// so nothing is counted twice: goods received on a supply order for a client order that has job costs in Money
J.covers = (order, paidOnly = false) => !!order && B.D.expenses.some(e => e.jc && e.order === order && (!paidOnly || n(e.paidAmt) > 0));
// a stock item bought for one order goes to the client, not out of the store
J.bought = (order, product) => { const jc = order && product && J.of(order); return jc ? jc.lines.filter(l => l.product === product && J.got(jc, l)).reduce((s, l) => s + n(l.qty), 0) : 0; };
J.offShelf = (o, l) => (B.D.pos.some(p => p.order === o.id && p.status === 'Received' && (p.lines || []).some(x => x.product === l.product)) ? n(l.qty) : Math.max(0, n(l.qty) - J.bought(o.id, l.product)));

// Needs attention
const alerts = B.calc.alerts;
B.calc.alerts = () => {
  const a = alerts(), w = J.badge(), one = w === 1;
  if (w) a.unshift(B.isAdmin() ? { k: 'warn', ic: 'cart', t: `${w} job ${one ? 'cost' : 'costs'} to approve`, s: 'Staff are waiting to go and buy', go: '#orders/cost' } : { k: 'warn', ic: 'cart', t: `${w} ${one ? 'order needs its' : 'orders need their'} costs`, s: 'Put in what we will pay for the items', go: '#orders/cost' });
  return a;
};
})();
