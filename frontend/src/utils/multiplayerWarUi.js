import { resolveParticipantById } from './battleParticipantUi.js';

function filterOwnCandidates(candidates, ownsState) {
  return {
    A: candidates.A.filter((participant) => ownsState(participant.stateId)),
    B: candidates.B.filter((participant) => ownsState(participant.stateId))
  };
}

// U multiplayeru igrac ne vidi za izbor jedinice drzava drugih igraca; u obicnoj simulaciji filter ne menja nista.
function filterSelectableForces(forces, multiplayer) {
  return forces.filter((force) => !multiplayer.ownedByOtherPlayer(force.stateId));
}

function filterOwnForces(forces, multiplayer) {
  return multiplayer.isMultiplayer ? forces.filter((force) => multiplayer.ownsState(force.stateId)) : forces;
}

function isAutoDefense(sides, defenderParticipantId, multiplayer) {
  const defender = resolveParticipantById(sides, defenderParticipantId);
  return Boolean(defender) && multiplayer.ownedByOtherPlayer(defender.stateId);
}

function canActForWarSide(side, multiplayer) {
  if (!multiplayer.isMultiplayer) return true;
  return side.participants.some((participant) => participant.status === 'active' && multiplayer.ownsState(participant.stateId));
}

function canActForBattleRole(war, battle, role, multiplayer) {
  const attackerSide = battle.attackerSide;
  const warSide = role === 'attacker' ? attackerSide : attackerSide === 'A' ? 'B' : 'A';
  return canActForWarSide(warSide === 'A' ? war.sideA : war.sideB, multiplayer);
}

function ownsEngagement(engagement, multiplayer) {
  return !multiplayer.isMultiplayer || multiplayer.ownsState(engagement.stateId);
}

export {
  canActForBattleRole,
  canActForWarSide,
  filterOwnCandidates,
  filterOwnForces,
  filterSelectableForces,
  isAutoDefense,
  ownsEngagement
};
