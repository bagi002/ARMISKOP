import { AsyncLocalStorage } from 'node:async_hooks';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { repairArmyUnitNodesWithChildren } from './simulationArmyUnitChildRepairRepository.js';

// Izmjena vojske vraca cijeli prikaz vojske za API. AI general izda i stotine izmjena po potezu i taj prikaz ne cita,
// pa se u njegovom opsegu ne gradi (REQ-SW-793). Popravka strukture, jedini upis tog puta, ostaje.
const scope = new AsyncLocalStorage();

function withoutArmyView(work) {
  return scope.run(true, work);
}

async function presentChangedArmy(simulationId, armyId) {
  if (scope.getStore() !== true) return findSimulationArmyStructureById(simulationId, armyId);
  await repairArmyUnitNodesWithChildren(simulationId, armyId);
  return { id: Number(armyId) };
}

export { presentChangedArmy, withoutArmyView };
