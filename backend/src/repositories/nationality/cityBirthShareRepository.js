import { all, run } from '../../config/database.js';

// Shema rodjenih (REQ-SW-642): Map(cityId -> Map(nationalityId -> procenat)).
async function loadBirthShares(simulationId) {
  const rows = await all('SELECT city_id, nationality_id, percent FROM simulation_city_birth_shares WHERE simulation_id = ?;', [simulationId]);
  const byCity = new Map();
  rows.forEach((row) => {
    const cityId = Number(row.city_id);
    if (!byCity.has(cityId)) byCity.set(cityId, new Map());
    byCity.get(cityId).set(Number(row.nationality_id), Number(row.percent));
  });
  return byCity;
}

async function loadCityBirthShares(cityId) {
  const rows = await all('SELECT nationality_id, percent FROM simulation_city_birth_shares WHERE city_id = ?;', [cityId]);
  return new Map(rows.map((row) => [Number(row.nationality_id), Number(row.percent)]));
}

async function saveBirthShares(simulationId, cityId, shares) {
  await run('DELETE FROM simulation_city_birth_shares WHERE city_id = ?;', [cityId]);
  for (const [nationalityId, percent] of shares) {
    if (percent <= 0) continue;
    await run(
      'INSERT INTO simulation_city_birth_shares (simulation_id, city_id, nationality_id, percent) VALUES (?, ?, ?, ?);',
      [simulationId, cityId, nationalityId, percent]
    );
  }
}

async function listCitiesWithoutBirthShares(simulationId) {
  const rows = await all(
    `SELECT c.id, c.state_id, c.map_cell FROM simulation_cities c
     WHERE c.simulation_id = ? AND NOT EXISTS (SELECT 1 FROM simulation_city_birth_shares b WHERE b.city_id = c.id);`,
    [simulationId]
  );
  return rows.map((row) => ({ id: Number(row.id), stateId: Number(row.state_id), cell: Number(row.map_cell) }));
}

export { listCitiesWithoutBirthShares, loadBirthShares, loadCityBirthShares, saveBirthShares };
