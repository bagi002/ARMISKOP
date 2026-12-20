import { previewBudgetConcession } from '../../../../shared/confederation/index.js';
import { normalizeMandateParams } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { loadRightsDemandInput } from '../foreign/foreignRightsDemandConsent.js';

// Parametri saglasnosti KF kao u fazi saglasnosti: ukljucen mandat foreign.consent, inace podrazumijevani (REQ-SW-574).
async function loadConfederationConsentParams(simulationId, confederationId) {
  const [row] = await all(
    "SELECT params_json FROM simulation_mandates WHERE simulation_id = ? AND state_id = ? AND post = 'foreign' AND option_key = 'foreign.consent' AND enabled = 1 LIMIT 1;",
    [simulationId, confederationId]
  );
  return normalizeMandateParams('foreign.consent', JSON.parse(row?.params_json || '{}'));
}

// Koliko KF sada prihvata smanjenje doprinosa igraca-clanice (REQ-SW-1312, Issue #697).
async function previewMemberConcession(simulationId, { confederationId, memberId, relation }) {
  const input = await loadRightsDemandInput(simulationId, confederationId, memberId, () => Number(relation) || 0);
  return previewBudgetConcession(input, await loadConfederationConsentParams(simulationId, confederationId));
}

export { previewMemberConcession };
