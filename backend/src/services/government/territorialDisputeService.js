import { TERRITORIAL_DISPUTE, sharesActiveEnemy } from '../../../../shared/government/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listContestedCityIds, listSiblingRebelPairs } from '../../repositories/government/territorialDisputeRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

// Spor dvije ustanicke drzave oko gradova (REQ-SW-928): izvodi se iz evidencije, bez upisa u bazu.
// [{ leftId, rightId, leftClaims, rightClaims }]: leftClaims su gradovi koje drzi rightId, a trazi ih leftId.
async function readTerritorialDisputes(simulationId) {
  const pairs = await listSiblingRebelPairs(simulationId);
  if (!pairs.length) return [];
  const wars = await listActiveWarSides(simulationId);
  const disputes = [];
  for (const { leftId, rightId, leftNationalityId, rightNationalityId } of pairs) {
    if (sharesActiveEnemy(wars, leftId, rightId)) continue;
    const { minShare } = TERRITORIAL_DISPUTE;
    const leftClaims = await listContestedCityIds(simulationId, { holderId: rightId, claimantId: leftId, nationalityId: leftNationalityId, minShare });
    const rightClaims = await listContestedCityIds(simulationId, { holderId: leftId, claimantId: rightId, nationalityId: rightNationalityId, minShare });
    if (leftClaims.length + rightClaims.length) disputes.push({ leftId, rightId, leftClaims, rightClaims });
  }
  return disputes;
}

function loadTerritorialDisputes(simulationId) {
  return cachedInPhase(`territorialDisputes:${simulationId}`, () => readTerritorialDisputes(simulationId));
}

// Sporovi jedne drzave: [{ counterpartId, claimedCityIds (drzi ih protivnik), cityIds (svi sporni) }].
async function loadStateDisputes(simulationId, stateId) {
  const own = Number(stateId);
  return (await loadTerritorialDisputes(simulationId)).filter((entry) => entry.leftId === own || entry.rightId === own)
    .map(({ leftId, rightId, leftClaims, rightClaims }) => ({
      counterpartId: leftId === own ? rightId : leftId,
      claimedCityIds: leftId === own ? leftClaims : rightClaims,
      cityIds: [...leftClaims, ...rightClaims]
    }));
}

function withDisputeGoals(goals, stateId, disputes) {
  if (!disputes.length) return goals;
  const derived = disputes.map((dispute, index) => ({
    id: `dispute-${stateId}-${dispute.counterpartId}`, stateId, kind: 'control_cities', label: TERRITORIAL_DISPUTE.label,
    priority: index + 1, params: { cityIds: dispute.cityIds, counterpartStateId: dispute.counterpartId }, status: 'active'
  }));
  return [...derived, ...goals.map((goal) => ({ ...goal, priority: goal.priority + derived.length }))];
}

// Bias: protivnik u sporu nema zastitu drugih ciljeva, a trazeni gradovi imaju prednost u ratu.
function applyDisputePriorities(bias, disputes) {
  bias.disputeStateIds = new Set(disputes.map((dispute) => dispute.counterpartId));
  bias.priorityCityIds = new Set([...(bias.priorityCityIds ?? []), ...disputes.flatMap((dispute) => dispute.claimedCityIds)]);
  disputes.forEach((dispute) => bias.avoidAggressionIds.delete(dispute.counterpartId));
  return bias;
}

export { applyDisputePriorities, loadStateDisputes, loadTerritorialDisputes, withDisputeGoals };
