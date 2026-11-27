import { all, run } from '../../config/database.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';
import { loadExileJurisdictions } from './exileJurisdictionRepository.js';

// Oznake gerile (REQ-SW-698): samo kopnene jedinice vlade u egzilu; brisu se cim drzava dobije teritoriju.

function placeholders(values) {
  return values.map(() => '?').join(', ');
}

async function setGuerrillaFlags(groupIds, enabled) {
  if (!groupIds.length) return;
  await run(`UPDATE simulation_army_groups SET is_guerrilla = ? WHERE id IN (${placeholders(groupIds)});`, [enabled ? 1 : 0, ...groupIds]);
  // Jedinica koja vise nije gerila silazi sa mape dok je drzava u egzilu (ensureUnitPositions je ne vraca).
  if (!enabled) {
    await run(`UPDATE simulation_army_groups SET map_cell = NULL, map_order = NULL, move_progress = 0 WHERE id IN (${placeholders(groupIds)});`, groupIds);
  }
}

async function clearStateGuerrilla(simulationId, stateId) {
  await run(
    `UPDATE simulation_army_groups SET is_guerrilla = 0
     WHERE simulation_id = ? AND is_guerrilla = 1 AND army_id IN (SELECT id FROM simulation_armies WHERE state_id = ?);`,
    [simulationId, stateId]
  );
}

// Drzave koje vise nisu u egzilu (ustanak, obnova, zauzeta celija) gube sve oznake gerile.
async function syncGuerrillaFlags(simulationId, exileStateIds) {
  const rows = await all(
    `SELECT DISTINCT a.state_id FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND g.is_guerrilla = 1;`,
    [simulationId]
  );
  for (const row of rows) {
    if (!exileStateIds.has(Number(row.state_id))) await clearStateGuerrilla(simulationId, Number(row.state_id));
  }
}

// Grad drzave jurisdikcije (koji ona i drzi) sa najvise stanovnika nacionalnosti vlade, pa najveci.
function pickGuerrillaBaseCell({ cities, compositions, jurisdictionId, nationalityId, holderByCell }) {
  const candidates = cities.filter((city) => Number(city.state_id) === Number(jurisdictionId)
    && Number(holderByCell.get(Number(city.map_cell))) === Number(jurisdictionId));
  const kinOf = (city) => Number(compositions.get(Number(city.id))?.get(nationalityId) ?? 0);
  const ranked = [...candidates].sort((left, right) => kinOf(right) - kinOf(left)
    || Number(right.population) - Number(left.population) || Number(left.id) - Number(right.id));
  return ranked[0] ? Number(ranked[0].map_cell) : null;
}

// Kontekst postavljanja jedinica vlada u egzilu; kompozicije se citaju samo kada treba.
async function loadGuerrillaPlacement(simulationId, map, cities, holderByCell) {
  const { exileStateIds, jurisdictionOf } = await loadExileJurisdictions(simulationId, map);
  let lazy = null;
  const baseCells = new Map();
  return {
    exileStateIds,
    jurisdictionOf,
    async baseCellOf(stateId) {
      const key = Number(stateId);
      if (baseCells.has(key)) return baseCells.get(key);
      const jurisdictionId = jurisdictionOf.get(key) ?? null;
      if (jurisdictionId === null) return null;
      lazy ??= { compositions: await loadCityCompositions(simulationId), nationalities: await loadStateNationalityMap(simulationId) };
      const cell = pickGuerrillaBaseCell({
        cities, compositions: lazy.compositions, jurisdictionId, nationalityId: lazy.nationalities.get(key), holderByCell
      });
      baseCells.set(key, cell);
      return cell;
    }
  };
}

export { clearStateGuerrilla, loadGuerrillaPlacement, pickGuerrillaBaseCell, setGuerrillaFlags, syncGuerrillaFlags };
