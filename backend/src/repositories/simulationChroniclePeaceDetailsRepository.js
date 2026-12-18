import { WEAPON_LIMIT_CATEGORIES } from '../../../shared/confederation/weaponLimitPolicy.js';
import { listWarLossTotals } from './simulationChronicleWarContextRepository.js';
import { all } from '../config/database.js';

// Podaci o sporazumu za vest o miru: teritorija po zonama i pomeranjima, gradovi, obaveze i gubici (REQ-SW-921).
const TURN_MONTHS = 3;
const SQL_CELLS_IN = 'map_cell IN (SELECT value FROM json_each(?))';

function placeholders(ids) {
  return ids.map(() => '?').join(', ');
}

async function citiesInCells(simulationId, mapCells) {
  if (!mapCells || mapCells === '[]') return [];
  try {
    const rows = await all(
      `SELECT name FROM simulation_cities WHERE simulation_id = ? AND ${SQL_CELLS_IN} ORDER BY population DESC;`,
      [simulationId, mapCells]
    );
    return rows.map((row) => row.name);
  } catch {
    return [];
  }
}

async function listSettlements(simulationId, ids) {
  const rows = await all(
    `SELECT agreement_id, holder_name_snapshot, official_name_snapshot, decision, amount_km2, map_cells
     FROM simulation_war_peace_zone_settlements WHERE agreement_id IN (${placeholders(ids)}) ORDER BY id;`,
    ids
  );
  return Promise.all(rows.map(async (row) => ({
    agreementId: Number(row.agreement_id),
    entry: {
      kind: row.decision === 'annex' ? 'annex' : 'return',
      from: row.holder_name_snapshot,
      to: row.official_name_snapshot,
      km2: Number(row.amount_km2) || 0,
      cities: await citiesInCells(simulationId, row.map_cells)
    }
  })));
}

async function listMovements(simulationId, ids) {
  const rows = await all(
    `SELECT agreement_id, movement_kind, from_state_name_snapshot, to_state_name_snapshot, amount, map_cells
     FROM simulation_war_peace_territory_movements WHERE agreement_id IN (${placeholders(ids)}) ORDER BY id;`,
    ids
  );
  return Promise.all(rows.map(async (row) => ({
    agreementId: Number(row.agreement_id),
    entry: {
      kind: row.movement_kind === 'restoration' ? 'restore' : 'transfer',
      from: row.from_state_name_snapshot,
      to: row.to_state_name_snapshot,
      km2: Number(row.amount) || 0,
      cities: await citiesInCells(simulationId, row.map_cells)
    }
  })));
}

function cellCount(value) {
  try {
    const cells = JSON.parse(value ?? '[]');
    return Array.isArray(cells) ? cells.length : 0;
  } catch {
    return 0;
  }
}

async function listObligations(ids) {
  const rows = await all(
    `SELECT agreement_id, obligation_type, first_state_name_snapshot, second_state_name_snapshot, weapon_category,
       max_quantity, percent, map_cells, starts_turn_number, until_turn_number
     FROM simulation_peace_obligations WHERE agreement_id IN (${placeholders(ids)}) ORDER BY id;`,
    ids
  );
  return rows.map((row) => ({
    agreementId: Number(row.agreement_id),
    entry: {
      type: row.obligation_type,
      first: row.first_state_name_snapshot,
      second: row.second_state_name_snapshot,
      max: row.max_quantity,
      percent: row.percent,
      categoryLabel: WEAPON_LIMIT_CATEGORIES.find((item) => item.category === row.weapon_category)?.label ?? null,
      cells: cellCount(row.map_cells),
      months: Math.max(0, (Number(row.until_turn_number) - Number(row.starts_turn_number)) * TURN_MONTHS)
    }
  }));
}

function group(items) {
  const map = new Map();
  items.forEach(({ agreementId, entry }) => map.set(agreementId, [...(map.get(agreementId) ?? []), entry]));
  return map;
}

// rows: redovi sporazuma (id, war_id, ended_war). Vraca Map id -> { territory, obligations, losses }.
async function listPeaceDetails(simulationId, rows) {
  const result = new Map();
  if (!rows.length) return result;
  const ids = rows.map((row) => Number(row.id));
  const settlements = group(await listSettlements(simulationId, ids));
  const movements = group(await listMovements(simulationId, ids));
  const obligations = group(await listObligations(ids));
  const losses = await listWarLossTotals([...new Set(rows.map((row) => Number(row.war_id)))]);
  rows.forEach((row) => {
    const id = Number(row.id);
    result.set(id, {
      territory: [...(settlements.get(id) ?? []), ...(movements.get(id) ?? [])],
      obligations: obligations.get(id) ?? [],
      losses: Number(row.ended_war) === 1 ? losses.get(Number(row.war_id)) ?? null : null
    });
  });
  return result;
}

export { listPeaceDetails };
