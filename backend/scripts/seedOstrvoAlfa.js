#!/usr/bin/env node
// Kreira simulaciju "Ostrvo ALFA" (1965) po uzoru na SIMULA #25, bez Katalonije (REQ-SW-564).
// Pokretanje: node backend/scripts/seedOstrvoAlfa.js
import { initializeDatabase } from '../src/config/database.js';
import { createSimulationRecord, getSimulationRecordById } from '../src/services/simulationService.js';
import { createSimulationArmyRecord } from '../src/services/simulationArmyService.js';
import { bootstrapStateMilitaryAi } from '../src/services/defense/defenseAiBootstrapService.js';

// Raspored i velicine po uzoru na SIMULA #25 (bez Republike Katalonije).
// Seed kontinenta y1qtho = isti oblik ostrva; Marutanija pomjerena juznije na mjesto Katalonije.
const STATES = [
  {
    name: 'Severno Carstvo',
    type: 'standard',
    startingBudgetEur: 1_050_000,
    territoryKm2: 150_000,
    color: '#c8553d',
    fullAi: true,
    anchor: { x: 0.235, y: 0.146 },
    cities: ['Severgrad', 'Ledena Luka', 'Carski Brod', 'Sjeverna Straza']
  },
  {
    name: 'Kraljevina Konkordija',
    type: 'standard',
    startingBudgetEur: 475_000,
    territoryKm2: 70_000,
    color: '#2f6f9f',
    fullAi: true,
    anchor: { x: 0.264, y: 0.704 },
    cities: ['Konkord', 'Mirna Obala', 'Zavjet']
  },
  {
    name: 'Knezevina Lakonija',
    type: 'standard',
    startingBudgetEur: 438_000,
    territoryKm2: 24_000,
    color: '#8a5a9e',
    fullAi: false,
    anchor: { x: 0.707, y: 0.490 },
    cities: ['Lakon', 'Mali Luk']
  },
  {
    name: 'Kraljevina Marutanija',
    type: 'standard',
    startingBudgetEur: 461_000,
    territoryKm2: 55_000,
    color: '#5b8e3e',
    fullAi: true,
    anchor: { x: 0.610, y: 0.805 },
    cities: ['Marut', 'Juzni Most', 'Palmira']
  }
];

async function main() {
  await initializeDatabase();
  const anchors = Object.fromEntries(STATES.map((state, index) => [`s${index}`, state.anchor]));
  const cityNames = Object.fromEntries(STATES.map((state, index) => [`s${index}`, state.cities]));

  const created = await createSimulationRecord({
    name: 'Ostrvo ALFA',
    startYear: 1965,
    states: STATES.map(({ name, type, startingBudgetEur, territoryKm2, color }) => ({
      name, type, startingBudgetEur, territoryKm2, color
    })),
    map: {
      seed: 'y1qtho',
      anchors,
      cityNames
    }
  });

  const simulation = await getSimulationRecordById(created.id);
  const byName = new Map((simulation.states ?? []).map((state) => [state.name, state]));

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
      // Bez mandata = igrac. Ne ukljucivati AI ovdje: ensureDefenseAiBootstrap
      // dira samo sirocad koja vec ima neki AI mandat (ne cistu igracku drzavu).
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
