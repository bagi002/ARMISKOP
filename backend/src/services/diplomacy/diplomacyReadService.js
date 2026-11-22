import { loadDiplomacyOverview, loadStateRelations } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { listHostedEmbassies } from '../embassy/hostedEmbassyService.js';
import { withRelationDetails } from '../embassy/embassyReadService.js';
import { loadStateNationalitySummary } from '../nationality/stateNationalitySummary.js';
import { loadConfederationMembershipSummary } from './confederationMembershipSummary.js';
import { loadConfederationMembersStance } from './confederationStanceRead.js';
import { loadRelationContext } from './relationContextRead.js';
import { loadRelationsAwaiting } from './relationsAwaitingRead.js';
import { loadOverviewUnification, loadStateUnification } from './unificationReadService.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';

async function getDiplomacyOverviewRecord(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return { ...(await loadDiplomacyOverview(simulationId)), ...(await loadOverviewUnification(simulationId)) };
}

async function getStateRelationsRecord(simulationIdValue, stateIdValue, { player } = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const record = await loadStateRelations(simulationId, stateId);
  if (!record) throw notFoundError('Drzava nije pronadjena u diplomatiji ove simulacije.', 'state_not_found');
  const context = await loadRelationContext(simulationId, stateId, {
    states: record.states,
    relations: await withRelationDetails(simulationId, stateId, record.relations),
    neighborIds: record.ultimatumOptions.neighborStateIds
  });
  const confederationMembership = await loadConfederationMembershipSummary(simulationId, stateId, { player });
  // Stav svih clanica (REQ-SW-673): na KF i na clanici (pregled cijele konfederacije).
  const stanceConfederationId = record.state?.isConfederation ? stateId : confederationMembership?.confederationId;
  return {
    ...record,
    hostedEmbassies: await listHostedEmbassies(simulationId, stateId, record.states),
    ...context,
    awaiting: await loadRelationsAwaiting(simulationId, stateId, context.wars, player),
    ...(await loadStateUnification(simulationId, stateId)),
    confederationMembership,
    confederationMembers: stanceConfederationId
      ? await loadConfederationMembersStance(simulationId, stanceConfederationId)
      : null,
    // Javni etnicki sastav (REQ-SW-647) — bez economy API-ja.
    nationalities: await loadStateNationalitySummary(simulationId, stateId, {
      isConfederation: Boolean(record.state?.isConfederation)
    })
  };
}

export { getDiplomacyOverviewRecord, getStateRelationsRecord };
