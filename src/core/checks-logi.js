/* core/checks-logi */
(()=>{
/* Logistics checks added to the main list: Congo runs, hired truck payments, driver advances, tyres, parts, loans, fuel and service dates */
const base = B.checks;
B.checks = () => {
  const out = base(), D = B.D, L = B.logi, money = B.sees('money'), add = (k, area, t, s, go, id) => out.push({ k, area, t, s, go, id });
  if (B.can('trips')) {
    D.staff.filter(s => s.role === 'Driver').forEach(s => { const b = L.advBal(s.id); if (b > 0 && !D.trips.some(t => t.driver === s.id && ['Loading', 'In transit'].includes(t.status))) add('warn', 'Logistics', `${s.name} still holds a trip advance`, money ? `${B.money(b)} given and not accounted for. Get the receipts or the change.` : 'Money given for a trip is not accounted for yet.', '#trips'); });
  }
  if (B.can('fleet')) {
    D.tyres.filter(t => t.status === 'Fitted' && L.tyreKm(t) > 90000).forEach(t => add('warn', 'Fleet', `Tyre ${t.serial} has run ${B.fmt(L.tyreKm(t), 0)} km`, `On ${B.get('trucks', t.truck)?.reg || 'a truck'}, ${t.pos}. Check the tread.`, '#fleet', t.id));
    D.parts.forEach(p => { const s = L.partStock(p); if (s.q <= B.n(p.min)) add(s.q <= 0 ? 'bad' : 'warn', 'Fleet', `${p.name} ${s.q <= 0 ? 'is out' : 'is low'} in the parts store`, `${B.fmt(s.q, 0)} left, keep at least ${B.fmt(p.min, 0)}.`, '#parts/' + p.id, p.id); });
    const per = L.period('quarter');
    D.trucks.filter(t => t.type !== 'Trailer' && t.type !== 'Service vehicle').forEach(t => { const f = L.fuelStats(t.id, per); if (f.kmpl && f.kmpl < f.target * 0.85) add('warn', 'Fuel', `${t.reg} is doing ${f.kmpl} km per litre`, `Its target is ${f.target}. Check the driver, tyres and injectors.`, '#fleet'); });
    D.trucks.filter(t => t.serviceDate).forEach(t => { const d = B.daysTo(t.serviceDate); if (d <= 7) add(d < 0 ? 'bad' : 'warn', 'Fleet', `${t.reg} service ${d < 0 ? 'was due' : 'is due'} ${B.d(t.serviceDate)}`, 'Book it in at the workshop.', '#fleet'); });
    money && D.services.filter(s => s.credit && !s.paid && s.due && B.daysTo(s.due) < 0).forEach(s => add('bad', 'Fleet', `Garage bill overdue: ${s.garage || 'garage'}`, `${B.money(s.cost)} was due ${B.d(s.due)}.`, '#parts'));
    money && D.parts.forEach(p => (p.moves || []).filter(m => m.credit && !m.paid && m.due && B.daysTo(m.due) < 0).forEach(m => add('bad', 'Fleet', `Parts bill overdue: ${m.supplier || 'supplier'}`, `${B.money(B.n(m.qty) * B.n(m.cost))} for ${p.name} was due ${B.d(m.due)}.`, '#parts')));
  }
  if (B.sees('finance') || B.isAdmin()) D.loans.forEach(l => { const s = L.loanState(l); if (s.late) add('bad', 'Money', `Loan instalment to ${l.lender} is late`, `${B.money(s.emi)} was due ${B.d(s.due)}.`, '#loans/' + l.id, l.id); else if (s.due && B.daysTo(s.due) <= 5) add('warn', 'Money', `Loan instalment to ${l.lender} due ${B.d(s.due)}`, `${B.money(s.emi)}.`, '#loans/' + l.id, l.id); });
  return out.sort((a, b) => (a.k === b.k ? 0 : a.k === 'bad' ? -1 : 1));
};

})();