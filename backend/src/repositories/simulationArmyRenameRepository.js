import { all, run } from '../config/database.js';
import { isNameTaken } from '../../../shared/naming/index.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';

// Novo ime vojske (REQ-SW-460): jedinstveno u simulaciji, bez obzira na velika/mala slova i razmake.
async function renameSimulationArmy(simulationId, armyId, name) {
  const [armyRow] = await all('SELECT id, name FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, armyId]);
  if (!armyRow) throw new Error('Vojska nije pronadjena u ovoj simulaciji.');
  const others = await all('SELECT name FROM simulation_armies WHERE simulation_id = ? AND id <> ?;', [simulationId, armyId]);
  if (isNameTaken(name, others.map((row) => row.name))) {
    throw new Error(`Vojska sa nazivom "${name}" vec postoji u simulaciji.`);
  }
  await run('UPDATE simulation_armies SET name = ? WHERE simulation_id = ? AND id = ?;', [name, simulationId, armyId]);
  return findSimulationArmyStructureById(simulationId, armyId);
}

export { renameSimulationArmy };
