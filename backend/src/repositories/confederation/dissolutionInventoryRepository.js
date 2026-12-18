import { all } from '../../config/database.js';
import { listDissolutionObligations } from './dissolutionObligationsRepository.js';

async function loadDissolutionInventory(simulationId, confederationId) {
  const params = [simulationId, confederationId];
  const [armies, units, weapons, obligs, budget] = await Promise.all([
    all('SELECT * FROM simulation_armies WHERE simulation_id = ? AND state_id = ? ORDER BY name, id;', params),
    all(`SELECT g.id, g.name, g.army_id AS armyId, g.personnel
         FROM simulation_army_groups g JOIN simulation_armies a ON g.army_id = a.id
         WHERE a.simulation_id = ? AND a.state_id = ? AND g.group_type = 'unit' AND g.is_default = 0 ORDER BY g.name, g.id;`, params),
    all(`SELECT w.id, w.name, w.quantity, w.army_id AS armyId, w.group_id AS unitId, g.name AS groupName
         FROM simulation_army_weapon_stacks w JOIN simulation_armies a ON w.army_id = a.id
         JOIN simulation_army_groups g ON g.id = w.group_id
         WHERE a.simulation_id = ? AND a.state_id = ? AND w.quantity > 0 ORDER BY w.name, w.id;`, params),
    listDissolutionObligations(simulationId, confederationId),
    all(`SELECT starting_budget AS total,
           (SELECT COALESCE(SUM(balance), 0) FROM simulation_army_budget_pots p WHERE p.state_id = s.id) AS reserved
           FROM simulation_states s WHERE simulation_id = ? AND id = ?;`, params)
  ]);
  // Odred pod komandom saveznika nije savezna imovina za raspodjelu.
  const federalArmies = armies.filter((army) => !army.is_allied_deployment).map(({ id, name }) => ({ id, name }));
  const ids = new Set(federalArmies.map(({ id }) => id));
  return {
    armies: federalArmies, units: units.filter(({ armyId }) => ids.has(armyId)),
    weapons: weapons.filter(({ armyId }) => ids.has(armyId)), obligations: obligs,
    treasury: Math.max(0, (budget[0]?.total ?? 0) - (budget[0]?.reserved ?? 0))
  };
}

export { loadDissolutionInventory };
