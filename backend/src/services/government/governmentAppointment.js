import { appendCareerEntry } from '../../../../shared/education/index.js';
import { resolvePostLabel } from '../../../../shared/government/index.js';
import { run } from '../../config/database.js';
import { applyGovernmentLeaderName } from '../../repositories/government/governmentLeaderNameRepository.js';
import { updateEngineerState } from '../../repositories/simulationEngineerRepository.js';
import {
  deleteGovernmentPost,
  deleteGovernmentPostsByEngineers,
  insertGovernmentPost
} from '../../repositories/simulationGovernmentRepository.js';

// Razreseni ministar se vraca na trziste rada drzave (nezaposlen od ovog poteza).
async function releaseEngineer(engineer, turnNumber, text) {
  await updateEngineerState({
    ...engineer,
    factoryId: null,
    joinedFactoryTurn: null,
    unemployedSince: turnNumber,
    career: appendCareerEntry(engineer.career, { turn: turnNumber, type: 'government_left', text })
  });
}

// Imenovanje bez sopstvene transakcije (REQ-SW-308, REQ-SW-415): poziva se unutar withTransaction.
// posts = trenutna vlada drzave; dosadasnji nosilac funkcije se razresava.
async function appointEngineerToPost({ simulationId, state, post, engineer, posts, turnNumber }) {
  const label = resolvePostLabel(post);
  const previous = posts.find((entry) => entry.post === post);
  if (previous) {
    await deleteGovernmentPost(state.id, post);
    await releaseEngineer(previous.engineer, turnNumber, `Razresen sa funkcije: ${label}`);
  }
  await deleteGovernmentPostsByEngineers([engineer.id]);
  await insertGovernmentPost({ simulationId, stateId: state.id, post, engineerId: engineer.id, appointedTurn: turnNumber });
  await updateEngineerState({
    ...engineer,
    factoryId: null,
    joinedFactoryTurn: null,
    unemployedSince: null,
    career: appendCareerEntry(engineer.career, { turn: turnNumber, type: 'government', text: `Imenovan: ${label} (${state.name})` })
  });
  await applyGovernmentLeaderName(run, { simulationId });
}

export { appointEngineerToPost, releaseEngineer };
