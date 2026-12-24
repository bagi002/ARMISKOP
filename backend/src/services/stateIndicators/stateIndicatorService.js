import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { findSimulationTurn, loadCurrentSnapshots } from '../../repositories/simulationStatisticsRepository.js';
import { listIndicatorHistory } from '../../repositories/stateIndicatorRepository.js';
import { loadNeighborPowers } from '../diplomacy/neighborPowers.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { notFoundError } from '../warErrors.js';

// Pokazatelji Središta (REQ-SW-1445): sadašnje stanje i završeni potezi vođene države. Snimak poteza i sadašnja
// vrijednost idu istim putem kao Statistika i Pregled, a susjedi su isti kao u „Prijetnje i saveznici“.
const HISTORY_TURNS = 11;

function averageRelation(rows, stateId, neighborIds) {
  if (!neighborIds.length) return null;
  const neighbors = new Set(neighborIds);
  const sum = rows.reduce((total, { stateAId, stateBId, value }) => {
    const other = stateAId === stateId ? stateBId : stateBId === stateId ? stateAId : null;
    return other !== null && neighbors.has(other) ? total + (Number(value) || 0) : total;
  }, 0);
  return sum / neighborIds.length;
}

async function getStateIndicatorsRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const [turn, { states }, neighbors, relations] = await Promise.all([
    findSimulationTurn(simulationId), loadCurrentSnapshots(simulationId), loadNeighborPowers(simulationId, stateId), listRelationRows(simulationId)
  ]);
  const own = states.find((state) => Number(state.stateId) === stateId);
  if (!own) throw notFoundError('Država nije pronađena u ovoj partiji.', 'state_not_found');
  const neighborIds = [...neighbors];
  return {
    turnNumber: turn.turnNumber, stateId, neighborCount: neighborIds.length,
    now: {
      budget: Number(own.budget) || 0, population: Number(own.population) || 0, armyPoints: Number(own.armyPoints) || 0, territory: Number(own.territory) || 0,
      relation: averageRelation(relations, stateId, neighborIds)
    },
    history: await listIndicatorHistory(simulationId, stateId, neighborIds, turn.turnNumber, HISTORY_TURNS)
  };
}

export { HISTORY_TURNS, getStateIndicatorsRecord };
