import { isMemberGovernment, resolveCabinetCandidatePool } from '../../../../shared/government/index.js';
import {
  loadConfederationPeerWorkStateIds,
  loadGovernmentWorkStateIds
} from '../../repositories/confederationMembershipRepository.js';
import { loadDiplomatEngineerIds } from '../../repositories/embassy/embassyRepository.js';
import { findTitularNationalityId } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listSimulationGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { cachedTurnLoad } from '../../config/turnReadCache.js';

function withDisplayName(engineer) {
  return { ...engineer, name: `${engineer.firstName} ${engineer.lastName}` };
}

// Lokalni kandidati + rezerva konfederacije za prazna mjesta (REQ-SW-725).
async function loadCabinetCandidatePool(simulationId, stateId, { busyIds = new Set() } = {}) {
  const [localWorkIds, peerWorkIds, diplomatIds, titularNationalityId, engineers, governmentPosts] = await Promise.all([
    loadGovernmentWorkStateIds(simulationId, stateId),
    loadConfederationPeerWorkStateIds(simulationId, stateId),
    loadDiplomatEngineerIds(simulationId),
    findTitularNationalityId(simulationId, stateId),
    cachedTurnLoad(`sharedEngineers:${simulationId}`, () => listSimulationEngineers(simulationId)),
    listSimulationGovernmentPosts(simulationId)
  ]);
  const governmentIds = new Set(governmentPosts.map((entry) => entry.engineer.id));
  // Ministri clanica koje konfederacija smije preuzeti; AI premijer bira samo slobodne (REQ-SW-1390).
  const memberMinisterIds = new Set(governmentPosts
    .filter((entry) => isMemberGovernment(stateId, entry.stateId, localWorkIds))
    .map((entry) => entry.engineer.id));
  const resolved = resolveCabinetCandidatePool({
    engineers,
    localWorkIds,
    peerWorkIds,
    diplomatIds,
    busyIds,
    governmentIds,
    titularNationalityId
  });
  return {
    candidates: resolved.candidates.map(withDisplayName),
    fallbackCandidates: resolved.fallbackCandidates.map(withDisplayName),
    source: resolved.source,
    governmentIds,
    memberMinisterIds,
    localWorkIds,
    peerWorkIds,
    diplomatIds
  };
}

export { loadCabinetCandidatePool };
