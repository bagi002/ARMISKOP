import { MINISTRY_KEYS, resolvePostLabel } from './governmentCatalog.js';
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
    if (score > 0 && (!best || score > best.score)) best = { candidate, score };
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
    let pick = null;
    MINISTRY_KEYS.filter((post) => !state.posts.some((entry) => entry.post === post)).forEach((post) => {
      const best = bestCandidate(state.posts, post, state.pool, state.turnNumber);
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

function replaceWeak(state, params, actions, notes) {
  MINISTRY_KEYS.forEach((post) => {
    const holder = state.posts.find((entry) => entry.post === post);
    if (!holder || state.turnNumber - holder.appointedTurn < params.minTurnsInPost) return;
    const current = scoreOf(state.posts, post, holder.engineer, state.turnNumber);
    const best = bestCandidate(state.posts, post, state.pool, state.turnNumber);
    if (!best || best.score < current * (1 + params.minGainPercent / 100) || best.score <= current) return;
    holder.engineer = best.candidate;
    holder.appointedTurn = state.turnNumber;
    state.pool = state.pool.filter((entry) => entry.id !== best.candidate.id);
    actions.push({
      type: 'replace', post, engineerId: best.candidate.id,
      reason: `${resolvePostLabel(post)}: ${best.candidate.name} umjesto dosadasnjeg ministra (snaga ${percent(best.score)} prema ${percent(current)})`
    });
  });
  if (!actions.some((action) => action.type === 'replace')) notes.push('Nijedan kandidat nije dovoljno bolji od sadasnjih ministara.');
}

// Vraca { actions: [{ type, post, engineerId, reason }], notes }.
// fallbackCandidates: inzenjeri iz konfederacije kada lokalni bazen nestane (REQ-SW-725).
function planAppointments({ posts, candidates, fallbackCandidates = [], turnNumber }, params) {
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
  if (params.replaceBetter) replaceWeak(state, params, actions, notes);
  const empty = MINISTRY_KEYS.filter((post) => !state.posts.some((entry) => entry.post === post));
  if (empty.length) notes.push(`Bez kandidata ostaje prazno: ${empty.map(resolvePostLabel).join(', ')}.`);
  notes.push(`Slobodnih kandidata: ${state.pool.length}.`);
  return { actions, notes };
}

export { planAppointments };
