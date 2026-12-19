import { canSpotGuerrilla } from '../map/guerrillaFog.js';
import { resolveEnemyStates, resolveOwnStates } from './territoryAccess.js';

// Napad na uočenu gerilsku jedinicu (REQ-SW-1170, REQ-SW-1171). Bez baze.
const GUERRILLA_ATTACK_DENIED_MESSAGE = 'Gerilsku jedinicu napada država u ratu sa njenom vladom u egzilu ili država na čijoj teritoriji gerila djeluje.';
const GUERRILLA_NOT_SPOTTED_MESSAGE = 'Gerilska jedinica nije uočena: napasti se može samo gerila na istom ili susjednom polju kao tvoja jedinica ili u tvojoj bitki.';

// 'battle': rat sa vladom u egzilu, ishod je obična bitka susreta (REQ-SW-353, REQ-SW-699).
// 'clash': država jurisdikcije bez rata, ishod je okršaj na istoj ćeliji (REQ-SW-699). Inače null.
function resolveGuerrillaAttackMode(relations, attackerStateId, guerrillaStateId) {
  if (resolveEnemyStates(relations, attackerStateId).has(Number(guerrillaStateId))) return 'battle';
  const hosts = (relations?.guerrillaHosts?.[String(guerrillaStateId)] ?? []).map(Number);
  return hosts.length && hosts[0] === Number(attackerStateId) ? 'clash' : null;
}

// Strana napadača su njegove države (resolveOwnStates); uočava gerilu jedinicom na istom ili susjednom polju
// ili kada je gerila u bitki te strane. units: [{ id, stateId, cell }].
function isGuerrillaSpottedBy({ grid, relations, attackerStateId, guerrilla, units = [], alliedBattleIds = [] }) {
  const own = resolveOwnStates(relations ?? {}, attackerStateId);
  const spotters = units.filter((unit) => unit.id !== guerrilla.id && own.has(Number(unit.stateId)));
  return canSpotGuerrilla({ map: grid, guerrilla, spotters, alliedBattleIds });
}

// Praćenje u koraku kretanja: napad na gerilu sa uslovom uočavanja ide na trenutnu ćeliju mete samo dok je
// strana napadača uočava; inače cilj ostaje zadnja poznata ćelija (REQ-SW-1171).
function resolveGuerrillaPursuitCell({ grid, relations, attacker, target, units }) {
  const known = attacker.order?.unitTarget ?? attacker.order?.target?.cell ?? target.cell;
  if (!attacker.order?.target?.guerrillaFog || !target.guerrilla) return target.cell;
  const spotted = isGuerrillaSpottedBy({ grid, relations, attackerStateId: attacker.stateId, guerrilla: target, units });
  return spotted ? target.cell : known;
}

export {
  GUERRILLA_ATTACK_DENIED_MESSAGE,
  GUERRILLA_NOT_SPOTTED_MESSAGE,
  isGuerrillaSpottedBy,
  resolveGuerrillaAttackMode,
  resolveGuerrillaPursuitCell
};
