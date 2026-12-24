import {
  findBattleWarSides,
  findWarSideNames,
  listWarParticipantOwners
} from '../../repositories/simulationOwnershipRepository.js';

async function listPlayerWarSides(ctx) {
  const owners = await listWarParticipantOwners(ctx.simulationId, Number(ctx.params.warId));
  return new Set(owners.filter((owner) => owner.active && owner.playerId === ctx.playerId).map((owner) => owner.side));
}

// Igrac deluje samo za stranu bitke na kojoj ima aktivnu drzavu (pojacanja, povlacenje, zavrsetak).
function playerOnBattleSide(pickRole) {
  return async (ctx) => {
    const sides = await findBattleWarSides(ctx.simulationId, Number(ctx.params.warId), Number(ctx.params.battleId));
    const warSide = sides?.[pickRole(ctx)];
    if (!warSide) return 'Nepoznata strana bitke.';
    return (await listPlayerWarSides(ctx)).has(warSide) ? null : 'Za ovu stranu bitke odlučuje drugi igrač.';
  };
}

const bodySide = (ctx) => ctx.body?.side;
const bodyRole = (ctx) => ctx.body?.role;

async function renamesOwnSides(ctx) {
  const current = await findWarSideNames(ctx.simulationId, Number(ctx.params.warId));
  if (!current) return 'Rat nije pronađen.';
  const playerSides = await listPlayerWarSides(ctx);
  const changed = (key, side) => typeof ctx.body?.[key] === 'string' && ctx.body[key].trim() !== current[side];
  if (changed('sideAName', 'A') && !playerSides.has('A')) return 'Naziv strane A mijenja igrač te strane.';
  if (changed('sideBName', 'B') && !playerSides.has('B')) return 'Naziv strane B mijenja igrač te strane.';
  return null;
}

export { bodyRole, bodySide, playerOnBattleSide, renamesOwnSides };
