import { withReturnPath } from './cityReturnPath.js';
import { DEFENSE_POST, defenseDeskHref } from './defenseDeskUi.js';

const CANDIDATE_PARAM = 'candidate';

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
  CABINET_VIEWS,
  CANDIDATE_PARAM,
  MINISTRY_VIEWS,
  buildCabinetRows,
  cabinetSearch,
  isMinisterPostFilled,
  ministryAppointHref
};
