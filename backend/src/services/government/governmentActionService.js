import { PREMIER_POST, describeRetirementOutlook, isGovernmentPost, isMemberGovernment, resolvePostLabel } from '../../../../shared/government/index.js';
import {
  loadConfederationPeerWorkStateIds,
  loadGovernmentWorkStateIds
} from '../../repositories/confederationMembershipRepository.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { findSimulationEngineer } from '../../repositories/simulationEngineerRepository.js';
import { deleteGovernmentPost, listSimulationGovernmentPosts, listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { appointEngineerToPost, releaseEngineer } from './governmentAppointment.js';
import { getStateGovernmentRecord } from './governmentReadService.js';
import { applyCabinetReshuffle, claimMinisterPromotion } from './governmentReshuffleService.js';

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

// Imenovanje (REQ-SW-308, REQ-SW-725): lokalni inzenjer ili rezerva iste konfederacije; napusta fabriku.
// Konfederacija smije uzeti i inzenjera iz vlade clanice; mjesto u clanici tada ostaje prazno (REQ-SW-1390).
// Samo premijer se zamjenjuje neposredno; popunjen resor ide kroz rekonstrukciju (REQ-SW-777). Premjestaj work_state pri imenovanju iz clanice.
async function appointGovernmentMember(simulationIdValue, stateIdValue, payload) {
  const post = parsePost(payload?.post);
  const engineerId = parsePositiveInteger(payload?.engineerId, 'ID inženjera');
  const { simulation, state, turnNumber } = await loadGovernmentContext(simulationIdValue, stateIdValue);
  const engineer = await findSimulationEngineer(simulation.id, engineerId);
  if (!engineer) throw notFoundError('Inženjer nije pronađen u ovoj simulaciji.', 'engineer_not_found');
  const localWorkIds = await loadGovernmentWorkStateIds(simulation.id, state.id);
  const peerWorkIds = await loadConfederationPeerWorkStateIds(simulation.id, state.id);
  const allowedWorkIds = new Set([...localWorkIds, ...peerWorkIds]);
  if (!allowedWorkIds.has(engineer.workStateId)) {
    throw conflictError(
      'Član vlade mora da radi u ovoj državi ili u drugoj članici / savezu iste konfederacije.',
      'engineer_not_in_state'
    );
  }
  if ((await loadDiplomatEngineerIds(simulation.id)).has(engineer.id)) {
    throw conflictError('Inženjer je diplomata; prvo ga opozovi iz ambasade.', 'engineer_is_diplomat');
  }
  await runExclusive(() => withTransaction(async () => {
    const posts = await listStateGovernmentPosts(state.id);
    if (posts.some((entry) => entry.post === post && entry.engineer.id === engineer.id)) {
      throw conflictError('Inženjer već vrši ovu funkciju.', 'already_appointed');
    }
    if (post !== PREMIER_POST && posts.some((entry) => entry.post === post)) {
      throw conflictError('Popunjen resor se mijenja kroz rekonstrukciju vlade.', 'cabinet_reshuffle_required');
    }
    const assigned = (await listSimulationGovernmentPosts(simulation.id)).find((entry) => entry.engineer.id === engineer.id);
    const fromMember = Boolean(assigned) && isMemberGovernment(state.id, assigned.stateId, localWorkIds);
    if (assigned && !fromMember && (post !== PREMIER_POST || assigned.stateId !== state.id)) {
      throw conflictError('Inženjer već ima funkciju u vladi.', 'engineer_in_government');
    }
    if (assigned && !fromMember) await claimMinisterPromotion({ simulationId: simulation.id, state, turnNumber });
    await appointEngineerToPost({ simulationId: simulation.id, state, post, engineer, posts, turnNumber });
  }));
  // Imenovani nosi poteze do penzije; upozorenje kad je ostalo <= 3 poteza (REQ-SW-1182).
  const appointment = { engineerId: engineer.id, post, ...describeRetirementOutlook(engineer.graduatedTurn, turnNumber) };
  return { ...(await getStateGovernmentRecord(simulation.id, state.id)), appointment };
}

async function dismissGovernmentMember(simulationIdValue, stateIdValue, payload) {
  const post = parsePost(payload?.post);
  const { simulation, state, turnNumber } = await loadGovernmentContext(simulationIdValue, stateIdValue);
  if (post !== PREMIER_POST) {
    throw conflictError('Ministri se mijenjaju kroz rekonstrukciju vlade.', 'cabinet_reshuffle_required');
  }
  await runExclusive(() => withTransaction(async () => {
    const holder = (await listStateGovernmentPosts(state.id)).find((entry) => entry.post === post);
    if (!holder) throw conflictError('Ova funkcija je već prazna.', 'post_empty');
    await deleteGovernmentPost(state.id, post);
    await releaseEngineer(holder.engineer, turnNumber, `Razriješen sa funkcije: ${resolvePostLabel(post)}`);
  }));
  return getStateGovernmentRecord(simulation.id, state.id);
}

async function reshuffleGovernment(simulationIdValue, stateIdValue, payload) {
  const { simulation, state } = await loadGovernmentContext(simulationIdValue, stateIdValue);
  await applyCabinetReshuffle({ simulationId: simulation.id, state, assignments: payload?.assignments });
  const record = await getStateGovernmentRecord(simulation.id, state.id);
  const appointments = record.posts
    .filter(({ post, holder }) => holder && payload.assignments.some((entry) => entry?.post === post))
    .map(({ post, holder }) => ({ engineerId: holder.id, post, ...holder.retirement }));
  return { ...record, appointments };
}

export { appointGovernmentMember, dismissGovernmentMember, reshuffleGovernment };
