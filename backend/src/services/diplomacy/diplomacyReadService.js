import { loadDiplomacyOverview, loadPublicDiplomacy, loadStateRelations } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { listHostedEmbassies } from '../embassy/hostedEmbassyService.js';
import { withRelationDetails } from '../embassy/embassyReadService.js';
import { loadStateNationalitySummary } from '../nationality/stateNationalitySummary.js';
import { isAiControlledState } from '../multiplayer/aiStateControl.js';
import { mapStatePlayers } from '../../repositories/simulationPlayerRepository.js';
import { loadConfederationMembershipSummary } from './confederationMembershipSummary.js';
import { loadConfederationMembersStance } from './confederationStanceRead.js';
import { loadRelationContext } from './relationContextRead.js';
import { loadRelationsAwaiting } from './relationsAwaitingRead.js';
import { loadStateDiplomacyLimits } from './diplomacyRestrictionService.js';
import { loadOverviewUnification, loadStateUnification } from './unificationReadService.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';

async function getDiplomacyOverviewRecord(simulationIdValue, { publicOnly = false } = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  if (publicOnly) return loadPublicDiplomacy(simulationId);
  return { ...(await loadDiplomacyOverview(simulationId)), ...(await loadOverviewUnification(simulationId)) };
}

// Tajni dogadjaji (REQ-SW-892) vide se samo na stranici drzave koju gledalac vodi; AI drzava i tudja drzava ih kriju.
async function hidesPrivateEvents(simulationId, stateId, player) {
  if (await isAiControlledState(simulationId, stateId)) return true;
  if (!player) return false;
  return (await mapStatePlayers(simulationId)).get(stateId) !== player.id;
}

async function getStateRelationsRecord(simulationIdValue, stateIdValue, { player } = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const record = await loadStateRelations(simulationId, stateId, {
    hidePrivate: await hidesPrivateEvents(simulationId, stateId, player)
  });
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
    // Ogranicenja sporazuma (REQ-SW-910): vlada van scene i autonomija clanice KF.
    diplomacyLimits: await loadStateDiplomacyLimits(simulationId, stateId),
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
