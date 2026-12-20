const CABINET_VIEWS = [
  { key: 'cabinet', label: 'Kabinet' },
  { key: 'decisions', label: 'Odluke' },
  { key: 'reshuffle', label: 'Rekonstrukcija' }
];

const MINISTRY_VIEWS = [
  { key: 'office', label: 'Nosilac' },
  { key: 'mandate', label: 'Smjernice' },
  { key: 'report', label: 'Izvještaj' },
  { key: 'history', label: 'Istorija' }
];

function buildCabinetRows(cabinet, record) {
  const seats = [cabinet.premier, ...cabinet.ministers].filter(Boolean);
  return seats.map((seat, index) => {
    const decisions = (record.pendingDecisions ?? []).filter(({ post }) => post === seat.key);
    const deadline = decisions.reduce((min, item) => Math.min(min, item.expiresTurn ?? Infinity), Infinity);
    return {
      ...seat, index, decisions, deadline, managed: Boolean(record.managed?.[seat.key]),
      priority: decisions.length ? 0 : seat.retirement ? 1 : seat.vacant ? 2 : 3
    };
  }).sort((a, b) => a.priority - b.priority || (a.deadline === b.deadline ? 0 : a.deadline - b.deadline) || a.index - b.index);
}

function cabinetSearch(current, updates) {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(updates)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

export { CABINET_VIEWS, MINISTRY_VIEWS, buildCabinetRows, cabinetSearch };
