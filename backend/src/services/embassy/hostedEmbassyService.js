import { resolveDiplomatEffect, resolveEmbassyCapacity } from '../../../../shared/diplomacy/index.js';
import { presentEngineerPerk } from '../../models/simulationEngineerModel.js';
import { findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { resolveRecallReason } from '../../repositories/embassy/embassyLifecycleRepository.js';
import { listDiplomats, listEmbassies } from '../../repositories/embassy/embassyRepository.js';

// Ko ima ambasadu i koje diplomate u ovoj drzavi (REQ-SW-655). states: drzave partije iz pregleda odnosa.
async function listHostedEmbassies(simulationId, hostStateId, states) {
  const stateById = new Map(states.map((state) => [state.id, state]));
  const embassies = (await listEmbassies(simulationId)).filter((entry) => entry.hostStateId === hostStateId && stateById.has(entry.stateId));
  if (embassies.length === 0) return [];
  const nextTurn = (await findTurnNumber(simulationId)) + 1;
  const diplomats = [];
  for (const diplomat of await listDiplomats(simulationId)) {
    if (diplomat.hostStateId !== hostStateId) continue;
    diplomats.push({
      embassyId: diplomat.embassyId,
      engineerId: diplomat.engineer.id,
      name: `${diplomat.engineer.firstName} ${diplomat.engineer.lastName}`,
      level: diplomat.engineer.level,
      perkLabel: presentEngineerPerk(diplomat.engineer).perkLabel,
      assignedTurn: diplomat.assignedTurn,
      effect: (await resolveRecallReason(simulationId, diplomat)) ? 0 : resolveDiplomatEffect({ ...diplomat, nextTurn })
    });
  }
  return embassies
    .map((embassy) => {
      const staff = diplomats.filter((entry) => entry.embassyId === embassy.id);
      return {
        id: embassy.id,
        stateId: embassy.stateId,
        stateName: stateById.get(embassy.stateId).name,
        stateColor: stateById.get(embassy.stateId).color,
        level: embassy.level,
        capacity: resolveEmbassyCapacity(embassy.level),
        builtTurn: embassy.builtTurn,
        effect: staff.reduce((sum, entry) => sum + entry.effect, 0),
        diplomats: staff
      };
    })
    .sort((left, right) => right.level - left.level || left.stateName.localeCompare(right.stateName));
}

export { listHostedEmbassies };
