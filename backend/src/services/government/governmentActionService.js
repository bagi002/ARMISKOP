import { isGovernmentPost, resolvePostLabel } from '../../../../shared/government/index.js';
import {
  loadConfederationPeerWorkStateIds,
  loadGovernmentWorkStateIds
} from '../../repositories/confederationMembershipRepository.js';
import { loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { findSimulationEngineer } from '../../repositories/simulationEngineerRepository.js';
import { deleteGovernmentPost, listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { appointEngineerToPost, releaseEngineer } from './governmentAppointment.js';
import { getStateGovernmentRecord } from './governmentReadService.js';

function parsePost(value) {
  const post = String(value ?? '');
  if (!isGovernmentPost(post)) throw validationError('Nepoznata funkcija u vladi.', 'invalid_government_post');
  return post;
}

async function loadGovernmentContext(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (state.isUnEntity) throw conflictError('UN nema vladu.', 'government_not_allowed');
  return { simulation, state, turnNumber: await findSimulationTurnNumber(simulation.id) };
}

// Imenovanje (REQ-SW-308, REQ-SW-717): lokalni inzenjer ili rezerva iste konfederacije; napusta fabriku.
// Ako je funkcija zauzeta, dosadasnji nosilac se razresava. Premjestaj work_state pri imenovanju iz clanice.
async function appointGovernmentMember(simulationIdValue, stateIdValue, payload) {
  const post = parsePost(payload?.post);
  const engineerId = parsePositiveInteger(payload?.engineerId, 'ID inzenjera');
  const { simulation, state, turnNumber } = await loadGovernmentContext(simulationIdValue, stateIdValue);
  const engineer = await findSimulationEngineer(simulation.id, engineerId);
  if (!engineer) throw notFoundError('Inzenjer nije pronadjen u ovoj simulaciji.', 'engineer_not_found');
  const localWorkIds = await loadGovernmentWorkStateIds(simulation.id, state.id);
  const peerWorkIds = await loadConfederationPeerWorkStateIds(simulation.id, state.id);
  const allowedWorkIds = new Set([...localWorkIds, ...peerWorkIds]);
  if (!allowedWorkIds.has(engineer.workStateId)) {
    throw conflictError(
      'Clan vlade mora da radi u ovoj drzavi ili u drugoj clanici / savezu iste konfederacije.',
      'engineer_not_in_state'
    );
  }
  if ((await loadDiplomatEngineerIds(simulation.id)).has(engineer.id)) {
    throw conflictError('Inzenjer je diplomata; prvo ga opozovi iz ambasade.', 'engineer_is_diplomat');
  }
  const posts = await listStateGovernmentPosts(state.id);
  if (posts.some((entry) => entry.post === post && entry.engineer.id === engineer.id)) {
    throw conflictError('Inzenjer vec vrsi ovu funkciju.', 'already_appointed');
  }
  await withTransaction(() => appointEngineerToPost({ simulationId: simulation.id, state, post, engineer, posts, turnNumber }));
  return getStateGovernmentRecord(simulation.id, state.id);
}

async function dismissGovernmentMember(simulationIdValue, stateIdValue, payload) {
  const post = parsePost(payload?.post);
  const { simulation, state, turnNumber } = await loadGovernmentContext(simulationIdValue, stateIdValue);
  const holder = (await listStateGovernmentPosts(state.id)).find((entry) => entry.post === post);
  if (!holder) throw conflictError('Ova funkcija je vec prazna.', 'post_empty');
  await withTransaction(async () => {
    await deleteGovernmentPost(state.id, post);
    await releaseEngineer(holder.engineer, turnNumber, `Razresen sa funkcije: ${resolvePostLabel(post)}`);
  });
  return getStateGovernmentRecord(simulation.id, state.id);
}

export { appointGovernmentMember, dismissGovernmentMember };
