import { applyBattleProgress, applyFogOfWar } from '../../../../shared/map/index.js';
import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { getSimulationMode, mapStatePlayers } from '../../repositories/simulationPlayerRepository.js';
import { listSponsoredMovementIds } from '../../repositories/nationality/kinMovementRepository.js';

// Magla rata na /map (REQ-SW-616): u SP/MP igrac iz zaglavlja x-player-id dobija samo ono sto vidi;
// GM, GM multiplayer i partija bez mape dobijaju pun zapis (fog: null).
// Vlade u egzilu koje je igraceva drzava osnovala/sponzorisala vide se bez magle dok veza postoji (REQ-SW-803).
async function applyViewerFog(simulationId, record, playerId) {
  if (!record.map) return { ...record, fog: null };
  const mode = await getSimulationMode(simulationId);
  if (!resolveModeCapabilities(mode).fogOfWar) return { ...record, fog: null };
  const owners = await mapStatePlayers(simulationId);
  const ownIds = playerId ? [...owners.entries()].filter(([, owner]) => owner === Number(playerId)).map(([id]) => id) : [];
  const hidden = applyFogOfWar({
    map: record.map,
    holders: applyBattleProgress(record.map, record.battles),
    states: record.states,
    ownIds,
    sponsoredIds: await listSponsoredMovementIds(simulationId, ownIds),
    units: record.units,
    airBases: record.airBases,
    battles: record.battles
  });
  return { ...record, ...hidden };
}

export { applyViewerFog };
