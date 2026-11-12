import { run } from '../config/database.js';

async function setConfederationCapitalCity(confederationId, cityId) {
  await run('UPDATE simulation_states SET confederation_capital_city_id = ? WHERE id = ? AND is_confederation = 1;', [cityId, confederationId]);
}

export { setConfederationCapitalCity };
