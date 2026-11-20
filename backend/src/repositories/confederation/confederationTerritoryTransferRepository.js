import { all } from '../../config/database.js';
import { applyHolderTransferKeepingOccupation } from '../../../../shared/confederation/index.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';
import { listMemberStateIds } from './confederationRepublicRepository.js';

const DIRECTION_TO_MEMBER = 'to_member';
const DIRECTION_FROM_MEMBER = 'from_member';

function transferError(message) {
  return new Error(message);
}

// Administrativna raspodjela federalne / clanicke teritorije van mira (REQ-SW-544).
async function transferConfederationTerritory(simulationId, confederationStateId, {
  memberStateId,
  cellIds = [],
  direction = DIRECTION_TO_MEMBER,
  recognize = true
}) {
  const [confederation] = await all(
    'SELECT id, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, confederationStateId]
  );
  if (!confederation || Number(confederation.is_confederation) !== 1) {
    throw transferError('Samo konfederacija moze raspodjeljivati federalnu teritoriju.');
  }

  const memberId = Number(memberStateId);
  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw transferError('Izaberi republiku clanicu.');
  }
  const members = await listMemberStateIds(simulationId, confederationStateId);
  if (!members.includes(memberId)) {
    throw transferError('Ciljna drzava mora biti clanica ove konfederacije.');
  }

  const dir = direction === DIRECTION_FROM_MEMBER ? DIRECTION_FROM_MEMBER : DIRECTION_TO_MEMBER;
  const wantedCells = [...new Set((cellIds ?? []).map(Number).filter((cell) => Number.isFinite(cell)))];
  if (!wantedCells.length) {
    throw transferError('Obavezan je izbor bar jedne celije na mapi.');
  }

  const map = await findSimulationMap(simulationId);
  if (!map) throw transferError('Simulacija nema mapu.');

  const fromStateId = dir === DIRECTION_TO_MEMBER ? Number(confederationStateId) : memberId;
  const toStateId = dir === DIRECTION_TO_MEMBER ? memberId : Number(confederationStateId);
  const wanted = new Set(wantedCells);
  const selectedLocals = [];
  map.landCells.forEach((cell, local) => {
    if (!wanted.has(Number(cell))) return;
    if (Number(map.holders[local]) !== fromStateId) {
      throw transferError(
        dir === DIRECTION_TO_MEMBER
          ? 'Predaja republici: biraj samo celije koje direktno drzi konfederacija.'
          : 'Oduzimanje: biraj samo celije koje drzi izabrana republika.'
      );
    }
    selectedLocals.push(local);
  });
  if (selectedLocals.length !== wantedCells.length) {
    throw transferError('Neke izabrane celije nisu na mapi.');
  }

  const doRecognize = recognize !== false;
  const km2 = selectedLocals.length * map.cellKm2;
  // Okupirane celije (official !== from) ostaju okupirane i pod novom republikom.
  const occupation = applyHolderTransferKeepingOccupation(
    map,
    selectedLocals,
    fromStateId,
    toStateId,
    { recognize: doRecognize }
  );
  await saveMapOwnership(map);
  await moveTerritoryKm2(fromStateId, toStateId, km2);
  await syncSimulationCities(simulationId);

  return {
    direction: dir,
    memberStateId: memberId,
    cellCount: selectedLocals.length,
    km2,
    recognized: doRecognize,
    recognizedCells: occupation.recognized,
    keptOccupiedCells: occupation.keptOccupied,
    fromStateId,
    toStateId
  };
}

export {
  DIRECTION_FROM_MEMBER,
  DIRECTION_TO_MEMBER,
  transferConfederationTerritory
};
