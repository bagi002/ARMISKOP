import { run } from '../../config/database.js';
import { distributeDissolutionAssets } from '../../repositories/confederation/dissolutionDistributionRepository.js';
import { transferDissolutionObligation } from '../../repositories/confederation/dissolutionObligationsRepository.js';
import { conflictError } from '../warErrors.js';
import { mergeConfederationIntoMember } from './confederationCollapseService.js';

// Pozivalac drži transakciju od zadnjeg glasa do upisa primijenjenog sporazuma.
async function applyDissolutionSettlement(simulationId, context, terms, turn) {
  const { confederationId } = context;
  const armyFor = await distributeDissolutionAssets(simulationId, context, terms);
  for (const assignment of terms.obligations) {
    const armyId = assignment.kind === 'procurement' ? await armyFor(assignment.memberId) : null;
    await transferDissolutionObligation(simulationId, confederationId, assignment, turn, armyId);
  }
  const result = await mergeConfederationIntoMember(simulationId, confederationId, terms.successorId, { negotiated: true });
  if (!result) throw conflictError('Konfederacija ili pravni nasljednik više nisu dostupni.', 'dissolution_not_available');
  await run(
    `UPDATE simulation_procurement_contracts
       SET army_id = NULL, group_id = NULL, holding_distribution = NULL, version = version + 1
     WHERE simulation_id = ? AND state_id = ? AND status NOT IN ('completed', 'cancelled') AND
       (army_id IN (SELECT id FROM simulation_armies WHERE state_id <> ?) OR
        group_id IN (SELECT g.id FROM simulation_army_groups g JOIN simulation_armies a ON a.id = g.army_id WHERE a.state_id <> ?));`,
    [simulationId, terms.successorId, terms.successorId, terms.successorId]
  );
  return result;
}

export { applyDissolutionSettlement };
