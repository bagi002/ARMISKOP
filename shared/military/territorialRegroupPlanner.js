// Pregrupisavanje po blizini (REQ-SW-1362): koje bataljone zamijeniti ili premjestiti izmedju brigada (ili brigade
// izmedju divizija) da podredjeni stoje blizu svoje formacije. Racuna se nad tackama u km, bez mape i baze.
// member: { id, formationId, pool, x, y, locked }; formation: { id, pool }.
// pool odvaja ono sto se ne mijesa (vid vojske, kopno i avijacija).
const REGROUP_LIMITS = Object.freeze({ minMembers: 2, maxMembers: 4, minGainKm: 25, maxSteps: 40 });

function centerOf(members) {
  if (!members.length) return null;
  return {
    x: members.reduce((sum, member) => sum + member.x, 0) / members.length,
    y: members.reduce((sum, member) => sum + member.y, 0) / members.length
  };
}

// Zbir rastojanja podredjenih do tezista formacije (km); jedan podredjeni nema rasipanje.
function spreadKm(members) {
  const center = centerOf(members);
  return center ? members.reduce((sum, member) => sum + Math.hypot(member.x - center.x, member.y - center.y), 0) : 0;
}

// Najveca udaljenost dva podredjena: "raspon" formacije koji vidi igrac.
function rangeKm(members) {
  let range = 0;
  members.forEach((left, index) => members.slice(index + 1).forEach((right) => {
    range = Math.max(range, Math.hypot(left.x - right.x, left.y - right.y));
  }));
  return range;
}

function withChange(members, removed, added) {
  const rest = removed ? members.filter((member) => member.id !== removed.id) : members;
  return added ? [...rest, added] : rest;
}

// Granice 2-4 podredjena; formacija koja ih vec prelazi smije se samo priblizavati granici.
function limitsOf(size, limits) {
  return { min: Math.min(limits.minMembers, size), max: Math.max(limits.maxMembers, size) };
}

function* candidateChanges(groups, bounds) {
  const entries = [...groups.entries()];
  for (const [fromId, from] of entries) {
    for (const [toId, to] of entries) {
      if (fromId === toId || from.pool !== to.pool) continue;
      const canMove = from.members.length > bounds.get(fromId).min && to.members.length < bounds.get(toId).max;
      for (const member of from.members) {
        if (member.locked) continue;
        if (canMove) yield { fromId, toId, member, partner: null };
        if (fromId > toId) continue;
        for (const partner of to.members) if (!partner.locked) yield { fromId, toId, member, partner };
      }
    }
  }
}

function gainOf(groups, spreads, { fromId, toId, member, partner }) {
  const from = withChange(groups.get(fromId).members, member, partner);
  const to = withChange(groups.get(toId).members, partner, member);
  return spreads.get(fromId) + spreads.get(toId) - spreadKm(from) - spreadKm(to);
}

function closerKm(member, before, after) {
  const from = centerOf(before);
  const to = centerOf(after);
  return Math.hypot(member.x - from.x, member.y - from.y) - Math.hypot(member.x - to.x, member.y - to.y);
}

// Manje rasipanje nije dovoljno: premjestena jedinica mora i sama biti osjetno bliza novoj formaciji, a u zamjeni
// nijedna od dvije ne smije zavrsiti dalje nego sto je bila.
function bringsCloser(groups, { fromId, toId, member, partner }, minGainKm) {
  const from = groups.get(fromId).members;
  const to = groups.get(toId).members;
  const own = closerKm(member, from, withChange(to, partner, member));
  if (!partner) return own >= minGainKm;
  const other = closerKm(partner, to, withChange(from, member, partner));
  return own >= 0 && other >= 0 && Math.max(own, other) >= minGainKm;
}

// Zamjena mijenja dvije jedinice, pa mora donijeti dvostruko; tako se ne predlazu sitne izmjene.
function findBestChange(groups, bounds, limits) {
  const spreads = new Map([...groups].map(([id, group]) => [id, spreadKm(group.members)]));
  let best = null;
  for (const change of candidateChanges(groups, bounds)) {
    const cost = change.partner ? 2 : 1;
    const gain = gainOf(groups, spreads, change);
    if (gain < limits.minGainKm * cost || (best && gain / cost <= best.gain / best.cost)) continue;
    if (bringsCloser(groups, change, limits.minGainKm)) best = { ...change, gain, cost };
  }
  return best;
}

function planTerritorialRegroup(members, formations, options = {}) {
  const limits = { ...REGROUP_LIMITS, ...options };
  const groups = new Map(formations.map((formation) => [formation.id, { pool: formation.pool, members: [] }]));
  members.forEach((member) => groups.get(member.formationId)?.members.push(member));
  // Clan drugog roda (npr. eskadrila u kopnenoj brigadi) ostaje gdje jeste, ali i dalje ulazi u teziste.
  groups.forEach((group) => {
    group.members = group.members.map((member) => (member.pool === group.pool ? member : { ...member, locked: true }));
  });
  const before = new Map([...groups].map(([id, group]) => [id, group.members]));
  const bounds = new Map([...groups].map(([id, group]) => [id, limitsOf(group.members.length, limits)]));
  for (let step = 0; step < limits.maxSteps; step += 1) {
    const change = findBestChange(groups, bounds, limits);
    if (!change) break;
    const from = groups.get(change.fromId);
    const to = groups.get(change.toId);
    from.members = withChange(from.members, change.member, change.partner);
    to.members = withChange(to.members, change.partner, change.member);
  }
  const moves = [...groups].flatMap(([id, group]) => group.members
    .filter((member) => member.formationId !== id)
    .map((member) => ({ memberId: member.id, fromId: member.formationId, toId: id })));
  const summary = [...groups].map(([id, group]) => ({
    id, rangeBefore: rangeKm(before.get(id)), rangeAfter: rangeKm(group.members), sizeBefore: before.get(id).length, sizeAfter: group.members.length
  }));
  return { moves, formations: summary };
}

export { REGROUP_LIMITS, centerOf, planTerritorialRegroup, rangeKm, spreadKm };
