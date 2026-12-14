import { compareRemainingService, listLastingCandidates } from './cabinetCandidatePolicy.js';
import { CABINET_RESHUFFLE_MIN_REPLACEMENTS, nextCabinetReshuffleTurn } from './cabinetReshufflePolicy.js';
import { MINISTRY_KEYS, PREMIER_POST, resolvePostLabel } from './governmentCatalog.js';
import { projectAppointment } from './governmentProjection.js';

// Imenovanje ministara (REQ-SW-415): ocjena kandidata je snaga doprinosa na funkciji (ista projekcija kao lista
// kandidata). posts: [{ post, appointedTurn, engineer }]; candidates: inzenjeri drzave [{ id, name, perkKey, perkXp, level }].
function scoreOf(posts, post, engineer, turnNumber) {
  return projectAppointment(posts, post, engineer, turnNumber).contribution?.strength ?? 0;
}

function bestCandidate(posts, post, pool, turnNumber) {
  let best = null;
  pool.forEach((candidate) => {
    const score = scoreOf(posts, post, candidate, turnNumber);
    if (score <= 0) return;
    if (!best || score > best.score
      || (score === best.score && compareRemainingService(candidate, best.candidate, turnNumber) < 0)) best = { candidate, score };
  });
  return best;
}

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

function pullFallbackPool(state, notes) {
  if (state.pool.length || !state.fallbackPool?.length) return;
  state.pool = state.fallbackPool;
  state.fallbackPool = [];
  state.usedConfederationFallback = true;
  notes.push(`Rezerva konfederacije: ${state.pool.length} kandidata.`);
}

function fillEmpty(state, actions, notes) {
  for (;;) {
    pullFallbackPool(state, notes);
    const lasting = listLastingCandidates(state.pool, state.turnNumber);
    const pool = lasting.length ? lasting : state.pool;
    let pick = null;
    MINISTRY_KEYS.filter((post) => !state.posts.some((entry) => entry.post === post)).forEach((post) => {
      const best = bestCandidate(state.posts, post, pool, state.turnNumber);
      if (best && (!pick || best.score > pick.score)) pick = { post, ...best };
    });
    if (!pick) return;
    state.posts.push({ post: pick.post, appointedTurn: state.turnNumber, engineer: pick.candidate });
    state.pool = state.pool.filter((entry) => entry.id !== pick.candidate.id);
    const via = state.usedConfederationFallback ? ' (iz konfederacije)' : '';
    actions.push({
      type: 'appoint', post: pick.post, engineerId: pick.candidate.id,
      reason: `${resolvePostLabel(pick.post)}: imenovan ${pick.candidate.name}${via} (snaga ${percent(pick.score)})`
    });
  }
}

// Dodeli različite kandidate. Raniji izbor može preći na sljedećeg
// kandidata kako bi drugi resor dobio svog jedinog prikladnog kandidata.
function assignReplacement(option, selected, visited) {
  for (const candidate of option.candidates) {
    if (visited.has(candidate.engineer.id)) continue;
    visited.add(candidate.engineer.id);
    const existing = selected.get(candidate.engineer.id);
    if (!existing || assignReplacement(existing.option, selected, visited)) {
      selected.set(candidate.engineer.id, { option });
      return true;
    }
  }
  return false;
}

function planReshuffle(state, params, lastReshuffleTurn, notes) {
  if (!state.posts.some(({ post }) => post === PREMIER_POST)) return null;
  const nextTurn = nextCabinetReshuffleTurn(lastReshuffleTurn);
  if (nextTurn !== null && state.turnNumber < nextTurn) {
    notes.push(`Sljedeća rekonstrukcija vlade od poteza ${nextTurn}.`);
    return null;
  }
  const lasting = listLastingCandidates(state.pool, state.turnNumber);
  const options = MINISTRY_KEYS.flatMap((post) => {
    const holder = state.posts.find((entry) => entry.post === post);
    if (!holder || state.turnNumber - holder.appointedTurn < params.minTurnsInPost) return [];
    const current = scoreOf(state.posts, post, holder.engineer, state.turnNumber);
    const candidates = lasting.map((engineer) => ({
      engineer, score: scoreOf(state.posts, post, engineer, state.turnNumber)
    })).filter(({ score }) => score > current && score >= current * (1 + params.minGainPercent / 100))
      .sort((left, right) => right.score - left.score || compareRemainingService(left.engineer, right.engineer, state.turnNumber));
    return candidates.length ? [{ post, candidates }] : [];
  });
  const selected = new Map();
  for (const option of options) assignReplacement(option, selected, new Set());
  if (selected.size < CABINET_RESHUFFLE_MIN_REPLACEMENTS) {
    notes.push('Za rekonstrukciju nedostaju dva dovoljno dobra kandidata za različite resore.');
    return null;
  }
  const assignments = [...selected].map(([engineerId, { option }]) => ({ post: option.post, engineerId }));
  state.pool = state.pool.filter(({ id }) => !selected.has(id));
  return {
    type: 'reshuffle', assignments,
    reason: `Rekonstrukcija vlade obuhvata ${assignments.map(({ post }) => resolvePostLabel(post)).join(', ')}.`
  };
}

// Vraca { actions, notes }; akcija je { type: 'appoint', post, engineerId, reason } ili
// { type: 'reshuffle', assignments: [{ post, engineerId }], reason }.
// fallbackCandidates: inzenjeri iz konfederacije kada lokalni bazen nestane (REQ-SW-725).
function planAppointments({ posts, candidates, fallbackCandidates = [], turnNumber, lastReshuffleTurn = null }, params) {
  const busy = new Set(posts.map((entry) => entry.engineer?.id));
  const state = {
    turnNumber,
    posts: posts.map((entry) => ({ ...entry })),
    pool: candidates.filter((candidate) => !busy.has(candidate.id)),
    fallbackPool: fallbackCandidates.filter((candidate) => !busy.has(candidate.id)),
    usedConfederationFallback: false
  };
  const actions = [];
  const notes = [];
  if (params.fillEmpty) fillEmpty(state, actions, notes);
  const reshuffle = params.replaceBetter && planReshuffle(state, params, lastReshuffleTurn, notes);
  if (reshuffle) actions.push(reshuffle);
  const empty = MINISTRY_KEYS.filter((post) => !state.posts.some((entry) => entry.post === post));
  if (empty.length) notes.push(`Bez kandidata ostaje prazno: ${empty.map(resolvePostLabel).join(', ')}.`);
  notes.push(`Slobodnih kandidata: ${state.pool.length}.`);
  return { actions, notes };
}

export { planAppointments };
