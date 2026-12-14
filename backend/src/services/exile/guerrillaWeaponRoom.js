import { restrictGuerrillaWeaponRoom, usesGuerrillaWeapons } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadStateWeaponRoom } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadBranchPoints } from '../../repositories/general/branchPointsRepository.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';

// Naoruzanje koje drzava smije da planira: limit KF (REQ-SW-756), a vlada u egzilu samo puske (REQ-SW-764),
// uz poene KoV i RV+PVO za odnos rodova (REQ-SW-765).
async function isExileState(simulationId, stateId) {
  const map = await cachedInPhase(`simulationMap:${simulationId}`, () => findSimulationMap(simulationId));
  if (!map || map.holders.includes(Number(stateId))) return false;
  const { exileStateIds } = await cachedInPhase(`exileJurisdictions:${simulationId}`, () => loadExileJurisdictions(simulationId, map));
  return exileStateIds.has(Number(stateId));
}

// Rat pokrenut ustankom jos traje, i broj jedinica drzave.
async function loadInsurgency(simulationId, stateId) {
  const [war] = await all(
    `SELECT u.id FROM simulation_uprisings u
     INNER JOIN simulation_wars w ON w.id = u.war_id AND w.status = 'active'
     INNER JOIN simulation_war_participants p ON p.war_id = w.id AND p.state_id = u.state_id AND p.status = 'active'
     WHERE u.simulation_id = ? AND u.state_id = ? LIMIT 1;`,
    [simulationId, stateId]
  );
  if (!war) return { uprisingWarActive: false, unitCount: 0 };
  const [row] = await all(
    `SELECT COUNT(*) AS units FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE a.simulation_id = ? AND a.state_id = ? AND g.group_type = 'unit' AND COALESCE(g.is_default, 0) = 0;`,
    [simulationId, stateId]
  );
  return { uprisingWarActive: true, unitCount: Number(row.units) };
}

async function loadPlanningWeaponRoom(simulationId, stateId) {
  const room = await loadStateWeaponRoom(simulationId, stateId);
  const exile = await isExileState(simulationId, stateId);
  const guerrilla = usesGuerrillaWeapons({ exile, ...(exile ? {} : await loadInsurgency(simulationId, stateId)) });
  return {
    guerrilla, weaponRoom: guerrilla ? restrictGuerrillaWeaponRoom(room) : room, branchPoints: await loadBranchPoints(simulationId, stateId)
  };
}

export { loadPlanningWeaponRoom };
