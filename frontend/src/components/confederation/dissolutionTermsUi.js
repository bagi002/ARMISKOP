const ASSIGNMENTS = Object.freeze({
  armies: 'Savezne vojske i nazivi', units: 'Jedinice', weapons: 'Naoružanje', obligations: 'Krediti, ugovori i odredbe'
});
const OBLIGATION_LABELS = Object.freeze({
  credit: 'Kredit', reparations: 'Reparacije', imf: 'MMF zajam', peace: 'Mirovna odredba',
  treaty: 'Sporazum', procurement: 'Nabavka'
});
const TERMS_INITIAL = { successorId: null, treasury: [], armies: [], units: [], weapons: [], obligations: [], clauses: '' };

function assignmentKey(item) {
  return item.kind ? `${item.kind}:${item.id}` : String(item.id);
}

function describeAssignment(kind, item) {
  if (kind === 'obligations') {
    const amount = item.amount === null ? '' : ` · ${new Intl.NumberFormat('sr-Latn', { style: 'currency', currency: 'EUR' }).format(item.amount)}`;
    return `${OBLIGATION_LABELS[item.kind]} #${item.id}${item.detail ? ` · ${item.detail}` : ''}${amount}`;
  }
  if (kind === 'weapons') return `${item.name} · ${item.groupName} · ${item.quantity} kom. (#${item.id})`;
  if (kind === 'units') return `${item.name} · ${item.personnel} ljudi (#${item.id})`;
  return item.name;
}

function initializeDissolutionTerms(previous, members) {
  if (!previous) return TERMS_INITIAL;
  const memberIds = new Set(members.map(({ stateId }) => stateId));
  const next = { ...previous, successorId: memberIds.has(previous.successorId) ? previous.successorId : null };
  for (const key of ['treasury', ...Object.keys(ASSIGNMENTS)]) {
    next[key] = previous[key].filter(({ memberId }) => memberIds.has(memberId));
  }
  return next;
}

export { ASSIGNMENTS, assignmentKey, describeAssignment, initializeDissolutionTerms };
