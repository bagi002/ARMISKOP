import { normalizeGameMode } from '../../../shared/game/gameModes.js';
import { run } from '../config/database.js';
import { layoutKey } from '../../../shared/map/index.js';
import { insertGeneratedConfederationMemberStates } from './simulationConfederationMemberRepository.js';
import { createSimulationMapFromLayout } from './simulationMapBuildRepository.js';
import { seedStateCities } from './simulationCitySeedRepository.js';
import { findSimulationById, listSimulations } from './simulationReadRepository.js';
import { seedCityNationalities, seedStateNationalities } from './nationality/nationalityCreationRepository.js';
import { assignCreationPlayers } from './simulationPlayerRepository.js';

async function insertCreationStates(simulationId, states) {
  const entries = [];

  for (const [stateIndex, state] of states.entries()) {
    const isConfederation = state.type === 'confederation' ? 1 : 0;
    const stateInsert = await run(
      `
        INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation, color)
        VALUES (?, ?, ?, ?, ?, ?);
      `,
      [simulationId, state.name, state.startingBudgetEur, state.territoryKm2, isConfederation, state.color ?? null]
    );

    if (state.type === 'confederation') {
      const memberIds = await insertGeneratedConfederationMemberStates(simulationId, stateInsert.lastID, state.memberStates);
      memberIds.forEach((stateId, memberIndex) => entries.push({
        key: layoutKey(stateIndex, memberIndex),
        stateId,
        name: state.memberStates[memberIndex].name,
        km2: state.memberStates[memberIndex].territoryKm2,
        groupKey: layoutKey(stateIndex),
        creationIndex: stateIndex,
        groupStateId: Number(stateInsert.lastID)
      }));
    } else {
      entries.push({
        key: layoutKey(stateIndex),
        stateId: Number(stateInsert.lastID),
        name: state.name,
        km2: state.territoryKm2,
        groupKey: null,
        creationIndex: stateIndex
      });
    }
  }

  return entries;
}

async function insertUnOrganization(simulationId) {
  const unStateInsertResult = await run(
    `
      INSERT INTO simulation_states (
        simulation_id,
        name,
        starting_budget,
        territories,
        is_confederation,
        is_un_entity
      )
      VALUES (?, 'UN', 0, 0, 0, 1);
    `,
    [simulationId]
  );

  await run(
    `
      INSERT INTO simulation_un_organizations (
        simulation_id,
        un_state_id,
        treasury_budget,
        next_resolution_number
      )
      VALUES (?, ?, 0, 1000);
    `,
    [simulationId, Number(unStateInsertResult.lastID)]
  );
}

async function createSimulation(payload) {
  await run('BEGIN TRANSACTION;');

  try {
    const simulationInsert = await run(
      `
        INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode)
        VALUES (?, ?, ?, 1, 0, ?);
      `,
      [payload.name, payload.startYear, payload.startYear, normalizeGameMode(payload.mode)]
    );

    const simulationId = simulationInsert.lastID;
    const entries = await insertCreationStates(simulationId, payload.states);
    await assignCreationPlayers(simulationId, payload, entries);
    await insertUnOrganization(simulationId);
    const nationalities = await seedStateNationalities(simulationId, payload.nationalitySetup);

    if (payload.map) {
      const map = await createSimulationMapFromLayout({
        simulationId, seed: payload.map.seed, anchors: payload.map.anchors, entries, decor: payload.map.decor,
        geography: payload.map.geography
      });
      const citySetup = payload.nationalitySetup?.cities ?? {};
      await seedStateCities(simulationId, map, entries.map((entry) => {
        const names = payload.map.cityNames?.[entry.key] ?? [];
        return {
          stateId: entry.stateId,
          stateName: entry.name,
          km2: entry.km2,
          names,
          cells: payload.map.cityCells?.[entry.key] ?? [],
          // Istorijska velicina grada iz scenarija (REQ-SW-710).
          weights: names.map((name) => citySetup[name]?.population ?? null)
        };
      }));
    }

    await seedCityNationalities(simulationId, payload.nationalitySetup, nationalities);
    await run('COMMIT;');
    return findSimulationById(simulationId);
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function deleteSimulation(simulationId) {
  const deleteResult = await run(
    `
      DELETE FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (deleteResult.changes === 0) {
    throw new Error('Simulacija nije pronadjena.');
  }
}

export { createSimulation, deleteSimulation, findSimulationById, listSimulations };
