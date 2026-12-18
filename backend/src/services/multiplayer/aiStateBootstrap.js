import { all } from '../../config/database.js';
import { bootstrapStateMilitaryAi } from '../defense/defenseAiBootstrapService.js';
import { createSimulationArmyRecord } from '../simulationArmyService.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { isAiControlledState } from './aiStateControl.js';

// Pokretanje AI drzave (REQ-SW-574): vojska ako je nema, pa sve opcije vlade i generala (bootstrapStateMilitaryAi).
// Poziva ga eksplicitno tok kreiranja partije (US-10); nije automatsko paljenje u potezu (REQ-SW-566 ostaje).
// createArmy: false kada scenario mape odredjuje vojske drzave (REQ-SW-606), npr. republika bez vojske.
async function bootstrapAiState(simulationId, stateId, { createArmy = true } = {}) {
  if (!(await isAiControlledState(simulationId, stateId))) {
    throw Object.assign(new Error('Drzava nije AI drzava u ovoj partiji.'), { statusCode: 400 });
  }
  const [state] = await all('SELECT name FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  const armies = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0;', [simulationId, stateId]);
  const createdArmy = createArmy && armies.length === 0;
  if (createdArmy) await createSimulationArmyRecord(simulationId, { name: `Vojska ${state?.name ?? stateId}`, stateId });
  await bootstrapStateMilitaryAi(simulationId, stateId, await findSimulationTurnNumber(simulationId));
  return { stateId: Number(stateId), createdArmy };
}

export { bootstrapAiState };
