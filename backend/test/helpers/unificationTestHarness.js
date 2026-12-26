import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-unification-')), 'u.sqlite');
const { all, initializeDatabase, run } = await import('../../src/config/database.js');
await initializeDatabase();
const { createSimulationRecord } = await import('../../src/services/simulationService.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');

// A i B su isti narod, C drugi, K je konfederacija sa clanicom M istog naroda.
async function createWorld({ mode = 'gm', players = null } = {}) {
  const game = await createSimulationRecord({
    name: 'Ujedinjenje',
    startYear: 1990,
    mode,
    ...(players ? { players, ownershipByKey: { s0: 0, s1: 1 } } : {}),
    states: [
      { name: 'A', startingBudgetEur: 500000, territoryKm2: 12000, ...(players ? { playerIndex: 0 } : {}) },
      { name: 'B', startingBudgetEur: 200000, territoryKm2: 8000, ...(players ? { playerIndex: 1 } : {}) },
      { name: 'C', startingBudgetEur: 100000, territoryKm2: 8000 },
      { name: 'K', type: 'confederation', startingBudgetEur: 0, memberStates: [{ name: 'M', startingBudgetEur: 1000, territoryKm2: 5000, contributionPercent: 10 }] }
    ],
    map: { seed: 'ujedinjenje', anchors: {} },
    nationalitySetup: {
      nationalities: [{ id: 'x', name: 'Iksi' }, { id: 'y', name: 'Ipsiloni' }],
      stateNationalities: { A: 'x', B: 'x', C: 'y', K: 'y', M: 'x' }
    }
  });
  const id = Object.fromEntries(game.states.map((state) => [state.name, Number(state.id)]));
  for (const name of ['A', 'B', 'C']) await syncStatePots(id[name]);
  await setRelationValue(game.id, id.A, id.B, 80, 0);
  return { simulationId: Number(game.id), id, game };
}

async function pendingId(simulationId) {
  const [row] = await all("SELECT id FROM simulation_unifications WHERE simulation_id = ? AND status = 'pending' ORDER BY id DESC;", [simulationId]);
  return row?.id;
}

export { all, createWorld, pendingId, run, setRelationValue };
