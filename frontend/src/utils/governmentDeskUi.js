import { withReturnPath } from './cityReturnPath.js';
import { DEFENSE_POST, defenseDeskHref } from './defenseDeskUi.js';

const CANDIDATE_PARAM = 'candidate';

// Mjesto u vladi sa otvorenim odlukama i najranijim rokom.
function describeCabinetSeat(seat, record, index = 0) {
  const decisions = (record.pendingDecisions ?? []).filter(({ post }) => post === seat.key);
  return {
    ...seat, index, decisions, managed: Boolean(record.managed?.[seat.key]),
    deadline: decisions.reduce((min, item) => Math.min(min, item.expiresTurn ?? Infinity), Infinity)
  };
}

// Resori po hitnosti: rok odluke, penzija, prazno mjesto, ostali.
function buildCabinetRows(cabinet, record) {
  const seats = [cabinet.premier, ...cabinet.ministers].filter(Boolean);
  return seats.map((entry, index) => {
    const seat = describeCabinetSeat(entry, record, index);
    return { ...seat, priority: seat.decisions.length ? 0 : seat.retirement ? 1 : seat.vacant ? 2 : 3 };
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

// Adresa koja otvara izbor kandidata za bilo koji od 8 resora vlade (REQ-SW-1368).
function ministryAppointHref(simulationId, stateId, post, { returnTo = null, defenseDesk = true } = {}) {
  if (!simulationId || !stateId || !post) return null;
  if (post === DEFENSE_POST && defenseDesk) {
    return defenseDeskHref(simulationId, stateId, returnTo, { pick: true });
  }
  const params = new URLSearchParams({
    tab: 'government',
    cabinetPost: post,
    [CANDIDATE_PARAM]: '1'
  });
  return withReturnPath(`/simulations/${simulationId}/states/${stateId}?${params}`, returnTo);
}

// Provjera da li je resor iz depese popunjen: prednost ima svjez zapis vlade, inace serversko polje postFilled.
function isMinisterPostFilled(decision, record) {
  const postKey = decision?.payload?.post ?? decision?.post;
  const entry = record?.posts?.find((post) => post.post === postKey);
  return entry ? Boolean(entry.holder) : Boolean(decision?.postFilled);
}

export {
  CANDIDATE_PARAM,
  buildCabinetRows,
  cabinetSearch,
  describeCabinetSeat,
  isMinisterPostFilled,
  ministryAppointHref
};
