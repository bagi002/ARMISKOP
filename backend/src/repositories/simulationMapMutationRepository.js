import { all } from '../config/database.js';
import { computeBattleAreas, resolveTransferCellCount, selectTransferLocals } from '../../../shared/map/index.js';
import { countCellsByState, createMapDomain, toCells, toLocals } from '../models/simulationMapModel.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';

async function loadStateTerritories(stateIds) {
  const placeholders = stateIds.map(() => '?').join(', ');
  const rows = await all(`SELECT id, territories FROM simulation_states WHERE id IN (${placeholders});`, stateIds);
  return new Map(rows.map((row) => [Number(row.id), Number(row.territories)]));
}

// Prenos celija posle vec upisane promene km2. Sa exactKm2 prelazi round(km2 / celija)
// celija (isto kao prikaz napretka fronta i procena mira, REQ-SW-139); bez njega broj
// prati nove km2 obe drzave. `recognized` odmah priznaje promenu (mirovni sporazum).
// Gradove uskladjuje pozivalac (settleBattle / finalizeMapWarChanges u simulationMapFinalizeRepository).
function resolvePreferredLocals(domain, map, { fromStateId, toStateId, preferredCells, preferWarChanges, anchor, count }) {
  if (preferWarChanges) {
    return map.holders.map((holder, local) => (holder === fromStateId && map.officials[local] === toStateId ? local : -1))
      .filter((local) => local >= 0);
  }
  if (anchor && Number.isFinite(Number(anchor.x)) && Number.isFinite(Number(anchor.y))) {
    const areas = computeBattleAreas({
      domain,
      holders: map.holders,
      attackerStateId: toStateId,
      defenderStateId: fromStateId,
      anchor,
      widthFactor: anchor.widthFactor,
      targetCellCount: count,
      backlineCellCount: 0
    });
    return areas.error ? [] : areas.target;
  }
  return toLocals(domain, preferredCells);
}

async function transferMapTerritory({
  simulationId, fromStateId, toStateId, preferredCells = [], preferWarChanges = false, anchor = null,
  recognized = false, map: loadedMap = null, exactKm2 = null
}) {
  const map = loadedMap ?? await findSimulationMap(simulationId);
  if (!map || fromStateId === null || toStateId === null || fromStateId === toStateId) return [];

  const territories = await loadStateTerritories([fromStateId, toStateId]);
  const counts = countCellsByState(map.holders);
  const count = exactKm2 !== null
    ? Math.min(counts.get(fromStateId) ?? 0, Math.round(Number(exactKm2) / map.cellKm2))
    : resolveTransferCellCount({
      fromCells: counts.get(fromStateId) ?? 0,
      fromKm2: territories.get(fromStateId) ?? 0,
      toCells: counts.get(toStateId) ?? 0,
      toKm2: territories.get(toStateId) ?? 0,
      cellKm2: map.cellKm2
    });
  if (count === 0) return [];

  const domain = createMapDomain(map);
  const locals = selectTransferLocals({
    domain,
    holders: map.holders,
    fromStateId,
    toStateId,
    count,
    preferredLocals: resolvePreferredLocals(domain, map, { fromStateId, toStateId, preferredCells, preferWarChanges, anchor, count })
  });

  locals.forEach((local) => {
    map.holders[local] = toStateId;
    if (recognized) map.officials[local] = toStateId;
  });
  if (!loadedMap) await saveMapOwnership(map);
  return toCells(domain, locals);
}

async function loadOpposingPairs(simulationId, activeOnly) {
  const rows = await all(
    `
      SELECT p.war_id, p.side, p.state_id, m.member_state_id
      FROM simulation_war_participants p
      INNER JOIN simulation_wars w ON w.id = p.war_id
      LEFT JOIN simulation_confederation_members m ON m.confederation_state_id = p.state_id
      WHERE w.simulation_id = ? ${activeOnly ? "AND w.status = 'active' AND p.status = 'active'" : ''} AND p.state_id IS NOT NULL;
    `,
    [simulationId]
  );
  const sides = new Map();
  rows.forEach((row) => {
    const key = `${row.war_id}:${row.side}`;
    if (!sides.has(key)) sides.set(key, new Set());
    sides.get(key).add(Number(row.state_id));
    if (row.member_state_id !== null) sides.get(key).add(Number(row.member_state_id));
  });

  const pairs = new Set();
  sides.forEach((members, key) => {
    const [warId, side] = key.split(':');
    const opponents = sides.get(`${warId}:${side === 'A' ? 'B' : 'A'}`) ?? new Set();
    members.forEach((left) => opponents.forEach((right) => pairs.add(`${left}:${right}`)));
  });
  return pairs;
}

function loadActiveOpposingPairs(simulationId) {
  return loadOpposingPairs(simulationId, true);
}

// Parovi koji su ikada bili na suprotnim stranama, i u zavrsenim ratovima (REQ-SW-944).
function loadEverOpposingPairs(simulationId) {
  return loadOpposingPairs(simulationId, false);
}

export { loadActiveOpposingPairs, loadEverOpposingPairs, transferMapTerritory };
