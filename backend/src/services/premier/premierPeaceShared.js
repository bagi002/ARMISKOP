import { assessWar, buildPeaceTerms, normalizeMandateParams } from '../../../../shared/government/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listTerritoryHistory } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadMilitaryFunds } from './warTensionService.js';

// Zajednicki dio ponude i odgovora na mir (REQ-SW-420, REQ-SW-421, REQ-SW-472, REQ-SW-473).
function sideOf(war, stateId) {
  if (war.sides.A.includes(stateId)) return 'A';
  return war.sides.B.includes(stateId) ? 'B' : null;
}

// { history, assessment } drzave u ratu; history je teritorija od poteza prije pocetka rata.
async function assessStateWar(simulationId, stateId, war, params) {
  const history = await listTerritoryHistory(stateId, Math.max(0, war.startTurn - 1));
  const funds = await loadMilitaryFunds({ simulationId, stateId });
  return { history, assessment: assessWar({ history, warStartTurn: war.startTurn, militaryBalance: funds.balance }, params) };
}

// U fazi ponuda mapa se ne mijenja; odgovori (koji mogu mijenjati mapu) rade van kesa faze.
function loadPeaceMap(simulationId) {
  return cachedInPhase(`simulationMap:${simulationId}`, () => findSimulationMap(simulationId));
}

// weHold = celije zvanicno drzave them koje drzimo; theyHold = nase zvanicne celije koje drzi them.
function countOccupation(map, us, them) {
  let weHold = 0;
  let theyHold = 0;
  (map?.holders ?? []).forEach((holder, local) => {
    const official = map.officials[local];
    if (Number(holder) === us && Number(official) === them) weHold += 1;
    if (Number(holder) === them && Number(official) === us) theyHold += 1;
  });
  return { weHold, theyHold };
}

// Uslovi ponude gubitnika: sablon ministra spoljnih poslova (foreign.peaceTerms) ili prekid vatre premijera (REQ-SW-438).
async function loadOfferTerms(stateId, ceasefireTurns) {
  const option = await loadMandateOptionState(stateId, 'foreign.peaceTerms', 'foreign');
  return buildPeaceTerms(option.enabled ? normalizeMandateParams('foreign.peaceTerms', option.params) : null, ceasefireTurns);
}

export { assessStateWar, countOccupation, loadOfferTerms, loadPeaceMap, sideOf };
