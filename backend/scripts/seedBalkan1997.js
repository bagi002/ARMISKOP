#!/usr/bin/env node
// Kreira simulaciju "Balkan 1997" sa BiH (konfederacija RS+FBiH) kao igrackom drzavom (REQ-SW-640).
// Pokretanje: node backend/scripts/seedBalkan1997.js
import { initializeDatabase } from '../src/config/database.js';
import { createSimulationRecord, getSimulationRecordById } from '../src/services/simulationService.js';
import { saveSimulationMapName } from '../src/repositories/simulationListRepository.js';
import { createSimulationArmyRecord } from '../src/services/simulationArmyService.js';
import { bootstrapStateMilitaryAi } from '../src/services/defense/defenseAiBootstrapService.js';
import { getMapTemplate } from '../src/services/maps/mapCatalogService.js';
import { toCreationPayload } from '../src/services/maps/mapTemplateFormat.js';
import { scenarioDefinesArmies } from '../../shared/game/mapScenario.js';
import { normalizeScenarioConfederationRules } from '../../shared/game/mapScenarioConfederation.js';
import { applyScenarioConfederationRules } from '../src/services/maps/scenarioApplyService.js';

// Geografija, drzave, gradovi i budzeti dolaze iz ugradjene mape "balkan-1997".
// Skripta odlucuje samo ko je igrac: BiH; ostale drzave dobijaju Full AI.
// Vojske entiteta (specijalne policije do 500) i prazna BiH dolaze iz scenario mape.
const PLAYER_STATES = new Set(['BiH']);

// Pravila i raspored stava clanica iz scenarija mape (REQ-SW-670).
async function seedScenarioConfederation(simulation, template) {
  const memberNames = template.states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
  const { confederationRules, error } = normalizeScenarioConfederationRules(template.scenario?.confederationRules, memberNames);
  if (error) throw new Error(error);
  await applyScenarioConfederationRules(simulation, { confederationRules });
}

async function main() {
  await initializeDatabase();
  const { template } = getMapTemplate('balkan-1997');
  const scenario = template.scenario ?? {};
  const STATES = template.states.map((state) => ({ ...state, fullAi: !PLAYER_STATES.has(state.name) }));
  const created = await createSimulationRecord(toCreationPayload(template));

  await saveSimulationMapName(created.id, template.name);
  const simulation = await getSimulationRecordById(created.id);
  const byName = new Map((simulation.states ?? []).map((state) => [state.name, state]));
  await seedScenarioConfederation(simulation, template);

  for (const draft of STATES) {
    const state = byName.get(draft.name);
    if (!state || state.isUnEntity) continue;
    if (!scenarioDefinesArmies(scenario, draft.name)) {
      await createSimulationArmyRecord(simulation.id, {
        name: `Vojska ${draft.name}`,
        stateId: state.id
      });
    }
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
