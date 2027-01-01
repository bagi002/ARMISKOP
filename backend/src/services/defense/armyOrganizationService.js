import { TURNS_PER_YEAR, resolvePeriodOrganization } from '../../../../shared/military/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findReformTurn } from '../../repositories/defense/armyReformRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { findSimulationCurrentDate } from '../../repositories/simulationArmyStructureShared.js';

// Reforma vojske za planere generala i budžeta. Važi dok je uključena u smjernici ministra odbrane (`defense.reform`).
// Formacije članica uređuju pravila konfederacije, pa ih reforma ne mijenja.
async function loadReformParams(simulationId, stateId) {
  return cachedInPhase(`reformParams:${simulationId}:${stateId}`, async () => {
    const reform = await loadMandateOptionState(stateId, 'defense.reform', 'defense');
    if (!reform.enabled || await findMemberRules(simulationId, stateId)) return null;
    return reform.params;
  });
}

// Upisuje u vojsku organizaciju po dobu (REQ-SW-1533) i čekanje sa novim jedinicama do godinu dana poslije posljednjeg
// poteza reforme (REQ-SW-1532), da se rasformirano ne bi odmah ponovo pravilo. Gerila zadržava svoju organizaciju.
async function applyReformState(army, { simulationId, stateId, armyId }) {
  const params = army.guerrilla ? null : await loadReformParams(simulationId, stateId);
  if (!params) return army;
  if (params.periodOrganization) {
    army.organization = resolvePeriodOrganization((await findSimulationCurrentDate(simulationId))?.year);
    if (army.organization && (army.formationScale ?? 1) === 1) army.formationScale = army.organization.unitScale;
  }
  const reformTurn = params.disband ? await findReformTurn(armyId) : null;
  army.reformHold = reformTurn !== null && (await findSimulationTurnNumber(simulationId)) - reformTurn < TURNS_PER_YEAR;
  return army;
}

export { applyReformState };
