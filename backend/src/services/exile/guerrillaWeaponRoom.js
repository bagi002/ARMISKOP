import { resolveRebelFormationScale, restrictGuerrillaWeaponRoom, usesGuerrillaWeapons } from '../../../../shared/government/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadStateWeaponRoom } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadBranchPoints } from '../../repositories/general/branchPointsRepository.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { loadInsurgency } from '../../repositories/exile/insurgencyRepository.js';

// Naoruzanje koje drzava smije da planira: limit KF (REQ-SW-756), a vlada u egzilu samo puske (REQ-SW-764),
// uz poene KoV i RV+PVO za odnos rodova (REQ-SW-765) i velicinu formacije ustanika (REQ-SW-881).
async function isExileState(simulationId, stateId) {
  const map = await cachedInPhase(`simulationMap:${simulationId}`, () => findSimulationMap(simulationId));
  if (!map || map.holders.includes(Number(stateId))) return false;
  const { exileStateIds } = await cachedInPhase(`exileJurisdictions:${simulationId}`, () => loadExileJurisdictions(simulationId, map));
  return exileStateIds.has(Number(stateId));
}

async function loadPlanningWeaponRoom(simulationId, stateId) {
  const room = await loadStateWeaponRoom(simulationId, stateId);
  const exile = await isExileState(simulationId, stateId);
  const insurgency = exile ? {} : await loadInsurgency(simulationId, stateId);
  const guerrilla = usesGuerrillaWeapons({ exile, ...insurgency });
  return {
    guerrilla,
    // Ustanicka vojska ima upola manje bataljone dok ne bude potpuno nezavisna (REQ-SW-881).
    formationScale: resolveRebelFormationScale({ exile, ...insurgency }),
    weaponRoom: guerrilla ? restrictGuerrillaWeaponRoom(room) : room, branchPoints: await loadBranchPoints(simulationId, stateId)
  };
}

export { loadPlanningWeaponRoom };
