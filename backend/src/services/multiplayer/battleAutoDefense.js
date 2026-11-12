import { listAutoDefenseGroupIds } from '../../repositories/simulationBattleAutoDefenseRepository.js';
import { listGroupPlayers, listWarParticipantOwners } from '../../repositories/simulationOwnershipRepository.js';
import { validationError } from '../warErrors.js';

// Jedinice koje napadac sme da izabere za odbranu: u multiplayeru ne i jedinice drzava drugih igraca.
async function sideHasSelectableDefenders(simulationId, owners, side, playerId) {
  const states = owners.filter((owner) => owner.active && owner.side === side && owner.stateId
    && (!playerId || owner.playerId === null || owner.playerId === playerId));
  for (const owner of states) {
    if ((await listAutoDefenseGroupIds(simulationId, owner.stateId)).length > 0) return true;
  }
  return false;
}

// Bitka bez odbrane je dozvoljena samo kada strana branioca nema nijednu slobodnu jedinicu (REQ-SW-306).
async function requireDefenderSelection(simulationId, owners, defender, payload, playerId) {
  if (payload.defenderGroupIds.length > 0 || !defender) return payload;
  if (await sideHasSelectableDefenders(simulationId, owners, defender.side, playerId)) {
    throw validationError('Odbrambena strana ima slobodne jedinice: izaberi najmanje jednu.', 'empty_selection');
  }
  return payload;
}

async function ensureNoForeignDefenders(simulationId, payload, playerId) {
  const owners = await listGroupPlayers(simulationId, payload.defenderGroupIds);
  if (owners.some((owner) => owner !== null && owner !== playerId)) {
    throw validationError('Jedinicama drzava drugog igraca upravlja samo taj igrac.', 'foreign_defender_units');
  }
  return payload;
}

// U multiplayeru napadac ne bira jedinice drzave drugog igraca: odbrana se sastavlja automatski,
// a ako napadnuta drzava nema slobodnih jedinica bitka pocinje bez odbrane.
async function applyAutoDefense(simulationId, warId, payload, playerId) {
  const owners = await listWarParticipantOwners(simulationId, warId);
  const defender = owners.find((owner) => owner.participantId === payload.defenderParticipantId);
  if (!playerId) return requireDefenderSelection(simulationId, owners, defender, payload, null);
  if (!defender || defender.playerId === null || defender.playerId === playerId) {
    await requireDefenderSelection(simulationId, owners, defender, payload, playerId);
    return ensureNoForeignDefenders(simulationId, payload, playerId);
  }
  return { ...payload, defenderGroupIds: await listAutoDefenseGroupIds(simulationId, defender.stateId) };
}

export { applyAutoDefense };
