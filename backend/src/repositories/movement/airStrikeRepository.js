import { all } from '../../config/database.js';
import { isWithinKm } from '../../../../shared/movement/index.js';
import { loadBattleRules } from '../contactBattles/battleRulesRepository.js';
import { joinContactBattle, resolveParticipant } from '../contactBattles/contactBattleCreateRepository.js';
import { listWarParticipantRows } from '../simulationWarSharedRepository.js';
import { findSimulationTurnNumber } from '../simulationArmyReserveRepository.js';
import { orderError } from './orderTargetResolver.js';

// Avijacija ulazi u bitku samo izricitim naredjenjem, ako je bitka u dometu njene baze (REQ-SW-357).
// rows: vazduhoplovne i helikopterske jedinice (map_cell je baza, state_id drzava vojske).
async function joinAirUnitsToBattle({ simulationId, context, battleId, rows, membersOf }) {
  const [battle] = await all(
    "SELECT id, war_id, attacker_side, map_center_cell FROM simulation_battles WHERE simulation_id = ? AND id = ? AND status = 'active';",
    [simulationId, Number(battleId)]
  );
  if (!battle || battle.map_center_cell === null) throw orderError('Izaberi aktivnu bitku na mapi.');
  const rules = await loadBattleRules(simulationId);
  const center = Number(battle.map_center_cell);
  const inRange = rows.filter((row) => isWithinKm(context.grid, Number(row.map_cell), center, rules.airBaseRadiusKm));
  if (!inRange.length) throw orderError(`Bitka je van dometa baze (${rules.airBaseRadiusKm} km).`);
  const participants = await listWarParticipantRows(Number(battle.war_id));
  const participant = resolveParticipant(participants, inRange[0].state_id, membersOf);
  if (!participant) throw orderError('Drzava ove jedinice ne ucestvuje u ratu te bitke.');
  const role = participant.side === battle.attacker_side ? 'attacker' : 'defender';
  const simulation = { turnNumber: await findSimulationTurnNumber(simulationId) };
  const joined = await joinContactBattle({
    simulationId, simulation, battleId: Number(battle.id), role, groupIds: inRange.map((row) => Number(row.id)), membersOf
  });
  if (!joined) throw orderError('Jedinica je vec u bici ili nema naoruzanja.');
  return joined;
}

export { joinAirUnitsToBattle };
