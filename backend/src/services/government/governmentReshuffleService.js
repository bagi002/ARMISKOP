import { MINISTRY_KEYS, PREMIER_POST } from '../../../../shared/government/index.js';
import { CABINET_RESHUFFLE_MIN_REPLACEMENTS, nextCabinetReshuffleTurn } from '../../../../shared/government/cabinetReshufflePolicy.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import {
  findLastCabinetReshuffleTurn, listStateGovernmentPosts, saveCabinetReshuffleTurn
} from '../../repositories/simulationGovernmentRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, validationError } from '../warErrors.js';
import { loadCabinetCandidatePool } from './cabinetCandidateService.js';
import { appointEngineerToPost } from './governmentAppointment.js';

function normalizeAssignments(raw) {
  if (!Array.isArray(raw) || raw.length < CABINET_RESHUFFLE_MIN_REPLACEMENTS || raw.length > MINISTRY_KEYS.length) {
    throw validationError('Rekonstrukcija traži najmanje dva nova ministra.', 'cabinet_reshuffle_minimum');
  }
  const assignments = raw.map((entry) => ({ post: entry?.post, engineerId: Number(entry?.engineerId) }));
  if (assignments.some(({ post, engineerId }) => !MINISTRY_KEYS.includes(post) || !Number.isSafeInteger(engineerId) || engineerId <= 0)
    || new Set(assignments.map(({ post }) => post)).size !== assignments.length
    || new Set(assignments.map(({ engineerId }) => engineerId)).size !== assignments.length) {
    throw validationError('Izaberi različite resore i različite kandidate.', 'cabinet_reshuffle_assignments');
  }
  return assignments;
}

function listAvailableCandidates(pool) {
  return [...pool.candidates, ...pool.fallbackCandidates].filter(({ id }) => !pool.governmentIds.has(id) || pool.memberMinisterIds.has(id));
}

async function findBlockingTurn(stateId, turnNumber) {
  const nextTurn = nextCabinetReshuffleTurn(await findLastCabinetReshuffleTurn(stateId));
  return nextTurn !== null && turnNumber < nextTurn ? nextTurn : null;
}

// Prelazak ministra na mjesto premijera prazni njegov resor, pa se racuna kao nova vlada i dijeli isti razmak.
// Bez toga bi se ministri mijenjali uzastopnim postavljanjem za premijera. Kad drugog kandidata nema, ne blokira se.
// Poziva se unutar transakcije imenovanja.
async function claimMinisterPromotion({ simulationId, state, turnNumber }) {
  const blockedUntil = await findBlockingTurn(state.id, turnNumber);
  if (blockedUntil === null) {
    await saveCabinetReshuffleTurn(state.id, turnNumber);
  } else if (listAvailableCandidates(await loadCabinetCandidatePool(simulationId, state.id)).length) {
    throw conflictError(`Ministar može preuzeti mjesto premijera od poteza ${blockedUntil}; izaberi kandidata van vlade.`, 'cabinet_reshuffle_cooldown');
  }
}

async function applyCabinetReshuffle({ simulationId, state, assignments: raw }) {
  const assignments = normalizeAssignments(raw);
  await runExclusive(() => withTransaction(async () => {
    const turnNumber = await findSimulationTurnNumber(simulationId);
    const posts = await listStateGovernmentPosts(state.id);
    if (!posts.some(({ post }) => post === PREMIER_POST)) {
      throw conflictError('Za rekonstrukciju je potreban premijer.', 'cabinet_reshuffle_no_premier');
    }
    const blockedUntil = await findBlockingTurn(state.id, turnNumber);
    if (blockedUntil !== null) {
      throw conflictError(`Sljedeća rekonstrukcija vlade je dostupna od poteza ${blockedUntil}.`, 'cabinet_reshuffle_cooldown');
    }
    const occupied = new Set(posts.map(({ post }) => post));
    if (assignments.some(({ post }) => !occupied.has(post))) {
      throw conflictError('Rekonstrukcija se odnosi na popunjene resore.', 'cabinet_reshuffle_vacancy');
    }

    const pool = await loadCabinetCandidatePool(simulationId, state.id);
    const available = new Map(listAvailableCandidates(pool).map((candidate) => [candidate.id, candidate]));
    if (assignments.some(({ engineerId }) => !available.has(engineerId))) {
      throw conflictError('Izabrani kandidat više nije dostupan za rekonstrukciju.', 'cabinet_reshuffle_candidate');
    }
    for (const { post, engineerId } of assignments) {
      await appointEngineerToPost({ simulationId, state, post, engineer: available.get(engineerId), posts, turnNumber });
    }
    await saveCabinetReshuffleTurn(state.id, turnNumber);
  }));
}

export { applyCabinetReshuffle, claimMinisterPromotion };
