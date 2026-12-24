import {
  findArmyPlayer,
  findBattleParticipants,
  findCityConfederationPlayer,
  findCityPlayer,
  findContractPlayer,
  findNegotiationPlayer,
  findStatePlayer,
  findTenderPlayer,
  listGroupPlayers,
  listWarParticipantOwners,
  playerOwnsConfederationMember
} from '../../repositories/simulationOwnershipRepository.js';
import { findDeployedGroupSender } from '../../repositories/alliedDeployment/alliedDeploymentRepository.js';

const GM_DISABLED = 'GM alati su isključeni u ovoj partiji.';
const NOT_OWNER = 'Ovim upravlja drugi igrač.';

function toIds(value) {
  const list = Array.isArray(value) ? value : value === undefined || value === null || value === '' ? [] : [value];
  return list.map(Number).filter((id) => Number.isInteger(id) && id > 0);
}

const allowAny = async () => null;
const gmDisabled = async () => GM_DISABLED;
const denyWith = (message) => async () => message;

function ownedBy(finder, pick) {
  return async (ctx) => {
    const ids = toIds(pick(ctx));
    if (ids.length === 0) return 'Nedostaje identifikator za provjeru vlasništva.';
    for (const id of ids) {
      if ((await finder(ctx.simulationId, id)) !== ctx.playerId) return NOT_OWNER;
    }
    return null;
  };
}

const paramState = (key = 'stateId') => ownedBy(findStatePlayer, (ctx) => ctx.params[key]);
// Citanje budzeta/ekonomije KF: vlasnik KF ili igrac clanice (REQ-SW-651); mutacije ostaju paramState.
const paramStateOrConfederationMember = (key = 'stateId') => async (ctx) => {
  const denial = await paramState(key)(ctx);
  if (!denial) return null;
  const stateId = Number(ctx.params[key]);
  if (!Number.isInteger(stateId) || stateId <= 0) return denial;
  return (await playerOwnsConfederationMember(ctx.simulationId, stateId, ctx.playerId)) ? null : denial;
};
const bodyStates = (key) => ownedBy(findStatePlayer, (ctx) => ctx.body?.[key]);
const paramArmy = ownedBy(findArmyPlayer, (ctx) => ctx.params.armyId);
// Naredjenje jedinici daje njen vlasnik, a jedinici poslatoj savezniku samo posiljalac (REQ-SW-937).
const paramUnitCommander = async (ctx) => {
  const senderStateId = await findDeployedGroupSender(ctx.simulationId, Number(ctx.params.groupId));
  if (senderStateId === null) return paramArmy(ctx);
  return (await findStatePlayer(ctx.simulationId, senderStateId)) === ctx.playerId ? null : 'Ovu jedinicu je poslao saveznik i on joj daje naređenja.';
};
const paramCity = ownedBy(findCityPlayer, (ctx) => ctx.params.cityId);
const paramCityConfederation = ownedBy(findCityConfederationPlayer, (ctx) => ctx.params.cityId);
// Ulaganje koje placa konfederacija pokrece igrac konfederacije, ostalo vlasnik grada (REQ-SW-461).
const paramCityOrPayer = async (ctx) => (ctx.body?.payer === 'confederation' ? paramCityConfederation(ctx) : paramCity(ctx));
const paramCityOrConfederation = async (ctx) => ((await paramCity(ctx)) ? paramCityConfederation(ctx) : null);
const paramNegotiation = ownedBy(findNegotiationPlayer, (ctx) => ctx.params.negotiationId);
const paramContract = ownedBy(findContractPlayer, (ctx) => ctx.params.contractId);
const paramTender = ownedBy(findTenderPlayer, (ctx) => ctx.params.tenderId);

function optionalBodyArmy(key) {
  return async (ctx) => {
    if (toIds(ctx.body?.[key]).length === 0) return null;
    return ownedBy(findArmyPlayer, (inner) => inner.body[key])(ctx);
  };
}

function all(...guards) {
  return async (ctx) => {
    for (const guard of guards) {
      const denial = await guard(ctx);
      if (denial) return denial;
    }
    return null;
  };
}

function ownedGroups(pickGroupIds) {
  return async (ctx) => {
    const groupIds = toIds(pickGroupIds(ctx));
    const owners = await listGroupPlayers(ctx.simulationId, groupIds);
    return owners.every((owner) => owner === ctx.playerId) ? null : 'Možeš koristiti samo svoje jedinice.';
  };
}

const sideGroups = (ctx) => (Array.isArray(ctx.body?.groupIds) ? ctx.body.groupIds : []);

async function playerInWar(ctx) {
  const owners = await listWarParticipantOwners(ctx.simulationId, Number(ctx.params.warId));
  return owners.some((owner) => owner.active && owner.playerId === ctx.playerId) ? null : 'Nijedna tvoja država ne učestvuje u ovom ratu.';
}

async function ownsAttacker(ctx) {
  const owners = await listWarParticipantOwners(ctx.simulationId, Number(ctx.params.warId));
  const attacker = owners.find((owner) => owner.participantId === Number(ctx.body?.attackerParticipantId));
  return attacker?.playerId === ctx.playerId ? null : 'Napad može pokrenuti samo igrač koji upravlja napadačem.';
}

async function playerInBattle(ctx) {
  const participantIds = await findBattleParticipants(ctx.simulationId, Number(ctx.params.warId), Number(ctx.params.battleId));
  const owners = await listWarParticipantOwners(ctx.simulationId, Number(ctx.params.warId));
  const inBattle = owners.some((owner) => participantIds.includes(owner.participantId) && owner.playerId === ctx.playerId);
  return inBattle ? null : 'Nijedna tvoja država ne učestvuje u ovoj bici.';
}

export {
  all,
  allowAny,
  bodyStates,
  denyWith,
  gmDisabled,
  optionalBodyArmy,
  ownedGroups,
  ownsAttacker,
  paramArmy,
  paramCity,
  paramCityOrConfederation,
  paramCityOrPayer,
  paramContract,
  paramNegotiation,
  paramState,
  paramStateOrConfederationMember,
  paramTender,
  paramUnitCommander,
  playerInBattle,
  playerInWar,
  sideGroups,
  toIds
};
