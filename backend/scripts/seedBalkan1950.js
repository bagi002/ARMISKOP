#!/usr/bin/env node
// Kreira simulaciju "Balkanika" (podrazumijevani start 1945, Issue #327 / #618) sa FNR Jugoslavijom kao igrackom drzavom (REQ-SW-564, stvarna geografija REQ-SW-594).
// Pokretanje: node backend/scripts/seedBalkan1950.js
import { initializeDatabase } from '../src/config/database.js';
import { createSimulationRecord, getSimulationRecordById } from '../src/services/simulationService.js';
import { saveSimulationMapName } from '../src/repositories/simulationListRepository.js';
import { createSimulationArmyRecord } from '../src/services/simulationArmyService.js';
import { bootstrapStateMilitaryAi } from '../src/services/defense/defenseAiBootstrapService.js';
import { getMapTemplate } from '../src/services/maps/mapCatalogService.js';
import { resolveTemplateScenario, toCreationPayload } from '../src/services/maps/mapTemplateFormat.js';
import { normalizeScenarioConfederationRules } from '../../shared/game/mapScenarioConfederation.js';
import { applyScenarioConfederationRules, applyScenarioDiplomacy } from '../src/services/maps/scenarioApplyService.js';

// Geografija, drzave, gradovi i budzeti dolaze iz ugradjene mape "balkan-1950" (REQ-SW-578).
// Skripta odlucuje samo ko je igrac: FNR Jugoslavija; ostale drzave dobijaju Full AI.
const PLAYER_STATES = new Set(['FNR Jugoslavija']);

// Pravila i raspored stava clanica iz scenarija mape (REQ-SW-670).
async function seedScenarioConfederation(simulation, template) {
  const memberNames = template.states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
  const { confederationRules, error } = normalizeScenarioConfederationRules(template.scenario?.confederationRules, memberNames);
  if (error) throw new Error(error);
  await applyScenarioConfederationRules(simulation, { confederationRules });
}

async function main() {
  await initializeDatabase();
  const { template } = getMapTemplate('balkan-1950');
  const STATES = template.states.map((state) => ({ ...state, fullAi: !PLAYER_STATES.has(state.name) }));
  const created = await createSimulationRecord(toCreationPayload(template));

  await saveSimulationMapName(created.id, template.name);
  const simulation = await getSimulationRecordById(created.id);
  const byName = new Map((simulation.states ?? []).map((state) => [state.name, state]));
  await seedScenarioConfederation(simulation, template);
  await applyScenarioDiplomacy(simulation, resolveTemplateScenario(template));

  for (const draft of STATES) {
    const state = byName.get(draft.name);
    if (!state || state.isUnEntity) continue;
    await createSimulationArmyRecord(simulation.id, {
      name: `Vojska ${draft.name}`,
      stateId: state.id
    });
    if (draft.fullAi) {
      await bootstrapStateMilitaryAi(simulation.id, state.id, 0);
      console.log(`Full AI: ${draft.name} (#${state.id})`);
    } else {
      console.log(`Igrac: ${draft.name} (#${state.id}) — mandati iskljuceni`);
    }
  }

  console.log(JSON.stringify({
    ok: true,
    simulationId: simulation.id,
    name: simulation.name,
    startYear: simulation.startYear,
    mapUrl: `/simulations/${simulation.id}/map`,
    states: STATES.map((draft) => ({
      name: draft.name,
      control: draft.fullAi ? 'full_ai' : 'player',
      territoryKm2: draft.territoryKm2
    }))
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
