import { appendCareerEntry } from '../../../../shared/education/index.js';
import { MINISTER_RETIRED_KIND, resolvePostLabel } from '../../../../shared/government/index.js';
import { closePostDecisions } from '../../repositories/government/pendingDecisionRepository.js';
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
    workplaceType: null,
    workplaceId: null,
    jobNote: null,
    joinedFactoryTurn: null,
    unemployedSince: turnNumber,
    career: appendCareerEntry(engineer.career, { turn: turnNumber, type: 'government_left', text })
  });
}

// Imenovanje bez sopstvene transakcije (REQ-SW-308, REQ-SW-415): poziva se unutar withTransaction.
// posts = trenutna vlada drzave; dosadasnji nosilac funkcije se razresava.
// Kandidat iz druge clanice konfederacije seli work_state_id u ovu drzavu (REQ-SW-725).
async function appointEngineerToPost({ simulationId, state, post, engineer, posts, turnNumber }) {
  const label = resolvePostLabel(post);
  const previous = posts.find((entry) => entry.post === post);
  if (previous) {
    await deleteGovernmentPost(state.id, post);
    await releaseEngineer(previous.engineer, turnNumber, `Razriješen sa funkcije: ${label}`);
  }
  await deleteGovernmentPostsByEngineers([engineer.id]);
  await insertGovernmentPost({ simulationId, stateId: state.id, post, engineerId: engineer.id, appointedTurn: turnNumber });
  // Popunjeno mjesto zatvara depešu o penziji prethodnog nosioca (REQ-SW-1510).
  await closePostDecisions({
    stateId: state.id, post, kind: MINISTER_RETIRED_KIND, turnNumber,
    note: `Imenovan novi nosilac: ${engineer.firstName} ${engineer.lastName}.`
  });
  const moved = engineer.workStateId !== state.id;
  const moveNote = moved ? `; došao iz države rada #${engineer.workStateId}` : '';
  await updateEngineerState({
    ...engineer,
    workStateId: state.id,
    arrivedStateTurn: moved ? turnNumber : engineer.arrivedStateTurn,
    factoryId: null,
    workplaceType: null,
    workplaceId: null,
    jobNote: null,
    joinedFactoryTurn: null,
    unemployedSince: null,
    migrations: moved ? (Number(engineer.migrations) || 0) + 1 : engineer.migrations,
    career: appendCareerEntry(engineer.career, {
      turn: turnNumber,
      type: 'government',
      text: `Imenovan: ${label} (${state.name})${moveNote}`
    })
  });
}

export { appointEngineerToPost, releaseEngineer };
