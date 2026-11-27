import { all, run } from '../config/database.js';
import {
  allocatePersonnel,
  applyCompositionChange,
  buildPersonnelPool,
  poolCapacity
} from '../models/armyPersonnelSourcePolicy.js';
import { ensureSoldiersAllowedByConfederation } from './confederation/confederationRulesGuard.js';
import { loadCityCompositions, writeCityComposition } from './simulationCityNationalityRepository.js';
import { loadStateNationalityMap } from './nationality/nationalityCatalogRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { loadExileJurisdictions } from './exile/exileJurisdictionRepository.js';

// Regrutacija i demobilizacija (REQ-SW-319). Poziva se unutar transakcije pozivaoca.
async function listConfederationMemberIds(simulationId, confederationId) {
  const rows = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationId]
  );
  return rows.map((row) => Number(row.member_state_id));
}

// UN: clanice UN-a (clanica konfederacija se siri na clanice); konfederacija: clanice; inace sama drzava.
async function resolveSourceStateIds(simulationId, stateId) {
  const [state] = await all(
    'SELECT id, is_un_entity, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, stateId]
  );
  if (!state) throw new Error('Drzava ove vojske nije pronadjena u simulaciji.');
  if (Number(state.is_confederation) === 1) return new Set(await listConfederationMemberIds(simulationId, stateId));
  if (Number(state.is_un_entity) !== 1) return new Set([Number(stateId)]);

  const members = await all(
    `SELECT m.state_id, s.is_confederation FROM simulation_un_memberships m
     INNER JOIN simulation_states s ON s.id = m.state_id WHERE m.simulation_id = ?;`,
    [simulationId]
  );
  const ids = new Set();
  for (const member of members) {
    if (Number(member.is_confederation) === 1) {
      (await listConfederationMemberIds(simulationId, Number(member.state_id))).forEach((id) => ids.add(id));
    } else {
      ids.add(Number(member.state_id));
    }
  }
  return ids;
}

async function loadPersonnelPool(simulationId, stateId) {
  const cities = await all('SELECT id, state_id, map_cell, population FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const compositions = await loadCityCompositions(simulationId);
  const nationalityByState = await loadStateNationalityMap(simulationId);
  const map = await findSimulationMap(simulationId);
  const { exileStateIds, jurisdictionOf } = await loadExileJurisdictions(simulationId, map);
  const pool = buildPersonnelPool({
    cities,
    compositions,
    sourceStateIds: await resolveSourceStateIds(simulationId, stateId),
    nationalityId: nationalityByState.get(Number(stateId)),
    nationalityByState,
    map,
    jurisdictionStateId: exileStateIds.has(Number(stateId)) ? (jurisdictionOf.get(Number(stateId)) ?? null) : undefined
  });
  return { pool, compositions };
}

async function applyPoolChange(simulationId, pool, compositions, allocations, sign) {
  for (const entry of allocations) {
    await run('UPDATE simulation_cities SET population = MAX(0, population + ?) WHERE id = ?;', [sign * entry.count, entry.cityId]);
    const next = applyCompositionChange(compositions.get(entry.cityId), entry, pool.mode, sign);
    await writeCityComposition(simulationId, entry.cityId, next);
  }
}

async function recruitStatePersonnel(simulationId, stateId, count) {
  const needed = Math.max(0, Math.floor(Number(count) || 0));
  if (needed === 0) return;
  await ensureSoldiersAllowedByConfederation(simulationId, stateId, needed);
  const { pool, compositions } = await loadPersonnelPool(simulationId, stateId);
  const available = poolCapacity(pool);
  if (available < needed) {
    throw new Error(`Nema dovoljno stanovnika za regrutaciju (potrebno ${needed.toLocaleString('sr-RS')}, dostupno ${available.toLocaleString('sr-RS')}).`);
  }
  await applyPoolChange(simulationId, pool, compositions, allocatePersonnel(pool, needed, { limitToAvailable: true }), -1);
}

// Bez ijednog izvora demobilisani vojnici nestaju.
async function demobilizeStatePersonnel(simulationId, stateId, count) {
  const returning = Math.max(0, Math.floor(Number(count) || 0));
  if (returning === 0) return;
  const { pool, compositions } = await loadPersonnelPool(simulationId, stateId);
  if (pool.entries.length === 0) return;
  await applyPoolChange(simulationId, pool, compositions, allocatePersonnel(pool, returning, { limitToAvailable: false }), 1);
}

async function changeStatePersonnel(simulationId, stateId, delta) {
  if (delta > 0) return recruitStatePersonnel(simulationId, stateId, delta);
  if (delta < 0) return demobilizeStatePersonnel(simulationId, stateId, -delta);
  return undefined;
}

async function findArmyStateId(simulationId, armyId) {
  const [row] = await all('SELECT state_id FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, armyId]);
  if (!row) throw new Error('Vojska nije pronadjena u ovoj simulaciji.');
  return Number(row.state_id);
}

export { changeStatePersonnel, demobilizeStatePersonnel, findArmyStateId, recruitStatePersonnel, resolveSourceStateIds };
